import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { assessmentPolicy } from "@/server/application/composition/examinations";
import { getGovernanceRuntime } from "@/server/application/composition/governance";
import {
  platformAuthor,
  platformOwner,
} from "@/server/application/composition/platform-authoring";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { practiceDrafts } from "@/server/application/composition/practice-drafts";
import {
  assessmentRetryAfter,
  engine,
  examStore,
} from "@/server/modules/examinations";
import {
  createContentRecord,
  reviseContentVersion,
} from "@/server/modules/governance";
import { bankStore } from "@/server/modules/question-bank";
import { draft } from "@/shared/contracts/examinations/examination";
import { authorQuestion } from "@/shared/contracts/question-bank/authoring";
import {
  id,
  label,
  reference,
} from "@/shared/contracts/question-bank/question";

const prior = z.strictObject({ id, revision: z.int().positive() }).optional();
const commands = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("practice"), index: z.int().min(0).max(3) }),
  z.strictObject({ op: z.literal("bank"), title: label, existing: prior }),
  z.strictObject({
    op: z.literal("question"),
    bankId: id,
    content: authorQuestion,
    previous: reference.optional(),
    retire: z.boolean(),
  }),
  z.strictObject({
    op: z.literal("exam"),
    existing: z
      .strictObject({
        id: z.string().regex(/^[a-f0-9]{24}$/),
        revision: z.int().positive(),
      })
      .optional(),
    content: draft,
    action: z.enum(["draft", "activate"]),
  }),
]);
export async function POST(request: Request) {
  if (
    request.headers.get("origin") !==
      `${new URL(request.url).protocol}//${request.headers.get("host")}` ||
    request.headers.get("content-type") !== "application/json"
  )
    return new Response(null, { status: 403 });
  const author = await platformAuthor();
  if (!author) return new Response(null, { status: 403 });
  const { db, userId } = author;
  const retry = await assessmentRetryAfter(db, userId, "author");
  if (retry)
    return Response.json(
      { error: "Try again later." },
      { status: 429, headers: { "Retry-After": String(retry) } },
    );
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 1048576) {
      await reader.cancel();
      return new Response(null, { status: 413 });
    }
    chunks.push(value);
  }
  try {
    const command = commands.parse(
      JSON.parse(Buffer.concat(chunks).toString("utf8")),
    );
    const token = id.parse(request.headers.get("Idempotency-Key"));
    const digest = createHash("sha256")
      .update(JSON.stringify(command))
      .digest("hex");
    const runtime = await getPlatformOperationsRuntime();
    const governance = await getGovernanceRuntime(db);
    const base = await assessmentPolicy(db);
    const result = await runtime.withAuditTransaction(
      async (session, audit) => {
        const requests = db.collection<{
          _id: string;
          digest: string;
          result: string;
        }>("platform_authoring_requests");
        const key = JSON.stringify([userId, token]);
        const replay = await requests.findOne({ _id: key }, { session });
        if (replay) {
          if (replay.digest !== digest) throw new Error("Request changed.");
          return replay.result;
        }
        const banks = bankStore(db, platformOwner, session);
        const bankScopes = db.collection<{ _id: string; userId: string }>(
          "platform_bank_authors",
        );
        const exams = db.collection<{ _id: string; userId: string }>(
          "platform_exam_authors",
        );
        const requireBank = async (bankId: string) => {
          if (!(await bankScopes.findOne({ _id: bankId, userId }, { session })))
            throw new Error("Bank unavailable.");
        };
        let saved: string;
        if (command.op === "bank") {
          if (command.existing) await requireBank(command.existing.id);
          saved = await banks.saveBank(command.title, command.existing);
          if (!command.existing)
            await bankScopes.insertOne({ _id: saved, userId }, { session });
        } else if (command.op === "question") {
          await requireBank(command.bankId);
          if (command.content.content.domain === "medical_knowledge")
            throw new Error("Unsupported domain.");
          saved = await banks.save(
            command.bankId,
            command.content,
            command.previous,
            command.retire,
          );
        } else {
          const existing = command.op === "exam" ? command.existing : undefined;
          if (
            existing &&
            !(await exams.findOne({ _id: existing.id, userId }, { session }))
          )
            throw new Error("Examination unavailable.");
          if (
            command.op === "exam" &&
            !["practice", "mock"].includes(command.content.purpose)
          )
            throw new Error("Unsupported purpose.");
          const service = engine(examStore(db, session), userId, {
            ...base,
            author: async (owner, action) =>
              owner.kind === "platform" &&
              owner.id === platformOwner.id &&
              action !== "retire",
            stage: async (version) => {
              const repos = governance.unitOfWork.repositories(session);
              const record = await repos.content.findById(version.id);
              const ref = {
                module: "examinations",
                contentId: version.id,
                versionId: version.version,
              };
              const at = new Date();
              const reviewDomain =
                version.definition.domain === "healthcare_language"
                  ? "healthcare-english"
                  : "general-english";
              if (!record) {
                await repos.content.create(
                  createContentRecord({
                    id: version.id,
                    contentType: "examination",
                    owner: { type: "platform", id: "voca-clin" },
                    currentVersion: ref,
                    createdAt: at,
                    createdByUserId: userId,
                    reviewDomain,
                  }),
                );
              } else {
                if (
                  record.reviewDomain !== reviewDomain ||
                  record.owner.type !== "platform" ||
                  record.currentVersion?.module !== "examinations"
                )
                  throw new Error("Version unavailable.");
                const next = reviseContentVersion(record, ref, at);
                if (
                  !(await repos.content.updateCurrentVersion({
                    id: record.id,
                    expectedVersion: record.currentVersion,
                    expectedStatus: record.status,
                    version: next.currentVersion,
                    updatedAt: at,
                  }))
                )
                  throw new Error("Record changed.");
              }
            },
          });
          let content: z.infer<typeof draft>;
          if (command.op === "practice") {
            const source = await readFile(
              "docs/catalogue/practice.txt",
              "utf8",
            );
            const practice = practiceDrafts(source)[command.index];
            const bankId = await banks.saveBank(practice.title);
            await bankScopes.insertOne({ _id: bankId, userId }, { session });
            for (const item of practice.questions)
              await banks.save(bankId, {
                content: item.content,
                key: item.key,
              });
            const stored = await banks.questions(bankId);
            const questions = practice.questions.map((item) => {
              const q = stored.find(
                (q) => q.content.prompt === item.content.prompt,
              );
              if (!q) throw new Error("Missing practice question.");
              return { id: q.id, version: q.version };
            });
            content = draft.parse({
              title: practice.title,
              domain: practice.domain,
              description:
                "Original AI-assisted practice draft. Academic review and rights clearance required.",
              instructions: practice.instructions,
              difficulty: "unspecified",
              purpose: "practice",
              visibility: "eligible_platform",
              framework: null,
              settings: {
                durationMinutes: practice.durationMinutes,
                attemptLimit: null,
                shuffleQuestions: false,
                shuffleOptions: false,
                backward: true,
                flagging: true,
                allowUnanswered: true,
                review: true,
              },
              sections: [
                {
                  id: crypto.randomUUID(),
                  title: practice.title,
                  instructions: practice.instructions,
                  shuffle: null,
                  groups: [
                    { id: crypto.randomUUID(), material: null, questions },
                  ],
                },
              ],
            });
          } else content = command.content;
          saved = await service.edit(
            platformOwner,
            content,
            existing,
            command.op === "practice" ? "activate" : command.action,
            async (refs) => {
              const questions = await banks.resolve(refs);
              for (const q of questions) await requireBank(q.bankId);
              return questions;
            },
          );
          if (!existing)
            await exams.insertOne({ _id: saved, userId }, { session });
        }
        await requests.insertOne(
          { _id: key, digest, result: saved },
          { session },
        );
        await audit({
          actorId: userId,
          actorKind: "user",
          action: `platform.${command.op}.saved`,
          resourceType: command.op,
          resourceId: saved,
          outcome: "success",
          reason:
            command.op === "practice" ||
            (command.op === "exam" && command.action === "activate")
              ? "Staged an exact version for independent review."
              : "Saved a platform draft.",
        });
        return saved;
      },
    );
    return Response.json({ id: result });
  } catch {
    return Response.json(
      {
        error:
          "Check the draft, permissions and current revision before retrying.",
      },
      { status: 400 },
    );
  }
}

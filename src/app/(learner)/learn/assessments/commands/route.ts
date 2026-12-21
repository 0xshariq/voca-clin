import { createHash } from "node:crypto";
import { z } from "zod";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { assessments } from "@/server/application/composition/examinations";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { assessmentRetryAfter, ExamError } from "@/server/modules/examinations";
import { draft } from "@/shared/contracts/examinations/examination";
import { authorQuestion } from "@/shared/contracts/question-bank/authoring";
import {
  id,
  label,
  reference,
} from "@/shared/contracts/question-bank/question";

const existing = z
  .strictObject({ id, revision: z.int().positive() })
  .optional();
const examId = z.union([id, z.string().regex(/^[a-f0-9]{24}$/)]);
const command = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("bank"), title: label, existing }),
  z.strictObject({
    op: z.literal("question"),
    bankId: id,
    content: authorQuestion,
    previous: reference.optional(),
    retire: z.boolean(),
  }),
  z.strictObject({
    op: z.literal("exam"),
    existing,
    content: draft,
    action: z.enum(["draft", "activate", "retire"]),
  }),
  z.strictObject({ op: z.literal("start"), id: examId, request: id }),
]);

// Scope a creation key to the authenticated owner and operation without storing another receipt.
function creationId(user: string, op: string, key: string) {
  const hex = createHash("sha256")
    .update(JSON.stringify([user, op, key]))
    .digest("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `8${hex.slice(13, 16)}`,
    `a${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

export async function POST(request: Request) {
  // Next normalizes loopback URLs. Compare the browser origin against the HTTP Host.
  const origin = `${new URL(request.url).protocol}//${request.headers.get("host")}`;
  if (
    request.headers.get("origin") !== origin ||
    request.headers.get("content-type") !== "application/json"
  )
    return new Response(null, { status: 403 });
  try {
    const learner = await getCurrentLearner();
    if (!learner)
      return Response.json(
        { error: "Sign in again to continue." },
        { status: 401 },
      );
    const user = learner.actor.userId;
    // Preserve the former Server Action's 1 MiB body ceiling, including streamed bodies.
    const reader = request.body?.getReader();
    if (!reader) return new Response(null, { status: 400 });
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 1024 * 1024) {
        await reader.cancel();
        return Response.json(
          { error: "Reduce the size of this request." },
          { status: 413 },
        );
      }
      chunks.push(value);
    }
    const c = command.parse(JSON.parse(Buffer.concat(chunks).toString()));
    const token = id.parse(request.headers.get("idempotency-key"));
    const retry = await assessmentRetryAfter(
      await getDatabase(),
      user,
      c.op === "start" ? "start" : "author",
    );
    if (retry)
      return Response.json(
        {
          error: `Too many requests. Try again in ${retry} seconds. Your input is still here.`,
        },
        { status: 429, headers: { "Retry-After": String(retry) } },
      );
    const runtime = await assessments(user);
    if (c.op === "start") await runtime.reconcile(c.id);
    const key = creationId(user, c.op, token);
    const result = await runtime.transaction(
      async ({ banks, service, owner }) => {
        switch (c.op) {
          case "bank":
            return banks.saveBank(c.title, c.existing, key);
          case "question":
            return banks.save(c.bankId, c.content, c.previous, c.retire, key);
          case "exam":
            return service.edit(
              owner,
              c.content,
              c.existing,
              c.action,
              banks.resolve,
              key,
            );
          case "start":
            return service.begin(c.id, c.request);
        }
      },
    );
    return Response.json({ id: result });
  } catch (error) {
    if (
      error instanceof ExamError ||
      error instanceof z.ZodError ||
      error instanceof SyntaxError
    )
      return Response.json(
        {
          error:
            error instanceof ExamError
              ? error.message
              : "Check the required fields.",
        },
        { status: 400 },
      );
    return Response.json(
      { error: "Unable to save. Check your connection and retry." },
      { status: 503 },
    );
  }
}

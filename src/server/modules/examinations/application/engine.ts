import {
  type Owner,
  type StoredQuestion,
  sameOwner,
} from "@/server/modules/question-bank";
import type { Reference } from "@/shared/contracts/question-bank/question";
import { type Attempt, delivery, start, update } from "../domain/attempt";
import {
  type Examination,
  freezeVersion,
  requireExam,
  type Version,
  validateDraft,
} from "../domain/examination";
export interface Repository {
  newPlatformId(): string;
  remember(
    learner: string,
    examId: string,
    request: string,
    attemptId: string,
  ): Promise<void>;
  get(id: string): Promise<Examination | null>;
  version(id: string, version: string): Promise<Version | null>;
  write(e: Examination, v?: Version): Promise<void>;
  attempt(user: string, exam: string, id: string): Promise<Attempt | null>;
  replay(user: string, exam: string, key: string): Promise<Attempt | null>;
  active(user: string, exam: string, context: string): Promise<Attempt | null>;
  count(user: string, exam: string, context: string): Promise<number>;
  insert(a: Attempt): Promise<void>;
  replace(a: Attempt): Promise<void>;
}
export interface Access {
  loss: import("./deadlines").LossReader;
  author(
    owner: Owner,
    action: "draft" | "activate" | "retire",
  ): Promise<boolean>;
  eligible(v: Version, user: string): Promise<boolean>;
  publish(v: Version): Promise<boolean>;
  framework(ref: Reference): Promise<boolean>;
}
export function engine(
  repo: Repository,
  user: string,
  policy: Access,
  now = Date.now,
) {
  async function authorized(exam: Examination, version: string) {
    const v = await repo.version(exam.id, version);
    requireExam(
      v &&
        sameOwner(v.owner, exam.owner) &&
        v.id === exam.id &&
        v.version === version,
    );
    requireExam(
      v.owner.kind === "personal"
        ? v.owner.id === user
        : await policy.eligible(v, user),
    );
    return v;
  }
  async function read(id: string, attemptId: string) {
    const exam = await repo.get(id);
    const a = await repo.attempt(user, id, attemptId);
    requireExam(exam && a && a.learner === user && a.examId === id);
    requireExam(a.status !== "frozen");
    await authorized(exam, a.version);
    return a;
  }
  return {
    authorized,
    async edit(
      owner: Owner,
      input: unknown,
      existing: { id: string; revision: number } | undefined,
      action: "draft" | "activate" | "retire",
      resolve: (refs: Reference[]) => Promise<StoredQuestion[]>,
    ) {
      requireExam(
        owner.kind === "personal"
          ? owner.id === user
          : await policy.author(owner, action),
      );
      const old = existing ? await repo.get(existing.id) : null;
      if (existing)
        requireExam(
          old &&
            !old.retired &&
            sameOwner(old.owner, owner) &&
            existing.revision === old.revision,
          "This draft changed or is no longer available.",
        );
      requireExam(old || action !== "retire");
      const d =
        old && action === "retire" ? old.draft : validateDraft(input, owner);
      requireExam(!d.framework || (await policy.framework(d.framework)));
      const exam: Examination = {
        id:
          old?.id ??
          (owner.kind === "platform"
            ? repo.newPlatformId()
            : crypto.randomUUID()),
        revision: (old?.revision ?? 0) + 1,
        owner,
        draft: d,
        active: old?.active ?? null,
        retired: action === "retire",
      };
      const refs = d.sections.flatMap((s) =>
        s.groups.flatMap((g) => g.questions),
      );
      const questions = action === "retire" ? [] : await resolve(refs);
      if (action !== "retire")
        requireExam(
          refs.every((r) =>
            questions.some(
              (q) =>
                sameOwner(owner, q.owner) &&
                r.id === q.id &&
                r.version === q.version &&
                !q.retired,
            ),
          ),
          "Replace unavailable questions before saving.",
        );
      const v =
        action === "activate" ? freezeVersion(exam, questions) : undefined;
      if (v && owner.kind === "platform") {
        // Stage an immutable candidate for exact-version review before publication.
        await repo.write(exam, v);
        return exam.id;
      }
      if (v) {
        requireExam(owner.kind === "personal" || (await policy.publish(v)));
        exam.active = v.version;
      }
      await repo.write(exam, v);
      return exam.id;
    },
    async publishPlatform(id: string, version: string) {
      const exam = await repo.get(id);
      requireExam(
        exam &&
          !exam.retired &&
          exam.owner.kind === "platform" &&
          (await policy.author(exam.owner, "activate")),
      );
      const v = await repo.version(id, version);
      requireExam(
        v && sameOwner(v.owner, exam.owner) && (await policy.publish(v)),
      );
      await repo.write({
        ...exam,
        active: v.version,
        revision: exam.revision + 1,
      });
    },
    async begin(id: string, request: string) {
      const exam = await repo.get(id);
      requireExam(exam);
      const context = `${exam.owner.kind}:${exam.owner.id}`;
      const replay = await repo.replay(user, id, request);
      const previous = replay ?? (await repo.active(user, id, context));
      if (previous) {
        requireExam(previous.status !== "frozen");
        await authorized(exam, previous.version);
        if (!replay) await repo.remember(user, id, request, previous.id);
        return previous.id;
      }
      requireExam(!exam.retired && exam.active);
      const v = await authorized(exam, exam.active);
      const limit = v.definition.settings.attemptLimit;
      requireExam(
        limit === null || (await repo.count(user, id, context)) < limit,
        "No attempts remain.",
      );
      const a = start(v, user, context, request, now());
      await repo.insert(a);
      await repo.remember(user, id, request, a.id);
      return a.id;
    },
    async view(id: string, attemptId: string) {
      return delivery(await read(id, attemptId), now());
    },
    async mutate(id: string, attemptId: string, input: unknown) {
      const old = await read(id, attemptId);
      const next = update(old, input, now());
      if (next !== old) await repo.replace(next);
      return delivery(next, now());
    },
  };
}

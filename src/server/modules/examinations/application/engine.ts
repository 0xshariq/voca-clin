import { isDeepStrictEqual } from "node:util";
import {
  type Owner,
  type StoredQuestion,
  sameOwner,
} from "@/server/modules/question-bank";
import type { Reference } from "@/shared/contracts/question-bank/question";
import {
  type Attempt,
  delivery,
  type InstitutionAttemptCaps,
  start,
  update,
} from "../domain/attempt";
import {
  type Examination,
  freezeVersion,
  requireDeliverableVersion,
  requireExam,
  type Version,
  validateDraft,
} from "../domain/examination";
import { settle } from "./deadlines";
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
  count(
    user: string,
    exam: string,
    context: string,
    version?: string,
    assignmentId?: string | null,
  ): Promise<number>;
  claimReplacement?(attempt: Attempt): Promise<string | null>;
  insert(a: Attempt): Promise<void>;
  replace(a: Attempt): Promise<void>;
}
export interface Access {
  loss: import("./deadlines").LossReader;
  author(
    owner: Owner,
    action: "draft" | "activate" | "retire",
  ): Promise<boolean>;
  eligible(v: Version, user: string, at?: number): Promise<boolean>;
  publish(v: Version): Promise<boolean>;
  stage?(version: Version): Promise<void>;
  framework(ref: Reference): Promise<boolean>;
  institutional?(input: {
    exam: Examination;
    version: Version;
    user: string;
    at: number;
  }): Promise<InstitutionAttemptCaps | null>;
}
export function engine(
  repo: Repository,
  user: string,
  policy: Access,
  now = Date.now,
) {
  async function institutional(
    exam: Examination,
    version: Version,
    at: number,
  ): Promise<InstitutionAttemptCaps | null> {
    if (version.owner.kind === "personal" || !policy.institutional) return null;
    return policy.institutional({ exam, version, user, at });
  }
  async function authorized(exam: Examination, version: string, at = now()) {
    const v = await repo.version(exam.id, version);
    requireExam(
      v &&
        sameOwner(v.owner, exam.owner) &&
        v.id === exam.id &&
        v.version === version,
    );
    if (v.owner.kind === "personal") {
      requireExam(v.owner.id === user);
    } else {
      const personally =
        v.owner.kind === "platform" && (await policy.eligible(v, user, at));
      requireExam(personally || (await institutional(exam, v, at)) !== null);
    }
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
      creationId?: string,
    ) {
      requireExam(
        owner.kind === "personal"
          ? owner.id === user
          : await policy.author(owner, action),
      );
      if (!existing && creationId && owner.kind === "personal") {
        const replay = await repo.get(creationId);
        if (replay && sameOwner(replay.owner, owner)) return replay.id;
      }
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
            : (creationId ?? crypto.randomUUID())),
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
      if (old && owner.kind === "personal" && action !== "retire") {
        const unchanged = isDeepStrictEqual(old.draft, d);
        if (action === "draft" && unchanged) return old.id;
        if (
          action === "activate" &&
          old.active &&
          isDeepStrictEqual(
            (await repo.version(old.id, old.active))?.definition,
            d,
          )
        ) {
          if (!unchanged) await repo.write(exam);
          return old.id;
        }
      }
      const v =
        action === "activate" ? freezeVersion(exam, questions) : undefined;
      if (v) requireDeliverableVersion(v);
      if (v && owner.kind === "platform") {
        await policy.stage?.(v);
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
      requireDeliverableVersion(v);
      await repo.write({
        ...exam,
        active: v.version,
        revision: exam.revision + 1,
      });
    },
    async begin(id: string, request: string) {
      const exam = await repo.get(id);
      requireExam(exam);
      const at = now();
      const replay = await repo.replay(user, id, request);
      if (replay) {
        requireExam(replay.status !== "frozen");
        await authorized(exam, replay.version, at);
        return replay.id;
      }
      const activeVersion = exam.active
        ? await repo.version(exam.id, exam.active)
        : null;
      const v =
        activeVersion &&
        sameOwner(activeVersion.owner, exam.owner) &&
        activeVersion.id === exam.id &&
        activeVersion.version === exam.active
          ? activeVersion
          : null;
      let context = `${exam.owner.kind}:${exam.owner.id}`;
      let caps: InstitutionAttemptCaps | null = null;
      let personalAuthorized = false;
      if (exam.owner.kind === "personal") {
        requireExam(exam.owner.id === user);
        personalAuthorized = true;
      } else if (
        exam.owner.kind === "platform" &&
        v &&
        (await policy.eligible(v, user, at))
      ) {
        personalAuthorized = true;
      }
      // Institutional authorization is resolved before resuming a previous
      // attempt so an existing attempt can continue after the examination is
      // retired; new starts still require a live, unretired examination.
      if (exam.owner.kind !== "personal" && !personalAuthorized && v) {
        caps = await institutional(exam, v, at);
        if (caps) context = `institution:${caps.organizationId}`;
      }
      const previous = await repo.active(user, id, context);
      if (previous) {
        requireExam(previous.status !== "frozen");
        await authorized(exam, previous.version, at);
        await repo.remember(user, id, request, previous.id);
        return previous.id;
      }
      requireExam(!exam.retired && exam.active && v);
      requireExam(
        personalAuthorized || caps !== null,
        "This assessment is unavailable.",
      );
      const count = await repo.count(
        user,
        id,
        context,
        v.version,
        caps?.assignmentId,
      );
      const limit = v.definition.settings.attemptLimit;
      requireExam(limit === null || count < limit, "No attempts remain.");
      if (caps?.attemptLimit != null) {
        requireExam(
          caps.attemptLimit === null || count < caps.attemptLimit,
          "No attempts remain for this assignment.",
        );
      }
      const a = start(v, user, context, request, at, caps ?? undefined);
      const replacementFor = await repo.claimReplacement?.(a);
      await repo.insert(replacementFor ? { ...a, replacementFor } : a);
      await repo.remember(user, id, request, a.id);
      return a.id;
    },
    async view(id: string, attemptId: string) {
      return delivery(await read(id, attemptId), now());
    },
    async mutate(id: string, attemptId: string, input: unknown) {
      const exam = await repo.get(id);
      const old = await repo.attempt(user, id, attemptId);
      requireExam(exam && old && old.learner === user && old.examId === id);
      const at = now();
      // Commit a newly observed loss or timeout even when the requested write is denied.
      const resolved = await settle(repo, old, policy.loss, at);
      if (resolved.status === "frozen" || resolved.status === "expired")
        return resolved.status;
      await authorized(exam, old.version, at);
      const next = update(old, input, at);
      if (next !== old) await repo.replace(next);
      return delivery(next, now());
    },
  };
}

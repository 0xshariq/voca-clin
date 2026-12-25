import "server-only";
import type { ClientSession, Db } from "mongodb";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  EntitlementGrantMongoRepository,
  resolveEntitlement,
} from "@/server/modules/commercial";
import { EvaluationMongoRepository } from "@/server/modules/evaluation";
import {
  type Access,
  coverage,
  eligibilityHistory,
  eligibleAt,
  engine,
  examStore,
  settle,
  type Version,
} from "@/server/modules/examinations";
import {
  hasRecordedContentRights,
  isContentVersionPublished,
} from "@/server/modules/governance";
import { bankStore, type Owner } from "@/server/modules/question-bank";
import { getGovernanceRuntime } from "./governance";
export async function assessmentPolicy(db: Db): Promise<Access> {
  const governance = await getGovernanceRuntime(db);
  const grants = new EntitlementGrantMongoRepository(db);
  async function approved(v: Version) {
    const version = {
      module: "examinations",
      contentId: v.id,
      versionId: v.version,
    };
    const review = await governance.reviews.findLatestForVersion({
      contentId: v.id,
      version,
    });
    return (
      review?.decision === "approved" &&
      hasRecordedContentRights(
        await governance.rights.listForContentVersion(v.id, version),
        version,
      ) &&
      (await isContentVersionPublished(version, governance))
    );
  }
  return {
    async loss(a, through) {
      if (a.context === `personal:${a.learner}`) return null;
      if (!a.context.startsWith("platform:"))
        throw new Error("Access context unavailable");
      const [history, eligibility, decisions] = await Promise.all([
        grants.grantHistory(a.learner, "examinations"),
        eligibilityHistory(db, a.learner, a.examId, a.version),
        governance.publications.listForContent(a.examId),
      ]);
      const events = [
        coverage(history, a.started, through, "grant"),
        coverage(eligibility, a.started, through, "eligibility"),
      ];
      for (const d of decisions)
        if (
          d.version.module === "examinations" &&
          d.version.versionId === a.version &&
          d.action === "unpublish" &&
          d.decidedAt.getTime() >= a.started &&
          d.decidedAt.getTime() <= through
        )
          events.push({
            effective: d.decidedAt.getTime(),
            reason: d.reason,
            kind: "revocation",
            actor: d.actorUserId,
            source: d.id,
          });
      return (
        events
          .filter((e) => e !== null)
          .sort((a, b) => a.effective - b.effective)[0] ?? null
      );
    },
    author: async () => false,
    framework: async () => false,
    publish: approved,
    async eligible(v, userId, effective = Date.now()) {
      if (v.owner.kind !== "platform" || !(await approved(v))) return false;
      const at = new Date(effective);
      if (
        !eligibleAt(
          await eligibilityHistory(db, userId, v.id, v.version),
          at.getTime(),
        )
      )
        return false;
      const current = await grants.findCurrentForUser({ userId, at });
      return resolveEntitlement({
        userId,
        at,
        capability: "examinations",
        grants: current,
      }).grants.some(
        (g) => g.source.kind === "personal" && g.source.userId === userId,
      );
    },
  };
}
export function assessmentRuntime(
  db: Db,
  user: string,
  policy: Access,
  session?: ClientSession,
) {
  const owner: Owner = { kind: "personal", id: user };
  const banks = bankStore(db, owner, session);
  const repo = examStore(db, session);
  const evaluations = new EvaluationMongoRepository(db, session);
  return {
    owner,
    banks,
    repo,
    evaluations,
    service: engine(repo, user, policy),
  };
}
export async function assessments(user: string) {
  const db = await getDatabase();
  const policy = await assessmentPolicy(db);
  const transaction = <T>(
    fn: (runtime: ReturnType<typeof assessmentRuntime>) => Promise<T>,
  ) =>
    db.client.withSession((session) =>
      session.withTransaction(() =>
        fn(assessmentRuntime(db, user, policy, session)),
      ),
    );
  async function reconcile(examId?: string) {
    await transaction(async ({ repo }) => {
      for (const a of await repo.pending(user, examId))
        await settle(repo, a, policy.loss, Date.now());
    });
  }
  return { ...assessmentRuntime(db, user, policy), transaction, reconcile };
}

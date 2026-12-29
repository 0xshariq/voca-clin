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
  type Attempt,
  coverage,
  eligibilityHistory,
  eligibleAt,
  engine,
  examStore,
  type InstitutionAttemptCaps,
  institutionParticipationStore,
  settle,
  type Version,
} from "@/server/modules/examinations";
import {
  hasRecordedContentRights,
  isContentVersionPublished,
  rightsLossAt,
} from "@/server/modules/governance";
import {
  evaluateAssignmentAccess,
  membershipHasPermission,
} from "@/server/modules/organizations";
import {
  AssignmentMongoRepository,
  CohortMembershipMongoRepository,
  MembershipMongoRepository,
  OrganizationMongoRepository,
} from "@/server/modules/organizations/infrastructure/persistence/mongodb";
import { bankStore, type Owner } from "@/server/modules/question-bank";
import { getGovernanceRuntime } from "./governance";
import { hasSponsoredAccess } from "./sponsorship";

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
      if (a.context.startsWith("institution:")) {
        const organizationId = a.context.slice("institution:".length);
        const history = (
          await eligibilityHistory(db, a.learner, a.examId, a.version)
        ).filter(
          (record) =>
            record.provenance.startsWith("assignment:") &&
            (record as { organizationId?: string }).organizationId ===
              organizationId,
        );
        return coverage(history, a.started, through, "eligibility");
      }
      if (!a.context.startsWith("platform:"))
        throw new Error("Access context unavailable");
      const [history, eligibility, decisions] = await Promise.all([
        grants.grantHistory(a.learner, "examinations"),
        eligibilityHistory(db, a.learner, a.examId, a.version),
        governance.publications.listForContent(a.examId),
      ]);
      const events = [
        coverage(history, a.started, through, "grant"),
        coverage(
          eligibility.filter(
            (record) => !record.provenance.startsWith("assignment:"),
          ),
          a.started,
          through,
          "eligibility",
        ),
      ];
      const rights = await governance.rights.listForContentVersion(a.examId, {
        module: "examinations",
        contentId: a.examId,
        versionId: a.version,
      });
      const lossAt = rightsLossAt(rights, a.started, through);
      if (lossAt !== null)
        events.push({
          effective: lossAt,
          reason: "Examination permission ended.",
          kind: "revocation",
          actor: null,
          source: a.examId,
        });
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
          (await eligibilityHistory(db, userId, v.id, v.version)).filter(
            (record) => !record.provenance.startsWith("assignment:"),
          ),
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
    async institutional({ version, user, at }) {
      if (version.owner.kind === "platform" && !(await approved(version))) {
        return null;
      }
      return resolveInstitutionalCaps(db, {
        version,
        user,
        at,
      });
    },
  };
}

async function resolveInstitutionalCaps(
  db: Db,
  input: { version: Version; user: string; at: number },
): Promise<InstitutionAttemptCaps | null> {
  if (input.version.owner.kind === "personal") return null;
  const memberships = new MembershipMongoRepository(db);
  const cohortMemberships = new CohortMembershipMongoRepository(db);
  const assignments = new AssignmentMongoRepository(db);
  const organizations = new OrganizationMongoRepository(db);
  const activeMemberships = await memberships.listForUser({
    userId: input.user,
  });
  const at = new Date(input.at);
  const candidates: Array<{
    organizationId: string;
    assignment: Awaited<
      ReturnType<AssignmentMongoRepository["listForTenant"]>
    >[number];
  }> = [];
  for (const membership of activeMemberships) {
    if (!membership.roles.includes("learner")) continue;
    if (
      input.version.owner.kind === "institution" &&
      membership.organizationId !== input.version.owner.id
    ) {
      continue;
    }
    const organization = await organizations.findByIdForTenant({
      organizationId: membership.organizationId,
    });
    if (!organization || organization.status !== "active") continue;
    if (
      !(await hasSponsoredAccess(
        db,
        membership.organizationId,
        input.user,
        "examinations",
        at,
      ))
    )
      continue;
    const cohortIds = await cohortMemberships.listCohortsForUser({
      organizationId: membership.organizationId,
      userId: input.user,
    });
    const list = await assignments.listForTenant({
      organizationId: membership.organizationId,
    });
    for (const assignment of list) {
      if (
        assignment.status !== "published" ||
        assignment.resource.module !== "examinations" ||
        assignment.resource.resourceId !== input.version.id ||
        assignment.resource.versionId !== input.version.version
      ) {
        continue;
      }
      if (input.version.owner.kind === "institution") {
        if (
          assignment.resource.owner !== "organization" ||
          assignment.resource.ownerId !== input.version.owner.id
        ) {
          continue;
        }
      } else if (assignment.resource.owner !== "platform") {
        continue;
      }
      const decision = evaluateAssignmentAccess({
        assignment,
        learnerUserId: input.user,
        cohortIdsForLearner: cohortIds,
        at,
        startedBeforeDeadline: false,
      });
      if (!decision.allowed) continue;
      candidates.push({
        organizationId: membership.organizationId,
        assignment,
      });
    }
  }
  if (candidates.length === 0) return null;
  const organizationId = [
    ...new Set(candidates.map((c) => c.organizationId)),
  ].sort()[0];
  const scoped = candidates
    .filter((c) => c.organizationId === organizationId)
    .sort((first, second) => {
      const firstDue = first.assignment.dueAt?.getTime() ?? Infinity;
      const secondDue = second.assignment.dueAt?.getTime() ?? Infinity;
      if (firstDue !== secondDue) return firstDue - secondDue;
      const firstLimit =
        first.assignment.attemptLimit ?? Number.MAX_SAFE_INTEGER;
      const secondLimit =
        second.assignment.attemptLimit ?? Number.MAX_SAFE_INTEGER;
      if (firstLimit !== secondLimit) return firstLimit - secondLimit;
      return first.assignment.id.localeCompare(second.assignment.id);
    });
  const deadlines = scoped
    .map((candidate) => candidate.assignment.dueAt?.getTime())
    .filter((value): value is number => value !== undefined);
  const limits = scoped
    .map((candidate) => candidate.assignment.attemptLimit)
    .filter((value): value is number => value !== null);
  return Object.freeze({
    organizationId,
    assignmentId: scoped[0].assignment.id,
    deadlineAt: deadlines.length ? Math.min(...deadlines) : null,
    attemptLimit: limits.length ? Math.min(...limits) : null,
  });
}

export async function institutionAssessmentPolicy(
  db: Db,
  input: { organizationId: string; actorUserId: string },
): Promise<Access> {
  const base = await assessmentPolicy(db);
  const memberships = new MembershipMongoRepository(db);
  const membership = await memberships.findActiveInOrganization({
    organizationId: input.organizationId,
    userId: input.actorUserId,
  });
  const canAuthor = membership
    ? membershipHasPermission(
        membership,
        input.organizationId,
        "examinations:author",
      )
    : false;
  return {
    ...base,
    author: async (owner) =>
      canAuthor &&
      owner.kind === "institution" &&
      owner.id === input.organizationId,
    publish: async (version) =>
      canAuthor &&
      version.owner.kind === "institution" &&
      version.owner.id === input.organizationId,
  };
}

export async function getInstitutionExaminationRuntime() {
  const db = await getDatabase();
  const store = institutionParticipationStore(db);
  return {
    ensureParticipation: (input: Parameters<typeof store.ensure>[0]) =>
      store.ensure(input),
    listParticipatingLearners: (input: {
      organizationId: string;
      assignmentId: string;
    }) => store.listLearners(input),
    revokeParticipation: (input: {
      learner: string;
      organizationId: string;
      assignmentId: string;
      examId: string;
      version: string;
      at: Date;
      actor: string | null;
      reason: string;
    }) => store.revoke(input),
    listForOrganization: (organizationId: string) =>
      store.listForOrganization({ organizationId }),
  } as const;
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
    policy,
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

export type { Attempt };

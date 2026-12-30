import { queueInstitution } from "@/server/modules/organizations/infrastructure/persistence/mongodb/participation-recovery";
import "server-only";
import { type ClientSession, type Db, ObjectId } from "mongodb";
import {
  examStore,
  invalidateAttempt,
} from "../../modules/examinations/infrastructure/persistence/mongodb/examinations";
import { unpublishContent } from "../../modules/governance";
import { UserMongoRepository } from "../../modules/identity-access/infrastructure/persistence/mongodb/user-mongo-repository";
import { applyOrganizationSuspension } from "../../modules/organizations/infrastructure/persistence/mongodb/organization-mongo-repository";
import type { EnforcementDecision } from "../../modules/trust-safety/domain/trust-safety";
import { getGovernanceRuntime } from "./governance";

export async function applyEnforcement(
  db: Db,
  session: ClientSession,
  decision: EnforcementDecision,
) {
  const {
    operation,
    subjectReference: id,
    decidedAt: at,
    decidedByUserId: actor,
  } = decision;
  switch (operation) {
    case "account_suspension":
    case "account_restoration":
      if (actor === id) throw new Error("Self-enforcement is prohibited.");
      return new UserMongoRepository(db, session).applySuspension(
        id,
        operation === "account_suspension",
        at,
      );
    case "organization_suspension":
    case "organization_restoration":
      await applyOrganizationSuspension(
        db,
        session,
        id,
        operation === "organization_suspension",
        at,
      );
      return queueInstitution(db, session, id, actor, at);
    case "examination_attempt_invalidation": {
      const affectedLearnerId = await invalidateAttempt(
        db,
        session,
        id,
        actor,
        decision.id,
        at,
      );
      if (affectedLearnerId === actor)
        throw new Error("Self-enforcement is prohibited.");
      const saved = await db
        .collection("vc_trust_safety_decisions")
        .updateOne(
          { id: decision.id },
          { $set: { affectedLearnerId } },
          { session },
        );
      if (!saved.modifiedCount) throw new Error("Decision unavailable.");
      return;
    }
    case "content_withholding": {
      const governance = await getGovernanceRuntime(db);
      const repositories = governance.unitOfWork.repositories(session);
      const record = await repositories.content.findById(id);
      if (!record?.currentVersion || record.owner.type !== "platform")
        throw new Error("Content unavailable.");
      const { module, versionId } = record.currentVersion;
      await unpublishContent(
        {
          decisionId: new ObjectId().toHexString(),
          contentId: id,
          reason: decision.rationale,
        },
        {
          accessPolicy: { authorize: async () => ({ userId: actor }) },
          unitOfWork: { transact: (work) => work(repositories) },
          now: () => at,
        },
      );
      if (
        module === "curriculum" &&
        !(await repositories.curricula.unpublishPublishedVersion({
          id,
          version: Number(versionId),
          updatedAt: at,
        }))
      )
        throw new Error("Curriculum changed.");
      if (module === "examinations") {
        const store = examStore(db, session);
        const exam = await store.get(id);
        if (
          !exam ||
          exam.owner.kind !== "platform" ||
          exam.active !== versionId
        )
          throw new Error("Exam version changed.");
        await store.write({
          ...exam,
          active: null,
          revision: exam.revision + 1,
        });
      }
      return;
    }
    case "formal_warning":
      return;
  }
}

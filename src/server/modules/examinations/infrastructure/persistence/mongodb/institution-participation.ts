import { type ClientSession, type Db, ObjectId } from "mongodb";
import type { Attempt } from "../../../domain/attempt";
import type { Eligibility } from "../../../domain/eligibility";

export const examinationEligibilityCollectionName = "examination_eligibility";

export type InstitutionParticipationRecord = Eligibility & {
  assignmentId: string;
  organizationId: string;
};

export type EnsureInstitutionParticipationInput = Readonly<{
  learner: string;
  organizationId: string;
  assignmentId: string;
  examId: string;
  version: string;
  startsAt: Date;
  issuedBy: string;
  at: Date;
}>;

export function institutionParticipationStore(db: Db, session?: ClientSession) {
  const collection = db.collection<
    InstitutionParticipationRecord & { _id: string }
  >(examinationEligibilityCollectionName);
  return {
    async ensure(
      input: EnsureInstitutionParticipationInput,
    ): Promise<"created" | "existing"> {
      const provenance = `assignment:${input.assignmentId}`;
      const existing = await collection.findOne(
        {
          learner: input.learner,
          examId: input.examId,
          version: input.version,
          provenance,
        },
        { session },
      );
      if (existing) {
        if (existing.revokedAt === null) return "existing";
        // Re-targeting a learner reactivates the same participation record.
        await collection.updateOne(
          { _id: existing._id },
          {
            $set: {
              startsAt: input.startsAt,
              endsAt: null,
              revokedAt: null,
              actor: null,
              reason: null,
              issuedBy: input.issuedBy,
              issuedAt: input.at,
            },
          },
          { session },
        );
        return "created";
      }
      const id = new ObjectId().toHexString();
      await collection.insertOne(
        {
          _id: id,
          id,
          learner: input.learner,
          examId: input.examId,
          version: input.version,
          provenance,
          issuedBy: input.issuedBy,
          issuedAt: input.at,
          startsAt: input.startsAt,
          endsAt: null,
          revokedAt: null,
          actor: null,
          reason: null,
          assignmentId: input.assignmentId,
          organizationId: input.organizationId,
        },
        { session },
      );
      return "created";
    },
    async listLearners(input: {
      organizationId: string;
      assignmentId: string;
    }): Promise<readonly string[]> {
      return collection.distinct("learner", {
        organizationId: input.organizationId,
        assignmentId: input.assignmentId,
        revokedAt: null,
      });
    },
    async revoke(input: {
      learner: string;
      organizationId: string;
      assignmentId: string;
      examId: string;
      version: string;
      at: Date;
      actor: string | null;
      reason: string;
    }): Promise<boolean> {
      const result = await collection.updateMany(
        {
          learner: input.learner,
          organizationId: input.organizationId,
          assignmentId: input.assignmentId,
          examId: input.examId,
          version: input.version,
          revokedAt: null,
        },
        {
          $set: {
            revokedAt: input.at,
            actor: input.actor,
            reason: input.reason,
          },
        },
        { session },
      );
      return result.modifiedCount > 0;
    },
    async listForOrganization(input: {
      organizationId: string;
    }): Promise<readonly InstitutionParticipationRecord[]> {
      return (await collection
        .find({ organizationId: input.organizationId }, { session })
        .toArray()) as InstitutionParticipationRecord[];
    },
  };
}

export async function readAttemptResponses(
  db: Db,
  learner: string,
  id: string,
  organizationId: string | null,
) {
  return db
    .collection<Attempt & { _id: string }>("examination_attempts")
    .findOne(
      {
        _id: id,
        learner,
        context: organizationId
          ? `institution:${organizationId}`
          : `personal:${learner}`,
      },
      { projection: { _id: 0, status: 1, "state.answers": 1 } },
    );
}

export async function listAttemptsForLearner(
  db: Db,
  learnerUserId: string,
): Promise<readonly Attempt[]> {
  return db
    .collection<Attempt & { _id: string }>("examination_attempts")
    .find({ learner: learnerUserId })
    .toArray();
}

export async function listInstitutionAttempts(
  db: Db,
  organizationId: string,
): Promise<readonly Attempt[]> {
  return db
    .collection<Attempt & { _id: string }>("examination_attempts")
    .find({ context: `institution:${organizationId}` })
    .toArray();
}

export async function countExaminationAttempts(db: Db): Promise<number> {
  return db.collection("examination_attempts").countDocuments({});
}

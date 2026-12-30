import "server-only";
import type { ClientSession, Db, Document } from "mongodb";
export async function personalData(
  db: Db,
  session: ClientSession,
  userId: string,
) {
  const learnerUserId = userId;
  async function read(name: string, filter: Document, fields: string[]) {
    const projection = Object.fromEntries(fields.map((field) => [field, 1]));
    const rows = await db
      .collection(name)
      .find(filter, { session, projection: { _id: 0, ...projection } })
      .limit(5001)
      .toArray();
    if (rows.length > 5000)
      throw new Error("Manual privacy review required for this volume.");
    return rows;
  }
  return {
    evidence: await read("progress_evidence", { learnerUserId }, [
      "sourceActivityId",
      "sourceActivityVersion",
      "competencyId",
      "competencyVersion",
      "classification",
      "occurredAt",
      "outcome",
    ]),
    goals: await read("learning_goals", { learnerUserId }, [
      "title",
      "description",
      "targetDate",
      "status",
      "createdAt",
      "updatedAt",
    ]),
    learning: await read("learning_enrolments", { learnerUserId }, [
      "curriculumId",
      "curriculumVersion",
      "status",
      "enrolledAt",
      "completedAt",
      "withdrawnAt",
    ]),
    activities: await read("activity_attempts", { learnerUserId }, [
      "activityId",
      "activityVersion",
      "status",
      "completedAt",
    ]),
    examinations: await read("examination_attempts", { learner: userId }, [
      "examId",
      "version",
      "started",
      "status",
      "deadline",
      "updated",
    ]),
    credentials: await read("credentials", { learnerUserId }, [
      "displayTitle",
      "status",
      "issuedAt",
      "updatedAt",
    ]),
    memberships: await read("organization_memberships", { userId }, [
      "organizationId",
      "roles",
      "status",
      "joinedAt",
      "removedAt",
    ]),
    consent: await read("learner_consent_records", { userId }, [
      "purposeId",
      "dataCategoryId",
      "decision",
      "noticeVersion",
      "recordedAt",
    ]),
    entitlements: await read("entitlement_grants", { subjectUserId: userId }, [
      "startsAt",
      "endsAt",
      "revokedAt",
      "source.kind",
    ]),
    privacy: await read("vc_privacy_requests", { userId }, [
      "kind",
      "status",
      "createdAt",
    ]),
  };
}

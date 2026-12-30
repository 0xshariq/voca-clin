import "server-only";
import { type Db, ObjectId } from "mongodb";
import { activitySchemaVersion } from "@/shared/contracts/learning/activity-content";
import {
  AuditRecordMongoRepository,
  appendAuditRecord,
  Sha256AuditIntegrityVerifier,
} from "../../modules/audit-oversight";
import { createContentRecord } from "../../modules/governance";
import { ContentRegistryMongoRepository } from "../../modules/governance/infrastructure/persistence/mongodb";
import {
  createLearningActivity,
  LearningActivityMongoRepository,
} from "../../modules/learning";

export async function createReadingDraft(
  db: Db,
  input: {
    title: string;
    text: string;
    structured?: boolean;
    actorId: string;
    reason: string;
    reviewDomain:
      | "general-english"
      | "healthcare-english"
      | "nursing"
      | "medicine";
  },
) {
  const id = new ObjectId().toHexString();
  const version = { module: "learning", contentId: id, versionId: "1" };
  const draft = input.structured ? JSON.parse(input.text) : null;
  const activity = input.structured
    ? createLearningActivity({
        content: {
          ...draft.content,
          id,
          title: input.title.trim(),
          version: 1,
          schemaVersion: activitySchemaVersion,
        },
        evaluation:
          draft.evaluation == null
            ? undefined
            : {
                ...draft.evaluation,
                activityId: id,
                activityVersion: 1,
                schemaVersion: activitySchemaVersion,
              },
      })
    : createLearningActivity({
        content: {
          schemaVersion: activitySchemaVersion,
          id,
          version: 1,
          title: input.title.trim(),
          type: "reading",
          skills: ["reading"],
          payload: { blocks: [{ type: "paragraph", text: input.text.trim() }] },
        },
      });
  if (
    ["video", "listening"].includes(activity.content.type) ||
    ("referenceAudio" in activity.content.payload &&
      activity.content.payload.referenceAudio) ||
    ("mediaReferences" in activity.content.payload &&
      activity.content.payload.mediaReferences?.length)
  )
    throw new Error("Only text-based activities are supported.");
  const record = createContentRecord({
    id,
    contentType: activity.content.type === "reading" ? "reading" : "activity",
    reviewDomain: input.reviewDomain,
    owner: { type: "platform", id: "voca-clin" },
    currentVersion: version,
    createdByUserId: input.actorId,
    createdAt: new Date(),
  });
  const session = db.client.startSession();
  try {
    await session.withTransaction(async () => {
      await new LearningActivityMongoRepository(db, session).registerVersion({
        activity,
        publishedVersionId: version.versionId,
      });
      await new ContentRegistryMongoRepository(db, session).create(record);
      await appendAuditRecord(
        {
          actorId: input.actorId,
          actorKind: "user",
          action: "governance.content.register",
          resourceType: "content",
          resourceId: id,
          outcome: "success",
          reason: input.reason,
        },
        {
          repository: new AuditRecordMongoRepository(
            db,
            new Sha256AuditIntegrityVerifier(),
            session,
          ),
        },
      );
    });
  } finally {
    await session.endSession();
  }
  return record;
}

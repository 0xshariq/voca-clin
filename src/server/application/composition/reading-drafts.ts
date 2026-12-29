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
  const activity = createLearningActivity({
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
  const record = createContentRecord({
    id,
    contentType: "reading",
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

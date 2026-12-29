import type { ClientSession } from "mongodb";
import "server-only";
import {
  type DiscoveryProjection,
  MongoSearchProvider,
} from "../../infrastructure/integrations/search/full-text-search-provider";
import { getDatabase } from "../../infrastructure/persistence/mongodb";
import { examStore } from "../../modules/examinations";
import {
  hasRecordedContentRights,
  isContentVersionPublished,
} from "../../modules/governance";
import { LearningActivityMongoRepository } from "../../modules/learning";
import { ApprovalMongoRepository } from "../../modules/platform-operations";
import { getGovernanceRuntime } from "./governance";
import { getLearningDeliveryRuntime } from "./learning-delivery";

export async function discoveryTitle(
  kind: string,
  resourceId: string,
  version: string,
) {
  const database = await getDatabase();
  if (kind === "curriculum") {
    const runtime = await getLearningDeliveryRuntime();
    const curriculum = await runtime.getDeliverableCurriculum({
      curriculumId: resourceId,
      curriculumVersion: Number(version),
    });
    return curriculum && String(curriculum.version) === version
      ? curriculum.name
      : null;
  }
  if (kind !== "learning" && kind !== "examinations") return null;
  const governance = await getGovernanceRuntime(database);
  const reference = { module: kind, contentId: resourceId, versionId: version };
  const record = await governance.content.findById(resourceId);
  if (
    record?.owner.type !== "platform" ||
    record.status !== "published" ||
    record.currentVersion?.module !== kind ||
    record.currentVersion.versionId !== version ||
    !(await isContentVersionPublished(reference, governance)) ||
    !hasRecordedContentRights(
      await governance.rights.listForContentVersion(resourceId, reference),
      reference,
    )
  )
    return null;
  if (kind === "learning") {
    const activity = await new LearningActivityMongoRepository(
      database,
    ).findByPublishedVersion({
      activityId: resourceId,
      publishedVersionId: version,
    });
    return activity?.activity.content.title ?? null;
  }
  const store = examStore(database);
  const exam = await store.get(resourceId);
  if (
    exam?.owner.kind !== "platform" ||
    exam.retired ||
    exam.active !== version
  )
    return null;
  const published = await store.version(resourceId, version);
  return published?.owner.kind === "platform" &&
    published.definition.visibility === "eligible_platform"
    ? published.definition.title
    : null;
}

export async function searchPublicDiscovery(
  query: string,
  page: number,
  learner = false,
) {
  const database = await getDatabase();
  const approvals = new ApprovalMongoRepository(database);
  if (!Number.isInteger(page) || page < 1 || page > 50)
    throw new RangeError("Invalid page.");
  const provider = new MongoSearchProvider(database);
  const items: {
    kind: DiscoveryProjection["kind"];
    title: string;
    key: string;
  }[] = [];
  let eligible = 0;
  for (let offset = 0; offset < 1000; offset += 50) {
    const candidates = await provider.search(query, offset, learner);
    for (const candidate of candidates) {
      const { kind, resourceId, version, approvalId } = candidate;
      if (candidate.audience === "learner" && !learner) continue;
      const approval = await approvals.latestDiscovery(
        kind,
        resourceId,
        version,
      );
      if (
        approval?.id !== approvalId ||
        approval.payload.discoverable !== true ||
        approval.scope !== (candidate.audience ?? "public")
      )
        continue;
      const title = await discoveryTitle(kind, resourceId, version);
      if (!title || title !== candidate.title) continue;
      if (++eligible <= (page - 1) * 20) continue;
      if (items.length === 20) return { items, next: true };
      items.push({ kind, title, key: approvalId });
      if (page === 50 && items.length === 20) return { items, next: false };
    }
    if (candidates.length < 50) return { items, next: false };
  }
  throw new Error("Discovery scan limit reached.");
}

export async function indexDiscovery(
  projection: DiscoveryProjection,
  session?: ClientSession,
) {
  const database = await getDatabase();
  await database
    .collection<DiscoveryProjection>("public_discovery")
    .updateOne(
      { approvalId: projection.approvalId },
      { $setOnInsert: projection },
      { upsert: true, session },
    );
}

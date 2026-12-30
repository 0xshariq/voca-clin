import "server-only";
import { ObjectId } from "mongodb";
import { getDatabase } from "../../infrastructure/persistence/mongodb";
import {
  type Curriculum,
  type CurriculumUnitOfWork,
  createCurriculum,
  createCurriculumNode,
  updateCurriculumStructure,
} from "../../modules/curriculum";
import {
  createContentRecord,
  hasRecordedContentRights,
  isContentVersionPublished,
  reviseContentVersion,
} from "../../modules/governance";
import { LearningActivityMongoRepository } from "../../modules/learning";
import { getCurriculumRuntime } from "./curriculum";
import { getGovernanceRuntime } from "./governance";
export async function publishedActivityTitle(reference: {
  module: string;
  contentId: string;
  versionId: string;
}) {
  if (reference.module !== "learning") return null;
  const governance = await getGovernanceRuntime();
  const record = await governance.content.findById(reference.contentId);
  if (
    record?.owner.type !== "platform" ||
    !(await isContentVersionPublished(reference, governance)) ||
    !hasRecordedContentRights(
      await governance.rights.listForContentVersion(record.id, reference),
      reference,
    )
  )
    return null;
  const version = await new LearningActivityMongoRepository(
    await getDatabase(),
  ).findByPublishedVersion({
    activityId: record.id,
    publishedVersionId: reference.versionId,
  });
  return version?.activity.content.title ?? null;
}

export async function saveCurriculumDraft(input: {
  actorId: string;
  reviewDomain:
    | "general-english"
    | "healthcare-english"
    | "nursing"
    | "medicine";
  name: string;
  reason: string;
  id?: string;
  expectedVersion?: number;
  node?: {
    label: string;
    activityId?: string;
    versionId?: string;
    id?: string;
    parentId?: string | null;
    prerequisiteNodeIds?: string[];
    position?: number;
    remove?: boolean;
  };
}) {
  const runtime = await getCurriculumRuntime();
  const dependencies = {
    accessPolicy: { authorize: async () => ({ userId: input.actorId }) },
    referenceData: runtime.referenceData,
    publishedContent: {
      isPublished: async (reference: {
        module: string;
        contentId: string;
        versionId: string;
      }) => Boolean(await publishedActivityTitle(reference)),
    },
  };
  return runtime.unitOfWork.transact(async (repos) => {
    const transaction: CurriculumUnitOfWork = {
      transact: (work) => work(repos),
    };
    const deps = { ...dependencies, unitOfWork: transaction };
    let draft: Curriculum;
    if (!input.id) {
      draft = await createCurriculum(
        {
          id: new ObjectId().toHexString(),
          name: input.name,
          reason: input.reason,
        },
        deps,
      );
      await repos.governanceContent.create(
        createContentRecord({
          id: draft.id,
          owner: { type: "platform", id: "voca-clin" },
          contentType: "curriculum",
          reviewDomain: input.reviewDomain,
          currentVersion: {
            module: "curriculum",
            contentId: draft.id,
            versionId: "1",
          },
          createdByUserId: input.actorId,
          createdAt: draft.createdAt,
        }),
      );
    } else {
      const current = await repos.curricula.findById({ id: input.id });
      const record = await repos.governanceContent.findById(input.id);
      if (
        !current ||
        !record ||
        record.owner.type !== "platform" ||
        record.status !== "draft" ||
        record.currentVersion?.module !== "curriculum" ||
        record.currentVersion.contentId !== input.id ||
        record.currentVersion.versionId !== String(current.version) ||
        current.version !== input.expectedVersion
      )
        throw new Error("Draft changed");
      const nodes = [...current.nodes].sort(
        (a, b) => a.sortOrder - b.sortOrder,
      );
      const edit = input.node;
      if (edit) {
        const index = nodes.findIndex((node) => node.id === edit.id);
        if (edit.id && index < 0) throw new Error("Section unavailable");
        const previous = index >= 0 ? nodes.splice(index, 1)[0] : undefined;
        if (edit.remove && !previous) throw new Error("Section required");
        if (!edit.remove) {
          const position = edit.position ?? (previous ? index : nodes.length);
          if (position < 0 || position > nodes.length)
            throw new Error("Invalid position");
          const content =
            edit.activityId && edit.versionId
              ? [
                  {
                    module: "learning",
                    contentId: edit.activityId,
                    versionId: edit.versionId,
                  },
                ]
              : (previous?.content ?? []);
          nodes.splice(
            position,
            0,
            createCurriculumNode({
              id: previous?.id ?? new ObjectId().toHexString(),
              label: edit.label,
              parentId: edit.parentId ?? null,
              prerequisiteNodeIds: edit.prerequisiteNodeIds,
              sortOrder: position,
              content,
            }),
          );
        }
      }
      draft = await updateCurriculumStructure(
        {
          id: input.id,
          expectedVersion: current.version,
          name: input.name,
          nodes: nodes.map((node, sortOrder) => ({ ...node, sortOrder })),
          reason: input.reason,
        },
        deps,
      );
      const next = reviseContentVersion(
        record,
        {
          module: "curriculum",
          contentId: input.id,
          versionId: String(draft.version),
        },
        draft.updatedAt,
      );
      if (
        !(await repos.governanceContent.updateCurrentVersion({
          id: record.id,
          expectedStatus: record.status,
          expectedVersion: record.currentVersion,
          version: next.currentVersion,
          updatedAt: next.updatedAt,
        }))
      )
        throw new Error("Draft changed");
    }
    return draft;
  });
}

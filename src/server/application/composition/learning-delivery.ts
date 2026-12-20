import "server-only";

import { createHash } from "node:crypto";
import { getCurriculumRuntime } from "@/server/application/composition/curriculum";
import { getGovernanceRuntime } from "@/server/application/composition/governance";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { resolveEntitlement } from "@/server/modules/commercial/domain/entitlement-grant/entitlement-grant";
import { EntitlementGrantMongoRepository } from "@/server/modules/commercial/infrastructure/persistence/mongodb/entitlement-grant-mongo-repository";
import {
  getPublishedCurriculumVersion,
  listPublishedCurricula,
} from "@/server/modules/curriculum";
import type { Curriculum } from "@/server/modules/curriculum/domain/curriculum/curriculum";
import type { PublishedContentReference } from "@/server/modules/curriculum/domain/curriculum/published-content-reference";
import { isContentVersionPublished } from "@/server/modules/governance";
import type { LearningPathCandidate } from "@/server/modules/learning";
import {
  ActivityAttemptMongoRepository,
  completeActivityAttempt,
  enrolInLearningResource,
  getLearningContent,
  LearningActivityMongoRepository,
  LearningEnrolmentMongoRepository,
  listLearningEvidenceSources,
  resumeActivityAttempt,
  saveActivityResponse,
  startActivityAttempt,
  withdrawLearningEnrolment,
} from "@/server/modules/learning";
import type { LearningActivityVersion } from "@/server/modules/learning/ports/learning-activity-repository";

const LEARNING_CONTENT_MODULE = "learning";
const PRACTICE_ACTIVITY_LIST_LIMIT = 48;
const PRACTICE_ACTIVITY_SCAN_LIMIT = 48;

export async function getLearningDeliveryRuntime() {
  const [database, curriculumRuntime, governanceRuntime] = await Promise.all([
    getDatabase(),
    getCurriculumRuntime(),
    getGovernanceRuntime(),
  ]);
  const entitlements = new EntitlementGrantMongoRepository(database);
  const enrolments = new LearningEnrolmentMongoRepository(database);
  const attempts = new ActivityAttemptMongoRepository(database);
  const activityRepository = new LearningActivityMongoRepository(database);

  const hasPersonalLearningAccess = async (learnerUserId: string) => {
    const at = new Date();
    const grants = await entitlements.findCurrentForUser({
      userId: learnerUserId,
      at,
    });
    const decision = resolveEntitlement({
      userId: learnerUserId,
      capability: "learn",
      at,
      grants,
    });
    return decision.grants.some(
      (grant) =>
        grant.source.kind === "personal" &&
        grant.source.userId === learnerUserId,
    );
  };

  const isPublishedReference = async (reference: PublishedContentReference) => {
    return isContentVersionPublished(reference, governanceRuntime);
  };

  const isDeliverableCurriculum = async (curriculum: Curriculum) => {
    const references = curriculum.nodes.flatMap((node) => node.content);
    if (
      curriculum.status !== "published" ||
      references.length === 0 ||
      references.some(
        (reference) => reference.module !== LEARNING_CONTENT_MODULE,
      )
    ) {
      return false;
    }
    const referenceStatuses = await Promise.all(
      references.map(async (reference) => {
        const [published, activity] = await Promise.all([
          isPublishedReference(reference),
          activityRepository.findByPublishedVersion({
            activityId: reference.contentId,
            publishedVersionId: reference.versionId,
          }),
        ]);
        return (
          published && activity?.activity.content.id === reference.contentId
        );
      }),
    );
    return (
      referenceStatuses.length === references.length &&
      referenceStatuses.every(Boolean)
    );
  };

  const getDeliverableCurriculum = async (input: {
    curriculumId: string;
    curriculumVersion: number;
  }) => {
    const curriculum = await getPublishedCurriculumVersion(
      { id: input.curriculumId, version: input.curriculumVersion },
      { repository: curriculumRuntime.curricula },
    );
    return curriculum && (await isDeliverableCurriculum(curriculum))
      ? curriculum
      : null;
  };

  const curriculaReader = {
    async isPublishedVersion(input: { curriculumId: string; version: number }) {
      return (
        (await getDeliverableCurriculum({
          curriculumId: input.curriculumId,
          curriculumVersion: input.version,
        })) !== null
      );
    },
  };

  const authorizedActivities = {
    async getForLearner(input: {
      learnerUserId: string;
      activityId: string;
      publishedVersionId: string;
      learningEnrolmentId: string | null;
      organizationAssignmentId: string | null;
    }): Promise<LearningActivityVersion | null> {
      if (
        input.organizationAssignmentId !== null ||
        !(await hasPersonalLearningAccess(input.learnerUserId))
      ) {
        return null;
      }

      if (input.learningEnrolmentId !== null) {
        const enrolment = await enrolments.findByIdForLearner({
          enrolmentId: input.learningEnrolmentId,
          learnerUserId: input.learnerUserId,
        });
        if (
          !enrolment ||
          enrolment.status !== "active" ||
          enrolment.context.kind !== "personal"
        ) {
          return null;
        }
        const curriculum = await getDeliverableCurriculum({
          curriculumId: enrolment.curriculumId,
          curriculumVersion: enrolment.curriculumVersion,
        });
        if (
          !curriculum ||
          !curriculum.nodes.some((node) =>
            node.content.some(
              (reference) =>
                reference.module === LEARNING_CONTENT_MODULE &&
                reference.contentId === input.activityId &&
                reference.versionId === input.publishedVersionId,
            ),
          )
        ) {
          return null;
        }
      }

      if (
        !(await isPublishedReference({
          module: LEARNING_CONTENT_MODULE,
          contentId: input.activityId,
          versionId: input.publishedVersionId,
        }))
      ) {
        return null;
      }

      const version = await activityRepository.findByPublishedVersion({
        activityId: input.activityId,
        publishedVersionId: input.publishedVersionId,
      });
      return version?.activity.content.id === input.activityId ? version : null;
    },
  };

  return {
    activityAttempts: attempts,
    enrolments,
    entitlements,
    hasPersonalLearningAccess,
    async listPublishedCurriculaForLearner(learnerUserId: string) {
      if (!(await hasPersonalLearningAccess(learnerUserId))) return [];
      const publishedCurricula = await listPublishedCurricula({
        repository: curriculumRuntime.curricula,
      });
      const activeEnrolments =
        await enrolments.listActiveForLearner(learnerUserId);
      const [latestVersions, enrolledVersions] = await Promise.all([
        Promise.all(
          publishedCurricula.map(async (curriculum) =>
            (await isDeliverableCurriculum(curriculum)) ? curriculum : null,
          ),
        ),
        Promise.all(
          activeEnrolments
            .filter((enrolment) => enrolment.context.kind === "personal")
            .map((enrolment) =>
              getDeliverableCurriculum({
                curriculumId: enrolment.curriculumId,
                curriculumVersion: enrolment.curriculumVersion,
              }),
            ),
        ),
      ]);
      const byVersion = new Map<string, Curriculum>();
      for (const curriculum of [...latestVersions, ...enrolledVersions]) {
        if (curriculum) {
          byVersion.set(`${curriculum.id}:${curriculum.version}`, curriculum);
        }
      }
      return [...byVersion.values()].sort(
        (first, second) =>
          first.id.localeCompare(second.id) || first.version - second.version,
      );
    },
    async getPublishedCurriculumForLearner(
      learnerUserId: string,
      input: { curriculumId: string; curriculumVersion: number },
    ) {
      if (!(await hasPersonalLearningAccess(learnerUserId))) return null;
      return getDeliverableCurriculum(input);
    },
    async listPublishedActivitiesForLearner(
      learnerUserId: string,
      afterActivityId?: string,
    ) {
      if (!(await hasPersonalLearningAccess(learnerUserId))) {
        return { activities: [], nextCursor: null };
      }

      const eligible: LearningActivityVersion[] = [];
      let scanCursor = afterActivityId;
      while (eligible.length <= PRACTICE_ACTIVITY_LIST_LIMIT) {
        const activityIds = await activityRepository.listActivityIds({
          afterActivityId: scanCursor,
          limit: PRACTICE_ACTIVITY_SCAN_LIMIT,
        });
        if (activityIds.length === 0) break;
        scanCursor = activityIds[activityIds.length - 1];
        const currentVersions = await Promise.all(
          activityIds.map(async (activityId) => {
            const record = await governanceRuntime.content.findById(activityId);
            const reference = record?.currentVersion;
            if (
              !reference ||
              reference.module !== LEARNING_CONTENT_MODULE ||
              record.status !== "published"
            ) {
              return null;
            }
            if (
              !(await isPublishedReference({
                module: LEARNING_CONTENT_MODULE,
                contentId: activityId,
                versionId: reference.versionId,
              }))
            ) {
              return null;
            }
            return activityRepository.findByPublishedVersion({
              activityId,
              publishedVersionId: reference.versionId,
            });
          }),
        );
        eligible.push(
          ...currentVersions.filter(
            (version): version is LearningActivityVersion => version !== null,
          ),
        );
      }
      const hasMore = eligible.length > PRACTICE_ACTIVITY_LIST_LIMIT;
      const activities = eligible.slice(0, PRACTICE_ACTIVITY_LIST_LIMIT);
      return {
        activities,
        nextCursor: hasMore
          ? (activities[activities.length - 1]?.activity.content.id ?? null)
          : null,
      };
    },
    async listEvidenceSources(input: {
      learnerUserId: string;
      afterSourceId: string | null;
      limit: number;
    }) {
      return listLearningEvidenceSources(
        {
          learnerUserId: input.learnerUserId,
          afterAttemptId: input.afterSourceId,
          limit: input.limit,
        },
        { attempts, activities: activityRepository },
      );
    },
    async listActivePersonalEnrolments(learnerUserId: string) {
      const active = await enrolments.listActiveForLearner(learnerUserId);
      const personal = active.filter(
        (enrolment) => enrolment.context.kind === "personal",
      );
      return Promise.all(
        personal.map(async (enrolment) => {
          const curriculum = await getDeliverableCurriculum({
            curriculumId: enrolment.curriculumId,
            curriculumVersion: enrolment.curriculumVersion,
          });
          return curriculum
            ? {
                id: enrolment.id,
                curriculumId: curriculum.id,
                curriculumVersion: curriculum.version,
                curriculumName: curriculum.name,
              }
            : null;
        }),
      ).then((items) => items.filter((item) => item !== null));
    },
    async listPathCandidates(input: {
      learnerUserId: string;
      enrolmentIds: readonly string[];
    }): Promise<readonly LearningPathCandidate[]> {
      if (
        input.enrolmentIds.length === 0 ||
        !(await hasPersonalLearningAccess(input.learnerUserId))
      ) {
        return [];
      }
      const selectedEnrolments = await Promise.all(
        [...new Set(input.enrolmentIds)].map(async (enrolmentId) => {
          const enrolment = await enrolments.findByIdForLearner({
            enrolmentId,
            learnerUserId: input.learnerUserId,
          });
          if (
            !enrolment ||
            enrolment.status !== "active" ||
            enrolment.context.kind !== "personal"
          ) {
            return null;
          }
          const curriculum = await getDeliverableCurriculum({
            curriculumId: enrolment.curriculumId,
            curriculumVersion: enrolment.curriculumVersion,
          });
          return curriculum ? { enrolment, curriculum } : null;
        }),
      );
      const contexts = selectedEnrolments
        .filter((context) => context !== null)
        .sort(
          (first, second) =>
            first.curriculum.id.localeCompare(second.curriculum.id) ||
            first.curriculum.version - second.curriculum.version ||
            first.enrolment.id.localeCompare(second.enrolment.id),
        );
      const candidates: LearningPathCandidate[] = [];
      let curriculumOrder = 0;
      for (const { enrolment, curriculum } of contexts) {
        const nodes = [...curriculum.nodes].sort(
          (first, second) =>
            first.sortOrder - second.sortOrder ||
            first.id.localeCompare(second.id),
        );
        const candidateIdsByNode = new Map<string, string[]>();
        const nodeCandidates: Array<{
          nodeId: string;
          candidate: LearningPathCandidate;
        }> = [];
        for (const node of nodes) {
          for (const reference of node.content) {
            if (reference.module !== LEARNING_CONTENT_MODULE) continue;
            const exact = await authorizedActivities.getForLearner({
              learnerUserId: input.learnerUserId,
              activityId: reference.contentId,
              publishedVersionId: reference.versionId,
              learningEnrolmentId: enrolment.id,
              organizationAssignmentId: null,
            });
            if (!exact) continue;
            const content = exact.activity.content;
            const candidateSourceId = [
              enrolment.id,
              curriculum.id,
              curriculum.version,
              node.id,
              content.id,
              exact.publishedVersionId,
            ].join("\u0000");
            const candidateId = `path_${createHash("sha256")
              .update(candidateSourceId)
              .digest("hex")}`;
            const latestAttempt = await attempts.findLatestForActivity({
              learnerUserId: input.learnerUserId,
              activityId: content.id,
              activityVersion: content.version,
              publishedVersionId: exact.publishedVersionId,
              learningEnrolmentId: enrolment.id,
              organizationAssignmentId: null,
            });
            const candidate: LearningPathCandidate = {
              id: candidateId,
              activityId: content.id,
              publishedVersionId: exact.publishedVersionId,
              title: content.title,
              curriculumId: curriculum.id,
              curriculumVersion: curriculum.version,
              nodeId: node.id,
              curriculumOrder,
              prerequisites: [],
              completed: latestAttempt?.status === "completed",
              eligible:
                content.type !== "listening" &&
                content.type !== "video" &&
                content.type !== "speaking_practice",
            };
            const nodeIds = candidateIdsByNode.get(node.id) ?? [];
            nodeIds.push(candidateId);
            candidateIdsByNode.set(node.id, nodeIds);
            nodeCandidates.push({ nodeId: node.id, candidate });
            curriculumOrder += 1;
          }
        }
        for (const { nodeId, candidate } of nodeCandidates) {
          const node = nodes.find((item) => item.id === nodeId);
          const prerequisites =
            node?.prerequisiteNodeIds.flatMap(
              (prerequisiteNodeId) =>
                candidateIdsByNode.get(prerequisiteNodeId) ?? [
                  `unavailable-prerequisite:${prerequisiteNodeId}`,
                ],
            ) ?? [];
          candidates.push({ ...candidate, prerequisites });
        }
      }
      return candidates;
    },
    async enrol(input: {
      learnerUserId: string;
      curriculumId: string;
      curriculumVersion: number;
    }) {
      return enrolInLearningResource(
        {
          ...input,
          context: { kind: "personal" },
        },
        {
          curricula: curriculaReader,
          entitlements,
          enrolments,
        },
      );
    },
    async withdraw(input: { enrolmentId: string; learnerUserId: string }) {
      return withdrawLearningEnrolment(input, { enrolments });
    },
    async getActivity(input: {
      learnerUserId: string;
      activityId: string;
      publishedVersionId: string;
      learningEnrolmentId?: string | null;
    }) {
      return getLearningContent(input, { activities: authorizedActivities });
    },
    async startAttempt(input: {
      learnerUserId: string;
      activityId: string;
      publishedVersionId: string;
      learningEnrolmentId?: string | null;
      idempotencyKey: string;
    }) {
      return startActivityAttempt(input, {
        activities: authorizedActivities,
        attempts,
      });
    },
    async resumeAttempt(input: { learnerUserId: string; attemptId: string }) {
      return resumeActivityAttempt(input, {
        activities: authorizedActivities,
        attempts,
      });
    },
    async saveResponse(input: {
      learnerUserId: string;
      attemptId: string;
      expectedRevision: number;
      response: unknown;
    }) {
      return saveActivityResponse(input, {
        activities: authorizedActivities,
        attempts,
      });
    },
    async completeAttempt(input: {
      learnerUserId: string;
      attemptId: string;
      expectedRevision: number;
    }) {
      return completeActivityAttempt(input, {
        activities: authorizedActivities,
        attempts,
      });
    },
  } as const;
}

export type LearningDeliveryRuntime = Awaited<
  ReturnType<typeof getLearningDeliveryRuntime>
>;

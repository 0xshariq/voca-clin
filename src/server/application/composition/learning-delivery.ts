import "server-only";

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
import {
  ActivityAttemptMongoRepository,
  completeActivityAttempt,
  enrolInLearningResource,
  getLearningContent,
  LearningActivityMongoRepository,
  LearningEnrolmentMongoRepository,
  resumeActivityAttempt,
  saveActivityResponse,
  startActivityAttempt,
  withdrawLearningEnrolment,
} from "@/server/modules/learning";
import type { LearningActivityVersion } from "@/server/modules/learning/ports/learning-activity-repository";

const LEARNING_CONTENT_MODULE = "learning";
const PRACTICE_ACTIVITY_LIST_LIMIT = 48;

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
    return (
      curriculum.status === "published" &&
      references.length > 0 &&
      references.every(
        (reference) => reference.module === LEARNING_CONTENT_MODULE,
      ) &&
      (await Promise.all(references.map(isPublishedReference))).every(Boolean)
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
      const deliverable = await Promise.all(
        publishedCurricula.map(async (curriculum) =>
          (await isDeliverableCurriculum(curriculum)) ? curriculum : null,
        ),
      );
      return deliverable.filter(
        (curriculum): curriculum is Curriculum => curriculum !== null,
      );
    },
    async getPublishedCurriculumForLearner(
      learnerUserId: string,
      input: { curriculumId: string; curriculumVersion: number },
    ) {
      if (!(await hasPersonalLearningAccess(learnerUserId))) return null;
      return getDeliverableCurriculum(input);
    },
    async listPublishedActivitiesForLearner(learnerUserId: string) {
      if (!(await hasPersonalLearningAccess(learnerUserId))) return [];
      const activityIds = await activityRepository.listActivityIds({
        limit: PRACTICE_ACTIVITY_LIST_LIMIT,
      });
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
      return currentVersions.filter(
        (version): version is LearningActivityVersion => version !== null,
      );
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

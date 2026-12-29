import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { getCurriculumRuntime } from "@/server/application/composition/curriculum";
import { getGovernanceRuntime } from "@/server/application/composition/governance";
import { logger } from "@/server/infrastructure/observability";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { resolveEntitlement } from "@/server/modules/commercial/domain/entitlement-grant/entitlement-grant";
import { EntitlementGrantMongoRepository } from "@/server/modules/commercial/infrastructure/persistence/mongodb/entitlement-grant-mongo-repository";
import type { CompletedCourseEvidence } from "@/server/modules/credentials";
import {
  getPublishedCurriculumVersion,
  listPublishedCurricula,
} from "@/server/modules/curriculum";
import type { Curriculum } from "@/server/modules/curriculum/domain/curriculum/curriculum";
import type { PublishedContentReference } from "@/server/modules/curriculum/domain/curriculum/published-content-reference";
import {
  hasRecordedContentRights,
  isContentVersionPublished,
} from "@/server/modules/governance";
import type {
  LearningEnrolment,
  LearningPathCandidate,
  LearningPathCandidates,
  RequiredLearningActivity,
} from "@/server/modules/learning";
import {
  ActivityAttemptMongoRepository,
  completeActivityAttempt,
  countCompletedRequiredActivities,
  enrolInLearningResource,
  evaluateLearningEnrolmentCompletion,
  getLearnerLearningSummary,
  getLearningContent,
  LearningActivityMongoRepository,
  LearningEnrolmentMongoRepository,
  listLearningEvidenceSources,
  provisionInstitutionalEnrolment,
  requiredActivityReferences,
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
    if (!(await isContentVersionPublished(reference, governanceRuntime)))
      return false;
    const rights = await governanceRuntime.rights.listForContentVersion(
      reference.contentId,
      reference,
    );
    return hasRecordedContentRights(rights, reference);
  };

  const resolveReference = async (reference: PublishedContentReference) => {
    const [published, activity] = await Promise.all([
      isPublishedReference(reference),
      activityRepository.findByPublishedVersion({
        activityId: reference.contentId,
        publishedVersionId: reference.versionId,
      }),
    ]);
    return published &&
      activity?.activity.content.id === reference.contentId &&
      activity.publishedVersionId === reference.versionId
      ? activity
      : null;
  };

  const isDeliverableCurriculum = async (
    curriculum: Curriculum,
    resolve = resolveReference,
  ) => {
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
    const version = {
      module: "curriculum",
      contentId: curriculum.id,
      versionId: String(curriculum.version),
    };
    return (
      (await isPublishedReference(version)) &&
      (await Promise.all(references.map(resolve))).every(Boolean)
    );
  };

  const getDeliverableCurriculum = async (
    input: {
      curriculumId: string;
      curriculumVersion: number;
    },
    resolve = resolveReference,
  ) => {
    const curriculum = await getPublishedCurriculumVersion(
      { id: input.curriculumId, version: input.curriculumVersion },
      { repository: curriculumRuntime.curricula },
    );
    return curriculum && (await isDeliverableCurriculum(curriculum, resolve))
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

  const resolveRequiredActivities = async (
    curriculum: Curriculum,
    requireDeliverable: boolean,
  ): Promise<readonly RequiredLearningActivity[] | null> => {
    const references = requiredActivityReferences(curriculum);
    const resolved = await Promise.all(
      references.map(async (reference) => {
        if (
          requireDeliverable &&
          !(await isPublishedReference({
            module: LEARNING_CONTENT_MODULE,
            contentId: reference.contentId,
            versionId: reference.versionId,
          }))
        ) {
          return null;
        }
        const activity = await activityRepository.findByPublishedVersion({
          activityId: reference.contentId,
          publishedVersionId: reference.versionId,
        });
        if (
          !activity ||
          activity.activity.content.id !== reference.contentId ||
          activity.publishedVersionId !== reference.versionId
        ) {
          return null;
        }
        return Object.freeze({
          activityId: activity.activity.content.id,
          activityVersion: activity.activity.content.version,
          publishedVersionId: activity.publishedVersionId,
        });
      }),
    );
    if (resolved.some((entry) => entry === null)) return null;
    return Object.freeze(resolved as RequiredLearningActivity[]);
  };

  const completionCurricula = {
    async getPublishedForCompletion(input: {
      curriculumId: string;
      curriculumVersion: number;
    }) {
      const curriculum = await getPublishedCurriculumVersion(
        { id: input.curriculumId, version: input.curriculumVersion },
        { repository: curriculumRuntime.curricula },
      );
      if (
        !curriculum ||
        curriculum.status !== "published" ||
        curriculum.nodes.some((node) =>
          node.content.some(
            (reference) => reference.module !== LEARNING_CONTENT_MODULE,
          ),
        )
      ) {
        return null;
      }
      const requiredActivities = await resolveRequiredActivities(
        curriculum,
        true,
      );
      if (!requiredActivities) return null;
      return {
        id: curriculum.id,
        version: curriculum.version,
        requiredActivities,
      };
    },
  };

  const evaluateEnrolmentCompletion = (input: {
    learnerUserId: string;
    learningEnrolmentId: string;
  }) =>
    evaluateLearningEnrolmentCompletion(input, {
      enrolments,
      curricula: completionCurricula,
      attempts,
    });

  const reconcileEnrolmentCompletion = async (input: {
    learnerUserId: string;
    learningEnrolmentId: string;
  }) => {
    try {
      return await evaluateEnrolmentCompletion(input);
    } catch {
      logger.error("learning.enrolment_completion_reconciliation_failed", {
        operation: "evaluate_enrolment_completion",
      });
      return null;
    }
  };

  const reconcileActivePersonalEnrolmentCompletions = async (
    learnerUserId: string,
  ): Promise<readonly string[]> => {
    const active = await enrolments.listActiveForLearner(learnerUserId);
    const personal = active.filter(
      (enrolment) => enrolment.context.kind === "personal",
    );
    const evaluations = await Promise.all(
      personal.map((enrolment) =>
        reconcileEnrolmentCompletion({
          learnerUserId,
          learningEnrolmentId: enrolment.id,
        }),
      ),
    );
    return evaluations
      .filter(
        (evaluation): evaluation is NonNullable<typeof evaluation> =>
          evaluation !== null,
      )
      .filter((evaluation) => evaluation.status === "completed")
      .map((evaluation) => evaluation.enrolmentId);
  };

  const buildCompletedEvidence = async (
    enrolment: LearningEnrolment,
  ): Promise<CompletedCourseEvidence | null> => {
    if (
      enrolment.context.kind !== "personal" ||
      enrolment.status !== "completed" ||
      !enrolment.completedAt
    ) {
      return null;
    }
    const curriculum = await curriculumRuntime.curricula.findById({
      id: enrolment.curriculumId,
      version: enrolment.curriculumVersion,
    });
    if (
      !curriculum ||
      curriculum.nodes.some((node) =>
        node.content.some(
          (reference) => reference.module !== LEARNING_CONTENT_MODULE,
        ),
      )
    ) {
      return null;
    }
    const requiredActivities = await resolveRequiredActivities(
      curriculum,
      false,
    );
    if (!requiredActivities || requiredActivities.length === 0) return null;
    const completed = await attempts.listCompletedForEnrolment({
      learnerUserId: enrolment.learnerUserId,
      learningEnrolmentId: enrolment.id,
    });
    const coveredActivityCount = countCompletedRequiredActivities(
      requiredActivities,
      completed,
    );
    if (coveredActivityCount < requiredActivities.length) return null;
    return Object.freeze({
      learnerUserId: enrolment.learnerUserId,
      enrolmentId: enrolment.id,
      curriculumId: curriculum.id,
      curriculumVersion: curriculum.version,
      curriculumTitle: curriculum.name,
      completedAt: enrolment.completedAt,
      requiredActivityCount: requiredActivities.length,
      coveredActivityCount,
    });
  };

  const resolveInstitutionalAccess = async (
    learnerUserId: string,
    enrolment: LearningEnrolment,
    at: Date,
  ): Promise<boolean> => {
    if (
      enrolment.context.kind !== "institutional" ||
      enrolment.context.assignmentId === null
    ) {
      return false;
    }
    const organizations = await (
      await import("./organizations")
    ).getOrganizationsRuntime();
    const resolved = await organizations.resolveAssignmentAccess({
      organizationId: enrolment.context.organizationId,
      assignmentId: enrolment.context.assignmentId,
      learnerUserId,
      at,
      startedBeforeDeadline: false,
    });
    if (resolved.access.allowed) return true;
    if (
      resolved.access.reason === "past_deadline" &&
      resolved.assignment?.dueAt
    ) {
      return attempts.hasAttemptStartedBefore({
        learnerUserId,
        learningEnrolmentId: enrolment.id,
        before: resolved.assignment.dueAt,
      });
    }
    return false;
  };

  const authorizedActivities = {
    async getForLearner(input: {
      learnerUserId: string;
      activityId: string;
      publishedVersionId: string;
      learningEnrolmentId: string | null;
      organizationAssignmentId: string | null;
    }): Promise<LearningActivityVersion | null> {
      const now = new Date();
      if (
        input.learningEnrolmentId === null &&
        input.organizationAssignmentId === null
      ) {
        // Personal practice activities outside an enrolment.
        if (!(await hasPersonalLearningAccess(input.learnerUserId))) {
          return null;
        }
      } else if (input.learningEnrolmentId === null) {
        // Institutional activity access always requires its enrolment context.
        return null;
      } else {
        const enrolment = await enrolments.findByIdForLearner({
          enrolmentId: input.learningEnrolmentId,
          learnerUserId: input.learnerUserId,
        });
        if (!enrolment || enrolment.status !== "active") return null;

        if (enrolment.context.kind === "institutional") {
          if (
            input.organizationAssignmentId !== null &&
            input.organizationAssignmentId !== enrolment.context.assignmentId
          ) {
            return null;
          }
          const assignmentId = enrolment.context.assignmentId;
          if (!assignmentId) return null;
          const organizations = await (
            await import("./organizations")
          ).getOrganizationsRuntime();
          const resolved = await organizations.resolveAssignmentAccess({
            organizationId: enrolment.context.organizationId,
            assignmentId,
            learnerUserId: input.learnerUserId,
            at: now,
            startedBeforeDeadline: false,
          });
          if (!resolved.access.allowed) {
            if (
              resolved.access.reason !== "past_deadline" ||
              !resolved.assignment?.dueAt
            ) {
              return null;
            }
            // A learner who legitimately started before the deadline may finish.
            const started = await attempts.hasAttemptStartedBefore({
              learnerUserId: input.learnerUserId,
              learningEnrolmentId: enrolment.id,
              before: resolved.assignment.dueAt,
            });
            if (!started) return null;
          }
        } else {
          if (
            input.organizationAssignmentId !== null ||
            !(await hasPersonalLearningAccess(input.learnerUserId))
          ) {
            return null;
          }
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
    getDeliverableCurriculum,
    activityAttempts: attempts,
    enrolments,
    entitlements,
    hasPersonalLearningAccess,
    async listPublishedCurriculaForLearner(learnerUserId: string) {
      const personalAccess = await hasPersonalLearningAccess(learnerUserId);
      const publishedCurricula = personalAccess
        ? await listPublishedCurricula({
            repository: curriculumRuntime.curricula,
          })
        : [];
      const activeEnrolments =
        await enrolments.listActiveForLearner(learnerUserId);
      const now = new Date();
      const institutionalAllowed = (
        await Promise.all(
          activeEnrolments
            .filter(
              (enrolment) =>
                enrolment.context.kind === "institutional" &&
                enrolment.context.assignmentId !== null,
            )
            .map(async (enrolment) => {
              const allowed = await resolveInstitutionalAccess(
                learnerUserId,
                enrolment,
                now,
              );
              return allowed ? enrolment : null;
            }),
        )
      ).filter(
        (enrolment): enrolment is LearningEnrolment => enrolment !== null,
      );
      const [latestVersions, enrolledVersions] = await Promise.all([
        Promise.all(
          publishedCurricula.map(async (curriculum) =>
            (await isDeliverableCurriculum(curriculum)) ? curriculum : null,
          ),
        ),
        Promise.all(
          [
            ...activeEnrolments.filter(
              (enrolment) => enrolment.context.kind === "personal",
            ),
            ...institutionalAllowed,
          ].map((enrolment) =>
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
      if (await hasPersonalLearningAccess(learnerUserId)) {
        const personal = await getDeliverableCurriculum(input);
        if (personal) return personal;
      }
      const active = await enrolments.listActiveForLearner(learnerUserId);
      const now = new Date();
      for (const enrolment of active) {
        if (
          enrolment.context.kind !== "institutional" ||
          enrolment.context.assignmentId === null ||
          enrolment.curriculumId !== input.curriculumId ||
          enrolment.curriculumVersion !== input.curriculumVersion
        ) {
          continue;
        }
        if (await resolveInstitutionalAccess(learnerUserId, enrolment, now)) {
          return getDeliverableCurriculum(input);
        }
      }
      return null;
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
    }): Promise<LearningPathCandidates> {
      if (
        input.enrolmentIds.length === 0 ||
        !(await hasPersonalLearningAccess(input.learnerUserId))
      ) {
        return {
          candidates: [],
          hasUnavailableLearning: input.enrolmentIds.length > 0,
        };
      }
      // Only share publication reads within this learner's path request.
      const activities = new Map<string, ReturnType<typeof resolveReference>>();
      const resolveOnce = (reference: PublishedContentReference) => {
        const key = JSON.stringify([reference.contentId, reference.versionId]);
        const existing = activities.get(key);
        if (existing) return existing;
        const pending = resolveReference(reference);
        activities.set(key, pending);
        return pending;
      };
      const curricula = new Map<
        string,
        ReturnType<typeof getDeliverableCurriculum>
      >();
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
          const { curriculumId, curriculumVersion } = enrolment;
          const key = JSON.stringify([curriculumId, curriculumVersion]);
          const pending =
            curricula.get(key) ??
            getDeliverableCurriculum(
              { curriculumId, curriculumVersion },
              resolveOnce,
            );
          curricula.set(key, pending);
          const curriculum = await pending;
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
          prerequisiteNodeIds: readonly string[];
          candidate: Omit<LearningPathCandidate, "completed" | "prerequisites">;
          completed: Promise<boolean>;
        }> = [];
        const completions = new Map<string, Promise<boolean>>();
        for (const node of nodes) {
          const seen = new Set<string>();
          for (const reference of node.content) {
            // Membership and publication were checked for every reference above.
            const exact = await resolveOnce(reference);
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
            if (seen.has(candidateId)) continue;
            seen.add(candidateId);
            const activityKey = JSON.stringify([
              content.id,
              exact.publishedVersionId,
            ]);
            const completed =
              completions.get(activityKey) ??
              attempts.hasCompletedActivity({
                learnerUserId: input.learnerUserId,
                activityId: content.id,
                activityVersion: content.version,
                publishedVersionId: exact.publishedVersionId,
                learningEnrolmentId: enrolment.id,
                organizationAssignmentId: null,
              });
            completions.set(activityKey, completed);
            const candidate = {
              id: candidateId,
              activityId: content.id,
              publishedVersionId: exact.publishedVersionId,
              title:
                content.title.trim().slice(0, 500).trimEnd() ||
                "Untitled activity",
              curriculumId: curriculum.id,
              curriculumVersion: curriculum.version,
              nodeId: node.id,
              curriculumOrder,
              eligible:
                content.type !== "listening" &&
                content.type !== "video" &&
                content.type !== "speaking_practice",
            };
            const nodeIds = candidateIdsByNode.get(node.id) ?? [];
            nodeIds.push(candidateId);
            candidateIdsByNode.set(node.id, nodeIds);
            nodeCandidates.push({
              prerequisiteNodeIds: node.prerequisiteNodeIds,
              candidate,
              completed,
            });
            curriculumOrder += 1;
          }
        }
        const resolved = await Promise.all(
          nodeCandidates.map(
            async ({ prerequisiteNodeIds, candidate, completed }) => ({
              ...candidate,
              completed: await completed,
              prerequisites: prerequisiteNodeIds.flatMap(
                (id) =>
                  candidateIdsByNode.get(id) ?? ["unavailable-prerequisite"],
              ),
            }),
          ),
        );
        candidates.push(...resolved);
      }
      return {
        candidates,
        hasUnavailableLearning: contexts.length !== selectedEnrolments.length,
      };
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
      organizationAssignmentId?: string | null;
    }) {
      return getLearningContent(input, { activities: authorizedActivities });
    },
    async startAttempt(input: {
      learnerUserId: string;
      activityId: string;
      publishedVersionId: string;
      learningEnrolmentId?: string | null;
      organizationAssignmentId?: string | null;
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
      const attempt = await completeActivityAttempt(input, {
        activities: authorizedActivities,
        attempts,
      });
      let completedEnrolmentId: string | null = null;
      if (attempt.status === "completed") {
        const stored = await attempts.findByIdForLearner({
          attemptId: input.attemptId,
          learnerUserId: input.learnerUserId,
        });
        if (stored?.status === "completed" && stored.learningEnrolmentId) {
          try {
            const evaluation = await evaluateEnrolmentCompletion({
              learnerUserId: input.learnerUserId,
              learningEnrolmentId: stored.learningEnrolmentId,
            });
            if (evaluation.status === "completed") {
              completedEnrolmentId = stored.learningEnrolmentId;
            }
          } catch {
            // The completed attempt is authoritative; completion is re-evaluated on the next completed activity.
          }
        }
      }
      return { attempt, completedEnrolmentId };
    },
    recoverCompletion: evaluateEnrolmentCompletion,
    reconcileActiveEnrolmentCompletions:
      reconcileActivePersonalEnrolmentCompletions,
    async getLearnerSummary(input: {
      learnerUserId: string;
      now?: Date;
      days?: number;
    }) {
      return getLearnerLearningSummary(
        {
          learnerUserId: input.learnerUserId,
          now: input.now,
          days: input.days,
        },
        { attempts, activities: activityRepository },
      );
    },
    async listCompletedCourseCompletionEvidence(learnerUserId: string) {
      await reconcileActivePersonalEnrolmentCompletions(learnerUserId);
      const completed = await enrolments.listCompletedForLearner(learnerUserId);
      const evidence = await Promise.all(
        completed.map((enrolment) => buildCompletedEvidence(enrolment)),
      );
      return Object.freeze(
        evidence
          .filter((item): item is CompletedCourseEvidence => item !== null)
          .sort(
            (first, second) =>
              first.completedAt.getTime() - second.completedAt.getTime() ||
              first.enrolmentId.localeCompare(second.enrolmentId),
          ),
      );
    },
    async findCompletedCourseCompletionEvidence(input: {
      learnerUserId: string;
      enrolmentId: string;
    }) {
      const enrolment = await enrolments.findByIdForLearner({
        enrolmentId: input.enrolmentId,
        learnerUserId: input.learnerUserId,
      });
      if (!enrolment) return null;
      if (
        enrolment.status === "active" &&
        enrolment.context.kind === "personal"
      ) {
        await reconcileEnrolmentCompletion({
          learnerUserId: input.learnerUserId,
          learningEnrolmentId: enrolment.id,
        });
        const refreshed = await enrolments.findByIdForLearner({
          enrolmentId: input.enrolmentId,
          learnerUserId: input.learnerUserId,
        });
        return refreshed ? buildCompletedEvidence(refreshed) : null;
      }
      return buildCompletedEvidence(enrolment);
    },
    async provisionInstitutionalEnrolment(input: {
      learnerUserId: string;
      curriculumId: string;
      curriculumVersion: number;
      organizationId: string;
      assignmentId: string;
      at: Date;
    }) {
      return provisionInstitutionalEnrolment(
        { ...input, id: randomBytes(12).toString("hex") },
        { curricula: curriculaReader, enrolments },
      );
    },
    async listAssignmentEnrolmentLearners(input: {
      organizationId: string;
      assignmentId: string;
    }) {
      const list = await enrolments.listInstitutionalForOrganization({
        organizationId: input.organizationId,
      });
      return Object.freeze([
        ...new Set(
          list
            .filter(
              (enrolment) =>
                enrolment.context.kind === "institutional" &&
                enrolment.context.assignmentId === input.assignmentId,
            )
            .map((enrolment) => enrolment.learnerUserId),
        ),
      ]);
    },
    async listLearnerEnrolments(learnerUserId: string) {
      return enrolments.listForLearner(learnerUserId);
    },
    async listEnrolmentsForCourse(input: {
      learnerUserId: string;
      curriculumId: string;
      curriculumVersion: number;
    }) {
      const matching = (
        await enrolments.listForLearner(input.learnerUserId)
      ).filter(
        (enrolment) =>
          enrolment.curriculumId === input.curriculumId &&
          enrolment.curriculumVersion === input.curriculumVersion,
      );
      const at = new Date();
      const organizations = await (
        await import("./organizations")
      ).getOrganizationsRuntime();
      return Promise.all(
        matching.map(async (enrolment) => {
          if (enrolment.context.kind === "personal") {
            return Object.freeze({
              enrolment,
              allowed:
                enrolment.status === "active" &&
                (await hasPersonalLearningAccess(input.learnerUserId)),
              institutional: false,
              organizationName: null,
              assignmentTitle: null,
              dueAt: null,
            });
          }
          const organizationId = enrolment.context.organizationId;
          const assignmentId = enrolment.context.assignmentId;
          const [organization, assignment, allowed] = await Promise.all([
            organizations.organizations.findByIdForTenant({ organizationId }),
            assignmentId
              ? organizations.assignments.findByIdForTenant({
                  organizationId,
                  assignmentId,
                })
              : Promise.resolve(null),
            enrolment.status === "active"
              ? resolveInstitutionalAccess(input.learnerUserId, enrolment, at)
              : Promise.resolve(false),
          ]);
          return Object.freeze({
            enrolment,
            allowed,
            institutional: true,
            organizationName: organization?.name ?? null,
            assignmentTitle: assignment?.title || null,
            dueAt: assignment?.dueAt ?? null,
          });
        }),
      );
    },
    async listOrganizationInstitutionalEnrolments(organizationId: string) {
      return enrolments.listInstitutionalForOrganization({ organizationId });
    },
    async describeEnrolmentProgress(input: {
      learnerUserId: string;
      enrolment: LearningEnrolment;
    }) {
      const curriculum = await curriculumRuntime.curricula.findById({
        id: input.enrolment.curriculumId,
        version: input.enrolment.curriculumVersion,
      });
      const required = curriculum
        ? await resolveRequiredActivities(curriculum, false)
        : null;
      const completed = await attempts.listCompletedForEnrolment({
        learnerUserId: input.learnerUserId,
        learningEnrolmentId: input.enrolment.id,
      });
      const authority =
        input.enrolment.context.kind === "institutional"
          ? input.enrolment.context.assignmentId
          : null;
      return Object.freeze({
        curriculumTitle: curriculum?.name ?? null,
        requiredCount: required?.length ?? 0,
        completedCount: required
          ? countCompletedRequiredActivities(required, completed, authority)
          : 0,
      });
    },
    async countInstitutionalEnrolments() {
      return enrolments.countInstitutional();
    },
    async resolveInstitutionalActivityAccess(input: {
      learnerUserId: string;
      learningEnrolmentId: string;
      at: Date;
    }) {
      const enrolment = await enrolments.findByIdForLearner({
        enrolmentId: input.learningEnrolmentId,
        learnerUserId: input.learnerUserId,
      });
      if (
        !enrolment ||
        enrolment.status !== "active" ||
        enrolment.context.kind !== "institutional" ||
        !enrolment.context.assignmentId
      ) {
        return Object.freeze({ allowed: false, reason: "not_enrolled" });
      }
      const organizations = await (
        await import("./organizations")
      ).getOrganizationsRuntime();
      const resolved = await organizations.resolveAssignmentAccess({
        organizationId: enrolment.context.organizationId,
        assignmentId: enrolment.context.assignmentId,
        learnerUserId: input.learnerUserId,
        at: input.at,
        startedBeforeDeadline: false,
      });
      if (resolved.access.allowed) {
        return Object.freeze({ allowed: true, reason: "allowed" });
      }
      if (
        resolved.access.reason === "past_deadline" &&
        resolved.assignment?.dueAt
      ) {
        const started = await attempts.hasAttemptStartedBefore({
          learnerUserId: input.learnerUserId,
          learningEnrolmentId: enrolment.id,
          before: resolved.assignment.dueAt,
        });
        if (started) {
          return Object.freeze({ allowed: true, reason: "allowed" });
        }
      }
      return Object.freeze({
        allowed: false,
        reason: resolved.access.reason,
      });
    },
  } as const;
}

export type LearningDeliveryRuntime = Awaited<
  ReturnType<typeof getLearningDeliveryRuntime>
>;

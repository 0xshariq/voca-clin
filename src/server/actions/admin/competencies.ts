"use server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { languageSkills } from "@/shared/contracts/learning/activity-content";
import { requireOperationalAudit } from "../../application/composition/audit-oversight";
import { publishedActivityTitle } from "../../application/composition/curriculum-authoring";
import { getPlatformOperationsRuntime } from "../../application/composition/platform-operations";
import { dispatchNotice } from "../../application/notifications/events";
import { academicDomains } from "../../modules/governance";
import { ReviewerQualificationMongoRepository } from "../../modules/governance/infrastructure/persistence/mongodb/reviewer-qualification-mongo-repository";
import { LearningActivityMongoRepository } from "../../modules/learning";
import {
  ApprovalMongoRepository,
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
  StaffMongoRepository,
} from "../../modules/platform-operations";
import {
  CompetencyMongoRepository,
  createCompetency,
  createEvidenceMapping,
  EvidenceMappingMongoRepository,
} from "../../modules/progress-competencies";
import { readFormString, runAdminAction } from "./action-helpers";
import { requireContentAuthor } from "./content-author";

const path = "/admin/content/competencies";
const text = z.string().trim().min(1).max(160);
const shared = { domain: z.enum(academicDomains), reviewerId: text };
const proposal = z.discriminatedUnion("kind", [
  z.object({
    ...shared,
    kind: z.literal("competency"),
    id: z.string().uuid(),
    code: text.regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/),
    name: text,
    outcome: text,
    skill: z.enum(languageSkills),
    parent: z
      .string()
      .regex(/^[a-f0-9-]{36}:\d+$/)
      .optional(),
  }),
  z.object({
    ...shared,
    kind: z.literal("mapping"),
    id: z.string().uuid(),
    revision: z.number().int().positive(),
    competencyId: z.string().uuid(),
    competencyVersion: z.number().int().positive(),
    activityId: text,
    versionId: text,
    historical: z.boolean().optional(),
  }),
]);
function target(payload: z.infer<typeof proposal>) {
  return {
    actionType: "competency_change" as const,
    targetType: payload.kind,
    targetId: payload.id,
    targetVersion: payload.kind === "mapping" ? String(payload.revision) : "1",
    scope: payload.domain,
    payload,
  };
}
export async function proposeCompetency(form: FormData) {
  await runAdminAction({
    returnTo: path,
    run: async () => {
      const actorId = await requireContentAuthor();
      const runtime = await getPlatformOperationsRuntime();
      const reason = z
        .string()
        .trim()
        .min(1)
        .max(1000)
        .parse(form.get("reason"));
      const sharedInput = {
        id: readFormString(form, "id") || randomUUID(),
        domain: form.get("domain"),
        reviewerId: form.get("reviewerId"),
      };
      const kind = readFormString(form, "kind");
      const [competencyId, competencyVersion] = readFormString(
        form,
        "competency",
      ).split(":");
      const [activityId, versionId] = readFormString(form, "activity").split(
        ":",
      );
      const payload = proposal.parse(
        kind === "competency"
          ? {
              ...sharedInput,
              kind,
              code: form.get("code"),
              name: form.get("name"),
              outcome: form.get("outcome"),
              skill: form.get("skill"),
              parent: readFormString(form, "parent") || undefined,
            }
          : {
              ...sharedInput,
              kind,
              revision: Number(form.get("revision") || 1),
              competencyId,
              competencyVersion: Number(competencyVersion),
              activityId,
              versionId,
              historical: form.get("historical") === "true",
            },
      );
      const id = await runtime.withAuditTransaction(async (session, audit) => {
        const staff = new StaffMongoRepository(runtime.database, session);
        const approvals = new ApprovalMongoRepository(
          runtime.database,
          session,
        );
        const request = await requestApproval(
          {
            ...target(payload),
            requesterUserId: actorId,
            reason,
            summary:
              payload.kind === "competency"
                ? `Create competency ${payload.name}`
                : `Map activity ${payload.activityId} to competency ${payload.competencyId}`,
          },
          { ...runtime.approvalDeps, staff, approvals },
        );
        await audit({
          actorId,
          actorKind: "user",
          action: "competency.change.requested",
          resourceType: "approval_request",
          resourceId: request.id,
          outcome: "success",
          reason,
        });
        return request.id;
      });
      await dispatchNotice("approval", id);
      return "Proposal sent to the Approval Center.";
    },
  });
}
export async function executeCompetency(form: FormData) {
  await runAdminAction({
    returnTo: path,
    run: async () => {
      const actorId = await requireContentAuthor();
      await requireOperationalAudit();
      const runtime = await getPlatformOperationsRuntime();
      await runtime.withAuditTransaction(async (session, audit) => {
        const db = runtime.database;
        const staff = new StaffMongoRepository(db, session);
        const approvals = new ApprovalMongoRepository(db, session);
        const deps = { ...runtime.approvalDeps, staff, approvals };
        const request = await approvals.findById(
          readFormString(form, "requestId"),
        );
        if (
          request?.actionType !== "competency_change" ||
          request.requesterUserId !== actorId ||
          !request.decidedByUserId
        )
          throw new Error("Approval unavailable.");
        const payload = proposal.parse(request.payload);
        const approved = await requireApprovedExecution(
          {
            ...target(payload),
            approvalRequestId: request.id,
            executorUserId: actorId,
          },
          deps,
        );
        const reviewer = await staff.findByUserId(request.decidedByUserId);
        if (!reviewer?.roles.includes("content_academic_administrator"))
          throw new Error("Qualified reviewer required.");
        const snapshot = await new ReviewerQualificationMongoRepository(
          db,
          session,
        ).verify(reviewer.id, payload.domain, new Date(), payload.reviewerId);
        const competencies = new CompetencyMongoRepository(db, session);
        if (payload.kind === "competency") {
          const [parentId, parentVersion] = payload.parent?.split(":") ?? [];
          if (parentId) {
            const parent = await competencies.findCurrent(parentId);
            if (
              !parent ||
              parent.lifecycle !== "active" ||
              parent.category !== payload.domain ||
              parent.version !== Number(parentVersion)
            )
              throw new Error("Parent unavailable");
          }
          await createCompetency(
            {
              id: payload.id,
              code: payload.code,
              name: payload.name,
              description: payload.outcome,
              learningOutcomes: [payload.outcome],
              parentCompetencyId: parentId ?? null,
              parentCompetencyVersion: parentId ? Number(parentVersion) : null,
              skills: [payload.skill],
              category: payload.domain,
              domain: "language_communication",
              lifecycle: "active",
              approvalReference: approved.id,
            },
            { competencies },
          );
        } else {
          const mappings = new EvidenceMappingMongoRepository(db, session);
          const previous = await mappings.latest(payload.id);
          const competency = await competencies.findCurrent(
            payload.competencyId,
          );
          const reference = {
            module: "learning",
            contentId: payload.activityId,
            versionId: payload.versionId,
          };
          if (
            !competency ||
            competency.category !== payload.domain ||
            competency.version !== payload.competencyVersion ||
            (previous?.revision ?? 0) + 1 !== payload.revision ||
            (previous &&
              (previous.sourceActivityId !== payload.activityId ||
                previous.sourcePublishedVersionId !== payload.versionId)) ||
            !(await publishedActivityTitle(reference))
          )
            throw new Error("Mapping reference changed.");
          const activity = await new LearningActivityMongoRepository(
            db,
            session,
          ).findByPublishedVersion({
            activityId: payload.activityId,
            publishedVersionId: payload.versionId,
          });
          const skill = competency.skills[0];
          if (
            !activity ||
            !skill ||
            !activity.activity.content.skills.includes(skill)
          )
            throw new Error("Incompatible activity.");
          if (payload.historical && previous)
            throw new Error("Historical scope requires a new mapping");
          if (payload.historical)
            await db
              .collection<{ _id: string } & Record<string, unknown>>(
                "vc_evidence_backfills",
              )
              .insertOne(
                {
                  _id: approved.id,
                  mappingId: payload.id,
                  revision: payload.revision,
                  activityId: payload.activityId,
                  versionId: payload.versionId,
                  approvedAt: new Date(),
                  state: "pending",
                  reason: approved.reason,
                },
                { session },
              );
          await createEvidenceMapping(
            {
              id: payload.id,
              revision: payload.revision,
              sourceModule: "learning",
              sourceType: "activity_attempt",
              sourceActivityId: payload.activityId,
              sourcePublishedVersionId: payload.versionId,
              sourceActivityVersion: activity.activity.content.version,
              activityType: activity.activity.content.type,
              itemId: null,
              skill,
              competencyId: competency.id,
              competencyVersion: competency.version,
              classification: "participation",
              appliesToHistoricalSources: false,
              approvalReference: approved.id,
              authoredAt: new Date(),
              retiredAt: null,
            },
            { competencies, mappings },
          );
        }
        await db
          .collection<{
            _id: string;
            qualification: typeof snapshot;
            resourceId: string;
            version: string | null;
          }>("governance_review_snapshots")
          .insertOne(
            {
              _id: request.id,
              qualification: snapshot,
              resourceId: payload.id,
              version: request.targetVersion,
            },
            { session },
          );
        await markApprovalExecutedRecord(
          approved,
          { executedByUserId: actorId },
          deps,
        );
        await audit({
          actorId,
          actorKind: "user",
          action: "competency.change.executed",
          resourceType: payload.kind,
          resourceId: payload.id,
          outcome: "success",
          reason: approved.reason,
        });
      });
      return "Approved change applied.";
    },
  });
}

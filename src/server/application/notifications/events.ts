import "server-only";
import { sendEmail } from "@/server/infrastructure/integrations/email";
import { logger } from "../../infrastructure/observability";
import { getDatabase } from "../../infrastructure/persistence/mongodb";
import {
  deliverNotice,
  dueNotices,
  type NoticeSource,
  noticeSources,
} from "../../infrastructure/persistence/mongodb/notice-delivery";
import {
  listTargetedLearnerUserIds,
  type OrganizationAssignment,
} from "../../modules/organizations";
import {
  type ApprovalRequest,
  resolveStaffCapabilities,
} from "../../modules/platform-operations";
import { institutionApplications } from "../composition/institution-applications";
import { getOrganizationsRuntime } from "../composition/organizations";
import { getPlatformOperationsRuntime } from "../composition/platform-operations";
import {
  type AssignmentJob,
  dueAssignmentJobs,
  processAssignmentJob,
} from "./assignment-outbox";
import { deliverNoticeEmail, emailEnabled } from "./email";
import { verifiedInvitationRecipient } from "./invitation-recipient";
import { NotificationStore } from "./notification-store";
import { evaluateAssignmentReminders } from "./run-reminders";

const events = {
  "staff-invitation": ["Staff invitation", "/admin/invitations/accept"],
  "institution-invitation": [
    "Institution invitation",
    "/institution/invitations/accept",
  ],
  "assignment-withdrawn": ["Assignment withdrawn", "/learn"],
  "assignment-published": ["New assignment", "/learn"],
  "assignment-updated": ["Assignment updated", "/learn"],
  "approval-request": ["Approval requested", "/admin/approvals"],
  "approval-decision": ["Approval decision recorded", "/admin/approvals"],
  "case-assigned": ["Case assigned", "/admin/trust-safety"],
  "emergency-access": ["Emergency access recorded", "/admin/approvals"],
  "queue-handoff": ["Task assigned", "/admin/settings"],
  "privacy-update": [
    "Personal data request updated",
    "/learn/settings/privacy",
  ],
  "institution-decision": ["Institution application updated", "/institution"],
  "appeal-outcome": ["Appeal decision recorded", "/learn/support/appeals"],
} as const;

async function notify(
  type: keyof typeof events,
  recipientUserId: string,
  sourceId: string,
  deadline: Date | null = null,
  destination = events[type][1] as string,
  boundAddress?: string,
  deliverySource?: import("@/server/infrastructure/integrations/email").TransactionalEmail["source"],
) {
  const [title] = events[type];
  const notice = {
    type,
    recipientUserId,
    sourceId,
    deadline,
    title,
    destination,
    body: "Open your workspace for details.",
    createdAt: new Date(),
    deliverySource,
  };
  await new NotificationStore(await getDatabase()).insert(notice);
  await deliverNoticeEmail(notice, boundAddress);
}

export async function notifyAssignment(
  assignment: Pick<OrganizationAssignment, "organizationId" | "id">,
) {
  try {
    const runtime = await getOrganizationsRuntime();
    await processAssignmentJob(
      runtime.database,
      assignment.organizationId,
      assignment.id,
      async (job) => {
        const current = await runtime.assignments.findByIdForTenant({
          organizationId: job.organizationId,
          assignmentId: job.assignmentId,
        });
        const org = await runtime.organizations.findByIdForTenant({
          organizationId: job.organizationId,
        });
        if (
          !current ||
          org?.status !== "active" ||
          (current.status !== "published" &&
            job.type !== "assignment-withdrawn")
        )
          return false;
        if (
          job.type === "assignment-withdrawn" &&
          current.status !== "cancelled"
        )
          return false;
        if (current.revision !== job.revision) return false;
        const targets = await listTargetedLearnerUserIds(
          current,
          runtime.participation,
        );
        const targetSet = new Set(targets);
        const removed = (job.previouslyTargeted ?? []).filter(
          (userId) => !targetSet.has(userId),
        );
        const recipients = job.cohortChange
          ? [job.cohortChange.userId]
          : [...targets, ...removed];
        for (const userId of recipients) {
          const withdrawn =
            job.type === "assignment-withdrawn" || !targetSet.has(userId);
          if (
            withdrawn &&
            job.cohortChange &&
            !job.previouslyTargeted?.includes(userId)
          )
            continue;
          if (
            job.cohortChange?.userId === userId &&
            !withdrawn &&
            job.previouslyTargeted?.includes(userId)
          )
            continue;
          if (withdrawn) {
            const member = await runtime.memberships.findActiveInOrganization({
              organizationId: current.organizationId,
              userId,
            });
            if (!member?.roles.includes("learner")) continue;
          } else if (
            !(
              await runtime.resolveAssignmentAccess({
                organizationId: current.organizationId,
                assignmentId: current.id,
                learnerUserId: userId,
                at: new Date(),
                startedBeforeDeadline: false,
              })
            ).access.allowed
          )
            continue;
          const sourceId = job.cohortChange
            ? job._id
            : job.type === "assignment-published"
              ? current.id
              : `${current.id}:${job.revision}`;
          await notify(
            withdrawn ? "assignment-withdrawn" : job.type,
            userId,
            sourceId,
            withdrawn ? null : current.dueAt,
            undefined,
            undefined,
            { kind: "assignment", id: job._id, revision: job.revision },
          );
        }
        await evaluateAssignmentReminders(current.organizationId, current.id);
        return true;
      },
    );
  } catch {
    logger.warn("assignment.notification.failed", {
      operation: "assignment-delivery",
    });
  }
}

async function notifyQueue(
  item: import("../../modules/platform-operations").WorkItem,
  version: number,
) {
  const runtime = await getPlatformOperationsRuntime();
  for (const staff of await runtime.staff.listStaff()) {
    if (
      staff.status !== "active" ||
      (await runtime.identity.unitOfWork.findUser(staff.userId))?.status !==
        "active" ||
      (item.assignedUserId
        ? item.assignedUserId !== staff.userId
        : !staff.roles.some((role) => role === item.assignedRole))
    )
      continue;
    const permissions = await resolveStaffCapabilities(
      staff.userId,
      runtime.approvalDeps,
    );
    const enquiry = item.sourceEventKey === `enquiry:${item.id}`;
    if (
      enquiry
        ? staff.roles.includes("support_specialist") &&
          permissions.capabilityCodes.includes("enquiries.handle")
        : permissions.capabilityCodes.includes("operations.read")
    )
      await notify(
        "queue-handoff",
        staff.userId,
        `${item.id}:${version}`,
        null,
        undefined,
        undefined,
        { kind: "queue", id: item.id, revision: version },
      );
  }
}

async function notifyEmergency(
  grant: import("../../modules/platform-operations").EmergencyAccessGrant,
) {
  const runtime = await getPlatformOperationsRuntime();
  for (const staff of await runtime.staff.listStaff()) {
    if (
      staff.status !== "active" ||
      (await runtime.identity.unitOfWork.findUser(staff.userId))?.status !==
        "active" ||
      staff.userId === grant.invokerUserId
    )
      continue;
    const permissions = await resolveStaffCapabilities(
      staff.userId,
      runtime.approvalDeps,
    );
    if (
      (staff.userId === grant.recipientUserId &&
        permissions.capabilityCodes.includes("emergency_access.invoke")) ||
      permissions.capabilityCodes.includes("emergency_access.review")
    ) {
      await notify(
        "emergency-access",
        staff.userId,
        grant.id,
        grant.expiresAt,
        undefined,
        undefined,
        { kind: "emergency", id: grant.id, revision: 1 },
      );
    }
  }
}

async function notifyApprovers(request: ApprovalRequest) {
  const runtime = await getPlatformOperationsRuntime();
  for (const staff of await runtime.staff.listStaff()) {
    if (
      staff.status !== "active" ||
      (await runtime.identity.unitOfWork.findUser(staff.userId))?.status !==
        "active" ||
      staff.userId === request.requesterUserId ||
      request.conflictedUserIds.includes(staff.userId) ||
      request.subjectUserIds.includes(staff.userId)
    )
      continue;
    const resolved = await resolveStaffCapabilities(
      staff.userId,
      runtime.approvalDeps,
    );
    if (resolved.capabilityCodes.includes(request.requiredApproverCapability)) {
      await notify(
        "approval-request",
        staff.userId,
        request.id,
        request.expiresAt,
        undefined,
        undefined,
        { kind: "approval", id: request.id, revision: request.revision },
      );
    }
  }
}

export async function dispatchNotice(source: NoticeSource, id: string) {
  try {
    const db = await getDatabase();
    return await deliverNotice(db, source, id, async (version) => {
      const runtime = await getPlatformOperationsRuntime();
      const active = async (userId: string) =>
        (await runtime.identity.unitOfWork.findUser(userId))?.status ===
        "active";
      switch (source) {
        case "privacy": {
          const item = await db
            .collection<{ _id: string; userId: string; revision: number }>(
              noticeSources.privacy,
            )
            .findOne({ _id: id, revision: version });
          if (!item || !(await active(item.userId))) return false;
          await notify(
            "privacy-update",
            item.userId,
            `${id}:${version}`,
            null,
            undefined,
            undefined,
            { kind: source, id, revision: version },
          );
          return true;
        }
        case "enquiry": {
          if (!emailEnabled()) return false;
          const item = await db
            .collection<{
              _id: string;
              enquiry?: { email: string };
              notice?: { followUp?: boolean };
              assignedUserId?: string;
            }>(noticeSources.enquiry)
            .findOne(
              { _id: id, "notice.version": version },
              {
                projection: {
                  "enquiry.email": 1,
                  "notice.followUp": 1,
                  assignedUserId: 1,
                },
              },
            );
          if (!item?.enquiry?.email) return false;
          const status = await sendEmail({
            recipient: item.enquiry.email,
            category: item.notice?.followUp
              ? "enquiry-follow-up"
              : "enquiry-received",
            source: { kind: "enquiry", id, revision: version },
            deduplicationKey: `enquiry:${id}:${version}`,
          });
          if (status === "retry") throw new Error("Email rate limited.");
          return status === "accepted" || status === "delivered";
        }
        case "institutionApplication": {
          const application = await (await institutionApplications()).findOne({
            _id: id,
            revision: version,
          });
          if (
            !application ||
            ![
              "approved",
              "rejected",
              "additional information required",
            ].includes(application.status) ||
            !application.values.email ||
            (await verifiedInvitationRecipient(application.values.email)) !==
              application.applicant
          )
            return false;
          await notify(
            "institution-decision",
            application.applicant,
            `${id}:${version}`,
            null,
            undefined,
            application.values.email,
            { kind: source, id, revision: version },
          );
          return true;
        }
        case "institutionInvitation":
        case "staffInvitation": {
          const institution = source === "institutionInvitation";
          const invitation = institution
            ? await (await getOrganizationsRuntime()).invitations.findById(id)
            : await runtime.staff.findInvitationById(id);
          if (
            !invitation?.intendedUserId ||
            invitation.status !== "pending" ||
            invitation.expiresAt <= new Date()
          )
            return false;
          const email =
            "email" in invitation ? invitation.email : invitation.intendedEmail;
          const current =
            "email" in invitation
              ? invitation.updatedAt.getTime()
              : invitation.revision;
          if (
            current !== version ||
            (await verifiedInvitationRecipient(email)) !==
              invitation.intendedUserId
          )
            return false;
          await notify(
            institution ? "institution-invitation" : "staff-invitation",
            invitation.intendedUserId,
            id,
            invitation.expiresAt,
            undefined,
            email,
            { kind: source, id, revision: version },
          );
          return true;
        }
        case "approval": {
          const request = await runtime.approvals.findById(id);
          if (!request) return false;
          if (request.status === "pending") {
            if (request.expiresAt <= new Date()) return false;
            await notifyApprovers(request);
          } else {
            const recipients = new Set([
              request.requesterUserId,
              ...request.subjectUserIds,
            ]);
            for (const userId of recipients) {
              if (!(await active(userId))) continue;
              const resolved = await resolveStaffCapabilities(
                userId,
                runtime.approvalDeps,
              );
              if (
                resolved.staff?.status === "active" &&
                resolved.capabilityCodes.includes("approvals.read")
              )
                await notify(
                  "approval-decision",
                  userId,
                  id,
                  null,
                  undefined,
                  undefined,
                  { kind: source, id, revision: version },
                );
            }
          }
          return true;
        }
        case "queue": {
          const item = await runtime.operations.findWorkItemById(id);
          if (
            !item ||
            item.status === "done" ||
            (!item.assignedUserId && !item.assignedRole)
          )
            return false;
          await notifyQueue(item, version);
          return true;
        }
        case "emergency": {
          const grant =
            await runtime.privilegedAccess.findEmergencyGrantById(id);
          if (
            !grant ||
            grant.status !== "active" ||
            grant.expiresAt <= new Date()
          )
            return false;
          await notifyEmergency(grant);
          return true;
        }
        case "investigation": {
          const item = await runtime.trustSafetyRepository.findCaseById(id);
          const recipient = item?.leadInvestigatorUserId;
          if (!recipient || item.closedAt || !(await active(recipient)))
            return false;
          const capabilities = await resolveStaffCapabilities(
            recipient,
            runtime.approvalDeps,
          );
          if (
            !capabilities.capabilityCodes.includes("trust_safety.investigate")
          )
            return false;
          await notify(
            "case-assigned",
            recipient,
            `${id}:${version}`,
            null,
            undefined,
            undefined,
            { kind: source, id, revision: version },
          );
          return true;
        }
        case "appeal": {
          const appeal = await runtime.trustSafetyRepository.findAppealById(id);
          if (appeal?.filedByKind === "institution_representative") {
            const userId = appeal.representativeUserId;
            if (
              !userId ||
              appeal.status !== "decided" ||
              !(await active(userId))
            )
              return false;
            const membership = await (
              await getOrganizationsRuntime()
            ).memberships.findActiveInOrganization({
              organizationId: appeal.filedByReference,
              userId,
            });
            if (
              !membership?.roles.some(
                (role) => role === "admin" || role === "owner",
              )
            )
              return false;
            await notify(
              "appeal-outcome",
              userId,
              id,
              null,
              `/institution/support/appeals?organizationId=${encodeURIComponent(appeal.filedByReference)}`,
              undefined,
              { kind: source, id, revision: version },
            );
            return true;
          }
          const recipient = appeal?.authenticatedAppellantId;
          if (
            !recipient ||
            appeal.status !== "decided" ||
            appeal.filedByKind !== "learner" ||
            recipient !== appeal.filedByReference ||
            !(await active(recipient))
          )
            return false;
          await notify(
            "appeal-outcome",
            recipient,
            id,
            null,
            undefined,
            undefined,
            { kind: source, id, revision: version },
          );
          return true;
        }
      }
    });
  } catch {
    logger.warn("notification.delivery.failed", { operation: source });
  }
}

// Called by an authorized worker, never by a public route.
export async function recoverNotices(source: NoticeSource | "assignment") {
  const db = await getDatabase();
  const now = new Date();
  if (source === "assignment") {
    const jobs = await db
      .collection<AssignmentJob>("assignment_outbox")
      .find(dueAssignmentJobs(now), {
        projection: { organizationId: 1, assignmentId: 1 },
      })
      .sort({ dueAt: 1 })
      .limit(50)
      .toArray();
    for (const job of jobs)
      await notifyAssignment({
        organizationId: job.organizationId,
        id: job.assignmentId,
      });
    return jobs.length;
  }
  const due = await db
    .collection(noticeSources[source])
    .find(dueNotices(now, source), { projection: { _id: 1 } })
    .sort({ "notice.dueAt": 1 })
    .limit(50)
    .toArray();
  for (const item of due) await dispatchNotice(source, String(item._id));
  return due.length;
}

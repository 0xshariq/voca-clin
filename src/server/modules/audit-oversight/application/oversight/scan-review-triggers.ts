import { createHash } from "node:crypto";
import type {
  AuditReviewFlag,
  ReviewFlagTrigger,
} from "../../domain/audit-finding";
import type { AuditRecord } from "../../domain/audit-record/audit-record";
import type { AuditFindingRepository } from "../../ports/audit-finding-repository";
import type { AuditRecordRepository } from "../../ports/audit-record-repository";

const deniedPrivilegedAction = "privileged_access.denied";
const deniedWindowMs = 60 * 60 * 1000;
const deniedThreshold = 3;

export const auditActionNames = {
  deniedPrivilegedAccess: deniedPrivilegedAction,
  emergencyAccessInvoked: "emergency_access.invoked",
  privilegedAccessGranted: "privileged_access.granted",
  approvalExecuted: "approval.executed",
  protectedStaffRoleChanged: "staff.role.protected-changed",
  auditIntegrityFailure: "audit.integrity.failure",
} as const;

export type ReviewTriggerDependencies = Readonly<{
  records: AuditRecordRepository;
  findings: AuditFindingRepository;
  now?: () => Date;
}>;

function flagId(dedupeKey: string): string {
  return `flag-${createHash("sha256").update(dedupeKey).digest("hex").slice(0, 24)}`;
}

function createFlag(
  input: Readonly<{
    trigger: ReviewFlagTrigger;
    summary: string;
    dedupeKey: string;
    relatedAuditRecordIds: readonly string[];
    actorUserId: string | null;
    createdAt: Date;
  }>,
): AuditReviewFlag {
  return Object.freeze({
    id: flagId(input.dedupeKey),
    trigger: input.trigger,
    summary: input.summary,
    dedupeKey: input.dedupeKey,
    relatedAuditRecordIds: Object.freeze([...input.relatedAuditRecordIds]),
    actorUserId: input.actorUserId,
    createdAt: input.createdAt,
    status: "open",
  });
}

/**
 * Derives automatic review flags from audit events. Repeated events are
 * deduplicated by a stable key without losing the underlying audit history.
 * A review flag is never itself an enforcement decision.
 */
export async function scanForAutomaticReviewFlags(
  input: Readonly<{ fromSequence?: number }>,
  dependencies: ReviewTriggerDependencies,
): Promise<readonly AuditReviewFlag[]> {
  const records = await dependencies.records.listFrom(
    Math.max(1, input.fromSequence ?? 1),
  );
  const flags: AuditReviewFlag[] = [];
  const deniedByActor = new Map<string, AuditRecord[]>();

  for (const record of records) {
    if (
      record.action === auditActionNames.emergencyAccessInvoked &&
      record.outcome === "success"
    ) {
      flags.push(
        createFlag({
          trigger: "emergency-access",
          summary:
            "Emergency access was invoked and requires independent retrospective review within 24 hours.",
          dedupeKey: `emergency:${record.id}`,
          relatedAuditRecordIds: [record.id],
          actorUserId: record.actorId,
          createdAt: record.occurredAt,
        }),
      );
    }
    if (
      record.action === auditActionNames.privilegedAccessGranted &&
      record.outcome === "success" &&
      /Category [C-F]\b/.test(record.reason)
    ) {
      flags.push(
        createFlag({
          trigger: "privileged-category-grant",
          summary:
            "A privileged category C–F learner-data access grant was issued.",
          dedupeKey: `privileged-grant:${record.id}`,
          relatedAuditRecordIds: [record.id],
          actorUserId: record.actorId,
          createdAt: record.occurredAt,
        }),
      );
    }
    if (record.action === auditActionNames.auditIntegrityFailure) {
      flags.push(
        createFlag({
          trigger: "audit-integrity-failure",
          summary: "An audit integrity failure was recorded.",
          dedupeKey: `integrity:${record.id}`,
          relatedAuditRecordIds: [record.id],
          actorUserId: record.actorId,
          createdAt: record.occurredAt,
        }),
      );
    }
    if (
      record.action === auditActionNames.approvalExecuted &&
      record.outcome === "success"
    ) {
      flags.push(
        createFlag({
          trigger: "high-impact-approval-or-override",
          summary:
            "A high-impact approval or override was executed and requires review.",
          dedupeKey: `approval:${record.id}`,
          relatedAuditRecordIds: [record.id],
          actorUserId: record.actorId,
          createdAt: record.occurredAt,
        }),
      );
    }
    if (
      record.action === auditActionNames.protectedStaffRoleChanged &&
      record.outcome === "success"
    ) {
      flags.push(
        createFlag({
          trigger: "owner-admin-role-change",
          summary:
            "A staff role change involving Platform Owner or Platform Admin was recorded.",
          dedupeKey: `staff-role:${record.id}`,
          relatedAuditRecordIds: [record.id],
          actorUserId: record.actorId,
          createdAt: record.occurredAt,
        }),
      );
    }
    if (
      record.action === auditActionNames.deniedPrivilegedAccess &&
      record.outcome === "denied"
    ) {
      const list = deniedByActor.get(record.actorId) ?? [];
      list.push(record);
      deniedByActor.set(record.actorId, list);
    }
  }

  for (const [actorId, attempts] of deniedByActor) {
    const ordered = [...attempts].sort(
      (left, right) => left.occurredAt.getTime() - right.occurredAt.getTime(),
    );
    for (let start = 0; start < ordered.length; start += 1) {
      const windowStart = ordered[start].occurredAt.getTime();
      const inWindow = ordered.filter(
        (attempt) =>
          attempt.occurredAt.getTime() >= windowStart &&
          attempt.occurredAt.getTime() < windowStart + deniedWindowMs,
      );
      if (inWindow.length >= deniedThreshold) {
        const bucket = Math.floor(windowStart / deniedWindowMs);
        flags.push(
          createFlag({
            trigger: "repeated-denied-privileged-access",
            summary:
              "Three or more denied privileged-access attempts by the same actor within one hour.",
            dedupeKey: `denied:${actorId}:${bucket}`,
            relatedAuditRecordIds: inWindow.map((attempt) => attempt.id),
            actorUserId: actorId,
            createdAt: new Date(windowStart),
          }),
        );
        break;
      }
    }
  }

  const inserted: AuditReviewFlag[] = [];
  for (const flag of flags) {
    if (await dependencies.findings.insertReviewFlag(flag)) {
      inserted.push(flag);
    }
  }
  return Object.freeze(inserted);
}

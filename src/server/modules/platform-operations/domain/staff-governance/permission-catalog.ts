import type { AccessCapability } from "../../../identity-access/ports/access-policy-provider";
import type { ScopedPermission } from "./effective-permissions";
import type { StaffRole } from "./staff-role";

export type StaffPermissionArea =
  | "staff-governance"
  | "approvals"
  | "privileged-access"
  | "trust-safety"
  | "audit"
  | "operations"
  | "accounts"
  | "institutions"
  | "governance"
  | "credentials"
  | "settings"
  | "search";

export type StaffPermissionDefinition = Readonly<{
  code: string;
  scope: "platform";
  capability: AccessCapability;
  area: StaffPermissionArea;
  description: string;
  /** Reviewer designation is the explicitly approved sensitive grant exception. */
  securitySensitive: boolean;
  /** Individual grants require the applicable staff governance controls. */
  grantable: boolean;
}>;

function definition(
  code: string,
  capability: AccessCapability,
  area: StaffPermissionArea,
  description: string,
  securitySensitive = false,
): StaffPermissionDefinition {
  return Object.freeze({
    code,
    scope: "platform",
    capability,
    area,
    description,
    securitySensitive,
    grantable:
      (capability === "read" && !securitySensitive) ||
      code === "reviewer_qualifications.manage",
  });
}

export const staffPermissionDefinitions = [
  definition(
    "staff.read",
    "read",
    "staff-governance",
    "View the staff roster, roles, grants, restrictions and access reviews.",
  ),
  definition(
    "staff.manage",
    "write",
    "staff-governance",
    "Invite staff, assign non-owner roles and suspend or offboard staff.",
    true,
  ),
  definition(
    "staff.owner_manage",
    "manage-access",
    "staff-governance",
    "Grant or remove Platform Owner or Platform Admin authority.",
    true,
  ),
  definition(
    "access_review.manage",
    "write",
    "staff-governance",
    "Open staff access reviews and record findings and corrective actions.",
    true,
  ),
  definition(
    "approvals.request",
    "write",
    "approvals",
    "Request independent approval for a protected operation.",
    true,
  ),
  definition(
    "approvals.read",
    "read",
    "approvals",
    "View approval requests and their history.",
  ),
  definition(
    "approvals.decide",
    "approve",
    "approvals",
    "Decide an approval request for which the approver is independent.",
    true,
  ),
  definition(
    "privileged_access.request",
    "write",
    "privileged-access",
    "Request time-bound privileged access to learner data.",
    true,
  ),
  definition(
    "privileged_access.approve",
    "approve",
    "privileged-access",
    "Approve a privileged learner-data access request for an eligible category.",
    true,
  ),
  definition(
    "emergency_access.invoke",
    "manage-access",
    "privileged-access",
    "Invoke exceptional, time-limited emergency access for another staff member.",
    true,
  ),
  definition(
    "emergency_access.review",
    "approve",
    "privileged-access",
    "Perform the independent retrospective review of emergency access.",
    true,
  ),
  definition(
    "trust_safety.read",
    "read",
    "trust-safety",
    "Read Trust & Safety reports, cases, decisions and appeals within role scope.",
  ),
  definition(
    "trust_safety.triage",
    "write",
    "trust-safety",
    "Triage incoming reports and assign cases.",
    true,
  ),
  definition(
    "trust_safety.investigate",
    "write",
    "trust-safety",
    "Investigate cases, record evidence references and case communications.",
    true,
  ),
  definition(
    "trust_safety.decide",
    "approve",
    "trust-safety",
    "Record enforcement decisions and decide appeals.",
    true,
  ),
  definition(
    "audit.read",
    "read",
    "audit",
    "Read audit records, checkpoints and integrity state.",
  ),
  definition(
    "audit.integrity.manage",
    "write",
    "audit",
    "Generate signed audit checkpoints and run integrity verification.",
    true,
  ),
  definition(
    "audit.findings.manage",
    "write",
    "audit",
    "Create audit findings and record corrective actions.",
    true,
  ),
  definition(
    "audit.corrective.verify",
    "approve",
    "audit",
    "Independently verify completed corrective actions.",
    true,
  ),
  definition(
    "analytics.read",
    "read",
    "operations",
    "View aggregated platform analytics within role scope.",
  ),
  definition(
    "activity.read",
    "read",
    "operations",
    "View authorized operational and security activity events.",
  ),
  definition(
    "users.read",
    "read",
    "accounts",
    "View minimum necessary account identifiers.",
  ),
  definition(
    "users.manage",
    "write",
    "accounts",
    "Suspend or restore accounts through the owning identity module.",
    true,
  ),
  definition(
    "organizations.read",
    "read",
    "institutions",
    "View institution records and status.",
  ),
  definition(
    "organizations.manage",
    "write",
    "institutions",
    "Administer institution operational records.",
    true,
  ),
  definition(
    "reviewer_qualifications.manage",
    "write",
    "governance",
    "Record company verification decisions under an explicit time-limited designation.",
    true,
  ),
  definition(
    "content.governance",
    "write",
    "governance",
    "Review content, curriculum and editorial governance records.",
    true,
  ),
  definition(
    "content.publish.approve",
    "approve",
    "governance",
    "Approve exact-version publication, unpublication or retirement.",
    true,
  ),
  definition(
    "examinations.governance",
    "write",
    "governance",
    "Govern examination versions, question banks and institution examination authorizations.",
    true,
  ),
  definition(
    "credentials.read",
    "read",
    "credentials",
    "View VocaClin completion-record administration records.",
  ),
  definition(
    "credentials.lookup",
    "read",
    "credentials",
    "Minimum support lookup of credential records.",
  ),
  definition(
    "credentials.manage",
    "write",
    "credentials",
    "Initiate credential status changes and neutral corrections.",
    true,
  ),
  definition(
    "credentials.approve",
    "approve",
    "credentials",
    "Independently approve credential status changes and corrections.",
    true,
  ),
  definition(
    "pilot.request",
    "write",
    "accounts",
    "Request controlled pilot access.",
    true,
  ),
  definition(
    "pilot.approve",
    "approve",
    "accounts",
    "Independently approve pilot access.",
    true,
  ),
  definition(
    "privacy.triage",
    "write",
    "operations",
    "Triage assigned personal data requests.",
    true,
  ),
  definition(
    "privacy.process",
    "write",
    "operations",
    "Process personal data requests and assign triage.",
    true,
  ),
  definition(
    "enquiries.handle",
    "write",
    "operations",
    "Handle authorized institutional enquiries.",
    true,
  ),
  definition(
    "enquiries.assign",
    "write",
    "operations",
    "Assign institutional enquiries.",
    true,
  ),
  definition(
    "reminders.assignment",
    "write",
    "operations",
    "Evaluate reminders for a specific institutional assignment.",
    true,
  ),
  definition(
    "reminders.privileged",
    "write",
    "operations",
    "Evaluate reminders for a specific privileged grant.",
    true,
  ),
  definition(
    "delivery.inspect",
    "read",
    "operations",
    "Inspect redacted delivery failure metadata.",
    true,
  ),
  definition(
    "delivery.recover",
    "write",
    "operations",
    "Reconcile and retry eligible transactional delivery failures.",
    true,
  ),
  definition(
    "deadlines.recover",
    "write",
    "operations",
    "Recover a parked examination deadline.",
    true,
  ),
  definition(
    "learning.recover",
    "write",
    "operations",
    "Recover a specific enrolment or credential.",
    true,
  ),
  definition(
    "operations.read",
    "read",
    "operations",
    "Read operational queues, incidents, changes, releases and procedures.",
  ),
  definition(
    "operations.manage",
    "write",
    "operations",
    "Manage operational records, tasks and assigned responsibilities.",
    true,
  ),
  definition(
    "settings.read",
    "read",
    "settings",
    "Read operational configuration and its approval history.",
  ),
  definition(
    "settings.manage",
    "write",
    "settings",
    "Propose operational configuration changes for independent approval.",
    true,
  ),
  definition(
    "search.staff",
    "read",
    "search",
    "Use permission-filtered staff search.",
  ),
] as const satisfies readonly StaffPermissionDefinition[];

export type StaffPermissionCode =
  (typeof staffPermissionDefinitions)[number]["code"];

export const staffRolePermissions: Readonly<
  Record<StaffRole, readonly StaffPermissionCode[]>
> = {
  platform_owner: [
    "deadlines.recover",
    "pilot.approve",
    "reminders.privileged",
    "staff.read",
    "staff.manage",
    "staff.owner_manage",
    "access_review.manage",
    "approvals.request",
    "approvals.read",
    "approvals.decide",
    "privileged_access.request",
    "privileged_access.approve",
    "emergency_access.invoke",
    "emergency_access.review",
    "trust_safety.read",
    "trust_safety.decide",
    "audit.read",
    "audit.integrity.manage",
    "analytics.read",
    "activity.read",
    "users.read",
    "users.manage",
    "organizations.read",
    "organizations.manage",
    "content.governance",
    "content.publish.approve",
    "examinations.governance",
    "credentials.read",
    "credentials.manage",
    "credentials.approve",
    "operations.read",
    "operations.manage",
    "settings.read",
    "settings.manage",
    "search.staff",
  ],
  platform_administrator: [
    "deadlines.recover",
    "learning.recover",
    "delivery.inspect",
    "delivery.recover",
    "pilot.request",
    "privacy.process",
    "reminders.assignment",
    "reminders.privileged",
    "enquiries.handle",
    "enquiries.assign",
    "staff.read",
    "staff.manage",
    "access_review.manage",
    "approvals.request",
    "approvals.read",
    "approvals.decide",
    "privileged_access.request",
    "privileged_access.approve",
    "emergency_access.invoke",
    "trust_safety.read",
    "audit.read",
    "analytics.read",
    "activity.read",
    "users.read",
    "users.manage",
    "organizations.read",
    "organizations.manage",
    "credentials.read",
    "credentials.manage",
    "credentials.approve",
    "operations.read",
    "operations.manage",
    "settings.read",
    "settings.manage",
    "search.staff",
  ],
  trust_safety_officer: [
    "approvals.request",
    "approvals.read",
    "approvals.decide",
    "privileged_access.request",
    "privileged_access.approve",
    "emergency_access.invoke",
    "trust_safety.read",
    "trust_safety.triage",
    "trust_safety.investigate",
    "trust_safety.decide",
    "analytics.read",
    "activity.read",
    "search.staff",
  ],
  content_academic_administrator: [
    "learning.recover",
    "approvals.request",
    "approvals.read",
    "approvals.decide",
    "analytics.read",
    "content.governance",
    "content.publish.approve",
    "examinations.governance",
    "credentials.read",
    "credentials.manage",
    "credentials.approve",
    "search.staff",
  ],
  support_specialist: [
    "privacy.triage",
    "enquiries.handle",
    "approvals.request",
    "approvals.read",
    "privileged_access.request",
    "trust_safety.read",
    "trust_safety.triage",
    "users.read",
    "credentials.lookup",
    "search.staff",
  ],
  auditor: [
    "staff.read",
    "approvals.read",
    "emergency_access.review",
    "trust_safety.read",
    "audit.read",
    "audit.findings.manage",
    "audit.corrective.verify",
    "analytics.read",
    "activity.read",
    "credentials.read",
    "operations.read",
    "settings.read",
    "search.staff",
  ],
  operations_analyst: [
    "delivery.inspect",
    "reminders.assignment",
    "analytics.read",
    "operations.read",
    "operations.manage",
    "search.staff",
  ],
};

const definitionsByCode = new Map<string, StaffPermissionDefinition>(
  staffPermissionDefinitions.map((entry) => [entry.code, entry]),
);

export function isStaffPermissionCode(
  value: string,
): value is StaffPermissionCode {
  return definitionsByCode.has(value);
}

export function getStaffPermissionDefinition(
  code: StaffPermissionCode,
): StaffPermissionDefinition {
  const found = definitionsByCode.get(code);
  if (!found) {
    throw new Error(`Unknown staff permission: ${code}`);
  }
  return found;
}

export function isGrantablePermission(code: string): boolean {
  const found = definitionsByCode.get(code);
  return found?.grantable === true;
}

export function getRolePermissions(
  role: StaffRole,
): readonly ScopedPermission[] {
  return staffRolePermissions[role].map((code) => {
    const permission = getStaffPermissionDefinition(code);
    return Object.freeze({
      code: permission.code,
      scope: permission.scope,
      capability: permission.capability,
    });
  });
}

export function getRolePermissionCodes(
  role: StaffRole,
): readonly StaffPermissionCode[] {
  return staffRolePermissions[role];
}

export function getPermissionCodesForRoles(
  roles: readonly StaffRole[],
): readonly ScopedPermission[] {
  const permissions = new Map<string, ScopedPermission>();
  for (const role of roles) {
    for (const permission of getRolePermissions(role)) {
      permissions.set(
        `${permission.code}\u0000${permission.scope}\u0000${permission.capability}`,
        permission,
      );
    }
  }
  return [...permissions.values()];
}

export function roleHasPermission(
  role: StaffRole,
  code: StaffPermissionCode,
  capability: AccessCapability = "read",
): boolean {
  return getRolePermissions(role).some(
    (permission) =>
      permission.code === code && permission.capability === capability,
  );
}

export const auditCategories = [
  "authentication_sessions",
  "staff_governance_access",
  "learner_data_access",
  "content_assessment_governance",
  "assessment_integrity",
  "trust_safety",
  "platform_operations_configuration",
] as const;

export type AuditCategory = (typeof auditCategories)[number];

export const auditCategoryLabels: Readonly<Record<AuditCategory, string>> = {
  authentication_sessions: "Authentication & Sessions",
  staff_governance_access: "Staff Governance & Access",
  learner_data_access: "Learner Data Access",
  content_assessment_governance: "Content & Assessment Governance",
  assessment_integrity: "Assessment Integrity",
  trust_safety: "Trust & Safety",
  platform_operations_configuration: "Platform Operations & Configuration",
};

const categoryPrefixes: readonly (readonly [string, AuditCategory])[] = [
  ["auth.", "authentication_sessions"],
  ["session.", "authentication_sessions"],
  ["session_activity.", "authentication_sessions"],
  ["staff.", "staff_governance_access"],
  ["access_review.", "staff_governance_access"],
  ["privileged_access.", "learner_data_access"],
  ["emergency_access.", "learner_data_access"],
  ["learner_data.", "learner_data_access"],
  ["content.", "content_assessment_governance"],
  ["curriculum.", "content_assessment_governance"],
  ["examination_authorization.", "content_assessment_governance"],
  ["examination.", "assessment_integrity"],
  ["assessment.", "assessment_integrity"],
  ["trust_safety.", "trust_safety"],
  ["approval.", "platform_operations_configuration"],
  ["operations.", "platform_operations_configuration"],
  ["incident.", "platform_operations_configuration"],
  ["change.", "platform_operations_configuration"],
  ["release.", "platform_operations_configuration"],
  ["procedure.", "platform_operations_configuration"],
  ["settings.", "platform_operations_configuration"],
  ["platform.", "platform_operations_configuration"],
  ["audit.", "platform_operations_configuration"],
];

/**
 * Each audit event has exactly one primary category, derived from the action
 * namespace so an operation that touches several areas is never duplicated.
 */
export function categorizeAuditAction(action: string): AuditCategory {
  const match = categoryPrefixes.find(([prefix]) => action.startsWith(prefix));
  return match ? match[1] : "platform_operations_configuration";
}

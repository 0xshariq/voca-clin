export {
  type ApprovalDependencies,
  computeApprovalPayloadFingerprint,
  decideApproval,
  mapApprovalError,
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
  verifyApprovalExecution,
} from "./application/approvals/manage-approvals";
export {
  activateOperationalProcedureWithApproval,
  addOperationalWorkItemNote,
  applyPlatformSettingChange,
  assignOperationalWorkItem,
  changeOperationalWorkItemPriority,
  changeOperationalWorkItemStatus,
  changePlatformIncidentStatus,
  createOperationalChangeRequest,
  createOperationalProcedureDraft,
  createOperationalRelease,
  createOperationalWorkItem,
  type OperationsDependencies,
  openPlatformIncident,
  proposePlatformSettingChange,
  recordReleaseDeployment,
  requestProcedureActivation,
  retireOperationalProcedureById,
  setOperationalChangeRequestStatus,
  setOperationalWorkItemDueDate,
  submitOperationalProcedureDraft,
} from "./application/operations/manage-operations";
export {
  authorizePrivilegedLearnerDataAccess,
  buildPrivilegedAccessPayload,
  decidePrivilegedLearnerDataAccess,
  evaluateEmergencyAccessGrant,
  executePrivilegedLearnerDataAccessGrant,
  invokeEmergencyAccess,
  listOutstandingEmergencyReviews,
  type PrivilegedAccessDependencies,
  type PrivilegedAccessPayload,
  requestPrivilegedLearnerDataAccess,
  reviewEmergencyAccessById,
  revokeEmergencyAccessById,
  revokePrivilegedAccessGrantById,
} from "./application/privileged-access/manage-privileged-access";
export {
  acceptStaffInvitationByToken,
  assignStaffRoles,
  createStaffInvitationForTarget,
  createStaffInvitationToken,
  grantIndividualCapability,
  hashStaffInvitationToken,
  liftRestrictionById,
  offboardStaffMember,
  restrictIndividualCapability,
  revokeGrantById,
  revokeStaffInvitationById,
  type StaffGovernanceDependencies,
  setStaffMemberStatus,
} from "./application/staff-governance/manage-staff";
export {
  addStaffAccessReviewCorrectiveAction,
  completeStaffAccessReviewById,
  openStaffAccessReview,
  recordStaffAccessReviewFindings,
} from "./application/staff-governance/review-access";
export {
  type ResolvedStaffCapabilities,
  resolveStaffCapabilities,
} from "./application/staff-governance/staff-capabilities";
export {
  type CohortValue,
  minimumAnalyticsCohortSize,
  suppressBreakdown,
  suppressCohort,
} from "./domain/analytics/cohort-suppression";
export {
  type ApprovalActionPolicy,
  ApprovalInvariantError,
  type ApprovalRequest,
  type ApprovalRequestState,
  approvalActionPolicies,
  approvalExpiryMs,
  approvalRequestStatuses,
  createApprovalRequest,
  decideApprovalRequest,
  getApprovalRequestState,
  markApprovalExecuted,
  type PrivilegedApprovalActionType,
  privilegedApprovalActionTypes,
  validateApprovalExecution,
} from "./domain/approvals/approval-request";
export {
  activateOperationalProcedure,
  assignWorkItem,
  type ChangeRequest,
  changeRequestStatuses,
  changeWorkItemPriority,
  changeWorkItemStatus,
  createChangeRequest,
  createOperationalProcedure,
  createPlatformIncident,
  createReleaseRecord,
  createWorkItem,
  incidentStatuses,
  type OperationalProcedure,
  OperationalRecordInvariantError,
  operationPriorities,
  type PlatformIncident,
  priorityDescriptions,
  procedureStatuses,
  type ReleaseRecord,
  recordDeploymentHistory,
  retireOperationalProcedure,
  submitOperationalProcedure,
  updateIncidentStatus,
  type WorkItem,
  type WorkQueue,
  workItemStatuses,
  workQueueLabels,
  workQueues,
} from "./domain/operations/operational-records";
export {
  createEmergencyAccessGrant,
  createPrivilegedAccessGrant,
  type EmergencyAccessGrant,
  type EmergencyAccessRetrospectiveReview,
  emergencyAccessMaxDurationMs,
  emergencyAccessReviewWindowMs,
  evaluateEmergencyAccess,
  evaluatePrivilegedAccess,
  isEmergencyAccessReviewOutstanding,
  type LearnerDataCategory,
  learnerDataCategories,
  learnerDataCategoryPolicies,
  type PrivilegedAccessGrant,
  PrivilegedAccessInvariantError,
  reviewEmergencyAccess,
  revokeEmergencyAccessGrant,
  revokePrivilegedAccessGrant,
} from "./domain/privileged-access/privileged-access";
export {
  createPlatformSettingChange,
  isPlatformSettingKey,
  type PlatformSettingEntry,
  PlatformSettingInvariantError,
  type PlatformSettingKey,
  platformSettingDescriptions,
  platformSettingKeys,
  protectedSettingConcepts,
  resolveEffectiveSettings,
  validatePlatformSettingValue,
} from "./domain/settings/platform-setting";
export {
  AccessReviewInvariantError,
  type AccessReviewQuarter,
  accessReviewIsOverdue,
  accessReviewQuarters,
  addAccessReviewCorrectiveAction,
  completeStaffAccessReview,
  createStaffAccessReview,
  recordAccessReviewFindings,
  type StaffAccessReview,
} from "./domain/staff-governance/access-review";
export type {
  PermissionCapability,
  PermissionGrant,
  PermissionRestriction,
  ScopedPermission,
} from "./domain/staff-governance/effective-permissions";
export {
  getEffectivePermissions,
  hasEffectivePermission,
} from "./domain/staff-governance/effective-permissions";
export {
  createStaffIndividualGrant,
  createStaffIndividualRestriction,
  IndividualGrantInvariantError,
  individualGrantMaxDurationMs,
  liftStaffIndividualRestriction,
  revokeStaffIndividualGrant,
  type StaffIndividualGrant,
  type StaffIndividualRestriction,
} from "./domain/staff-governance/individual-grant";
export {
  getPermissionCodesForRoles,
  getRolePermissionCodes,
  getRolePermissions,
  getStaffPermissionDefinition,
  isGrantablePermission,
  isStaffPermissionCode,
  roleHasPermission,
  type StaffPermissionCode,
  type StaffPermissionDefinition,
  staffPermissionDefinitions,
  staffRolePermissions,
} from "./domain/staff-governance/permission-catalog";
export {
  assertCompatibleRoleCombination,
  evaluateRoleCombination,
  hasPrivilegedStaffRole,
  isPrivilegedStaffRole,
  operationalStaffRoles,
  RoleCombinationError,
} from "./domain/staff-governance/role-combinations";
export {
  acceptStaffInvitation,
  createStaffInvitation,
  evaluateStaffInvitationAcceptance,
  normalizeStaffEmail,
  revokeStaffInvitation,
  type StaffInvitation,
  StaffInvitationInvariantError,
  type StaffInvitationStatus,
  staffInvitationLifetimeMs,
  staffInvitationMaxLifetimeMs,
  staffInvitationStatuses,
} from "./domain/staff-governance/staff-invitation";
export {
  createStaffMember,
  type StaffMember,
} from "./domain/staff-governance/staff-member";
export {
  isStaffRole,
  type StaffRole,
  type StaffStatus,
  staffRoles,
} from "./domain/staff-governance/staff-role";
export { StaffAccessPolicyProvider } from "./infrastructure/authorization/staff-access-policy-provider";
export {
  getCapabilityCodesForRoles,
  StaticStaffPermissionCatalog,
} from "./infrastructure/authorization/static-staff-permission-catalog";
export { ApprovalMongoRepository } from "./infrastructure/persistence/mongodb/approval-mongo-repository";
export { platformOperationsMigrations } from "./infrastructure/persistence/mongodb/migrations";
export { OperationsMongoRepository } from "./infrastructure/persistence/mongodb/operations-mongo-repository";
export { PrivilegedAccessMongoRepository } from "./infrastructure/persistence/mongodb/privileged-access-mongo-repository";
export { StaffMongoRepository } from "./infrastructure/persistence/mongodb/staff-mongo-repository";
export type { ApprovalRepository } from "./ports/approval-repository";
export type { OperationsRepository } from "./ports/operations-repository";
export type { PrivilegedAccessRepository } from "./ports/privileged-access-repository";
export type { StaffGovernanceRepository } from "./ports/staff-governance-repository";
export type { StaffPermissionCatalog } from "./ports/staff-permission-policy";
export type { StaffRepository } from "./ports/staff-repository";
export type { StaffSessionRevoker } from "./ports/staff-session-revoker";
export type { TrustSafetyCaseStatusReader } from "./ports/trust-safety-case-status-reader";

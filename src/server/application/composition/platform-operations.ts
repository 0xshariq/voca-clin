import "server-only";

import { ClerkStaffSessionRevoker } from "@/server/infrastructure/integrations/clerk/clerk-staff-session-revoker";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  AuditRecordMongoRepository,
  appendAuditRecord,
  Sha256AuditIntegrityVerifier,
} from "@/server/modules/audit-oversight";
import { AuthIdentityMongoRepository } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/auth-identity-mongo-repository";
import {
  type ApprovalDependencies,
  ApprovalMongoRepository,
  type OperationsDependencies,
  OperationsMongoRepository,
  type PrivilegedAccessDependencies,
  PrivilegedAccessMongoRepository,
  StaffAccessPolicyProvider,
  type StaffGovernanceDependencies,
  StaffMongoRepository,
  type StaffSessionRevoker,
  StaticStaffPermissionCatalog,
  type TrustSafetyCaseStatusReader,
} from "@/server/modules/platform-operations";
import {
  createTrustSafetyCaseStatusReader,
  type TrustSafetyDependencies,
  TrustSafetyMongoRepository,
} from "@/server/modules/trust-safety";
import { getIdentityAccessRuntime } from "./identity-access";

/**
 * Binds the Phase 14A platform operations module set: staff governance,
 * approval center, privileged/emergency access, operational workspaces and the
 * Trust & Safety repository it revalidates against.
 */
export async function getPlatformOperationsRuntime() {
  const database = await getDatabase();
  const staff = new StaffMongoRepository(database);
  const catalog = new StaticStaffPermissionCatalog();
  const approvals = new ApprovalMongoRepository(database);
  const privilegedAccess = new PrivilegedAccessMongoRepository(database);
  const operations = new OperationsMongoRepository(database);
  const trustSafetyRepository = new TrustSafetyMongoRepository(database);
  const caseStatusReader: TrustSafetyCaseStatusReader =
    createTrustSafetyCaseStatusReader(trustSafetyRepository);
  const auditRecords = new AuditRecordMongoRepository(
    database,
    new Sha256AuditIntegrityVerifier(),
  );

  const identities = new AuthIdentityMongoRepository(database);
  const clerkRevoker = new ClerkStaffSessionRevoker(async (userId) => {
    const identity = await identities.findByUserId(userId);
    return identity?.subjectId ?? null;
  });
  const sessionRevoker: StaffSessionRevoker = {
    revokeAllForStaff: (userId) => clerkRevoker.revokeAllForStaff(userId),
  };

  const staffDeps: StaffGovernanceDependencies = {
    repository: staff,
    catalog,
    approvals,
    sessionRevoker,
  };
  const approvalDeps: ApprovalDependencies = { approvals, staff, catalog };
  const privilegedDeps: PrivilegedAccessDependencies = {
    repository: privilegedAccess,
    approvals,
    staff,
    catalog,
    caseStatusReader,
  };
  const operationsDeps: OperationsDependencies = {
    repository: operations,
    approvals,
    staff,
    catalog,
  };
  const trustSafetyDeps: TrustSafetyDependencies = {
    repository: trustSafetyRepository,
    approvals,
    staff,
    catalog,
  };

  return {
    database,
    staff,
    catalog,
    approvals,
    privilegedAccess,
    operations,
    trustSafetyRepository,
    accessPolicyProvider: new StaffAccessPolicyProvider(staff, catalog),
    auditRecords,
    staffDeps,
    approvalDeps,
    privilegedDeps,
    operationsDeps,
    trustSafetyDeps,
    identity: await getIdentityAccessRuntime(),
    async withPrivilegedTransaction<T>(
      run: (
        deps: PrivilegedAccessDependencies,
        audit: (
          input: Parameters<typeof appendAuditRecord>[0],
        ) => Promise<unknown>,
      ) => Promise<T>,
    ) {
      const session = database.client.startSession();
      try {
        return await session.withTransaction(async () => {
          const repository = new AuditRecordMongoRepository(
            database,
            new Sha256AuditIntegrityVerifier(),
            session,
          );
          return run(
            {
              ...privilegedDeps,
              approvals: new ApprovalMongoRepository(database, session),
              repository: new PrivilegedAccessMongoRepository(
                database,
                session,
              ),
            },
            (input) => appendAuditRecord(input, { repository }),
          );
        });
      } finally {
        await session.endSession();
      }
    },
    async saveAuditedEnquiry(
      item: import("../../modules/platform-operations").WorkItem,
      revision: number,
      note: string | undefined,
      audit: Parameters<typeof appendAuditRecord>[0],
    ) {
      const session = database.client.startSession();
      try {
        return await session.withTransaction(async () => {
          const saved = await operations.saveEnquiryTask(
            item,
            revision,
            note,
            session,
          );
          await appendAuditRecord(
            {
              ...audit,
              outcome: saved ? "success" : "failure",
              reason: saved ? audit.reason : "Enquiry revision conflict.",
            },
            {
              repository: new AuditRecordMongoRepository(
                database,
                new Sha256AuditIntegrityVerifier(),
                session,
              ),
            },
          );
          return saved;
        });
      } finally {
        await session.endSession();
      }
    },
    recordAudit: (input: Parameters<typeof appendAuditRecord>[0]) =>
      appendAuditRecord(input, { repository: auditRecords }),
  } as const;
}

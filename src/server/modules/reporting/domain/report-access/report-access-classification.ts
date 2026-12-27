import {
  type OrganizationPermission,
  type OrganizationRole,
  organizationRoles,
  roleHasOrganizationPermission,
} from "@/server/modules/organizations";

export const reportOperations = [
  "view",
  "download",
  "export",
  "external_share",
] as const;

export type ReportOperation = (typeof reportOperations)[number];

const operationCapability: Readonly<
  Record<ReportOperation, OrganizationPermission>
> = {
  view: "reports:view",
  download: "reports:download",
  export: "reports:export",
  external_share: "reports:share",
};

export const reportOperationLabels: Readonly<Record<ReportOperation, string>> =
  {
    view: "View reports",
    download: "Download reports",
    export: "Export reports",
    external_share: "Share reports externally",
  };

/**
 * View, download, export and external sharing are separate permissions. In
 * Release 1 only view is granted, to Owner, Admin, Coordinator and Teacher.
 */
export function canRolePerformReportOperation(
  role: OrganizationRole,
  operation: ReportOperation,
): boolean {
  return roleHasOrganizationPermission(role, operationCapability[operation]);
}

export function canPerformReportOperation(
  roles: readonly OrganizationRole[],
  operation: ReportOperation,
): boolean {
  return roles.some((role) => canRolePerformReportOperation(role, operation));
}

export function authorizedReportOperations(
  roles: readonly OrganizationRole[],
): readonly ReportOperation[] {
  return reportOperations.filter((operation) =>
    canPerformReportOperation(roles, operation),
  );
}

export const reportAccessMatrix: Readonly<
  Record<OrganizationRole, Readonly<Record<ReportOperation, boolean>>>
> = Object.freeze(
  Object.fromEntries(
    organizationRoles.map((role) => [
      role,
      Object.freeze(
        Object.fromEntries(
          reportOperations.map((operation) => [
            operation,
            canRolePerformReportOperation(role, operation),
          ]),
        ) as Record<ReportOperation, boolean>,
      ),
    ]),
  ) as Record<OrganizationRole, Record<ReportOperation, boolean>>,
);

export class ReportAccessDeniedError extends Error {
  constructor(message = "Report access is not authorized.") {
    super(message);
    this.name = "ReportAccessDeniedError";
  }
}

export class ReportOperationNotPermittedError extends Error {
  constructor(operation: ReportOperation) {
    super(
      `Report ${operation.replace("_", " ")} is not available in this release.`,
    );
    this.name = "ReportOperationNotPermittedError";
  }
}

export function assertReportOperationPermitted(
  roles: readonly OrganizationRole[],
  operation: ReportOperation,
): void {
  if (!canPerformReportOperation(roles, operation)) {
    throw new ReportOperationNotPermittedError(operation);
  }
}

export function assertReportViewAccess(
  roles: readonly OrganizationRole[],
): void {
  if (!canPerformReportOperation(roles, "view")) {
    throw new ReportAccessDeniedError();
  }
}

import { randomUUID } from "node:crypto";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  activateOperationalProcedure,
  addWorkItemNote,
  assignWorkItem,
  type ChangeRequest,
  changeWorkItemPriority,
  changeWorkItemStatus,
  createChangeRequest,
  createOperationalProcedure,
  createPlatformIncident,
  createReleaseRecord,
  createWorkItem,
  type OperationalProcedure,
  OperationalRecordInvariantError,
  type OperationPriority,
  type PlatformIncident,
  type ProcedureStatus,
  type ReleaseRecord,
  recordDeploymentHistory,
  retireOperationalProcedure,
  setChangeRequestStatus,
  setWorkItemDueDate,
  submitOperationalProcedure,
  updateIncidentStatus,
  type WorkItem,
  type WorkItemStatus,
  type WorkQueue,
} from "../../domain/operations/operational-records";
import {
  createPlatformSettingChange,
  isPlatformSettingKey,
  type PlatformSettingEntry,
  PlatformSettingInvariantError,
  resolveEffectiveSettings,
} from "../../domain/settings/platform-setting";
import type { ApprovalRepository } from "../../ports/approval-repository";
import type { OperationsRepository } from "../../ports/operations-repository";
import type { StaffPermissionCatalog } from "../../ports/staff-permission-policy";
import type { StaffRepository } from "../../ports/staff-repository";
import {
  mapApprovalError,
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
} from "../approvals/manage-approvals";
import { resolveStaffCapabilities } from "../staff-governance/staff-capabilities";

export type OperationsDependencies = Readonly<{
  repository: OperationsRepository;
  approvals: ApprovalRepository;
  staff: StaffRepository;
  catalog: StaffPermissionCatalog;
  now?: () => Date;
}>;

function nowOf(dependencies: OperationsDependencies): Date {
  return dependencies.now?.() ?? new Date();
}
function invalid(message: string): never {
  throw new ApplicationError(applicationErrorCodes.validation, message);
}
function forbidden(message: string): never {
  throw new ApplicationError(applicationErrorCodes.forbidden, message);
}
function conflict(message: string): never {
  throw new ApplicationError(applicationErrorCodes.conflict, message);
}
function notFound(message: string): never {
  throw new ApplicationError(applicationErrorCodes.notFound, message);
}

async function authorize(
  actorUserId: string,
  capability: "operations.manage" | "settings.manage",
  dependencies: OperationsDependencies,
) {
  const resolved = await resolveStaffCapabilities(actorUserId, {
    staff: dependencies.staff,
    catalog: dependencies.catalog,
    at: nowOf(dependencies),
  });
  if (!resolved.capabilityCodes.includes(capability)) {
    forbidden("The actor is not authorized for this operational operation.");
  }
  return resolved;
}

function approvalDependencies(dependencies: OperationsDependencies) {
  return {
    approvals: dependencies.approvals,
    staff: dependencies.staff,
    catalog: dependencies.catalog,
    now: dependencies.now,
  };
}

export async function createOperationalWorkItem(
  input: Readonly<{
    title: string;
    description?: string;
    queue: WorkQueue;
    priority: OperationPriority;
    assignedUserId?: string | null;
    assignedRole?: string | null;
    dueAt?: Date | null;
    sourceEventKey?: string | null;
    actorUserId: string;
  }>,
  dependencies: OperationsDependencies,
): Promise<WorkItem> {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  if (input.sourceEventKey) {
    const existing = await dependencies.repository.findWorkItemBySourceEventKey(
      input.sourceEventKey,
    );
    if (existing) return existing;
  }
  let item: WorkItem;
  try {
    item = createWorkItem({
      id: randomUUID(),
      title: input.title,
      description: input.description,
      queue: input.queue,
      priority: input.priority,
      assignedUserId: input.assignedUserId ?? null,
      assignedRole: input.assignedRole ?? null,
      dueAt: input.dueAt ?? null,
      sourceEventKey: input.sourceEventKey ?? null,
      createdByUserId: input.actorUserId,
      createdAt: nowOf(dependencies),
    });
  } catch (error) {
    if (error instanceof OperationalRecordInvariantError)
      invalid(error.message);
    throw error;
  }
  await dependencies.repository.insertWorkItem(item);
  return item;
}

async function loadWorkItem(id: string, dependencies: OperationsDependencies) {
  const item = await dependencies.repository.findWorkItemById(id);
  if (!item) notFound("The work item was not found.");
  return item;
}

async function saveWorkItem(
  item: WorkItem,
  expectedRevision: number,
  dependencies: OperationsDependencies,
) {
  const saved = await dependencies.repository.saveWorkItem(
    item,
    expectedRevision,
  );
  if (!saved) conflict("The work item changed while it was updated.");
  return item;
}

export async function assignOperationalWorkItem(
  input: Readonly<{
    workItemId: string;
    assignedUserId: string | null;
    assignedRole: string | null;
    note?: string;
    actorUserId: string;
  }>,
  dependencies: OperationsDependencies,
) {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  const item = await loadWorkItem(input.workItemId, dependencies);
  let updated: WorkItem;
  try {
    updated = assignWorkItem(item, {
      at: nowOf(dependencies),
      actorUserId: input.actorUserId,
      assignedUserId: input.assignedUserId,
      assignedRole: input.assignedRole,
      note: input.note,
    });
  } catch (error) {
    if (error instanceof OperationalRecordInvariantError)
      invalid(error.message);
    throw error;
  }
  return saveWorkItem(updated, item.revision, dependencies);
}

export async function changeOperationalWorkItemPriority(
  input: Readonly<{
    workItemId: string;
    priority: OperationPriority;
    actorUserId: string;
  }>,
  dependencies: OperationsDependencies,
) {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  const item = await loadWorkItem(input.workItemId, dependencies);
  const updated = changeWorkItemPriority(item, {
    at: nowOf(dependencies),
    actorUserId: input.actorUserId,
    priority: input.priority,
  });
  return saveWorkItem(updated, item.revision, dependencies);
}

export async function changeOperationalWorkItemStatus(
  input: Readonly<{
    workItemId: string;
    status: WorkItemStatus;
    actorUserId: string;
  }>,
  dependencies: OperationsDependencies,
) {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  const item = await loadWorkItem(input.workItemId, dependencies);
  const updated = changeWorkItemStatus(item, {
    at: nowOf(dependencies),
    actorUserId: input.actorUserId,
    status: input.status,
  });
  return saveWorkItem(updated, item.revision, dependencies);
}

export async function setOperationalWorkItemDueDate(
  input: Readonly<{
    workItemId: string;
    dueAt: Date | null;
    actorUserId: string;
  }>,
  dependencies: OperationsDependencies,
) {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  const item = await loadWorkItem(input.workItemId, dependencies);
  let updated: WorkItem;
  try {
    updated = setWorkItemDueDate(item, {
      at: nowOf(dependencies),
      actorUserId: input.actorUserId,
      dueAt: input.dueAt,
    });
  } catch (error) {
    if (error instanceof OperationalRecordInvariantError)
      invalid(error.message);
    throw error;
  }
  return saveWorkItem(updated, item.revision, dependencies);
}

export async function addOperationalWorkItemNote(
  input: Readonly<{
    workItemId: string;
    note: string;
    actorUserId: string;
  }>,
  dependencies: OperationsDependencies,
) {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  const item = await loadWorkItem(input.workItemId, dependencies);
  let updated: WorkItem;
  try {
    updated = addWorkItemNote(item, {
      at: nowOf(dependencies),
      actorUserId: input.actorUserId,
      note: input.note,
    });
  } catch (error) {
    if (error instanceof OperationalRecordInvariantError)
      invalid(error.message);
    throw error;
  }
  return saveWorkItem(updated, item.revision, dependencies);
}

export async function openPlatformIncident(
  input: Readonly<{
    id?: string;
    title: string;
    summary: string;
    severity: OperationPriority;
    ownerUserId?: string | null;
    source?: PlatformIncident["source"];
    sourceReference?: string | null;
    actorUserId: string;
  }>,
  dependencies: OperationsDependencies,
): Promise<PlatformIncident> {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  let incident: PlatformIncident;
  try {
    incident = createPlatformIncident({
      id: input.id ?? randomUUID(),
      title: input.title,
      summary: input.summary,
      severity: input.severity,
      ownerUserId: input.ownerUserId ?? null,
      source: input.source ?? "manual",
      sourceReference: input.sourceReference ?? null,
      openedAt: nowOf(dependencies),
      actorUserId: input.actorUserId,
    });
  } catch (error) {
    if (error instanceof OperationalRecordInvariantError)
      invalid(error.message);
    throw error;
  }
  await dependencies.repository.insertIncident(incident);
  return incident;
}

export async function changePlatformIncidentStatus(
  input: Readonly<{
    incidentId: string;
    status: PlatformIncident["status"];
    note?: string;
    actorUserId: string;
  }>,
  dependencies: OperationsDependencies,
) {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  const incident = await dependencies.repository.findIncidentById(
    input.incidentId,
  );
  if (!incident) notFound("The incident was not found.");
  const updated = updateIncidentStatus(incident, {
    at: nowOf(dependencies),
    actorUserId: input.actorUserId,
    status: input.status,
    note: input.note,
  });
  const saved = await dependencies.repository.saveIncident(
    updated,
    incident.revision,
  );
  if (!saved) conflict("The incident changed while it was updated.");
  return updated;
}

export async function createOperationalChangeRequest(
  input: Readonly<{
    title: string;
    description: string;
    risk: OperationPriority;
    rollbackPlan: string;
    mitigation: string;
    actorUserId: string;
  }>,
  dependencies: OperationsDependencies,
): Promise<ChangeRequest> {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  let change: ChangeRequest;
  try {
    change = createChangeRequest({
      id: randomUUID(),
      title: input.title,
      description: input.description,
      risk: input.risk,
      rollbackPlan: input.rollbackPlan,
      mitigation: input.mitigation,
      createdByUserId: input.actorUserId,
      createdAt: nowOf(dependencies),
    });
  } catch (error) {
    if (error instanceof OperationalRecordInvariantError)
      invalid(error.message);
    throw error;
  }
  await dependencies.repository.insertChangeRequest(change);
  return change;
}

export async function setOperationalChangeRequestStatus(
  input: Readonly<{
    changeRequestId: string;
    status: ChangeRequest["status"];
    approvalRequestId?: string | null;
    actorUserId: string;
  }>,
  dependencies: OperationsDependencies,
) {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  const change = await dependencies.repository.findChangeRequestById(
    input.changeRequestId,
  );
  if (!change) notFound("The change request was not found.");

  let approval: Awaited<ReturnType<typeof requireApprovedExecution>> | null =
    null;
  if (input.status === "approved") {
    if (!input.approvalRequestId) {
      invalid(
        "Approving a change request requires an approved approval request.",
      );
    }
    try {
      approval = await requireApprovedExecution(
        {
          approvalRequestId: input.approvalRequestId,
          executorUserId: input.actorUserId,
          actionType: "platform_configuration_change",
          targetType: "change_request",
          targetId: change.id,
          targetVersion: null,
          scope: "change-request",
          payload: {
            changeRequestId: change.id,
            title: change.title,
            risk: change.risk,
          },
        },
        approvalDependencies(dependencies),
      );
    } catch (error) {
      mapApprovalError(error);
    }
  }

  let updated: ChangeRequest;
  try {
    updated = setChangeRequestStatus(change, {
      at: nowOf(dependencies),
      status: input.status,
      approvalRequestId: input.approvalRequestId ?? null,
    });
  } catch (error) {
    if (error instanceof OperationalRecordInvariantError)
      invalid(error.message);
    throw error;
  }
  const saved = await dependencies.repository.saveChangeRequest(
    updated,
    change.revision,
  );
  if (!saved) conflict("The change request changed while it was updated.");
  if (approval) {
    await markApprovalExecutedRecord(
      approval,
      { executedByUserId: input.actorUserId },
      approvalDependencies(dependencies),
    );
  }
  return updated;
}

export async function createOperationalRelease(
  input: Readonly<{
    version: string;
    summary: string;
    readinessChecklist: readonly Readonly<{
      label: string;
      status: "pending" | "met" | "not-applicable";
      note?: string | null;
    }>[];
    rollbackPlan: string;
    actorUserId: string;
  }>,
  dependencies: OperationsDependencies,
): Promise<ReleaseRecord> {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  let release: ReleaseRecord;
  try {
    release = createReleaseRecord({
      id: randomUUID(),
      version: input.version,
      summary: input.summary,
      readinessChecklist: input.readinessChecklist,
      rollbackPlan: input.rollbackPlan,
      createdByUserId: input.actorUserId,
      createdAt: nowOf(dependencies),
    });
  } catch (error) {
    if (error instanceof OperationalRecordInvariantError)
      invalid(error.message);
    throw error;
  }
  await dependencies.repository.insertRelease(release);
  return release;
}

export async function recordReleaseDeployment(
  input: Readonly<{
    releaseId: string;
    version: string;
    environment: string;
    outcome: "planned" | "succeeded" | "failed" | "rolled-back";
    note: string;
    actorUserId: string;
  }>,
  dependencies: OperationsDependencies,
) {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  const release = await dependencies.repository.findReleaseById(
    input.releaseId,
  );
  if (!release) notFound("The release record was not found.");
  let updated: ReleaseRecord;
  try {
    updated = recordDeploymentHistory(release, {
      at: nowOf(dependencies),
      version: input.version,
      environment: input.environment,
      outcome: input.outcome,
      recordedByUserId: input.actorUserId,
      note: input.note,
    });
  } catch (error) {
    if (error instanceof OperationalRecordInvariantError)
      invalid(error.message);
    throw error;
  }
  const saved = await dependencies.repository.saveRelease(
    updated,
    release.revision,
  );
  if (!saved) conflict("The release record changed while it was updated.");
  return updated;
}

export async function createOperationalProcedureDraft(
  input: Readonly<{
    title: string;
    body: string;
    version?: number;
    previousProcedureId?: string | null;
    actorUserId: string;
  }>,
  dependencies: OperationsDependencies,
): Promise<OperationalProcedure> {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  let procedure: OperationalProcedure;
  try {
    procedure = createOperationalProcedure({
      id: randomUUID(),
      title: input.title,
      body: input.body,
      version: input.version,
      previousProcedureId: input.previousProcedureId ?? null,
      authorUserId: input.actorUserId,
      createdAt: nowOf(dependencies),
    });
  } catch (error) {
    if (error instanceof OperationalRecordInvariantError)
      invalid(error.message);
    throw error;
  }
  await dependencies.repository.insertProcedure(procedure);
  return procedure;
}

export async function submitOperationalProcedureDraft(
  input: Readonly<{ procedureId: string; actorUserId: string }>,
  dependencies: OperationsDependencies,
) {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  const procedure = await dependencies.repository.findProcedureById(
    input.procedureId,
  );
  if (!procedure) notFound("The procedure was not found.");
  let updated: OperationalProcedure;
  try {
    updated = submitOperationalProcedure(procedure, {
      at: nowOf(dependencies),
    });
  } catch (error) {
    if (error instanceof OperationalRecordInvariantError)
      conflict(error.message);
    throw error;
  }
  const saved = await dependencies.repository.saveProcedure(
    updated,
    procedure.revision,
  );
  if (!saved) conflict("The procedure changed while it was updated.");
  return updated;
}

export async function requestProcedureActivation(
  input: Readonly<{
    procedureId: string;
    actorUserId: string;
  }>,
  dependencies: OperationsDependencies,
) {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  const procedure = await dependencies.repository.findProcedureById(
    input.procedureId,
  );
  if (!procedure) notFound("The procedure was not found.");
  if (procedure.status !== "submitted") {
    conflict("Only a submitted procedure can be sent for approval.");
  }
  try {
    return await requestApproval(
      {
        actionType: "procedure_activation",
        summary: `Activate procedure ${procedure.title} v${procedure.version}`,
        reason: `Procedure activation requested by its author.`,
        targetType: "procedure",
        targetId: procedure.id,
        targetVersion: String(procedure.version),
        scope: "procedure-activation",
        payload: {
          procedureId: procedure.id,
          title: procedure.title,
          version: procedure.version,
        },
        requesterUserId: input.actorUserId,
        subjectUserIds: [procedure.authorUserId],
        conflictedUserIds: [procedure.authorUserId],
      },
      approvalDependencies(dependencies),
    );
  } catch (error) {
    mapApprovalError(error);
  }
}

export async function activateOperationalProcedureWithApproval(
  input: Readonly<{
    procedureId: string;
    approvalRequestId: string;
    activatedByUserId: string;
  }>,
  dependencies: OperationsDependencies,
) {
  await authorize(input.activatedByUserId, "settings.manage", dependencies);
  const procedure = await dependencies.repository.findProcedureById(
    input.procedureId,
  );
  if (!procedure) notFound("The procedure was not found.");
  if (procedure.authorUserId === input.activatedByUserId) {
    forbidden("An author cannot independently approve their own procedure.");
  }
  let approval: Awaited<ReturnType<typeof requireApprovedExecution>>;
  try {
    approval = await requireApprovedExecution(
      {
        approvalRequestId: input.approvalRequestId,
        executorUserId: input.activatedByUserId,
        actionType: "procedure_activation",
        targetType: "procedure",
        targetId: procedure.id,
        targetVersion: String(procedure.version),
        scope: "procedure-activation",
        payload: {
          procedureId: procedure.id,
          title: procedure.title,
          version: procedure.version,
        },
      },
      approvalDependencies(dependencies),
    );
  } catch (error) {
    mapApprovalError(error);
  }
  if (approval.decidedByUserId === procedure.authorUserId) {
    forbidden("An author cannot independently approve their own procedure.");
  }
  let updated: OperationalProcedure;
  try {
    updated = activateOperationalProcedure(procedure, {
      at: nowOf(dependencies),
      approvedByUserId: input.activatedByUserId,
      approvalRequestId: approval.id,
    });
  } catch (error) {
    if (error instanceof OperationalRecordInvariantError)
      conflict(error.message);
    throw error;
  }
  const saved = await dependencies.repository.saveProcedure(
    updated,
    procedure.revision,
  );
  if (!saved) conflict("The procedure changed during activation.");
  await markApprovalExecutedRecord(
    approval,
    { executedByUserId: input.activatedByUserId },
    approvalDependencies(dependencies),
  );
  return updated;
}

export async function retireOperationalProcedureById(
  input: Readonly<{ procedureId: string; actorUserId: string }>,
  dependencies: OperationsDependencies,
) {
  await authorize(input.actorUserId, "operations.manage", dependencies);
  const procedure = await dependencies.repository.findProcedureById(
    input.procedureId,
  );
  if (!procedure) notFound("The procedure was not found.");
  let updated: OperationalProcedure;
  try {
    updated = retireOperationalProcedure(procedure, {
      at: nowOf(dependencies),
    });
  } catch (error) {
    if (error instanceof OperationalRecordInvariantError)
      conflict(error.message);
    throw error;
  }
  const saved = await dependencies.repository.saveProcedure(
    updated,
    procedure.revision,
  );
  if (!saved) conflict("The procedure changed while it was retired.");
  return updated;
}

export async function proposePlatformSettingChange(
  input: Readonly<{
    key: string;
    value: string;
    actorUserId: string;
  }>,
  dependencies: OperationsDependencies,
) {
  await authorize(input.actorUserId, "settings.manage", dependencies);
  if (!isPlatformSettingKey(input.key)) {
    invalid("The setting is not an approved editable operational setting.");
  }
  let validatedValue: string;
  try {
    validatedValue = createPlatformSettingChange({
      id: "validation-only",
      key: input.key,
      value: input.value,
      previousValue: null,
      approvalRequestId: "validation-only",
      appliedByUserId: input.actorUserId,
      appliedAt: nowOf(dependencies),
    }).value;
  } catch (error) {
    if (error instanceof PlatformSettingInvariantError) invalid(error.message);
    throw error;
  }
  try {
    return await requestApproval(
      {
        actionType: "platform_configuration_change",
        summary: `Change platform setting ${input.key}`,
        reason: `Operational setting ${input.key} proposed for independent approval.`,
        targetType: "platform_setting",
        targetId: input.key,
        targetVersion: null,
        scope: "platform-settings",
        payload: { key: input.key, value: validatedValue },
        requesterUserId: input.actorUserId,
      },
      approvalDependencies(dependencies),
    );
  } catch (error) {
    mapApprovalError(error);
  }
}

export async function applyPlatformSettingChange(
  input: Readonly<{
    approvalRequestId: string;
    key: string;
    value: string;
    appliedByUserId: string;
  }>,
  dependencies: OperationsDependencies,
): Promise<PlatformSettingEntry> {
  await authorize(input.appliedByUserId, "settings.manage", dependencies);
  if (!isPlatformSettingKey(input.key)) {
    invalid("The setting is not an approved editable operational setting.");
  }
  let entry: PlatformSettingEntry;
  try {
    entry = createPlatformSettingChange({
      id: randomUUID(),
      key: input.key,
      value: input.value,
      previousValue: null,
      approvalRequestId: "pending",
      appliedByUserId: input.appliedByUserId,
      appliedAt: nowOf(dependencies),
    });
  } catch (error) {
    if (error instanceof PlatformSettingInvariantError) invalid(error.message);
    throw error;
  }
  let approval: Awaited<ReturnType<typeof requireApprovedExecution>>;
  try {
    approval = await requireApprovedExecution(
      {
        approvalRequestId: input.approvalRequestId,
        executorUserId: input.appliedByUserId,
        actionType: "platform_configuration_change",
        targetType: "platform_setting",
        targetId: input.key,
        targetVersion: null,
        scope: "platform-settings",
        payload: { key: input.key, value: entry.value },
      },
      approvalDependencies(dependencies),
    );
  } catch (error) {
    mapApprovalError(error);
  }

  const existing = resolveEffectiveSettings(
    await dependencies.repository.listSettingEntries(),
  );
  const previousValue = existing[entry.key]?.value ?? null;
  const applied = createPlatformSettingChange({
    id: entry.id,
    key: entry.key,
    value: entry.value,
    previousValue,
    approvalRequestId: approval.id,
    appliedByUserId: input.appliedByUserId,
    appliedAt: entry.appliedAt,
  });
  await dependencies.repository.insertSettingEntry(applied);
  await markApprovalExecutedRecord(
    approval,
    { executedByUserId: input.appliedByUserId },
    approvalDependencies(dependencies),
  );
  return applied;
}

export function settingStatusLabel(status: ProcedureStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export const operationPriorities = ["P0", "P1", "P2", "P3"] as const;
export type OperationPriority = (typeof operationPriorities)[number];
export const priorityDescriptions: Readonly<Record<OperationPriority, string>> =
  {
    P0: "Critical",
    P1: "High",
    P2: "Normal",
    P3: "Low",
  };

export const workQueues = [
  "support",
  "trust_safety",
  "operations",
  "governance",
  "platform",
] as const;
export type WorkQueue = (typeof workQueues)[number];
export const workQueueLabels: Readonly<Record<WorkQueue, string>> = {
  support: "Support",
  trust_safety: "Trust & Safety",
  operations: "Operations",
  governance: "Governance",
  platform: "Platform",
};

export const workItemStatuses = [
  "open",
  "in_progress",
  "blocked",
  "done",
] as const;
export type WorkItemStatus = (typeof workItemStatuses)[number];

export type WorkItemHistoryEntry = Readonly<{
  at: Date;
  actorUserId: string;
  action:
    | "created"
    | "assigned"
    | "handed-off"
    | "priority-changed"
    | "status-changed"
    | "due-date-set"
    | "note-added";
  detail: string;
}>;

export type WorkItem = Readonly<{
  id: string;
  title: string;
  description: string;
  queue: WorkQueue;
  priority: OperationPriority;
  status: WorkItemStatus;
  assignedUserId: string | null;
  assignedRole: string | null;
  dueAt: Date | null;
  /** Stable key for event-generated tasks; guarantees idempotent creation. */
  sourceEventKey: string | null;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
  history: readonly WorkItemHistoryEntry[];
  revision: number;
}>;

export class OperationalRecordInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OperationalRecordInvariantError";
  }
}

function boundedText(value: string, max: number, label: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) {
    throw new OperationalRecordInvariantError(
      `${label} must be non-empty and at most ${max} characters.`,
    );
  }
  return trimmed;
}

export function createWorkItem(
  input: Readonly<{
    id: string;
    title: string;
    description?: string;
    queue: WorkQueue;
    priority: OperationPriority;
    assignedUserId?: string | null;
    assignedRole?: string | null;
    dueAt?: Date | null;
    sourceEventKey?: string | null;
    createdByUserId: string;
    createdAt: Date;
  }>,
): WorkItem {
  if (!input.id.trim() || !input.createdByUserId.trim()) {
    throw new OperationalRecordInvariantError(
      "A work item requires valid identifiers.",
    );
  }
  if (!workQueues.includes(input.queue)) {
    throw new OperationalRecordInvariantError("A work item requires a queue.");
  }
  if (!operationPriorities.includes(input.priority)) {
    throw new OperationalRecordInvariantError(
      "A work item requires a P0–P3 priority.",
    );
  }
  if (input.dueAt && Number.isNaN(input.dueAt.getTime())) {
    throw new OperationalRecordInvariantError(
      "A manual due date must be a valid date.",
    );
  }
  const title = boundedText(input.title, 200, "Work item title");
  const description = (input.description ?? "").trim();
  if (description.length > 4000) {
    throw new OperationalRecordInvariantError(
      "Work item description must be at most 4000 characters.",
    );
  }
  return Object.freeze({
    id: input.id,
    title,
    description,
    queue: input.queue,
    priority: input.priority,
    status: "open" as const,
    assignedUserId: input.assignedUserId?.trim() || null,
    assignedRole: input.assignedRole?.trim() || null,
    dueAt: input.dueAt ? new Date(input.dueAt.getTime()) : null,
    sourceEventKey: input.sourceEventKey?.trim() || null,
    createdByUserId: input.createdByUserId,
    createdAt: new Date(input.createdAt.getTime()),
    updatedAt: new Date(input.createdAt.getTime()),
    history: Object.freeze([
      Object.freeze({
        at: new Date(input.createdAt.getTime()),
        actorUserId: input.createdByUserId,
        action: "created" as const,
        detail: input.sourceEventKey
          ? `Created from event ${input.sourceEventKey}.`
          : "Created manually.",
      }),
    ]),
    revision: 1,
  });
}

function appendWorkItem(
  item: WorkItem,
  at: Date,
  actorUserId: string,
  action: WorkItemHistoryEntry["action"],
  detail: string,
  changes: Partial<WorkItem>,
): WorkItem {
  if (Number.isNaN(at.getTime()) || !actorUserId.trim()) {
    throw new OperationalRecordInvariantError(
      "A work item change requires a valid time and actor.",
    );
  }
  return Object.freeze({
    ...item,
    ...changes,
    updatedAt: new Date(at.getTime()),
    history: Object.freeze([
      ...item.history,
      Object.freeze({
        at: new Date(at.getTime()),
        actorUserId,
        action,
        detail,
      }),
    ]),
    revision: item.revision + 1,
  });
}

export function assignWorkItem(
  item: WorkItem,
  input: Readonly<{
    at: Date;
    actorUserId: string;
    assignedUserId: string | null;
    assignedRole?: string | null;
    note?: string;
  }>,
): WorkItem {
  if (!input.assignedUserId && !input.assignedRole) {
    throw new OperationalRecordInvariantError(
      "An assignment requires an individual assignee or a shared role queue.",
    );
  }
  const handoff = item.assignedUserId !== null || item.assignedRole !== null;
  const detail = input.assignedUserId
    ? `Assigned to individual ${input.assignedUserId}${input.note ? `: ${input.note}` : ""}`
    : `Assigned to shared role queue ${input.assignedRole}${input.note ? `: ${input.note}` : ""}`;
  return appendWorkItem(
    item,
    input.at,
    input.actorUserId,
    handoff ? "handed-off" : "assigned",
    detail,
    {
      assignedUserId: input.assignedUserId,
      assignedRole: input.assignedUserId ? null : (input.assignedRole ?? null),
      status: item.status === "open" ? "in_progress" : item.status,
    },
  );
}

export function changeWorkItemPriority(
  item: WorkItem,
  input: Readonly<{
    at: Date;
    actorUserId: string;
    priority: OperationPriority;
  }>,
): WorkItem {
  if (!operationPriorities.includes(input.priority)) {
    throw new OperationalRecordInvariantError(
      "A work item requires a P0–P3 priority.",
    );
  }
  return appendWorkItem(
    item,
    input.at,
    input.actorUserId,
    "priority-changed",
    `Priority changed from ${item.priority} to ${input.priority}.`,
    { priority: input.priority },
  );
}

export function changeWorkItemStatus(
  item: WorkItem,
  input: Readonly<{ at: Date; actorUserId: string; status: WorkItemStatus }>,
): WorkItem {
  if (!workItemStatuses.includes(input.status)) {
    throw new OperationalRecordInvariantError(
      "The requested work item status is not approved.",
    );
  }
  return appendWorkItem(
    item,
    input.at,
    input.actorUserId,
    "status-changed",
    `Status changed from ${item.status} to ${input.status}.`,
    { status: input.status },
  );
}

export function setWorkItemDueDate(
  item: WorkItem,
  input: Readonly<{ at: Date; actorUserId: string; dueAt: Date | null }>,
): WorkItem {
  if (input.dueAt && Number.isNaN(input.dueAt.getTime())) {
    throw new OperationalRecordInvariantError(
      "A manual due date must be a valid date.",
    );
  }
  return appendWorkItem(
    item,
    input.at,
    input.actorUserId,
    "due-date-set",
    input.dueAt
      ? `Manual due date set to ${input.dueAt.toISOString()}.`
      : "Manual due date cleared.",
    { dueAt: input.dueAt ? new Date(input.dueAt.getTime()) : null },
  );
}

export function addWorkItemNote(
  item: WorkItem,
  input: Readonly<{ at: Date; actorUserId: string; note: string }>,
): WorkItem {
  return appendWorkItem(
    item,
    input.at,
    input.actorUserId,
    "note-added",
    boundedText(input.note, 1000, "Work item note"),
    {},
  );
}

// Incidents, changes, releases and procedures -------------------------------

export const incidentStatuses = [
  "open",
  "mitigating",
  "monitoring",
  "resolved",
] as const;
export type IncidentStatus = (typeof incidentStatuses)[number];

export type IncidentTimelineEntry = Readonly<{
  at: Date;
  actorUserId: string;
  kind: "opened" | "status-changed" | "note" | "linked-record";
  detail: string;
}>;

export type PlatformIncident = Readonly<{
  id: string;
  title: string;
  summary: string;
  severity: OperationPriority;
  status: IncidentStatus;
  ownerUserId: string | null;
  source: "manual" | "audit-integrity" | "platform";
  sourceReference: string | null;
  linkedRecordIds: readonly string[];
  openedAt: Date;
  resolvedAt: Date | null;
  timeline: readonly IncidentTimelineEntry[];
  revision: number;
}>;

export function createPlatformIncident(
  input: Readonly<{
    id: string;
    title: string;
    summary: string;
    severity: OperationPriority;
    ownerUserId?: string | null;
    source?: PlatformIncident["source"];
    sourceReference?: string | null;
    openedAt: Date;
    actorUserId: string;
  }>,
): PlatformIncident {
  if (!claimIdentifier(input.id)) {
    throw new OperationalRecordInvariantError(
      "An incident requires a valid identifier.",
    );
  }
  if (!operationPriorities.includes(input.severity)) {
    throw new OperationalRecordInvariantError(
      "An incident requires a P0–P3 severity.",
    );
  }
  const summary = boundedText(input.summary, 4000, "Incident summary");
  return Object.freeze({
    id: input.id,
    title: boundedText(input.title, 200, "Incident title"),
    summary,
    severity: input.severity,
    status: "open" as const,
    ownerUserId: input.ownerUserId?.trim() || null,
    source: input.source ?? "manual",
    sourceReference: input.sourceReference?.trim() || null,
    linkedRecordIds: Object.freeze([]),
    openedAt: new Date(input.openedAt.getTime()),
    resolvedAt: null,
    timeline: Object.freeze([
      Object.freeze({
        at: new Date(input.openedAt.getTime()),
        actorUserId: input.actorUserId,
        kind: "opened" as const,
        detail: "Incident opened.",
      }),
    ]),
    revision: 1,
  });
}

export function updateIncidentStatus(
  incident: PlatformIncident,
  input: Readonly<{
    at: Date;
    actorUserId: string;
    status: IncidentStatus;
    note?: string;
  }>,
): PlatformIncident {
  if (!incidentStatuses.includes(input.status)) {
    throw new OperationalRecordInvariantError(
      "The incident status is not approved.",
    );
  }
  return Object.freeze({
    ...incident,
    status: input.status,
    resolvedAt:
      input.status === "resolved"
        ? new Date(input.at.getTime())
        : incident.resolvedAt,
    timeline: Object.freeze([
      ...incident.timeline,
      Object.freeze({
        at: new Date(input.at.getTime()),
        actorUserId: input.actorUserId,
        kind: "status-changed" as const,
        detail: `Status changed to ${input.status}${input.note ? `: ${input.note}` : ""}`,
      }),
    ]),
    revision: incident.revision + 1,
  });
}

function claimIdentifier(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$/.test(value);
}

export const changeRequestStatuses = [
  "draft",
  "submitted",
  "approved",
  "implemented",
  "rolled-back",
] as const;
export type ChangeRequestStatus = (typeof changeRequestStatuses)[number];

export type ChangeRequest = Readonly<{
  id: string;
  title: string;
  description: string;
  risk: OperationPriority;
  status: ChangeRequestStatus;
  rollbackPlan: string;
  mitigation: string;
  approvalRequestId: string | null;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
  revision: number;
}>;

export function createChangeRequest(
  input: Readonly<{
    id: string;
    title: string;
    description: string;
    risk: OperationPriority;
    rollbackPlan: string;
    mitigation: string;
    createdByUserId: string;
    createdAt: Date;
  }>,
): ChangeRequest {
  if (!claimIdentifier(input.id) || !operationPriorities.includes(input.risk)) {
    throw new OperationalRecordInvariantError(
      "A change request requires an identifier and approved risk level.",
    );
  }
  return Object.freeze({
    id: input.id,
    title: boundedText(input.title, 200, "Change title"),
    description: boundedText(input.description, 4000, "Change description"),
    risk: input.risk,
    status: "draft" as const,
    rollbackPlan: boundedText(input.rollbackPlan, 4000, "Rollback plan"),
    mitigation: boundedText(input.mitigation, 4000, "Mitigation"),
    approvalRequestId: null,
    createdByUserId: input.createdByUserId,
    createdAt: new Date(input.createdAt.getTime()),
    updatedAt: new Date(input.createdAt.getTime()),
    revision: 1,
  });
}

export function setChangeRequestStatus(
  change: ChangeRequest,
  input: Readonly<{
    at: Date;
    status: ChangeRequestStatus;
    approvalRequestId?: string | null;
  }>,
): ChangeRequest {
  if (!changeRequestStatuses.includes(input.status)) {
    throw new OperationalRecordInvariantError(
      "The change request status is not approved.",
    );
  }
  if (input.status === "approved" && !input.approvalRequestId) {
    throw new OperationalRecordInvariantError(
      "A change request can only be approved through an approved approval request.",
    );
  }
  return Object.freeze({
    ...change,
    status: input.status,
    approvalRequestId:
      input.approvalRequestId === undefined
        ? change.approvalRequestId
        : input.approvalRequestId,
    updatedAt: new Date(input.at.getTime()),
    revision: change.revision + 1,
  });
}

export type ReadinessChecklistItem = Readonly<{
  label: string;
  status: "pending" | "met" | "not-applicable";
  note: string | null;
}>;

export type DeploymentHistoryEntry = Readonly<{
  at: Date;
  version: string;
  environment: string;
  outcome: "planned" | "succeeded" | "failed" | "rolled-back";
  recordedByUserId: string;
  note: string;
}>;

export type ReleaseRecord = Readonly<{
  id: string;
  version: string;
  summary: string;
  status: "draft" | "readiness-review" | "ready" | "released" | "withdrawn";
  readinessChecklist: readonly ReadinessChecklistItem[];
  deploymentHistory: readonly DeploymentHistoryEntry[];
  rollbackPlan: string;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
  revision: number;
}>;

export function createReleaseRecord(
  input: Readonly<{
    id: string;
    version: string;
    summary: string;
    readinessChecklist: readonly Readonly<{
      label: string;
      status: ReadinessChecklistItem["status"];
      note?: string | null;
    }>[];
    rollbackPlan: string;
    createdByUserId: string;
    createdAt: Date;
  }>,
): ReleaseRecord {
  if (!claimIdentifier(input.id)) {
    throw new OperationalRecordInvariantError(
      "A release record requires a valid identifier.",
    );
  }
  return Object.freeze({
    id: input.id,
    version: boundedText(input.version, 60, "Release version"),
    summary: boundedText(input.summary, 2000, "Release summary"),
    status: "draft" as const,
    readinessChecklist: Object.freeze(
      input.readinessChecklist.map((item) =>
        Object.freeze({
          label: boundedText(item.label, 200, "Checklist label"),
          status: item.status,
          note: item.note?.trim() || null,
        }),
      ),
    ),
    deploymentHistory: Object.freeze([]),
    rollbackPlan: boundedText(input.rollbackPlan, 4000, "Rollback plan"),
    createdByUserId: input.createdByUserId,
    createdAt: new Date(input.createdAt.getTime()),
    updatedAt: new Date(input.createdAt.getTime()),
    revision: 1,
  });
}

export function recordDeploymentHistory(
  release: ReleaseRecord,
  input: Readonly<{
    at: Date;
    version: string;
    environment: string;
    outcome: DeploymentHistoryEntry["outcome"];
    recordedByUserId: string;
    note: string;
  }>,
): ReleaseRecord {
  return Object.freeze({
    ...release,
    deploymentHistory: Object.freeze([
      ...release.deploymentHistory,
      Object.freeze({
        at: new Date(input.at.getTime()),
        version: boundedText(input.version, 60, "Deployment version"),
        environment: boundedText(input.environment, 60, "Environment"),
        outcome: input.outcome,
        recordedByUserId: input.recordedByUserId,
        note: boundedText(input.note, 1000, "Deployment note"),
      }),
    ]),
    updatedAt: new Date(input.at.getTime()),
    revision: release.revision + 1,
  });
}

export const procedureStatuses = [
  "draft",
  "submitted",
  "active",
  "retired",
] as const;
export type ProcedureStatus = (typeof procedureStatuses)[number];

export type OperationalProcedure = Readonly<{
  id: string;
  title: string;
  body: string;
  version: number;
  status: ProcedureStatus;
  authorUserId: string;
  submittedAt: Date | null;
  approvalRequestId: string | null;
  activatedAt: Date | null;
  activatedByUserId: string | null;
  retiredAt: Date | null;
  previousProcedureId: string | null;
  createdAt: Date;
  updatedAt: Date;
  revision: number;
}>;

export function createOperationalProcedure(
  input: Readonly<{
    id: string;
    title: string;
    body: string;
    version?: number;
    authorUserId: string;
    previousProcedureId?: string | null;
    createdAt: Date;
  }>,
): OperationalProcedure {
  if (!claimIdentifier(input.id)) {
    throw new OperationalRecordInvariantError(
      "A procedure requires a valid identifier.",
    );
  }
  const version = input.version ?? 1;
  if (!Number.isInteger(version) || version < 1) {
    throw new OperationalRecordInvariantError(
      "A procedure requires a positive version number.",
    );
  }
  return Object.freeze({
    id: input.id,
    title: boundedText(input.title, 200, "Procedure title"),
    body: boundedText(input.body, 20000, "Procedure body"),
    version,
    status: "draft" as const,
    authorUserId: input.authorUserId,
    submittedAt: null,
    approvalRequestId: null,
    activatedAt: null,
    activatedByUserId: null,
    retiredAt: null,
    previousProcedureId: input.previousProcedureId ?? null,
    createdAt: new Date(input.createdAt.getTime()),
    updatedAt: new Date(input.createdAt.getTime()),
    revision: 1,
  });
}

export function submitOperationalProcedure(
  procedure: OperationalProcedure,
  input: Readonly<{ at: Date }>,
): OperationalProcedure {
  if (procedure.status !== "draft") {
    throw new OperationalRecordInvariantError(
      "Only a draft procedure can be submitted for approval.",
    );
  }
  return Object.freeze({
    ...procedure,
    status: "submitted" as const,
    submittedAt: new Date(input.at.getTime()),
    updatedAt: new Date(input.at.getTime()),
    revision: procedure.revision + 1,
  });
}

export function activateOperationalProcedure(
  procedure: OperationalProcedure,
  input: Readonly<{
    at: Date;
    approvedByUserId: string;
    approvalRequestId: string;
  }>,
): OperationalProcedure {
  if (procedure.status !== "submitted") {
    throw new OperationalRecordInvariantError(
      "Only a submitted procedure can be activated.",
    );
  }
  if (input.approvedByUserId === procedure.authorUserId) {
    throw new OperationalRecordInvariantError(
      "An author cannot independently approve their own procedure.",
    );
  }
  if (!input.approvalRequestId.trim()) {
    throw new OperationalRecordInvariantError(
      "Procedure activation requires an approved approval request.",
    );
  }
  return Object.freeze({
    ...procedure,
    status: "active" as const,
    approvalRequestId: input.approvalRequestId,
    activatedAt: new Date(input.at.getTime()),
    activatedByUserId: input.approvedByUserId,
    updatedAt: new Date(input.at.getTime()),
    revision: procedure.revision + 1,
  });
}

export function retireOperationalProcedure(
  procedure: OperationalProcedure,
  input: Readonly<{ at: Date }>,
): OperationalProcedure {
  if (procedure.status !== "active") {
    throw new OperationalRecordInvariantError(
      "Only an active procedure can be retired.",
    );
  }
  return Object.freeze({
    ...procedure,
    status: "retired" as const,
    retiredAt: new Date(input.at.getTime()),
    updatedAt: new Date(input.at.getTime()),
    revision: procedure.revision + 1,
  });
}

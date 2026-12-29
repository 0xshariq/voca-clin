import {
  noticeSources,
  pendingNotice,
} from "@/server/infrastructure/persistence/mongodb/notice-delivery";
import "server-only";

import type { ClientSession, Db, Document } from "mongodb";
import type {
  ChangeRequest,
  OperationalProcedure,
  PlatformIncident,
  ReleaseRecord,
  WorkItem,
} from "../../../domain/operations/operational-records";
import type { PlatformSettingEntry } from "../../../domain/settings/platform-setting";
import type { OperationsRepository } from "../../../ports/operations-repository";

export const workItemsCollection = noticeSources.queue;
export const incidentsCollection = "vc_platform_incidents";
export const changeRequestsCollection = "vc_change_requests";
export const releasesCollection = "vc_release_records";
export const proceduresCollection = "vc_operational_procedures";
export const platformSettingsCollection = "vc_platform_setting_entries";

type Stored<T> = Document & T & { _id: string };

export type Enquiry = {
  organisation: string;
  country: string;
  contact: string;
  email: string;
  message: string;
  notes?: { at: Date; actor: string; text: string }[];
};
export class OperationsMongoRepository implements OperationsRepository {
  constructor(private readonly database: Db) {}

  private collection<T>(name: string) {
    return this.database.collection<Stored<T>>(name);
  }

  async insertEnquiry(item: WorkItem, enquiry: Enquiry) {
    await this.collection<
      WorkItem & {
        enquiry: Enquiry;
        privateNotes: NonNullable<Enquiry["notes"]>;
      }
    >(workItemsCollection).insertOne({
      ...item,
      _id: item.id,
      enquiry,
      privateNotes: [],
      notice: { ...pendingNotice(item.revision), kind: "enquiry" },
    });
  }

  async listEnquiries(
    assignedUserId: string | null,
    cursor?: { createdAt: Date; id: string },
  ) {
    const records = await this.collection<
      WorkItem & {
        enquiry: Enquiry;
        privateNotes: NonNullable<Enquiry["notes"]>;
      }
    >(workItemsCollection)
      .find({
        enquiry: { $exists: true },
        ...(assignedUserId ? { assignedUserId } : {}),
        ...(cursor
          ? {
              $or: [
                { createdAt: { $lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, _id: { $lt: cursor.id } },
              ],
            }
          : {}),
      })
      .sort({ createdAt: -1, _id: -1 })
      .limit(51)
      .toArray();
    return records.map((record) => ({
      item: workItemFromDocument(record),
      enquiry: { ...record.enquiry, notes: record.privateNotes },
    }));
  }

  async findEnquiry(id: string, assignedUserId: string | null) {
    const record = await this.collection<WorkItem>(workItemsCollection).findOne(
      {
        _id: id,
        enquiry: { $exists: true },
        ...(assignedUserId ? { assignedUserId } : {}),
      },
      { projection: { enquiry: 0, privateNotes: 0 } },
    );
    return record ? workItemFromDocument(record) : null;
  }

  async insertWorkItem(item: WorkItem): Promise<void> {
    await this.collection<WorkItem>(workItemsCollection).insertOne({
      ...item,
      _id: item.id,
      notice: pendingNotice(item.revision),
    });
  }

  async findWorkItemById(id: string): Promise<WorkItem | null> {
    const document = await this.collection<WorkItem>(
      workItemsCollection,
    ).findOne({ _id: id });
    return document ? workItemFromDocument(document) : null;
  }

  async findWorkItemBySourceEventKey(key: string): Promise<WorkItem | null> {
    const document = await this.collection<WorkItem>(
      workItemsCollection,
    ).findOne({ sourceEventKey: key });
    return document ? workItemFromDocument(document) : null;
  }

  async listWorkItems(): Promise<readonly WorkItem[]> {
    const documents = await this.collection<WorkItem>(workItemsCollection)
      .find({})
      .sort({ createdAt: -1 })
      .toArray();
    return documents.map(workItemFromDocument);
  }

  async saveEnquiryTask(
    item: WorkItem,
    expectedRevision: number,
    note?: string,
    session?: ClientSession,
  ) {
    const result = await this.database
      .collection<
        WorkItem & {
          _id: string;
          enquiry: Enquiry;
          privateNotes: NonNullable<Enquiry["notes"]>;
        }
      >(workItemsCollection)
      .updateOne(
        {
          _id: item.id,
          revision: expectedRevision,
          enquiry: { $exists: true },
        },
        {
          ...(note
            ? {
                $push: {
                  privateNotes: {
                    at: item.updatedAt,
                    actor: item.history.at(-1)?.actorUserId ?? "",
                    text: note,
                  },
                },
              }
            : {}),
          $set: {
            status: item.status,
            assignedUserId: item.assignedUserId,
            ...handoff(item),
            ...(note
              ? {
                  notice: {
                    ...pendingNotice(item.revision),
                    kind: "enquiry",
                    followUp: true,
                  },
                }
              : {}),
            assignedRole: item.assignedRole,
            history: item.history,
            revision: item.revision,
            updatedAt: item.updatedAt,
          },
        },
        { session },
      );
    return result.matchedCount === 1;
  }

  async saveWorkItem(
    item: WorkItem,
    expectedRevision: number,
  ): Promise<boolean> {
    const result = await this.collection<WorkItem>(
      workItemsCollection,
    ).updateOne(
      { _id: item.id, revision: expectedRevision, enquiry: { $exists: false } },
      {
        $set: {
          title: item.title,
          description: item.description,
          queue: item.queue,
          priority: item.priority,
          status: item.status,
          assignedUserId: item.assignedUserId,
          ...handoff(item),
          assignedRole: item.assignedRole,
          dueAt: item.dueAt,
          updatedAt: item.updatedAt,
          history: item.history,
          revision: item.revision,
        },
      },
    );
    return result.matchedCount === 1;
  }

  async insertIncident(incident: PlatformIncident): Promise<void> {
    await this.collection<PlatformIncident>(incidentsCollection).insertOne({
      ...incident,
      _id: incident.id,
    });
  }

  async findIncidentById(id: string): Promise<PlatformIncident | null> {
    const document = await this.collection<PlatformIncident>(
      incidentsCollection,
    ).findOne({ _id: id });
    return document ? incidentFromDocument(document) : null;
  }

  async listIncidents(): Promise<readonly PlatformIncident[]> {
    const documents = await this.collection<PlatformIncident>(
      incidentsCollection,
    )
      .find({})
      .sort({ openedAt: -1 })
      .toArray();
    return documents.map(incidentFromDocument);
  }

  async saveIncident(
    incident: PlatformIncident,
    expectedRevision: number,
  ): Promise<boolean> {
    const result = await this.collection<PlatformIncident>(
      incidentsCollection,
    ).updateOne(
      { _id: incident.id, revision: expectedRevision },
      {
        $set: {
          status: incident.status,
          resolvedAt: incident.resolvedAt,
          timeline: incident.timeline,
          linkedRecordIds: incident.linkedRecordIds,
          ownerUserId: incident.ownerUserId,
          revision: incident.revision,
        },
      },
    );
    return result.matchedCount === 1;
  }

  async insertChangeRequest(change: ChangeRequest): Promise<void> {
    await this.collection<ChangeRequest>(changeRequestsCollection).insertOne({
      ...change,
      _id: change.id,
    });
  }

  async findChangeRequestById(id: string): Promise<ChangeRequest | null> {
    const document = await this.collection<ChangeRequest>(
      changeRequestsCollection,
    ).findOne({ _id: id });
    return document ? changeRequestFromDocument(document) : null;
  }

  async listChangeRequests(): Promise<readonly ChangeRequest[]> {
    const documents = await this.collection<ChangeRequest>(
      changeRequestsCollection,
    )
      .find({})
      .sort({ createdAt: -1 })
      .toArray();
    return documents.map(changeRequestFromDocument);
  }

  async saveChangeRequest(
    change: ChangeRequest,
    expectedRevision: number,
  ): Promise<boolean> {
    const result = await this.collection<ChangeRequest>(
      changeRequestsCollection,
    ).updateOne(
      { _id: change.id, revision: expectedRevision },
      {
        $set: {
          status: change.status,
          approvalRequestId: change.approvalRequestId,
          updatedAt: change.updatedAt,
          revision: change.revision,
        },
      },
    );
    return result.matchedCount === 1;
  }

  async insertRelease(release: ReleaseRecord): Promise<void> {
    await this.collection<ReleaseRecord>(releasesCollection).insertOne({
      ...release,
      _id: release.id,
    });
  }

  async findReleaseById(id: string): Promise<ReleaseRecord | null> {
    const document = await this.collection<ReleaseRecord>(
      releasesCollection,
    ).findOne({ _id: id });
    return document ? releaseFromDocument(document) : null;
  }

  async listReleases(): Promise<readonly ReleaseRecord[]> {
    const documents = await this.collection<ReleaseRecord>(releasesCollection)
      .find({})
      .sort({ createdAt: -1 })
      .toArray();
    return documents.map(releaseFromDocument);
  }

  async saveRelease(
    release: ReleaseRecord,
    expectedRevision: number,
  ): Promise<boolean> {
    const result = await this.collection<ReleaseRecord>(
      releasesCollection,
    ).updateOne(
      { _id: release.id, revision: expectedRevision },
      {
        $set: {
          status: release.status,
          readinessChecklist: release.readinessChecklist,
          deploymentHistory: release.deploymentHistory,
          updatedAt: release.updatedAt,
          revision: release.revision,
        },
      },
    );
    return result.matchedCount === 1;
  }

  async insertProcedure(procedure: OperationalProcedure): Promise<void> {
    await this.collection<OperationalProcedure>(proceduresCollection).insertOne(
      { ...procedure, _id: procedure.id },
    );
  }

  async findProcedureById(id: string): Promise<OperationalProcedure | null> {
    const document = await this.collection<OperationalProcedure>(
      proceduresCollection,
    ).findOne({ _id: id });
    return document ? procedureFromDocument(document) : null;
  }

  async listProcedures(): Promise<readonly OperationalProcedure[]> {
    const documents = await this.collection<OperationalProcedure>(
      proceduresCollection,
    )
      .find({})
      .sort({ createdAt: -1 })
      .toArray();
    return documents.map(procedureFromDocument);
  }

  async saveProcedure(
    procedure: OperationalProcedure,
    expectedRevision: number,
  ): Promise<boolean> {
    const result = await this.collection<OperationalProcedure>(
      proceduresCollection,
    ).updateOne(
      { _id: procedure.id, revision: expectedRevision },
      {
        $set: {
          status: procedure.status,
          submittedAt: procedure.submittedAt,
          approvalRequestId: procedure.approvalRequestId,
          activatedAt: procedure.activatedAt,
          activatedByUserId: procedure.activatedByUserId,
          retiredAt: procedure.retiredAt,
          updatedAt: procedure.updatedAt,
          revision: procedure.revision,
        },
      },
    );
    return result.matchedCount === 1;
  }

  async insertSettingEntry(entry: PlatformSettingEntry): Promise<void> {
    await this.collection<PlatformSettingEntry>(
      platformSettingsCollection,
    ).insertOne({ ...entry, _id: entry.id });
  }

  async listSettingEntries(): Promise<readonly PlatformSettingEntry[]> {
    const documents = await this.collection<PlatformSettingEntry>(
      platformSettingsCollection,
    )
      .find({})
      .sort({ appliedAt: 1 })
      .toArray();
    return documents.map((document) => ({
      id: document._id,
      key: document.key,
      value: document.value,
      previousValue: document.previousValue ?? null,
      approvalRequestId: document.approvalRequestId,
      appliedByUserId: document.appliedByUserId,
      appliedAt: document.appliedAt,
    }));
  }
}

function workItemFromDocument(document: Stored<WorkItem>): WorkItem {
  return {
    id: document._id,
    title: document.title,
    description: document.description ?? "",
    queue: document.queue,
    priority: document.priority,
    status: document.status,
    assignedUserId: document.assignedUserId ?? null,
    assignedRole: document.assignedRole ?? null,
    dueAt: document.dueAt ?? null,
    sourceEventKey: document.sourceEventKey ?? null,
    createdByUserId: document.createdByUserId,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
    history: document.history ?? [],
    revision: document.revision,
  };
}

function incidentFromDocument(
  document: Stored<PlatformIncident>,
): PlatformIncident {
  return {
    id: document._id,
    title: document.title,
    summary: document.summary,
    severity: document.severity,
    status: document.status,
    ownerUserId: document.ownerUserId ?? null,
    source: document.source ?? "manual",
    sourceReference: document.sourceReference ?? null,
    linkedRecordIds: document.linkedRecordIds ?? [],
    openedAt: document.openedAt,
    resolvedAt: document.resolvedAt ?? null,
    timeline: document.timeline ?? [],
    revision: document.revision,
  };
}

function changeRequestFromDocument(
  document: Stored<ChangeRequest>,
): ChangeRequest {
  return {
    id: document._id,
    title: document.title,
    description: document.description,
    risk: document.risk,
    status: document.status,
    rollbackPlan: document.rollbackPlan,
    mitigation: document.mitigation,
    approvalRequestId: document.approvalRequestId ?? null,
    createdByUserId: document.createdByUserId,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
    revision: document.revision,
  };
}

function releaseFromDocument(document: Stored<ReleaseRecord>): ReleaseRecord {
  return {
    id: document._id,
    version: document.version,
    summary: document.summary,
    status: document.status,
    readinessChecklist: document.readinessChecklist ?? [],
    deploymentHistory: document.deploymentHistory ?? [],
    rollbackPlan: document.rollbackPlan,
    createdByUserId: document.createdByUserId,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
    revision: document.revision,
  };
}

function procedureFromDocument(
  document: Stored<OperationalProcedure>,
): OperationalProcedure {
  return {
    id: document._id,
    title: document.title,
    body: document.body,
    version: document.version,
    status: document.status,
    authorUserId: document.authorUserId,
    submittedAt: document.submittedAt ?? null,
    approvalRequestId: document.approvalRequestId ?? null,
    activatedAt: document.activatedAt ?? null,
    activatedByUserId: document.activatedByUserId ?? null,
    retiredAt: document.retiredAt ?? null,
    previousProcedureId: document.previousProcedureId ?? null,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
    revision: document.revision,
  };
}

function handoff(item: WorkItem) {
  const action = item.history.at(-1)?.action;
  return action === "assigned" || action === "handed-off"
    ? { notice: pendingNotice(item.revision) }
    : {};
}

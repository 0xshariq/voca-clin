import type {
  ChangeRequest,
  OperationalProcedure,
  PlatformIncident,
  ReleaseRecord,
  WorkItem,
} from "../domain/operations/operational-records";
import type { PlatformSettingEntry } from "../domain/settings/platform-setting";

export interface OperationsRepository {
  insertWorkItem(item: WorkItem): Promise<void>;
  findWorkItemById(id: string): Promise<WorkItem | null>;
  findWorkItemBySourceEventKey(key: string): Promise<WorkItem | null>;
  listWorkItems(): Promise<readonly WorkItem[]>;
  saveWorkItem(item: WorkItem, expectedRevision: number): Promise<boolean>;

  insertIncident(incident: PlatformIncident): Promise<void>;
  findIncidentById(id: string): Promise<PlatformIncident | null>;
  listIncidents(): Promise<readonly PlatformIncident[]>;
  saveIncident(
    incident: PlatformIncident,
    expectedRevision: number,
  ): Promise<boolean>;

  insertChangeRequest(change: ChangeRequest): Promise<void>;
  findChangeRequestById(id: string): Promise<ChangeRequest | null>;
  listChangeRequests(): Promise<readonly ChangeRequest[]>;
  saveChangeRequest(
    change: ChangeRequest,
    expectedRevision: number,
  ): Promise<boolean>;

  insertRelease(release: ReleaseRecord): Promise<void>;
  findReleaseById(id: string): Promise<ReleaseRecord | null>;
  listReleases(): Promise<readonly ReleaseRecord[]>;
  saveRelease(
    release: ReleaseRecord,
    expectedRevision: number,
  ): Promise<boolean>;

  insertProcedure(procedure: OperationalProcedure): Promise<void>;
  findProcedureById(id: string): Promise<OperationalProcedure | null>;
  listProcedures(): Promise<readonly OperationalProcedure[]>;
  saveProcedure(
    procedure: OperationalProcedure,
    expectedRevision: number,
  ): Promise<boolean>;

  insertSettingEntry(entry: PlatformSettingEntry): Promise<void>;
  listSettingEntries(): Promise<readonly PlatformSettingEntry[]>;
}

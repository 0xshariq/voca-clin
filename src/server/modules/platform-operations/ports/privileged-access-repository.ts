import type {
  EmergencyAccessGrant,
  PrivilegedAccessGrant,
} from "../domain/privileged-access/privileged-access";

export interface PrivilegedAccessRepository {
  insertGrant(grant: PrivilegedAccessGrant): Promise<void>;
  findGrantById(id: string): Promise<PrivilegedAccessGrant | null>;
  listGrants(): Promise<readonly PrivilegedAccessGrant[]>;
  saveGrant(
    grant: PrivilegedAccessGrant,
    expectedRevision: number,
  ): Promise<boolean>;

  insertEmergencyGrant(grant: EmergencyAccessGrant): Promise<void>;
  findEmergencyGrantById(id: string): Promise<EmergencyAccessGrant | null>;
  listEmergencyGrants(): Promise<readonly EmergencyAccessGrant[]>;
  saveEmergencyGrant(
    grant: EmergencyAccessGrant,
    expectedRevision: number,
  ): Promise<boolean>;
}

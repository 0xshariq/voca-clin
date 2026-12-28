/**
 * Escalation boundary used when integrity cannot be established. The Platform
 * Operations module owns the incident record; audit oversight supplies the
 * deterministic incident identity so repeated verification is idempotent.
 */
export interface AuditIntegrityIncidentOpener {
  openIntegrityIncident(
    input: Readonly<{
      id: string;
      title: string;
      summary: string;
      sourceReference: string;
      openedAt: Date;
    }>,
  ): Promise<void>;
}

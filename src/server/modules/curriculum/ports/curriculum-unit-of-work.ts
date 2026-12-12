import type { AuditRecordRepository } from "@/server/modules/audit-oversight";
import type { CurriculumRepository } from "./curriculum-repository";

export type CurriculumRepositories = Readonly<{
  curricula: CurriculumRepository;
  auditRecords: AuditRecordRepository;
}>;

export interface CurriculumUnitOfWork {
  transact<T>(
    work: (repositories: CurriculumRepositories) => Promise<T>,
  ): Promise<T>;
}

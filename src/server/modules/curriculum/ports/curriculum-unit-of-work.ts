import type { AuditRecordRepository } from "@/server/modules/audit-oversight";
import type { ContentRegistryRepository } from "@/server/modules/governance";
import type { CurriculumRepository } from "./curriculum-repository";

export type CurriculumRepositories = Readonly<{
  curricula: CurriculumRepository;
  governanceContent: ContentRegistryRepository;
  auditRecords: AuditRecordRepository;
}>;

export interface CurriculumUnitOfWork {
  transact<T>(
    work: (repositories: CurriculumRepositories) => Promise<T>,
  ): Promise<T>;
}

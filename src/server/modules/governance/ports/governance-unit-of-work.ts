import type { AuditRecordRepository } from "@/server/modules/audit-oversight";
import type { ContentRegistryRepository } from "./content-registry-repository";
import type { ContentReviewRepository } from "./content-review-repository";
import type { ContentRightsRepository } from "./content-rights-repository";
import type { PublicationDecisionRepository } from "./publication-decision-repository";

export type GovernanceRepositories = Readonly<{
  content: ContentRegistryRepository;
  reviews: ContentReviewRepository;
  rights: ContentRightsRepository;
  publications: PublicationDecisionRepository;
  auditRecords: AuditRecordRepository;
}>;

export interface GovernanceUnitOfWork {
  transact<T>(
    work: (repositories: GovernanceRepositories) => Promise<T>,
  ): Promise<T>;
}

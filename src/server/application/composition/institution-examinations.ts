import "server-only";
import type { ClientSession } from "mongodb";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { type Access, engine, examStore } from "@/server/modules/examinations";
import {
  membershipHasPermission,
  type OrganizationMembership,
} from "@/server/modules/organizations";
import { MembershipMongoRepository } from "@/server/modules/organizations/infrastructure/persistence/mongodb";
import { bankStore, type Owner } from "@/server/modules/question-bank";
import { institutionAssessmentPolicy } from "./examinations";

export async function getInstitutionAuthoringRuntime(input: {
  organizationId: string;
  actorUserId: string;
}) {
  const db = await getDatabase();
  const membershipRepo = new MembershipMongoRepository(db);
  const membership = await membershipRepo.findActiveInOrganization({
    organizationId: input.organizationId,
    userId: input.actorUserId,
  });
  const owner: Owner = { kind: "institution", id: input.organizationId };
  const policy: Access = await institutionAssessmentPolicy(db, input);

  function runtime(session?: ClientSession) {
    const banks = bankStore(db, owner, session);
    const repo = examStore(db, session);
    return {
      owner,
      banks,
      repo,
      service: engine(repo, input.actorUserId, policy),
    };
  }

  return {
    membership,
    owner,
    canReadBanks:
      !!membership &&
      membershipHasPermission(
        membership,
        input.organizationId,
        "question-banks:read",
      ),
    canAuthor:
      !!membership &&
      membershipHasPermission(
        membership,
        input.organizationId,
        "examinations:author",
      ),
    transaction: <T>(
      fn: (rt: ReturnType<typeof runtime>) => Promise<T>,
    ): Promise<T> =>
      db.client.withSession((session) =>
        session.withTransaction(() => fn(runtime(session))),
      ),
    runtime,
  } as const;
}

export type InstitutionAuthoringRuntime = Awaited<
  ReturnType<typeof getInstitutionAuthoringRuntime>
>;

export function canAccessInstitutionAuthoring(
  membership: OrganizationMembership | null,
  organizationId: string,
): boolean {
  return (
    !!membership &&
    (membershipHasPermission(
      membership,
      organizationId,
      "question-banks:read",
    ) ||
      membershipHasPermission(membership, organizationId, "examinations:read"))
  );
}

import "server-only";

import { ObjectId } from "mongodb";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  InvitationAcceptanceMongoRepository,
  InvitationMongoRepository,
  MembershipMongoRepository,
  OrganizationMongoRepository,
  OrganizationRegistrationMongoRepository,
} from "@/server/modules/organizations/infrastructure/persistence/mongodb";
import {
  createInvitationToken,
  digestInvitationToken,
} from "@/server/modules/organizations/infrastructure/security/invitation-token";

export async function getOrganizationsRuntime() {
  const database = await getDatabase();
  return {
    database,
    organizations: new OrganizationMongoRepository(database),
    memberships: new MembershipMongoRepository(database),
    invitations: new InvitationMongoRepository(database),
    invitationAcceptance: new InvitationAcceptanceMongoRepository(database),
    registration: new OrganizationRegistrationMongoRepository(database),
    createInvitationToken,
    digestInvitationToken,
    newId: () => new ObjectId().toHexString(),
  } as const;
}

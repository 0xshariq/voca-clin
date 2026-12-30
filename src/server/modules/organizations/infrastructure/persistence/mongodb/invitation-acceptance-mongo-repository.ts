import "server-only";

import { type Db, ObjectId } from "mongodb";
import { provisionSponsorship } from "@/server/modules/commercial/infrastructure/persistence/mongodb/pilot-grants";
import {
  acceptOrganizationInvitation,
  InvitationEmailMismatchError,
  InvitationValidityError,
  OrganizationCapacityError,
} from "../../../domain/invitation/organization-invitation";
import { createOrganizationMembership } from "../../../domain/membership/membership";
import type { OrganizationRole } from "../../../domain/membership/organization-role";
import { organizationInvitationsCollectionName } from "./invitation-mongo-repository";
import { organizationMembershipsCollectionName } from "./membership-mongo-repository";
import { organizationsCollectionName } from "./organization-mongo-repository";
import { enqueueParticipation } from "./participation-recovery";

type StoredInvitation = {
  _id: ObjectId;
  organizationId: string;
  intendedUserId?: string;
  adultPolicy?: string;
  email: string;
  roles: OrganizationRole[];
  tokenDigest: string;
  status: "pending" | "accepted" | "revoked";
  expiresAt: Date;
  acceptedByUserId: string | null;
  acceptedAt: Date | null;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
};

export class InvitationAcceptanceMongoRepository {
  constructor(private readonly database: Db) {}

  async accept(
    input: Readonly<{
      tokenDigest: string;
      adultPolicy?: string;
      verifiedEmails: readonly string[];
      userId: string;
      at: Date;
    }>,
  ): Promise<void> {
    const session = this.database.client.startSession();
    try {
      await session.withTransaction(async () => {
        const invitations = this.database.collection<StoredInvitation>(
          organizationInvitationsCollectionName,
        );
        const invitation = await invitations.findOne(
          { tokenDigest: input.tokenDigest },
          { session },
        );
        if (
          !invitation ||
          (input.adultPolicy &&
            (invitation.adultPolicy !== input.adultPolicy ||
              !invitation.intendedUserId))
        )
          throw new InvitationValidityError();

        if (
          invitation.status === "accepted" &&
          invitation.acceptedByUserId === input.userId
        ) {
          const existingMembership = await this.database
            .collection(organizationMembershipsCollectionName)
            .findOne(
              {
                organizationId: invitation.organizationId,
                userId: input.userId,
                status: "active",
              },
              { session },
            );
          if (existingMembership) return;
        }

        if (
          (invitation.intendedUserId &&
            invitation.intendedUserId !== input.userId) ||
          !input.verifiedEmails.some(
            (email) => email.trim().toLowerCase() === invitation.email,
          )
        ) {
          throw new InvitationEmailMismatchError();
        }
        const accepted = acceptOrganizationInvitation({
          invitation: {
            id: invitation._id.toHexString(),
            organizationId: invitation.organizationId,
            email: invitation.email,
            roles: invitation.roles,
            tokenDigest: invitation.tokenDigest,
            status: invitation.status,
            expiresAt: invitation.expiresAt,
            acceptedByUserId: invitation.acceptedByUserId,
            acceptedAt: invitation.acceptedAt,
            createdByUserId: invitation.createdByUserId,
            createdAt: invitation.createdAt,
            updatedAt: invitation.updatedAt,
          },
          verifiedEmail: invitation.email,
          userId: input.userId,
          tokenDigest: input.tokenDigest,
          at: input.at,
        });
        const membership = createOrganizationMembership({
          id: new ObjectId().toHexString(),
          organizationId: accepted.organizationId,
          userId: input.userId,
          roles: accepted.roles,
          joinedAt: input.at,
        });
        const memberships = this.database.collection(
          organizationMembershipsCollectionName,
        );
        const existingMembership = await memberships.findOne(
          {
            organizationId: membership.organizationId,
            userId: membership.userId,
          },
          { session },
        );
        const organizations = this.database.collection<{
          _id: ObjectId;
          status: string;
          maximumSeats?: number | null;
          maximumLearners?: number;
          maximumStaff?: number;
          sponsorship?: { approvalId: string; endsAt: Date };
        }>(organizationsCollectionName);
        const organizationGuard = await organizations.updateOne(
          { _id: new ObjectId(membership.organizationId), status: "active" },
          { $inc: { membershipRevision: 1 } },
          { session },
        );
        if (organizationGuard.matchedCount !== 1) {
          throw new Error("Organization is not active.");
        }
        const organization = await organizations.findOne(
          { _id: new ObjectId(membership.organizationId) },
          { session },
        );
        if (!organization) throw new Error("Organization is unavailable.");
        if (existingMembership?.status !== "active") {
          const maximumSeats = organization.maximumSeats ?? 60;
          if (
            maximumSeats !== null &&
            (!Number.isInteger(maximumSeats) || maximumSeats < 1)
          ) {
            throw new Error("Organization capacity policy is invalid.");
          }
          const acceptedSeats = await memberships.countDocuments(
            { organizationId: membership.organizationId, status: "active" },
            { session },
          );
          const learners = await memberships.countDocuments(
            {
              organizationId: membership.organizationId,
              status: "active",
              roles: "learner",
            },
            { session },
          );
          if (
            (membership.roles.includes("learner")
              ? learners >= (organization.maximumLearners ?? 50)
              : acceptedSeats - learners >=
                (organization.maximumStaff ?? 10)) ||
            acceptedSeats >= maximumSeats
          ) {
            throw new OrganizationCapacityError();
          }
        }
        const writeAt = new Date();
        if (
          organization.sponsorship &&
          membership.roles.includes("learner") &&
          existingMembership?.status !== "active"
        ) {
          await provisionSponsorship(this.database, session, {
            userId: membership.userId,
            organizationId: membership.organizationId,
            approvalId: organization.sponsorship.approvalId,
            endsAt: organization.sponsorship.endsAt,
            at: writeAt,
            issuanceId: existingMembership ? String(invitation._id) : undefined,
          });
        }
        const update = await invitations.updateOne(
          {
            _id: invitation._id,
            organizationId: invitation.organizationId,
            tokenDigest: input.tokenDigest,
            status: "pending",
            expiresAt: { $gt: writeAt },
          },
          {
            $set: {
              status: "accepted",
              acceptedByUserId: input.userId,
              acceptedAt: input.at,
              acceptedAdultPolicy: input.adultPolicy,
              updatedAt: input.at,
            },
          },
          { session },
        );
        if (update.modifiedCount !== 1) throw new InvitationValidityError();
        await enqueueParticipation(this.database, session, {
          organizationId: membership.organizationId,
          userId: membership.userId,
          actorId: input.userId,
          at: writeAt,
          action: "organization.invitation.accepted",
          resourceId: String(invitation._id),
        });
        if (existingMembership?.status === "removed") {
          await memberships.updateOne(
            {
              _id: existingMembership._id,
              organizationId: membership.organizationId,
              userId: membership.userId,
              status: "removed",
            },
            {
              $set: {
                roles: [...membership.roles],
                status: "active",
                joinedAt: membership.joinedAt,
                removedAt: null,
                updatedAt: membership.updatedAt,
              },
            },
            { session },
          );
        } else if (!existingMembership) {
          await memberships.insertOne(
            {
              _id: new ObjectId(membership.id),
              organizationId: membership.organizationId,
              userId: membership.userId,
              roles: [...membership.roles],
              status: membership.status,
              joinedAt: membership.joinedAt,
              removedAt: membership.removedAt,
              createdAt: membership.createdAt,
              updatedAt: membership.updatedAt,
            },
            { session },
          );
        }
      });
    } finally {
      await session.endSession();
    }
  }
}

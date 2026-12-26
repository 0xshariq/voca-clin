import "server-only";

import { type Collection, type Db, type Document, ObjectId } from "mongodb";
import {
  type CredentialClaimIssuerType,
  credentialClaimIssuerTypes,
  credentialClaimPerLearnerLimit,
  type ExternalCredentialClaim,
} from "../../../domain/credential-claim/credential-claim";
import type { CredentialClaimRepository } from "../../../ports/credential-claim-repository";

export const credentialClaimsCollectionName = "external_credential_claims";

type CredentialClaimDocument = Document & {
  _id: ObjectId;
  learnerUserId: string;
  issuerType: CredentialClaimIssuerType;
  issuerName: string;
  credentialTitle: string;
  issueDate: string | null;
  reference: string | null;
  verification: "self_reported_unverified";
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

export class CredentialClaimMongoRepository
  implements CredentialClaimRepository
{
  private readonly collection: Collection<CredentialClaimDocument>;

  constructor(database: Db) {
    this.collection = database.collection(credentialClaimsCollectionName);
  }

  async listForLearner(
    learnerUserId: string,
  ): Promise<readonly ExternalCredentialClaim[]> {
    const documents = await this.collection
      .find({ learnerUserId })
      .sort({ updatedAt: -1, _id: -1 })
      .limit(credentialClaimPerLearnerLimit)
      .toArray();
    return Object.freeze(documents.map(toClaim));
  }

  async countForLearner(learnerUserId: string): Promise<number> {
    if (!learnerUserId.trim()) {
      throw new Error("A learner is required to count credential claims.");
    }
    return this.collection.countDocuments({ learnerUserId });
  }

  async findByIdForLearner(input: {
    claimId: string;
    learnerUserId: string;
  }): Promise<ExternalCredentialClaim | null> {
    if (!ObjectId.isValid(input.claimId)) return null;
    const document = await this.collection.findOne({
      _id: new ObjectId(input.claimId),
      learnerUserId: input.learnerUserId,
    });
    return document ? toClaim(document) : null;
  }

  async create(claim: ExternalCredentialClaim): Promise<void> {
    await this.collection.insertOne(toDocument(claim));
  }

  async updateIfRevision(input: {
    claim: ExternalCredentialClaim;
    expectedRevision: number;
  }): Promise<boolean> {
    const { claim, expectedRevision } = input;
    if (
      !ObjectId.isValid(claim.id) ||
      claim.revision !== expectedRevision + 1
    ) {
      return false;
    }
    const result = await this.collection.updateOne(
      {
        _id: new ObjectId(claim.id),
        learnerUserId: claim.learnerUserId,
        revision: expectedRevision,
      },
      {
        $set: {
          issuerType: claim.issuerType,
          issuerName: claim.issuerName,
          credentialTitle: claim.credentialTitle,
          issueDate: claim.issueDate,
          reference: claim.reference,
          verification: claim.verification,
          revision: claim.revision,
          updatedAt: claim.updatedAt,
        },
      },
    );
    return result.modifiedCount === 1;
  }

  async deleteIfRevision(input: {
    claimId: string;
    learnerUserId: string;
    expectedRevision: number;
  }): Promise<boolean> {
    if (!ObjectId.isValid(input.claimId)) return false;
    const result = await this.collection.deleteOne({
      _id: new ObjectId(input.claimId),
      learnerUserId: input.learnerUserId,
      revision: input.expectedRevision,
    });
    return result.deletedCount === 1;
  }
}

function toDocument(claim: ExternalCredentialClaim): CredentialClaimDocument {
  if (!ObjectId.isValid(claim.id)) {
    throw new Error("Credential claim IDs must be valid MongoDB ObjectIds.");
  }
  return {
    _id: new ObjectId(claim.id),
    learnerUserId: claim.learnerUserId,
    issuerType: claim.issuerType,
    issuerName: claim.issuerName,
    credentialTitle: claim.credentialTitle,
    issueDate: claim.issueDate,
    reference: claim.reference,
    verification: claim.verification,
    revision: claim.revision,
    createdAt: claim.createdAt,
    updatedAt: claim.updatedAt,
  };
}

function toClaim(document: CredentialClaimDocument): ExternalCredentialClaim {
  if (
    !ObjectId.isValid(document._id) ||
    !document.learnerUserId.trim() ||
    !(credentialClaimIssuerTypes as readonly string[]).includes(
      document.issuerType,
    ) ||
    !document.issuerName.trim() ||
    !document.credentialTitle.trim() ||
    !(
      document.issueDate === null ||
      (typeof document.issueDate === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(document.issueDate))
    ) ||
    !(
      document.reference === null ||
      (typeof document.reference === "string" &&
        document.reference.length <= 200)
    ) ||
    document.verification !== "self_reported_unverified" ||
    !Number.isSafeInteger(document.revision) ||
    document.revision < 0 ||
    !(document.createdAt instanceof Date) ||
    Number.isNaN(document.createdAt.getTime()) ||
    !(document.updatedAt instanceof Date) ||
    Number.isNaN(document.updatedAt.getTime())
  ) {
    throw new Error("Persisted credential claim state is invalid.");
  }
  return Object.freeze({
    id: document._id.toHexString(),
    learnerUserId: document.learnerUserId,
    issuerType: document.issuerType,
    issuerName: document.issuerName,
    credentialTitle: document.credentialTitle,
    issueDate: document.issueDate,
    reference: document.reference,
    verification: "self_reported_unverified",
    revision: document.revision,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

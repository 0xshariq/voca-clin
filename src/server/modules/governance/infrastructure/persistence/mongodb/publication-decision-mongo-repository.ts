import "server-only";

import {
  type ClientSession,
  type Collection,
  type Db,
  type Document,
  ObjectId,
} from "mongodb";
import {
  createPublicationDecision,
  type PublicationDecision,
} from "../../../domain/publication/publication-decision";
import type { PublicationDecisionRepository } from "../../../ports/publication-decision-repository";

export const publicationDecisionsCollectionName =
  "governance_publication_decisions";

type PublicationDecisionDocument = Document & {
  _id: ObjectId;
  contentId: string;
  version: PublicationDecision["version"];
  action: PublicationDecision["action"];
  actorUserId: string;
  reason: string;
  decidedAt: Date;
};

export class PublicationDecisionMongoRepository
  implements PublicationDecisionRepository
{
  private readonly collection: Collection<PublicationDecisionDocument>;

  constructor(
    database: Db,
    private readonly session?: ClientSession,
  ) {
    this.collection = database.collection(publicationDecisionsCollectionName);
  }

  async append(decision: PublicationDecision): Promise<void> {
    await this.collection.insertOne(
      {
        _id: toObjectId(decision.id),
        contentId: decision.contentId,
        version: decision.version,
        action: decision.action,
        actorUserId: decision.actorUserId,
        reason: decision.reason,
        decidedAt: decision.decidedAt,
      },
      { session: this.session },
    );
  }

  async listForContent(
    contentId: string,
  ): Promise<readonly PublicationDecision[]> {
    const documents = await this.collection
      .find({ contentId }, { session: this.session })
      .sort({ decidedAt: 1, _id: 1 })
      .toArray();
    return documents.map(toPublicationDecision);
  }
}

function toObjectId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) {
    throw new Error(
      "Publication decision IDs must be valid MongoDB ObjectIds.",
    );
  }
  return new ObjectId(id);
}

function toPublicationDecision(
  document: PublicationDecisionDocument,
): PublicationDecision {
  return createPublicationDecision({
    id: document._id.toHexString(),
    contentId: document.contentId,
    version: document.version,
    action: document.action,
    actorUserId: document.actorUserId,
    reason: document.reason,
    decidedAt: document.decidedAt,
  });
}

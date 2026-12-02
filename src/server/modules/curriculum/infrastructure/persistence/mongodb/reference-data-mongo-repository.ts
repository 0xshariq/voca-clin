import type { Collection, Db, Document, ObjectId } from "mongodb";
import type {
  ReferenceDataCategory,
  ReferenceItem,
} from "../../../domain/reference-data/reference-item";
import type {
  ApprovedReferenceDataWriter,
  ReferenceDataRepository,
} from "../../../ports/reference-data-repository";

export const referenceDataCollectionName = "curriculum_reference_data";

type ReferenceDataDocument = Document &
  Omit<ReferenceItem, "id"> & {
    _id: ObjectId;
    id: string;
  };

export class ReferenceDataMongoRepository
  implements ReferenceDataRepository, ApprovedReferenceDataWriter
{
  private readonly collection: Collection<ReferenceDataDocument>;

  constructor(database: Db) {
    this.collection = database.collection<ReferenceDataDocument>(
      referenceDataCollectionName,
    );
  }

  async listActiveByCategory(
    category: ReferenceDataCategory,
  ): Promise<readonly ReferenceItem[]> {
    const documents = await this.collection
      .find({ category, status: "active" })
      .sort({ sortOrder: 1, id: 1 })
      .toArray();

    return documents.map(toReferenceItem);
  }

  async findActiveById(
    id: string,
    category?: ReferenceDataCategory,
  ): Promise<ReferenceItem | null> {
    const document = await this.collection.findOne({
      id,
      status: "active",
      ...(category ? { category } : {}),
    });

    return document ? toReferenceItem(document) : null;
  }

  async insertApproved(items: readonly ReferenceItem[]): Promise<void> {
    if (items.length === 0) {
      return;
    }

    await this.collection.bulkWrite(
      items.map((item) => ({
        updateOne: {
          filter: { id: item.id },
          update: {
            $setOnInsert: {
              id: item.id,
              category: item.category,
              label: item.label,
              status: item.status,
              sortOrder: item.sortOrder,
              ...(item.parentId ? { parentId: item.parentId } : {}),
              createdAt: item.createdAt,
              updatedAt: item.updatedAt,
            },
          },
          upsert: true,
        },
      })),
    );
  }
}

function toReferenceItem(document: ReferenceDataDocument): ReferenceItem {
  return {
    id: document.id,
    category: document.category,
    label: document.label,
    status: document.status,
    sortOrder: document.sortOrder,
    ...(document.parentId ? { parentId: document.parentId } : {}),
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };
}

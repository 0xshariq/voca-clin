import {
  type ClientSession,
  type Collection,
  type Db,
  type Document,
  ObjectId,
} from "mongodb";
import type { QualificationSnapshot } from "@/server/modules/governance";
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
    editorialState?: "draft" | "retired";
    decisions?: QualificationSnapshot[];
  };

export class ReferenceDataMongoRepository
  implements ReferenceDataRepository, ApprovedReferenceDataWriter
{
  private readonly collection: Collection<ReferenceDataDocument>;

  constructor(
    database: Db,
    private readonly session?: ClientSession,
  ) {
    this.collection = database.collection<ReferenceDataDocument>(
      referenceDataCollectionName,
    );
  }

  async listForGovernance() {
    const rows = await this.collection
      .find({}, { session: this.session })
      .sort({ category: 1, sortOrder: 1, id: 1 })
      .toArray();
    return rows.map((row) => ({
      ...toReferenceItem(row),
      editorialState: row.editorialState,
    }));
  }

  async findForGovernance(id: string) {
    const row = await this.collection.findOne(
      { id },
      { session: this.session },
    );
    return row
      ? { ...toReferenceItem(row), editorialState: row.editorialState }
      : null;
  }

  async insertDraft(item: ReferenceItem) {
    if (item.status !== "inactive") throw new Error("Draft must be inactive.");
    await this.collection.insertOne(
      { ...item, _id: new ObjectId(), editorialState: "draft" },
      { session: this.session },
    );
  }

  async applyChange(
    item: ReferenceItem,
    operation: "activate" | "retire",
    qualification: QualificationSnapshot,
  ) {
    const activation = operation === "activate";
    const current = await this.collection.findOne(
      { id: item.id },
      { session: this.session },
    );
    if (!current) return false;
    const result = await this.collection.updateOne(
      {
        id: item.id,
        updatedAt: item.updatedAt,
        status: activation ? "inactive" : "active",
        ...(activation ? { editorialState: "draft" as const } : {}),
      },
      {
        $set: {
          decisions: [...(current.decisions ?? []), qualification],
          status: activation ? "active" : "inactive",
          updatedAt: new Date(),
          ...(activation ? {} : { editorialState: "retired" as const }),
        },
        ...(activation ? { $unset: { editorialState: "" } } : {}),
      },
      { session: this.session },
    );
    return result.modifiedCount === 1;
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

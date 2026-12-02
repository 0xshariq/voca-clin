import type { Db } from "mongodb";
import {
  createReferenceItem,
  type NewReferenceItem,
} from "../../../domain/reference-data/reference-item";
import { ReferenceDataMongoRepository } from "./reference-data-mongo-repository";

export async function insertApprovedReferenceData(
  database: Db,
  approvedItems: readonly NewReferenceItem[],
): Promise<void> {
  const now = new Date();
  const items = approvedItems.map((item) => createReferenceItem(item, now));

  await new ReferenceDataMongoRepository(database).insertApproved(items);
}

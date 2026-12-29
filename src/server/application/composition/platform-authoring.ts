import "server-only";
import { getDatabase } from "../../infrastructure/persistence/mongodb";
import { bankStore, type Owner } from "../../modules/question-bank";
import { evaluateCurrentStaffAccess } from "./staff-access";
export const platformOwner: Owner = { kind: "platform", id: "platform" };
export async function platformAuthor() {
  const context = await evaluateCurrentStaffAccess("examinations.governance", {
    sensitive: true,
  });
  if (
    context.outcome.status !== "authorized" ||
    !context.staff?.roles.includes("content_academic_administrator")
  )
    return null;
  const db = await getDatabase();
  const userId = context.outcome.actor.userId;
  const scopes = await db
    .collection<{ _id: string; userId: string }>("platform_bank_authors")
    .find({ userId })
    .toArray();
  const ids = new Set(scopes.map((scope) => scope._id));
  const store = bankStore(db, platformOwner);
  const banks = (await store.list()).filter((bank) => ids.has(bank.id));
  return { userId, db, banks, store, ids };
}

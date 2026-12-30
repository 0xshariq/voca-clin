import { isDeepStrictEqual } from "node:util";
import type { ClientSession, Db } from "mongodb";
import { requireCapacity } from "@/server/infrastructure/persistence/mongodb/resource-capacity";
import {
  label,
  type Reference,
} from "@/shared/contracts/question-bank/question";
import {
  type Bank,
  createVersion,
  type Owner,
  type StoredQuestion,
} from "../../../domain/question";
export function bankStore(db: Db, owner: Owner, session?: ClientSession) {
  const banks = db.collection<Bank & { _id: string }>("question_banks");
  const heads = db.collection<StoredQuestion & { _id: string }>(
    "question_heads",
  );
  const versions = db.collection<StoredQuestion & { _id: string }>(
    "question_versions",
  );
  const scope = { "owner.kind": owner.kind, "owner.id": owner.id };
  const options = { session, projection: { _id: 0 } };
  return {
    list: () => banks.find(scope, options).toArray(),
    questions: (bankId?: string) =>
      heads
        .find({ ...scope, ...(bankId ? { bankId } : {}) }, options)
        .toArray(),
    async saveBank(
      title: string,
      existing?: { id: string; revision: number },
      creationId?: string,
    ): Promise<string> {
      if (!session)
        return db.client.withSession((s) =>
          s.withTransaction(() =>
            bankStore(db, owner, s).saveBank(title, existing, creationId),
          ),
        );
      const id = existing?.id ?? creationId ?? crypto.randomUUID();
      const current =
        existing || creationId
          ? await banks.findOne({ ...scope, _id: id }, options)
          : null;
      if (
        current &&
        (!existing ||
          (current.revision === existing.revision && current.title === title))
      )
        return id;
      const bank = {
        owner,
        id,
        title: label.parse(title),
        revision: (existing?.revision ?? 0) + 1,
      };
      if (!existing && session)
        await requireCapacity(
          db,
          session,
          owner,
          "banks",
          banks.collectionName,
          scope,
        );
      if (!existing) await banks.insertOne({ ...bank, _id: id }, { session });
      else if (
        !(
          await banks.replaceOne(
            { ...scope, _id: id, revision: existing.revision },
            bank,
            { session },
          )
        ).matchedCount
      )
        throw new Error("Bank unavailable");
      return id;
    },
    async save(
      bankId: string,
      input: unknown,
      existing?: Reference,
      retire = false,
      creationId?: string,
    ): Promise<string> {
      if (!session)
        return db.client.withSession((s) =>
          s.withTransaction(() =>
            bankStore(db, owner, s).save(
              bankId,
              input,
              existing,
              retire,
              creationId,
            ),
          ),
        );
      const bank = await banks.findOne({ ...scope, _id: bankId }, options);
      const prev = existing
        ? await heads.findOne(
            {
              ...scope,
              _id: existing.id,
              version: existing.version,
              bankId,
              retired: false,
            },
            options,
          )
        : null;
      if (!bank || (existing && !prev) || (!prev && retire))
        throw new Error("Question unavailable");
      if (
        !prev &&
        creationId &&
        (await heads.findOne({ ...scope, _id: creationId, bankId }, options))
      )
        return creationId;
      const next =
        retire && prev
          ? { ...prev, retired: true, revision: prev.revision + 1 }
          : createVersion(bank, input, prev ?? undefined);
      if (!prev && creationId) next.id = creationId;
      if (
        !retire &&
        prev &&
        isDeepStrictEqual(prev.content, next.content) &&
        isDeepStrictEqual(prev.key, next.key)
      )
        return prev.id;
      if (!prev && session)
        await requireCapacity(
          db,
          session,
          owner,
          "questions",
          heads.collectionName,
          { ...scope, retired: false },
        );
      if (!retire)
        await versions.insertOne({ ...next, _id: next.version }, { session });
      if (!prev) await heads.insertOne({ ...next, _id: next.id }, { session });
      else if (
        !(
          await heads.replaceOne(
            { ...scope, _id: prev.id, revision: prev.revision },
            next,
            { session },
          )
        ).matchedCount
      )
        throw new Error("Stale question");
      return next.id;
    },
    async resolve(refs: Reference[]) {
      if (!refs.length) return [];
      const eligible = await heads
        .find(
          { ...scope, retired: false, _id: { $in: refs.map((r) => r.id) } },
          options,
        )
        .toArray();
      const ids = new Set(eligible.map((q) => q.id));
      return versions
        .find(
          {
            ...scope,
            _id: {
              $in: refs.filter((r) => ids.has(r.id)).map((r) => r.version),
            },
          },
          options,
        )
        .toArray();
    },
  };
}

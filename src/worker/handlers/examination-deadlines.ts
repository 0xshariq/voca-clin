import type { Db } from "mongodb";
import { assessmentPolicy } from "@/server/application/composition/examinations";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  examStore,
  type LossReader,
  processDeadlines,
  settle,
} from "@/server/modules/examinations";
export async function runDeadlineBatch(
  db: Db,
  loss: LossReader,
  now = Date.now,
  limit = 50,
) {
  const store = examStore(db);
  const due = await store.due(now(), limit);
  const parked: string[] = [];
  const result = await processDeadlines(due, async (item) => {
    try {
      await db.client.withSession((session) =>
        session.withTransaction(async () => {
          const repo = examStore(db, session);
          const a = await repo.attempt(item.learner, item.examId, item.id);
          if (
            a &&
            a.revision === item.revision &&
            a.deadlineRetry?.failures === item.deadlineRetry?.failures
          )
            await settle(repo, a, loss, now());
        }),
      );
    } catch (error) {
      if (await store.deferDeadline(item, now())) parked.push(item.id);
      throw error;
    }
  });
  return { ...result, parked };
}
export async function examinationDeadlines() {
  const db = await getDatabase();
  return runDeadlineBatch(db, (await assessmentPolicy(db)).loss);
}

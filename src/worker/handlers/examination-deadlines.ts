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
  const due = await examStore(db).due(now(), limit);
  return processDeadlines(due, async (item) => {
    await db.client.withSession((session) =>
      session.withTransaction(async () => {
        const repo = examStore(db, session);
        const a = await repo.attempt(item.learner, item.examId, item.id);
        if (a) await settle(repo, a, loss, now());
      }),
    );
  });
}
export async function examinationDeadlines() {
  const db = await getDatabase();
  return runDeadlineBatch(db, (await assessmentPolicy(db)).loss);
}

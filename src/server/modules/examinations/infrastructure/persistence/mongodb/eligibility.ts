import type { Db } from "mongodb";
import type { Eligibility } from "../../../domain/eligibility";
export function eligibilityHistory(
  db: Db,
  learner: string,
  examId: string,
  version: string,
) {
  return db
    .collection<Eligibility>("examination_eligibility")
    .find({ learner, examId, version })
    .toArray();
}

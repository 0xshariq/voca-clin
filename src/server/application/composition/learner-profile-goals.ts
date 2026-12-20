import "server-only";

import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  ConsentMongoRepository,
  GoalLearningAssociationMongoRepository,
  LearningGoalMongoRepository,
  PreferencesMongoRepository,
  ProfileMongoRepository,
} from "@/server/modules/learner-profile-goals/infrastructure/persistence/mongodb";
import { LearningEnrolmentMongoRepository } from "@/server/modules/learning";
import { ProgressEvidenceMongoRepository } from "@/server/modules/progress-competencies";

export async function getLearnerProfileGoalsRuntime() {
  const database = await getDatabase();
  const evidence = new ProgressEvidenceMongoRepository(database);
  const enrolments = new LearningEnrolmentMongoRepository(database);
  return {
    profiles: new ProfileMongoRepository(database),
    preferences: new PreferencesMongoRepository(database),
    consents: new ConsentMongoRepository(database),
    goals: new LearningGoalMongoRepository(database),
    goalAssociations: new GoalLearningAssociationMongoRepository(database),
    goalAssociationAuthorizer: {
      async canAssociate(input: {
        learnerUserId: string;
        record: { type: "enrolment" | "progress_evidence"; id: string };
      }) {
        if (input.record.type === "progress_evidence") {
          return (
            (await evidence.findByIdForLearner({
              evidenceId: input.record.id,
              learnerUserId: input.learnerUserId,
            })) !== null
          );
        }
        const enrolment = await enrolments.findByIdForLearner({
          enrolmentId: input.record.id,
          learnerUserId: input.learnerUserId,
        });
        return (
          enrolment?.status === "active" &&
          enrolment.context.kind === "personal"
        );
      },
    },
  } as const;
}

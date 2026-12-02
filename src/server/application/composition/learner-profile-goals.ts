import "server-only";

import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  ConsentMongoRepository,
  PreferencesMongoRepository,
  ProfileMongoRepository,
} from "@/server/modules/learner-profile-goals/infrastructure/persistence/mongodb";

export async function getLearnerProfileGoalsRuntime() {
  const database = await getDatabase();
  return {
    profiles: new ProfileMongoRepository(database),
    preferences: new PreferencesMongoRepository(database),
    consents: new ConsentMongoRepository(database),
  } as const;
}

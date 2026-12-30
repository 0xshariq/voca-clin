import type { Personalization } from "@/shared/schemas/learner-profile-goals/profile-update";
import type { LearnerProfile } from "../domain/profile/profile";

export interface ProfileRepository {
  getOrCreate(
    input: Readonly<{
      userId: string;
      initialDisplayName: string;
      at: Date;
    }>,
  ): Promise<LearnerProfile>;
  updateDisplayName(
    input: Readonly<{
      userId: string;
      displayName: string;
      personalization?: Personalization;
      at: Date;
    }>,
  ): Promise<LearnerProfile>;
}

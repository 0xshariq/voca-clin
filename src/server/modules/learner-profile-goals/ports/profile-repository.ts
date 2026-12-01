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
      at: Date;
    }>,
  ): Promise<LearnerProfile>;
}

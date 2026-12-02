import type { z } from "zod";
import type { profileUpdateSchema } from "@/shared/schemas/learner-profile-goals/profile-update";

export type ProfileUpdateRequest = z.infer<typeof profileUpdateSchema>;

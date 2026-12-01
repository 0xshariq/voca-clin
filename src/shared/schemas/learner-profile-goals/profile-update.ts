import { z } from "zod";

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(100),
});

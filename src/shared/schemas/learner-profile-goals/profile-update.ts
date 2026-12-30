import { z } from "zod";

export const stages = [
  "Student",
  "Graduate",
  "Healthcare professional",
  "Other",
  "Prefer not to say",
] as const;
export const startingLevels = ["A1", "A2", "B1", "B2", "Not sure"] as const;
const optionalText = z.string().trim().max(100).optional();
export const personalizationSchema = z.object({
  profession: optionalText,
  specialty: optionalText,
  destination: optionalText,
  stage: z.enum(stages).or(z.literal("")).optional(),
  startingLevel: z.enum(startingLevels).or(z.literal("")).optional(),
  timeZone: optionalText.refine((value) => {
    if (!value) return true;
    try {
      new Intl.DateTimeFormat("en", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }),
});
export type Personalization = z.infer<typeof personalizationSchema>;

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(100),
  personalization: personalizationSchema.optional(),
});

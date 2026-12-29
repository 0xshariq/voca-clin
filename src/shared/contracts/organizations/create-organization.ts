import { z } from "zod";

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  legalName: z.string().trim().max(160).optional().or(z.literal("")),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;

export const institutionTypes = [
  "University",
  "College",
  "Nursing college or school",
  "Medical college",
  "Hospital or healthcare institution",
  "Healthcare training provider",
  "Other educational or healthcare organization",
] as const;
export const applicationFields = {
  name: "Institution name",
  legalName: "Legal name if different",
  institutionType: "Institution type",
  state: "State or union territory",
  city: "City",
  postalCode: "Postal code",
  representative: "Representative name",
  email: "Verified work email",
  designation: "Designation",
  learnerRange: "Approximate learner count range",
  website: "Official website",
  officialEmail: "Official institution email or domain",
};
const required = z.string().trim().min(1).max(160);
export const institutionApplicationSchema = createOrganizationSchema.extend({
  country: z.literal("IN"),
  institutionType: z.enum(institutionTypes),
  state: required,
  city: required,
  postalCode: z.string().regex(/^[1-9][0-9]{5}$/),
  representative: required,
  email: z.string().trim().email().max(254).toLowerCase(),
  designation: required,
  learnerRange: z
    .string()
    .trim()
    .regex(/^\d{1,8}\s*-\s*\d{1,8}$/)
    .refine((value) => {
      const [low, high] = value.split("-").map(Number);
      return low <= high && high > 0;
    }),
  website: z
    .string()
    .trim()
    .max(300)
    .regex(/^https?:\/\//i)
    .url()
    .or(z.literal("")),
  officialEmail: z.string().trim().max(254),
  declaration: z.literal("yes"),
  adult: z.literal("yes"),
});

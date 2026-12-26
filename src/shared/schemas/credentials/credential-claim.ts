import { z } from "zod";

export const credentialClaimIssuerTypeSchema = z.enum([
  "institution",
  "external_exam_body",
  "employer",
  "other",
]);

export const credentialClaimFieldsSchema = z.object({
  issuerType: credentialClaimIssuerTypeSchema,
  issuerName: z.string().trim().min(1).max(120),
  credentialTitle: z.string().trim().min(1).max(160),
  issueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .or(z.literal("")),
  reference: z.string().trim().max(200),
});

export const saveCredentialClaimSchema = credentialClaimFieldsSchema.extend({
  intent: z.literal("save"),
  claimId: z.string().trim().min(1).max(128).or(z.literal("")),
  expectedRevision: z.string().trim().regex(/^\d+$/).or(z.literal("")),
});

export const removeCredentialClaimSchema = z.object({
  intent: z.literal("remove"),
  claimId: z.string().trim().min(1).max(128),
  expectedRevision: z.string().trim().regex(/^\d+$/),
});

export const manageCredentialClaimSchema = z.discriminatedUnion("intent", [
  saveCredentialClaimSchema,
  removeCredentialClaimSchema,
]);

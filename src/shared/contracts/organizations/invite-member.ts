import { z } from "zod";

export const inviteOrganizationMemberSchema = z.object({
  organizationId: z.string().regex(/^[a-f0-9]{24}$/i),
  email: z.string().trim().email().max(254),
});

export type InviteOrganizationMemberInput = z.infer<
  typeof inviteOrganizationMemberSchema
>;

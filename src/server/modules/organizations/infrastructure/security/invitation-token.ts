import { createHash, randomBytes } from "node:crypto";

export type InvitationToken = Readonly<{
  token: string;
  digest: string;
}>;

export function createInvitationToken(): InvitationToken {
  const token = randomBytes(32).toString("base64url");
  return Object.freeze({ token, digest: digestInvitationToken(token) });
}

export function digestInvitationToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import { getIdentityAccessRuntime } from "../composition/identity-access";

export async function verifiedInvitationRecipient(email: string) {
  const normalized = email.trim().toLowerCase();
  const client = await clerkClient();
  const users = await client.users.getUserList({
    emailAddress: [normalized],
    limit: 2,
  });
  if (users.totalCount !== 1) return null;
  const user = users.data[0];
  if (
    !user?.emailAddresses.some(
      (e) =>
        e.emailAddress.toLowerCase() === normalized &&
        e.verification?.status === "verified",
    )
  )
    return null;
  const { unitOfWork } = await getIdentityAccessRuntime();
  const id = await unitOfWork.findIdentity("clerk", user.id);
  if (!id || (await unitOfWork.findUser(id))?.status !== "active") return null;
  return id;
}

import "server-only";

import { currentUser } from "@clerk/nextjs/server";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";

export async function getCurrentLearner() {
  const user = await currentUser();
  if (!user) return null;

  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  return actor ? { user, actor } : null;
}

import "server-only";

import { auth } from "@clerk/nextjs/server";
import type { AuthenticationProvider } from "@/server/modules/identity-access/ports/authentication-provider";

export class ClerkAuthenticationProvider implements AuthenticationProvider {
  async getCurrentIdentity() {
    const session = await auth();
    return session.userId
      ? { provider: "clerk" as const, subjectId: session.userId }
      : null;
  }
}

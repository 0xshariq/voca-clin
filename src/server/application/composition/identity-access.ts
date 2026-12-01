import "server-only";

import { ClerkAuthenticationProvider } from "@/server/infrastructure/integrations/clerk/clerk-authentication-provider";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  ClerkWebhookReceiptMongoRepository,
  IdentityMongoUnitOfWork,
} from "@/server/modules/identity-access/infrastructure/persistence/mongodb";

export async function getIdentityAccessRuntime() {
  const database = await getDatabase();
  return {
    unitOfWork: new IdentityMongoUnitOfWork(database),
    authenticationProvider: new ClerkAuthenticationProvider(),
    webhookReceipts: new ClerkWebhookReceiptMongoRepository(database),
  } as const;
}

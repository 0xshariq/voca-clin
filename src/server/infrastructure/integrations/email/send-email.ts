import type { EmailProvider, TransactionalEmail } from "./email-provider";

const disabledProvider: EmailProvider = {
  async send() {
    return "disabled";
  },
};

export async function sendEmail(message: TransactionalEmail) {
  return disabledProvider.send(message);
}

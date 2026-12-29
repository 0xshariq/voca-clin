import { ApplicationError } from "../../application/errors/application-error";
import { applicationErrorCodes } from "../../application/errors/error-code";
import { requireStaffCapability } from "./action-helpers";
export async function requireContentAuthor() {
  const context = await requireStaffCapability("content.governance", {
    sensitive: true,
  });
  if (!context.staff?.roles.includes("content_academic_administrator"))
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "Content authoring requires a Content & Academic Admin.",
    );
  return context.actorUserId;
}

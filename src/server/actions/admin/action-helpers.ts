import { redirect } from "next/navigation";
import {
  type CurrentStaffContext,
  evaluateCurrentStaffAccess,
} from "@/server/application/composition/staff-access";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { limitRequest } from "@/server/application/request-limits";

export function readFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export function readFormOptionalString(
  formData: FormData,
  key: string,
): string | null {
  const value = readFormString(formData, key).trim();
  return value.length > 0 ? value : null;
}

export function readFormInt(formData: FormData, key: string): number | null {
  const value = readFormString(formData, key).trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : null;
}

export function readFormDate(formData: FormData, key: string): Date | null {
  const value = readFormString(formData, key).trim();
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function readFormBoolean(formData: FormData, key: string): boolean {
  const value = readFormString(formData, key);
  return value === "on" || value === "true" || value === "1";
}

export function readFormList(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .filter((value): value is string => typeof value === "string");
}

/** Only same-origin admin paths are accepted as return destinations. */
export function safeAdminReturnPath(
  formData: FormData,
  fallback: string,
): string {
  const value = readFormString(formData, "returnTo");
  if (
    value.startsWith("/admin") &&
    !value.startsWith("//") &&
    !value.includes("://")
  ) {
    return value;
  }
  return fallback;
}

export function mapAdminActionError(error: unknown): string {
  if (error instanceof ApplicationError) return error.message;
  return "The operation could not be completed. Review the details and try again.";
}

export async function runAdminAction(input: {
  returnTo: string;
  run: () => Promise<string | undefined>;
}): Promise<never> {
  let notice: string | undefined;
  let errorMessage: string | undefined;
  try {
    notice = (await input.run()) ?? undefined;
  } catch (error) {
    errorMessage = mapAdminActionError(error);
  }
  const separator = input.returnTo.includes("?") ? "&" : "?";
  const params = new URLSearchParams();
  if (errorMessage) params.set("error", errorMessage);
  else if (notice) params.set("notice", notice);
  const query = params.toString();
  redirect(`${input.returnTo}${query ? `${separator}${query}` : ""}`);
}

export type AuthorizedStaffContext = CurrentStaffContext &
  Readonly<{ actorUserId: string }>;

/** Server-side authorization for mutating platform operations. */
export async function requireStaffCapability(
  permission: Parameters<typeof evaluateCurrentStaffAccess>[0],
  options: Readonly<{ sensitive?: boolean }> = {},
): Promise<AuthorizedStaffContext> {
  const context = await evaluateCurrentStaffAccess(permission, options);
  const outcome = context.outcome;
  if (outcome.status === "authorized") {
    await limitRequest("operations", outcome.actor.userId);
    return { ...context, actorUserId: outcome.actor.userId };
  }
  if (outcome.status === "unauthenticated") {
    throw new ApplicationError(
      applicationErrorCodes.unauthenticated,
      "Authentication is required.",
    );
  }
  if (outcome.status === "session-expired") {
    throw new ApplicationError(
      applicationErrorCodes.unauthenticated,
      "The staff session has expired. Sign in again to continue.",
    );
  }
  if (outcome.status === "mfa-required") {
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "Staff access requires verified multi-factor authentication.",
    );
  }
  if (outcome.status === "reauth-required") {
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "This sensitive operation requires fresh multi-factor verification.",
    );
  }
  throw new ApplicationError(
    applicationErrorCodes.forbidden,
    "The actor is not authorized for this operation.",
  );
}

export function readNotice(
  searchParams: Record<string, string | string[] | undefined>,
) {
  const first = (key: string) => {
    const value = searchParams[key];
    return typeof value === "string" ? value : undefined;
  };
  return { notice: first("notice"), error: first("error") };
}

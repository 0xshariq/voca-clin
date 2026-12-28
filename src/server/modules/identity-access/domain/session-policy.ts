import {
  type AuthenticationSubject,
  authenticationSecurityPolicy,
} from "./authentication-security-policy";

export type SessionExpiryReason = "inactivity" | "absolute";

export type SessionEvaluation = Readonly<{
  subject: AuthenticationSubject;
  status: "active" | "warning" | "expired";
  reason: SessionExpiryReason | "active";
  expiresAt: Date;
  warningAt: Date;
}>;

/**
 * The backend is authoritative for session validity. Frontend warnings only
 * mirror this evaluation and never extend a session.
 */
export function evaluateSession(
  input: Readonly<{
    subject: AuthenticationSubject;
    startedAt: Date;
    lastMeaningfulActivityAt: Date;
    now: Date;
  }>,
): SessionEvaluation {
  const { subject } = input;
  for (const [name, value] of Object.entries({
    startedAt: input.startedAt,
    lastMeaningfulActivityAt: input.lastMeaningfulActivityAt,
    now: input.now,
  })) {
    if (Number.isNaN(value.getTime())) {
      throw new Error(`Session evaluation requires a valid ${name} time.`);
    }
  }
  if (input.lastMeaningfulActivityAt.getTime() < input.startedAt.getTime()) {
    throw new Error(
      "Meaningful activity cannot predate the start of the session.",
    );
  }

  const limits = authenticationSecurityPolicy.sessionLimits[subject];
  const lead = authenticationSecurityPolicy.sessionWarningLeadMs[subject];
  const absoluteExpiresAt = new Date(
    input.startedAt.getTime() + limits.absoluteLifetimeMs,
  );
  const inactivityExpiresAt = new Date(
    input.lastMeaningfulActivityAt.getTime() + limits.inactivityTimeoutMs,
  );
  const inactivityGoverns =
    inactivityExpiresAt.getTime() <= absoluteExpiresAt.getTime();
  const expiresAt = inactivityGoverns ? inactivityExpiresAt : absoluteExpiresAt;
  const warningAt = new Date(
    expiresAt.getTime() - (inactivityGoverns ? lead.inactivity : lead.absolute),
  );

  if (input.now.getTime() >= expiresAt.getTime()) {
    return Object.freeze({
      subject,
      status: "expired",
      reason: inactivityGoverns ? "inactivity" : "absolute",
      expiresAt,
      warningAt,
    });
  }
  if (input.now.getTime() >= warningAt.getTime()) {
    return Object.freeze({
      subject,
      status: "warning",
      reason: "active",
      expiresAt,
      warningAt,
    });
  }
  return Object.freeze({
    subject,
    status: "active",
    reason: "active",
    expiresAt,
    warningAt,
  });
}

/**
 * Sensitive operations require a qualifying MFA verification within the
 * approved 5-minute window. The age is reported by the identity provider in
 * whole minutes; a missing age fails closed.
 */
export function hasFreshSensitiveReauthentication(
  input: Readonly<{
    secondFactorVerified: boolean;
    secondFactorVerifiedAgeMinutes?: number;
    windowMs?: number;
  }>,
): boolean {
  if (!input.secondFactorVerified) return false;
  if (
    input.secondFactorVerifiedAgeMinutes === undefined ||
    !Number.isFinite(input.secondFactorVerifiedAgeMinutes) ||
    input.secondFactorVerifiedAgeMinutes < 0
  ) {
    return false;
  }
  return (
    input.secondFactorVerifiedAgeMinutes * 60 * 1000 <=
    (input.windowMs ??
      authenticationSecurityPolicy.sensitiveReauthenticationWindowMs)
  );
}

export const meaningfulActivityKinds = [
  "navigation",
  "form-submission",
  "data-retrieval",
  "learning-interaction",
  "exam-answer-change",
  "other-intentional-action",
] as const;

export type MeaningfulActivityKind = (typeof meaningfulActivityKinds)[number];

export const nonMeaningfulActivityKinds = [
  "notification-poll",
  "background-refresh",
  "heartbeat",
  "static-asset",
  "automatic-request",
] as const;

export function isMeaningfulActivity(kind: string): boolean {
  return (meaningfulActivityKinds as readonly string[]).includes(kind);
}

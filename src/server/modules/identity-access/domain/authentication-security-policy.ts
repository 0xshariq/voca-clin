export const authenticationSecurityPolicy = {
  sessionLimits: {
    learner: {
      inactivityTimeoutMs: 30 * 60 * 1000,
      absoluteLifetimeMs: 30 * 24 * 60 * 60 * 1000,
    },
    staff: {
      inactivityTimeoutMs: 15 * 60 * 1000,
      absoluteLifetimeMs: 12 * 60 * 60 * 1000,
    },
  },
  sessionWarningLeadMs: {
    learner: {
      inactivity: 5 * 60 * 1000,
      absolute: 24 * 60 * 60 * 1000,
    },
    staff: {
      inactivity: 2 * 60 * 1000,
      absolute: 15 * 60 * 1000,
    },
  },
  sensitiveReauthenticationWindowMs: 5 * 60 * 1000,
  approvedStaffMfaFactors: ["passkey", "totp"],
  insufficientStaffMfaFactors: ["sms", "email_otp"],
  staffMfaRequired: true,
} as const;

export type AuthenticationSubject = "staff" | "learner";
export type ApprovedStaffMfaFactor =
  (typeof authenticationSecurityPolicy.approvedStaffMfaFactors)[number];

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
  staffMfaRequired: true,
} as const;

import "server-only";
import type { Db } from "mongodb";
import { z } from "zod";

const defaults = {
  closedProfile: 30,
  pendingPilot: 90,
  invitationHistory: 365,
  institutionMembership: 730,
  institutionApplication: 365,
  institutionalLearning: 730,
  institutionalExamination: 730,
  enquiries: 180,
  consentHistory: 1095,
  trustSafety: 1095,
  diagnostics: 30,
  security: 365,
  governance: 1095,
  incidents: 730,
  notifications: 90,
  failures: 90,
  dailyBackups: 30,
  weeklyBackups: 90,
};
export function retentionPolicy() {
  const policy = { ...defaults };
  for (const name of Object.keys(policy) as (keyof typeof defaults)[]) {
    const value =
      process.env[
        "RETENTION_DAYS_" + name.replace(/[A-Z]/g, (c) => "_" + c).toUpperCase()
      ];
    if (value !== undefined)
      policy[name] = z.coerce.number().int().min(1).max(36500).parse(value);
  }
  return policy;
}
export function retentionAuthorized(db: Db) {
  return (
    (process.env.NODE_ENV !== "production" &&
      /^vc_test_[a-f0-9]{26}$/.test(db.databaseName)) ||
    (process.env.RETENTION_ENABLED === "true" &&
      Boolean(process.env.RETENTION_LEGAL_APPROVAL?.trim()) &&
      Boolean(process.env.RETENTION_COMPANY_APPROVAL?.trim()))
  );
}

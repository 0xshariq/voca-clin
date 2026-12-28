import "server-only";
import { trustSafetyMigrations } from "@/server/modules/trust-safety";
import { phase13Migrations } from "./phase-13-migrations";

/**
 * Phase 14A extends the module-owned sets (identity-access session activity,
 * platform-operations governance/approvals/privileged access/operations, and
 * audit-oversight checkpoints/findings/review flags) which the earlier phase
 * compositions include, and adds the trust-safety module migrations.
 *
 * Every migration is idempotent and non-destructive and is executed only
 * against isolated test databases until a separate execution approval exists.
 */
export const phase14aMigrations = [
  ...phase13Migrations,
  ...trustSafetyMigrations,
];

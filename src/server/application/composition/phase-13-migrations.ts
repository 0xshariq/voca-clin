import "server-only";
import { phase12Migrations } from "./phase-12-migrations";

/**
 * Phase 13 adds migrations in place to the module-owned sets (organizations,
 * learning and examinations), which the earlier phase compositions already
 * include. This composition is the single ordered entry point for the Phase 13
 * migration command. Every migration is idempotent and non-destructive and is
 * only executed against isolated test databases until execution is separately
 * authorized.
 */
export const phase13Migrations = [...phase12Migrations];

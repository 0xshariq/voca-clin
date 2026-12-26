import "server-only";
import { credentialMigrations } from "@/server/modules/credentials";
import { phase11Migrations } from "./phase-11-migrations";

export const phase12Migrations = [
  ...phase11Migrations,
  ...credentialMigrations,
];

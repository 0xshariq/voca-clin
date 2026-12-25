import "server-only";
import { evaluationMigrations } from "@/server/modules/evaluation";
import { phase10Migrations } from "./phase-10-migrations";

export const phase11Migrations = [
  ...phase10Migrations,
  ...evaluationMigrations,
];

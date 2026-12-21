import "server-only";
import { examinationMigrations } from "@/server/modules/examinations";
import { phase9Migrations } from "./phase-9-migrations";
export const phase10Migrations = [
  ...phase9Migrations,
  ...examinationMigrations,
];

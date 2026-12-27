export const ASSIGNMENT_TIME_ZONE = "Asia/Kolkata";
export const ASSIGNMENT_TIME_ZONE_LABEL = "IST (Asia/Kolkata)";

const KOLKATA_OFFSET_MINUTES = 5 * 60 + 30;
const dateOnlyPattern = /^(\d{4})-(\d{2})-(\d{2})$/;

export class DeadlineDateFormatError extends Error {
  constructor() {
    super("Enter a valid calendar date (YYYY-MM-DD).");
    this.name = "DeadlineDateFormatError";
  }
}

/**
 * Resolves a date-only input in Asia/Kolkata (UTC+05:30, no daylight saving)
 * to the UTC instant at the start of that calendar day in IST.
 */
export function kolkataDateOnlyStart(dateOnly: string): Date {
  const { year, month, day } = parseDateOnly(dateOnly);
  const utcMidnight = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  return new Date(utcMidnight - KOLKATA_OFFSET_MINUTES * 60000);
}

/**
 * Resolves a date-only deadline inclusively: the last millisecond of that
 * calendar day in Asia/Kolkata, stored as a UTC instant.
 */
export function kolkataDateOnlyEndInclusive(dateOnly: string): Date {
  return new Date(kolkataDateOnlyStart(dateOnly).getTime() + 86400000 - 1);
}

export function formatKolkataDate(date: Date | null): string {
  if (!date) return "";
  const shifted = new Date(date.getTime() + KOLKATA_OFFSET_MINUTES * 60000);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatKolkataDateTime(date: Date | null): string {
  if (!date) return "";
  const shifted = new Date(date.getTime() + KOLKATA_OFFSET_MINUTES * 60000);
  const hours = String(shifted.getUTCHours()).padStart(2, "0");
  const minutes = String(shifted.getUTCMinutes()).padStart(2, "0");
  return `${formatKolkataDate(date)} ${hours}:${minutes} ${ASSIGNMENT_TIME_ZONE_LABEL}`;
}

export function isDateOnly(value: string): boolean {
  if (!dateOnlyPattern.test(value)) return false;
  const parsed = dateOnlyPattern.exec(value);
  if (!parsed) return false;
  const year = Number(parsed[1]);
  const month = Number(parsed[2]);
  const day = Number(parsed[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

function parseDateOnly(value: string): {
  year: number;
  month: number;
  day: number;
} {
  if (!isDateOnly(value)) throw new DeadlineDateFormatError();
  const parsed = dateOnlyPattern.exec(value);
  if (!parsed) throw new DeadlineDateFormatError();
  return {
    year: Number(parsed[1]),
    month: Number(parsed[2]),
    day: Number(parsed[3]),
  };
}

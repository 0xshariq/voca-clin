export const minimumAnalyticsCohortSize = 5;

export type CohortValue =
  | Readonly<{ available: true; value: number }>
  | Readonly<{ available: false; reason: "insufficient-data" }>;

/**
 * Granular staff analytics breakdowns below the approved threshold of five
 * individuals are suppressed and reported as insufficient data.
 */
export function suppressCohort(
  value: number | null | undefined,
  threshold: number = minimumAnalyticsCohortSize,
): CohortValue {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value) ||
    value < threshold
  ) {
    return Object.freeze({ available: false, reason: "insufficient-data" });
  }
  return Object.freeze({ available: true, value });
}

export type SuppressedBreakdownRow = Readonly<{
  key: string;
  label: string;
  cohort: CohortValue;
}>;

/**
 * Suppresses each granular cell below the threshold. When only one cell would
 * remain visible, the total is suppressed too so the hidden value cannot be
 * reconstructed by subtracting visible cells from an overall total.
 */
export function suppressBreakdown(
  rows: readonly Readonly<{ key: string; label: string; count: number }>[],
  threshold: number = minimumAnalyticsCohortSize,
): readonly SuppressedBreakdownRow[] {
  const cells = rows.map((row) => ({
    key: row.key,
    label: row.label,
    cohort: suppressCohort(row.count, threshold),
  }));
  const visible = cells.filter((cell) => cell.cohort.available).length;
  if (rows.length > 1 && visible === 1) {
    return Object.freeze(
      cells.map((cell) =>
        Object.freeze({
          ...cell,
          cohort: Object.freeze({
            available: false as const,
            reason: "insufficient-data" as const,
          }),
        }),
      ),
    );
  }
  return Object.freeze(cells.map((cell) => Object.freeze(cell)));
}

export type InstitutionCapacityDecision = Readonly<{
  allowed: boolean;
  acceptedSeats: number;
  maximumSeats: number | null;
}>;

export function checkInstitutionCapacity(
  input: Readonly<{
    acceptedSeats: number;
    maximumSeats: number | null;
  }>,
): InstitutionCapacityDecision {
  if (!Number.isInteger(input.acceptedSeats) || input.acceptedSeats < 0) {
    throw new Error("Accepted seat count must be a non-negative integer.");
  }
  if (
    input.maximumSeats !== null &&
    (!Number.isInteger(input.maximumSeats) || input.maximumSeats < 1)
  ) {
    throw new Error("A configured capacity must be a positive integer.");
  }
  return Object.freeze({
    allowed:
      input.maximumSeats === null || input.acceptedSeats < input.maximumSeats,
    acceptedSeats: input.acceptedSeats,
    maximumSeats: input.maximumSeats,
  });
}

import { describe, expect, it } from "vitest";
import { checkInstitutionCapacity } from "@/server/modules/commercial/application/access/check-institution-capacity";

describe("institution accepted-seat capacity", () => {
  it("does not invent a seat cap when policy is unset", () => {
    expect(
      checkInstitutionCapacity({ acceptedSeats: 1000, maximumSeats: null })
        .allowed,
    ).toBe(true);
  });

  it("counts accepted memberships and rejects at the configured cap", () => {
    expect(
      checkInstitutionCapacity({ acceptedSeats: 9, maximumSeats: 10 }).allowed,
    ).toBe(true);
    expect(
      checkInstitutionCapacity({ acceptedSeats: 10, maximumSeats: 10 }).allowed,
    ).toBe(false);
  });

  it("rejects invalid policy values", () => {
    expect(() =>
      checkInstitutionCapacity({ acceptedSeats: -1, maximumSeats: null }),
    ).toThrow();
    expect(() =>
      checkInstitutionCapacity({ acceptedSeats: 0, maximumSeats: 0 }),
    ).toThrow();
  });
});

import { expect, it } from "vitest";
import { alertSignals } from "@/worker/handlers/monitoring";

const at = new Date("2026-12-30T00:00:00Z");
it("applies the minimum sample count and strict threshold for errors and latency", () => {
  const samples = Array.from({ length: 20 }, (_, i) => ({
    at,
    status: i === 0 ? 503 : 200,
    durationMs: 2000,
  }));
  expect(alertSignals(samples.slice(0, 19), at)).toEqual([]);
  expect(alertSignals(samples, at)).toEqual(["HTTP errors"]);
  expect(
    alertSignals(
      samples.map((s) => ({ ...s, durationMs: 2001 })),
      at,
    ),
  ).toEqual(["HTTP errors", "API latency"]);
});
it("requires consecutive failed probes and sustained database faults", () => {
  const samples = [0, 60, 120].map((s) => ({
    at: new Date(+at - s * 1000),
    status: 0,
    durationMs: 0,
    availability: false,
    dbFailed: true,
  }));
  expect(alertSignals(samples, at)).toEqual([
    "Availability",
    "Database connectivity",
  ]);
  expect(
    alertSignals(
      [
        samples[0],
        { ...samples[1], availability: true, dbFailed: false },
        samples[2],
      ],
      at,
    ),
  ).toEqual([]);
});

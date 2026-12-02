import { randomUUID } from "node:crypto";
import type { Collection, Db } from "mongodb";

type ConsentWriteGate = {
  _id: string;
  activeWriters: number;
  generation: number;
  migrationVersion?: string;
  paused: boolean;
  token?: string;
};

export const consentWriteGateCollectionName = "learner_consent_write_gate";
export const consentWriteGateId = "consent-history";

const writeDrainTimeoutMs = 30_000;
const writeDrainPollIntervalMs = 10;

export class ConsentWritesPausedError extends Error {
  constructor() {
    super("Consent history writes are paused for a database migration.");
    this.name = "ConsentWritesPausedError";
  }
}

export async function withConsentWritePermit<T>(
  database: Db,
  operation: () => Promise<T>,
): Promise<T> {
  const gate = await getGateCollection(database);
  await ensureGateExists(gate);

  const permit = await gate.findOneAndUpdate(
    { _id: consentWriteGateId, paused: { $ne: true } },
    { $inc: { activeWriters: 1 } },
    { returnDocument: "after" },
  );

  if (!permit) {
    throw new ConsentWritesPausedError();
  }

  let result: T;
  try {
    result = await operation();
  } catch (error) {
    await releaseConsentWritePermit(gate);
    throw error;
  }

  await releaseConsentWritePermit(gate);
  return result;
}

async function releaseConsentWritePermit(
  gate: Collection<ConsentWriteGate>,
): Promise<void> {
  const release = await gate.updateOne(
    { _id: consentWriteGateId, activeWriters: { $gt: 0 } },
    { $inc: { activeWriters: -1 } },
  );

  if (release.matchedCount !== 1) {
    throw new Error("The consent history write permit could not be released.");
  }
}

export async function withConsentWritesPaused<T>(
  database: Db,
  migrationVersion: string,
  migration: () => Promise<T>,
): Promise<T> {
  const gate = await getGateCollection(database);
  await ensureGateExists(gate);

  const token = randomUUID();
  const pause = await gate.findOneAndUpdate(
    { _id: consentWriteGateId, paused: { $ne: true } },
    {
      $set: { paused: true, migrationVersion, token },
      $inc: { generation: 1 },
    },
    { returnDocument: "after" },
  );

  if (!pause) {
    throw new Error("Consent history writes are already paused for migration.");
  }

  // Keep the gate closed on failure; partially backfilled sequences are unsafe to extend.
  await waitForActiveWritersToDrain(gate);
  const result = await migration();
  const release = await gate.updateOne(
    { _id: consentWriteGateId, paused: true, token },
    { $set: { paused: false }, $unset: { migrationVersion: "", token: "" } },
  );

  if (release.matchedCount !== 1) {
    throw new Error(
      "The consent history migration pause could not be released.",
    );
  }

  return result;
}

async function waitForActiveWritersToDrain(
  gate: Collection<ConsentWriteGate>,
): Promise<void> {
  const deadline = Date.now() + writeDrainTimeoutMs;

  while (Date.now() < deadline) {
    const state = await gate.findOne({ _id: consentWriteGateId });
    if (!state || state.activeWriters === 0) {
      return;
    }
    await new Promise((resolve) =>
      setTimeout(resolve, writeDrainPollIntervalMs),
    );
  }

  throw new Error(
    "Consent history migration could not drain active writes; writes remain paused for recovery.",
  );
}

function getGateCollection(database: Db): Collection<ConsentWriteGate> {
  return database.collection<ConsentWriteGate>(consentWriteGateCollectionName);
}

async function ensureGateExists(
  gate: Collection<ConsentWriteGate>,
): Promise<void> {
  try {
    await gate.insertOne({
      _id: consentWriteGateId,
      activeWriters: 0,
      generation: 0,
      paused: false,
    });
  } catch (error) {
    if (!isDuplicateKeyError(error)) {
      throw error;
    }
  }
}

function isDuplicateKeyError(error: unknown): error is { code: number } {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

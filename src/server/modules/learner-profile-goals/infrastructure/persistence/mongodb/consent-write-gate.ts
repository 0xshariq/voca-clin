import { randomUUID } from "node:crypto";
import type { Collection, Db } from "mongodb";

type ConsentWriteGate = {
  _id: string;
  activeWriters: number;
  generation: number;
  migrationStatus?: "failed" | "running";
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
    {
      _id: consentWriteGateId,
      $or: [
        { paused: { $ne: true } },
        { paused: true, migrationVersion, migrationStatus: "failed" },
      ],
    },
    {
      $set: {
        paused: true,
        migrationVersion,
        migrationStatus: "running",
        token,
      },
      $inc: { generation: 1 },
    },
    { returnDocument: "after" },
  );

  if (!pause) {
    throw new Error(
      "Consent history writes are paused by an active or conflicting migration.",
    );
  }

  try {
    await waitForActiveWritersToDrain(gate);
    const result = await migration();
    await waitForActiveWritersToDrain(gate);
    const release = await gate.updateOne(
      { _id: consentWriteGateId, paused: true, migrationVersion, token },
      {
        $set: { paused: false },
        $unset: { migrationStatus: "", migrationVersion: "", token: "" },
      },
    );

    if (release.matchedCount !== 1) {
      throw new Error(
        "The consent history migration pause could not be released.",
      );
    }

    return result;
  } catch (error) {
    await gate.updateOne(
      { _id: consentWriteGateId, paused: true, migrationVersion, token },
      { $set: { migrationStatus: "failed" }, $unset: { token: "" } },
    );
    throw error;
  }
}

async function waitForActiveWritersToDrain(
  gate: Collection<ConsentWriteGate>,
): Promise<void> {
  const deadline = Date.now() + writeDrainTimeoutMs;

  while (Date.now() < deadline) {
    const state = await gate.findOne({ _id: consentWriteGateId });
    if (!state) {
      throw new Error(
        "Consent history write gate is missing during migration.",
      );
    }
    if (state.activeWriters === 0) {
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

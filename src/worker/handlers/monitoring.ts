import "server-only";
import { createHash } from "node:crypto";
import type { Db } from "mongodb";
import { failedJobs } from "@/server/application/composition/job-recovery";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import {
  noticeSources,
  pendingNotice,
} from "@/server/infrastructure/persistence/mongodb/notice-delivery";
import { createWorkItem } from "@/server/modules/platform-operations";
export async function escalate(id: string, title: string, at: Date) {
  const runtime = await getPlatformOperationsRuntime();
  const key = "recovery:" + createHash("sha256").update(id).digest("hex");
  await runtime.withAuditTransaction(async (session, audit) => {
    const item = createWorkItem({
      id: key,
      sourceEventKey: key,
      createdByUserId: "system:maintenance",
      createdAt: at,
      title,
      queue: "governance",
      priority: "P1",
    });
    const result = await runtime.database
      .collection<{ _id: string }>(noticeSources.queue)
      .updateOne(
        { _id: key },
        { $setOnInsert: { ...item, notice: pendingNotice(item.revision) } },
        { upsert: true, session },
      );
    if (result.upsertedCount)
      await audit({
        actorId: "system:maintenance",
        actorKind: "system",
        action: "operations.recovery.escalated",
        resourceId: key,
        resourceType: "work_item",
        reason: title,
        outcome: "success",
      });
  });
}
export function alertSignals(
  samples: {
    at: Date;
    status: number;
    durationMs: number;
    availability?: boolean;
    dbFailed?: boolean;
  }[],
  at: Date,
) {
  const signals: string[] = [];
  const recent = samples.filter((s) => +at - +s.at <= 300000 && s.status > 0);
  if (
    recent.length >= 20 &&
    recent.filter((s) => s.status >= 500).length / recent.length > 0.02
  )
    signals.push("HTTP errors");
  const latency = samples
    .filter((s) => s.status > 0)
    .map((s) => s.durationMs)
    .sort((a, b) => a - b);
  if (latency[Math.ceil(latency.length * 0.95) - 1] > 2000)
    signals.push("API latency");
  const probes = samples.filter((s) => s.availability !== undefined);
  if (
    probes.length >= 2 &&
    probes.slice(0, 2).every((s) => s.availability === false) &&
    +probes[0].at - +probes[1].at >= 60000
  )
    signals.push("Availability");
  const db = samples.filter((s) => s.dbFailed !== undefined);
  const firstHealthy = db.findIndex((s) => !s.dbFailed);
  const failures = firstHealthy === -1 ? db : db.slice(0, firstHealthy);
  if (
    failures.length > 1 &&
    +failures[0].at - +failures[failures.length - 1].at >= 120000
  )
    signals.push("Database connectivity");
  return signals;
}
export async function monitor(db: Db, at: Date) {
  const samples = await db
    .collection<{
      at: Date;
      status: number;
      durationMs: number;
      availability?: boolean;
      dbFailed?: boolean;
    }>("vc_service_samples")
    .find({ at: { $gt: new Date(+at - 600000), $lte: at } })
    .sort({ at: -1 })
    .limit(10000)
    .toArray();
  const signals = alertSignals(samples, at);
  if (
    await db
      .collection("examination_attempts")
      .findOne({ status: "active", deadline: { $lte: new Date(+at - 120000) } })
  )
    signals.push("Examination deadline backlog");
  if (
    await db.collection<{ _id: string }>("vc_local_jobs").findOne({
      _id: { $in: ["evidence", "learning", "credentials"] },
      state: "failed",
      failedSince: { $lte: new Date(+at - 900000) },
    })
  )
    signals.push("Learning recovery backlog");
  const emails = await db
    .collection("vc_transactional_email")
    .find(
      { status: { $in: ["failed", "accepted", "delivered", "uncertain"] } },
      { projection: { status: 1 } },
    )
    .sort({ updatedAt: -1 })
    .limit(20)
    .toArray();
  const failed = emails.map((e) => e.status === "failed");
  if (
    (failed.length >= 5 && failed.slice(0, 5).every(Boolean)) ||
    (failed.length >= 20 && failed.filter(Boolean).length > 2)
  )
    signals.push("Email delivery failures");
  for (const signal of signals)
    await escalate(
      "signal:" + signal + ":" + at.toISOString().slice(0, 13),
      signal,
      at,
    );
  for (const item of await failedJobs(db))
    await escalate(
      item.source + ":" + item.id + ":" + item.failure,
      "Review failed " + item.source + " work",
      at,
    );
}

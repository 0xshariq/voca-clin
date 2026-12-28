import { expect, it, vi } from "vitest";
import { phase14bMigrations } from "@/server/application/composition/phase-14b-migrations";
import { NotificationStore } from "@/server/application/notifications/notification-store";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb";
import { auditOversightMigrations } from "@/server/modules/audit-oversight";
import {
  ApprovalMongoRepository,
  assignWorkItem,
  createApprovalRequest,
  createWorkItem,
  decideApprovalRequest,
  markApprovalExecuted,
  OperationsMongoRepository,
} from "@/server/modules/platform-operations";
import { createMongoTestDatabase } from "../helpers/mongodb-test-database";

it("isolates notifications, deduplicates retries and hides superseded deadlines", async () => {
  const test = await createMongoTestDatabase();
  try {
    await runMigrations(test.database, phase14bMigrations);
    const store = new NotificationStore(test.database);
    const at = new Date();
    const notice = {
      recipientUserId: "learner",
      type: "assignment-due" as const,
      sourceId: "source",
      deadline: new Date(+at + 86400000),
      createdAt: at,
      title: "Due",
      body: "Reminder",
      destination: "/learn",
    };
    await store.insert(notice);
    await store.insert(notice);
    const deadline = notice.deadline;
    expect((await store.list("learner", deadline)).unread).toBe(0);
    await store.insert({ ...notice, type: "assignment-published" });
    await store.insert({
      ...notice,
      type: "assignment-published",
      deadline: new Date(+deadline + 1000),
    });
    expect((await store.list("learner", deadline)).unread).toBe(1);
    await store.acknowledge(
      "learner",
      deadline,
      (await store.list("learner", deadline)).items[0]._id,
    );
    const first = await store.list("learner", at);
    expect(first.unread).toBe(1);
    expect((await store.list("other", at)).items).toEqual([]);
    await store.acknowledge(
      "other",
      at,
      first.items.find((item) => item.type === "assignment-due")?._id,
    );
    expect((await store.list("learner", at)).unread).toBe(1);
    await store.acknowledge("learner", at);
    expect((await store.list("learner", at)).unread).toBe(0);
    await store.reconcile("learner", "assignment-due", "source", null);
    expect(
      (await store.list("learner", at)).items.map((item) => item.type),
    ).toEqual(["assignment-published"]);
  } finally {
    await test.close();
  }
});

it("keeps private enquiry details and notes out of generic tasks and restricts assigned access", async () => {
  const test = await createMongoTestDatabase();
  try {
    const store = new OperationsMongoRepository(test.database);
    const at = new Date();
    const item = createWorkItem({
      id: "task",
      queue: "support",
      priority: "P2",
      createdByUserId: "system",
      createdAt: at,
      title: "Enquiry",
    });
    await store.insertEnquiry(item, {
      organisation: "Clinic",
      country: "France",
      contact: "Zoë",
      email: "test@example.org",
      message: "Contact me",
    });
    expect(await store.listEnquiries("ss")).toEqual([]);
    const assigned = assignWorkItem(item, {
      at,
      actorUserId: "pa",
      assignedUserId: "ss",
    });
    expect(await store.saveWorkItem(assigned, item.revision)).toBe(false);
    expect(
      await store.saveEnquiryTask(assigned, item.revision, "Private note"),
    ).toBe(true);
    expect(await store.saveEnquiryTask(assigned, item.revision)).toBe(false);
    expect((await store.listEnquiries("ss"))[0].enquiry.notes?.[0].text).toBe(
      "Private note",
    );
    expect(await store.listEnquiries("other")).toEqual([]);
    expect(JSON.stringify(await store.listWorkItems())).not.toContain(
      "Private note",
    );
    expect(JSON.stringify(await store.listWorkItems())).not.toContain(
      "test@example.org",
    );
  } finally {
    await test.close();
  }
});

it("pages tied enquiry timestamps without crossing staff assignments", async () => {
  const test = await createMongoTestDatabase();
  try {
    const store = new OperationsMongoRepository(test.database);
    const at = new Date();
    for (let i = 0; i < 52; i++) {
      const item = createWorkItem({
        id: String(i).padStart(2, "0"),
        queue: "support",
        priority: "P2",
        title: "Enquiry",
        createdByUserId: "system",
        createdAt: at,
        assignedUserId: i === 0 ? "other" : "ss",
      });
      await store.insertEnquiry(item, {
        organisation: "Clinic",
        country: "France",
        contact: "Zoë",
        email: "test@example.org",
        message: "Contact me",
      });
    }
    const first = await store.listEnquiries("ss");
    expect(first.length).toBe(51);
    const next = await store.listEnquiries("ss", {
      createdAt: at,
      id: first[49].item.id,
    });
    expect(next.map((row) => row.item.id)).toEqual(["01"]);
  } finally {
    await test.close();
  }
});

it("orders same-millisecond discovery executions by target and fails closed on ambiguous legacy history", async () => {
  const test = await createMongoTestDatabase();
  try {
    const repository = new ApprovalMongoRepository(test.database);
    const at = new Date();
    const execute = async (id: string, discoverable: boolean) => {
      const pending = createApprovalRequest({
        id,
        actionType: "discovery_authorization",
        summary: "Discovery",
        reason: "Review",
        targetType: "learning",
        targetId: "resource",
        targetVersion: "1",
        scope: "public",
        payload: { discoverable },
        requesterUserId: "caa",
        subjectUserIds: [],
        conflictedUserIds: [],
        createdAt: at,
      });
      const approved = decideApprovalRequest(pending, {
        at,
        decision: "approved",
        approverUserId: "owner",
        approverCapabilities: ["content.publish.approve"],
      });
      await repository.insert(approved);
      expect(
        await repository.save(
          markApprovalExecuted(approved, { at, executedByUserId: "caa" }),
          approved.revision,
        ),
      ).toBe(true);
    };
    await execute("z-authorize", true);
    await execute("a-revoke", false);
    expect(
      (await repository.latestDiscovery("learning", "resource", "1"))?.payload
        .discoverable,
    ).toBe(false);
    await test.database
      .collection("vc_approval_requests")
      .updateMany({}, { $unset: { executionOrder: "" } });
    expect(
      await repository.latestDiscovery("learning", "resource", "1"),
    ).toBeNull();
  } finally {
    await test.close();
  }
});

it("records one success and one failure for competing enquiry revisions", async () => {
  const test = await createMongoTestDatabase();
  await runMigrations(test.database, auditOversightMigrations);
  const persistence = await import(
    "@/server/infrastructure/persistence/mongodb"
  );
  const database = vi
    .spyOn(persistence, "getDatabase")
    .mockResolvedValue(test.database);
  try {
    const { getPlatformOperationsRuntime } = await import(
      "@/server/application/composition/platform-operations"
    );
    const runtime = await getPlatformOperationsRuntime();
    const at = new Date();
    const task = createWorkItem({
      id: "task",
      queue: "support",
      priority: "P2",
      createdByUserId: "system",
      createdAt: at,
      title: "Enquiry",
    });
    await runtime.operations.insertEnquiry(task, {
      organisation: "Clinic",
      country: "France",
      contact: "Zoë",
      email: "test@example.org",
      message: "Contact me",
    });
    const update = assignWorkItem(task, {
      at,
      actorUserId: "pa",
      assignedUserId: "ss",
    });
    const save = () =>
      runtime.saveAuditedEnquiry(update, task.revision, undefined, {
        actorId: "pa",
        actorKind: "user",
        action: "enquiry.assign",
        resourceType: "operational_work_item",
        resourceId: task.id,
        outcome: "success",
        reason: "Assignment recorded.",
      });
    expect((await Promise.all([save(), save()])).sort()).toEqual([false, true]);
    expect(
      (await runtime.auditRecords.listFrom(1))
        .map((event) => event.outcome)
        .sort(),
    ).toEqual(["failure", "success"]);
  } finally {
    database.mockRestore();
    await test.close();
  }
});

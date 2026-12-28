import { expect, it } from "vitest";
import { phase14bMigrations } from "@/server/application/composition/phase-14b-migrations";
import { NotificationStore } from "@/server/application/notifications/notification-store";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb";
import {
  assignWorkItem,
  createWorkItem,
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
    const first = await store.list("learner", at);
    expect(first.unread).toBe(1);
    expect((await store.list("other", at)).items).toEqual([]);
    await store.acknowledge("other", at, first.items[0]._id);
    expect((await store.list("learner", at)).unread).toBe(1);
    await store.acknowledge("learner", at);
    expect((await store.list("learner", at)).unread).toBe(0);
    await store.reconcile("learner", "assignment-due", "source", null);
    expect((await store.list("learner", at)).items).toEqual([]);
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

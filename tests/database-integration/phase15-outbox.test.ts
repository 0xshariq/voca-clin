import { expect, it, vi } from "vitest";
import { phase15Migrations } from "@/server/application/composition/phase-15-migrations";
import {
  enqueueAssignment,
  processAssignmentJob,
} from "@/server/application/notifications/assignment-outbox";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb";
import {
  createOrganizationAssignment,
  publishOrganizationAssignment,
} from "@/server/modules/organizations";
import { createMongoTestDatabase } from "../helpers/mongodb-test-database";

it("rolls back uncommitted jobs and leases a published revision once", async () => {
  const test = await createMongoTestDatabase();
  const session = test.database.client.startSession();
  try {
    await runMigrations(test.database, phase15Migrations);
    const at = new Date();
    const draft = createOrganizationAssignment({
      id: "a",
      organizationId: "org",
      title: "Course",
      createdByUserId: "staff",
      learnerUserIds: ["student"],
      resource: {
        module: "curriculum",
        owner: "platform",
        ownerId: null,
        resourceId: "course",
        versionId: "1",
      },
      at,
    });
    const { assignment } = publishOrganizationAssignment(draft, at);
    const enqueue = () =>
      enqueueAssignment(test.database, assignment, draft, session);
    await expect(
      session.withTransaction(async () => {
        await enqueue();
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
    const deliver = vi.fn(async () => true);
    const process = () =>
      processAssignmentJob(test.database, "org", "a", deliver);
    await process();
    expect(deliver).not.toHaveBeenCalled();
    await session.withTransaction(enqueue);
    await session.withTransaction(enqueue);
    await Promise.all([process(), process()]);
    await process();
    expect(deliver).toHaveBeenCalledTimes(1);
  } finally {
    await session.endSession();
    await test.close();
  }
});

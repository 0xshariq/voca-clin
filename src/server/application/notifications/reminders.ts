import {
  evaluateAssignmentAccess,
  type OrganizationAssignment,
} from "../../modules/organizations";
import {
  evaluatePrivilegedAccess,
  type PrivilegedAccessGrant,
} from "../../modules/platform-operations";

export type Reminder = Readonly<{
  recipientUserId: string;
  type: "assignment-due" | "access-expiring";
  sourceId: string;
  deadline: Date;
  createdAt: Date;
  title: string;
  body: string;
  destination: string;
}>;

const hour = 3600000;

function due(start: Date, end: Date, now: Date, lead: number) {
  const trigger = end.getTime() - lead;
  return start.getTime() <= trigger && trigger <= now.getTime() && now < end;
}

export function assignmentReminder(input: {
  assignment: OrganizationAssignment;
  learnerUserId: string;
  cohortIdsForLearner: readonly string[];
  accessible: boolean;
  completed: boolean;
  deadlineSetAt: Date;
  at: Date;
}): Reminder | null {
  const { assignment, at, learnerUserId } = input;
  if (
    !input.accessible ||
    input.completed ||
    !assignment.publishedAt ||
    !assignment.dueAt ||
    !due(assignment.publishedAt, assignment.dueAt, at, 24 * hour) ||
    !due(input.deadlineSetAt, assignment.dueAt, at, 24 * hour) ||
    !evaluateAssignmentAccess(input).allowed
  )
    return null;
  return {
    recipientUserId: learnerUserId,
    type: "assignment-due",
    sourceId: assignment.id,
    deadline: assignment.dueAt,
    createdAt: at,
    title: "Assignment due soon",
    body: "Check your assignment deadline.",
    destination: "/learn",
  };
}

export function privilegedReminder(input: {
  grant: PrivilegedAccessGrant;
  activeStaff: boolean;
  caseStatus: "open" | "closed" | null;
  at: Date;
}): Reminder | null {
  const { grant, at } = input;
  if (
    !input.activeStaff ||
    !due(grant.grantedAt, grant.expiresAt, at, hour) ||
    !evaluatePrivilegedAccess(grant, {
      at,
      actorUserId: grant.recipientUserId,
      category: grant.category,
      target: grant.target,
      operation: "view",
      caseStatus: input.caseStatus,
    }).allowed
  )
    return null;
  return {
    recipientUserId: grant.recipientUserId,
    type: "access-expiring",
    sourceId: grant.id,
    deadline: grant.expiresAt,
    createdAt: at,
    title: "Privileged access expires soon",
    body: "Check your access expiration.",
    destination: "/admin",
  };
}

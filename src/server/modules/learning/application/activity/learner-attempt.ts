import {
  type ActivityAttemptView,
  activityAttemptViewSchema,
} from "@/shared/contracts/learning/activity-attempt-view";
import type { ActivityAttempt } from "../../domain/activity/activity-attempt";

export function toLearnerActivityAttempt(
  attempt: ActivityAttempt,
): ActivityAttemptView {
  return activityAttemptViewSchema.parse({
    id: attempt.id,
    status: attempt.status,
    response: attempt.response,
    revision: attempt.revision,
    startedAt: attempt.startedAt,
    updatedAt: attempt.updatedAt,
    completedAt: attempt.completedAt,
  });
}

"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getCredentialsRuntime } from "@/server/application/composition/credentials";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";
import { ApplicationError } from "@/server/application/errors/application-error";

const inputSchema = z.object({
  attemptId: z.string().trim().min(1).max(128),
  expectedRevision: z.coerce.number().int().nonnegative(),
  returnTo: z.string().trim().min(1).max(500),
});

function isSafeLearningReturnPath(value: string): boolean {
  return (
    /^\/learn\/practice\/[^/?#]+\?versionId=[^/?#]+$/.test(value) ||
    /^\/learn\/courses\/[^/?#]+\/lessons\/[^/?#]+\?version=\d+$/.test(value)
  );
}

export async function completeLearningActivityAction(
  formData: FormData,
): Promise<never> {
  const input = inputSchema.safeParse({
    attemptId: formData.get("attemptId"),
    expectedRevision: formData.get("expectedRevision"),
    returnTo: formData.get("returnTo"),
  });
  if (!input.success || !isSafeLearningReturnPath(input.data.returnTo)) {
    redirect("/learn/courses?error=invalid");
  }

  const learner = await getCurrentLearner();
  if (!learner) {
    redirect(
      `/sign-in?redirect_url=${encodeURIComponent(input.data.returnTo)}`,
    );
  }

  let error: ApplicationError | null = null;
  let completedEnrolmentId: string | null = null;
  try {
    const result = await (await getLearningDeliveryRuntime()).completeAttempt({
      learnerUserId: learner.actor.userId,
      attemptId: input.data.attemptId,
      expectedRevision: input.data.expectedRevision,
    });
    completedEnrolmentId = result.completedEnrolmentId;
  } catch (caught) {
    if (!(caught instanceof ApplicationError)) throw caught;
    error = caught;
  }
  if (!error && completedEnrolmentId) {
    try {
      await (await getCredentialsRuntime()).issueForEnrolment({
        learnerUserId: learner.actor.userId,
        enrolmentId: completedEnrolmentId,
      });
    } catch {
      // The course completion is saved; the learner can record its completion from the credentials page.
    }
  }
  const result =
    error?.code === "UNAVAILABLE"
      ? "error=media-unavailable"
      : error
        ? "error=complete"
        : "completed=1";
  redirect(
    `${input.data.returnTo}${input.data.returnTo.includes("?") ? "&" : "?"}${result}`,
  );
}

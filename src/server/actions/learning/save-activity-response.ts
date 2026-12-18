"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";
import { ApplicationError } from "@/server/application/errors/application-error";
import {
  activityResponseSchema,
  maxActivityResponseTransportLength,
} from "@/shared/contracts/learning/activity-response";

const inputSchema = z.object({
  attemptId: z.string().trim().min(1).max(128),
  expectedRevision: z.coerce.number().int().nonnegative(),
  response: z.string().min(1).max(maxActivityResponseTransportLength),
});

export async function saveLearningActivityResponseAction(
  formData: FormData,
): Promise<
  Readonly<{ saved: boolean; message: string | null; revision: number | null }>
> {
  const input = inputSchema.safeParse({
    attemptId: formData.get("attemptId"),
    expectedRevision: formData.get("expectedRevision"),
    response: formData.get("response"),
  });
  if (!input.success) {
    return {
      saved: false,
      message: "Your response could not be saved.",
      revision: null,
    };
  }

  let response: unknown;
  try {
    response = JSON.parse(input.data.response);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return {
      saved: false,
      message: "Your response could not be saved.",
      revision: null,
    };
  }
  const parsedResponse = activityResponseSchema.safeParse(response);
  if (!parsedResponse.success) {
    return {
      saved: false,
      message: "Complete the activity fields and try again.",
      revision: null,
    };
  }

  const learner = await getCurrentLearner();
  if (!learner) {
    return {
      saved: false,
      message: "Sign in again to continue learning.",
      revision: null,
    };
  }

  let savedRevision: number;
  try {
    const attempt = await (await getLearningDeliveryRuntime()).saveResponse({
      learnerUserId: learner.actor.userId,
      attemptId: input.data.attemptId,
      expectedRevision: input.data.expectedRevision,
      response: parsedResponse.data,
    });
    savedRevision = attempt.revision;
  } catch (error) {
    if (!(error instanceof ApplicationError)) throw error;
    return { saved: false, message: error.message, revision: null };
  }

  refresh();
  return { saved: true, message: null, revision: savedRevision };
}

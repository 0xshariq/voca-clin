"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getCredentialsRuntime } from "@/server/application/composition/credentials";
import { ApplicationError } from "@/server/application/errors/application-error";

const inputSchema = z.object({
  enrolmentId: z.string().trim().min(1).max(128),
});

const credentialsPath = "/learn/credentials";

export async function issueCourseCompletionCredentialAction(
  formData: FormData,
): Promise<never> {
  const parsed = inputSchema.safeParse({
    enrolmentId: formData.get("enrolmentId"),
  });
  if (!parsed.success) {
    redirect(`${credentialsPath}?error=invalid`);
  }
  const learner = await getCurrentLearner();
  if (!learner) {
    redirect(`/sign-in?redirect_url=${encodeURIComponent(credentialsPath)}`);
  }

  let error: ApplicationError | null = null;
  try {
    await (await getCredentialsRuntime()).issueForEnrolment({
      learnerUserId: learner.actor.userId,
      enrolmentId: parsed.data.enrolmentId,
    });
  } catch (caught) {
    if (!(caught instanceof ApplicationError)) throw caught;
    error = caught;
  }
  revalidatePath(credentialsPath);
  const result = error
    ? error.code === "NOT_FOUND"
      ? "error=not-found"
      : error.code === "CONFLICT"
        ? "error=conflict"
        : "error=record"
    : "recorded=1";
  redirect(`${credentialsPath}?${result}`);
}

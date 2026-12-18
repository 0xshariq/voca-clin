"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";
import { ApplicationError } from "@/server/application/errors/application-error";

const inputSchema = z.object({
  enrolmentId: z.string().trim().min(1).max(128),
  courseId: z.string().trim().min(1).max(128),
  curriculumVersion: z.coerce.number().int().positive(),
});

export async function withdrawLearningEnrolmentAction(
  formData: FormData,
): Promise<never> {
  const parsed = inputSchema.safeParse({
    enrolmentId: formData.get("enrolmentId"),
    courseId: formData.get("courseId"),
    curriculumVersion: formData.get("curriculumVersion"),
  });
  if (!parsed.success) redirect("/learn/courses?error=invalid");

  const returnTo = `/learn/courses/${encodeURIComponent(parsed.data.courseId)}?version=${parsed.data.curriculumVersion}`;
  const learner = await getCurrentLearner();
  if (!learner) {
    redirect(`/sign-in?redirect_url=${encodeURIComponent(returnTo)}`);
  }

  try {
    await (await getLearningDeliveryRuntime()).withdraw({
      enrolmentId: parsed.data.enrolmentId,
      learnerUserId: learner.actor.userId,
    });
  } catch (error) {
    if (!(error instanceof ApplicationError)) throw error;
    const code =
      error.code === "CONFLICT" ? "withdrawal-conflict" : "withdrawal";
    redirect(`${returnTo}&error=${code}`);
  }

  revalidatePath(`/learn/courses/${encodeURIComponent(parsed.data.courseId)}`);
  redirect(`${returnTo}&withdrawn=1`);
}

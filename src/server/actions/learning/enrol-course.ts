"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";
import { ApplicationError } from "@/server/application/errors/application-error";
import { enrolLearningResourceSchema } from "@/shared/contracts/learning/enrol-learning-resource";

export async function enrolLearningCourseAction(
  formData: FormData,
): Promise<never> {
  const parsed = enrolLearningResourceSchema.safeParse({
    curriculumId: formData.get("curriculumId"),
    curriculumVersion: Number(formData.get("curriculumVersion")),
    context: { kind: "personal" },
  });
  if (!parsed.success) redirect("/learn/courses?error=invalid");

  const returnTo = `/learn/courses/${encodeURIComponent(parsed.data.curriculumId)}?version=${parsed.data.curriculumVersion}`;
  const learner = await getCurrentLearner();
  if (!learner) {
    redirect(`/sign-in?redirect_url=${encodeURIComponent(returnTo)}`);
  }

  const runtime = await getLearningDeliveryRuntime();
  let errorCode: "access" | "unavailable" | "conflict" | null = null;
  try {
    await runtime.enrol({
      learnerUserId: learner.actor.userId,
      curriculumId: parsed.data.curriculumId,
      curriculumVersion: parsed.data.curriculumVersion,
    });
  } catch (error) {
    if (!(error instanceof ApplicationError)) throw error;
    errorCode =
      error.code === "FORBIDDEN"
        ? "access"
        : error.code === "CONFLICT"
          ? "conflict"
          : error.code === "NOT_FOUND"
            ? "unavailable"
            : null;
    if (errorCode === null) throw error;
  }

  if (errorCode) {
    redirect(`${returnTo}?error=${errorCode}`);
  }
  revalidatePath("/learn/courses");
  redirect(returnTo);
}

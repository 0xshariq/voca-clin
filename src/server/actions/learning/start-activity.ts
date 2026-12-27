"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";
import { ApplicationError } from "@/server/application/errors/application-error";
import { startActivityAttemptSchema } from "@/shared/contracts/learning/start-activity-attempt";

const routeInputSchema = z.discriminatedUnion("mode", [
  z
    .object({
      mode: z.literal("practice"),
      activityId: z.string().trim().min(1).max(128),
      publishedVersionId: z.string().trim().min(1).max(128),
      idempotencyKey: z.string().uuid(),
    })
    .strict(),
  z
    .object({
      mode: z.literal("lesson"),
      activityId: z.string().trim().min(1).max(128),
      publishedVersionId: z.string().trim().min(1).max(128),
      curriculumId: z.string().trim().min(1).max(128),
      curriculumVersion: z.number().int().positive(),
      lessonId: z.string().trim().min(1).max(128),
      enrolmentId: z.string().trim().min(1).max(128),
      organizationAssignmentId: z
        .string()
        .trim()
        .min(1)
        .max(128)
        .nullable()
        .optional(),
      idempotencyKey: z.string().uuid(),
    })
    .strict(),
]);

export async function startLearningActivityAction(
  formData: FormData,
): Promise<never> {
  const route = routeInputSchema.safeParse({
    mode: formData.get("mode"),
    activityId: formData.get("activityId"),
    publishedVersionId: formData.get("publishedVersionId"),
    idempotencyKey: formData.get("idempotencyKey"),
    ...(formData.get("mode") === "lesson"
      ? {
          curriculumId: formData.get("curriculumId"),
          curriculumVersion: Number(formData.get("curriculumVersion")),
          lessonId: formData.get("lessonId"),
          enrolmentId: formData.get("enrolmentId"),
          organizationAssignmentId:
            typeof formData.get("organizationAssignmentId") === "string"
              ? formData.get("organizationAssignmentId")
              : null,
          idempotencyKey: formData.get("idempotencyKey"),
        }
      : {}),
  });
  if (!route.success) redirect("/learn/practice?error=invalid");

  const destination =
    route.data.mode === "practice"
      ? `/learn/practice/${encodeURIComponent(route.data.activityId)}?versionId=${encodeURIComponent(route.data.publishedVersionId)}`
      : `/learn/courses/${encodeURIComponent(route.data.curriculumId)}/lessons/${encodeURIComponent(route.data.lessonId)}?version=${route.data.curriculumVersion}${route.data.organizationAssignmentId ? `&enrolment=${encodeURIComponent(route.data.enrolmentId)}` : ""}`;
  const learner = await getCurrentLearner();
  if (!learner) {
    redirect(`/sign-in?redirect_url=${encodeURIComponent(destination)}`);
  }

  const runtime = await getLearningDeliveryRuntime();
  let error: ApplicationError | null = null;
  try {
    const request = startActivityAttemptSchema.parse({
      activityId: route.data.activityId,
      publishedVersionId: route.data.publishedVersionId,
      learningEnrolmentId:
        route.data.mode === "lesson" ? route.data.enrolmentId : null,
      organizationAssignmentId:
        route.data.mode === "lesson"
          ? (route.data.organizationAssignmentId ?? null)
          : null,
      idempotencyKey: route.data.idempotencyKey,
    });
    await runtime.startAttempt({
      learnerUserId: learner.actor.userId,
      ...request,
    });
  } catch (caught) {
    if (!(caught instanceof ApplicationError)) throw caught;
    error = caught;
  }
  if (error) {
    const code =
      error.code === "FORBIDDEN"
        ? "access"
        : error.code === "NOT_FOUND"
          ? "unavailable"
          : error.code === "CONFLICT"
            ? "conflict"
            : "start";
    redirect(
      `${destination}${destination.includes("?") ? "&" : "?"}error=${code}`,
    );
  }
  redirect(destination);
}

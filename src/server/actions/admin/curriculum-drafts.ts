"use server";
import { z } from "zod";
import { saveCurriculumDraft } from "../../application/composition/curriculum-authoring";
import { academicDomains } from "../../modules/governance";
import { readFormString, runAdminAction } from "./action-helpers";
import { requireContentAuthor } from "./content-author";

const path = "/admin/content/curricula";
const text = z.string().trim().min(1).max(200);
export async function editCurriculum(form: FormData) {
  await runAdminAction({
    returnTo: path,
    run: async () => {
      const actorId = await requireContentAuthor();
      const id = readFormString(form, "id");
      const name = text.parse(form.get("name"));
      const reason = z
        .string()
        .trim()
        .min(1)
        .max(1000)
        .parse(form.get("reason"));
      const version = readFormString(form, "version");
      const activity = readFormString(form, "activity");
      const [activityId, versionId] = activity.split(":");
      const node = activity
        ? {
            activityId: z
              .string()
              .regex(/^[a-f0-9]{24}$/)
              .parse(activityId),
            versionId: text.parse(versionId),
            label: text.parse(form.get("label")),
          }
        : undefined;
      const draft = await saveCurriculumDraft({
        actorId,
        reviewDomain: z.enum(academicDomains).parse(form.get("reviewDomain")),
        name,
        reason,
        id: id || undefined,
        expectedVersion: id
          ? z.coerce.number().int().positive().parse(version)
          : undefined,
        node,
      });
      return `Saved ${draft.name} · version ${draft.version}.`;
    },
  });
}

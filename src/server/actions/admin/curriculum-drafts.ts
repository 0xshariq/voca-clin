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
      const nodeId = readFormString(form, "nodeId");
      const remove = form.get("operation") === "remove";
      const label = readFormString(form, "label");
      const node =
        activity || nodeId || label
          ? {
              ...(activity
                ? {
                    activityId: z
                      .string()
                      .regex(/^[a-f0-9]{24}$/)
                      .parse(activityId),
                    versionId: text.parse(versionId),
                  }
                : {}),
              id: nodeId || undefined,
              parentId: readFormString(form, "parent") || null,
              prerequisiteNodeIds: z
                .array(text)
                .max(100)
                .parse(form.getAll("prerequisite")),
              position: form.get("position")
                ? z.coerce
                    .number()
                    .int()
                    .positive()
                    .parse(form.get("position")) - 1
                : undefined,
              label: remove ? "Remove" : text.parse(label),
              remove,
            }
          : undefined;
      if (node && !id) throw new Error("Save draft first");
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

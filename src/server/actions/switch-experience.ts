"use server";
import { redirect } from "next/navigation";
import { currentExperience } from "../application/experience";

export async function switchExperience(form: FormData) {
  const context = await currentExperience();
  if (!context) redirect("/sign-in");
  const value = form.get("experience");
  const org = context.choices.find((choice) => choice.id === value);
  if (
    !org &&
    value !== "staff" &&
    value !== "personal" &&
    context.choices.length
  )
    redirect("/institution");
  const staff = value === "staff" && context.authorizedStaff;
  const experience = org ? "institution" : staff ? "staff" : "personal";
  await context.preferences.updateOne(
    { _id: context.userId },
    {
      $set: { experience, ...(org ? { organizationId: org.id } : {}) },
    },
    { upsert: true },
  );
  redirect(org?.href ?? (staff ? "/admin" : "/learn"));
}

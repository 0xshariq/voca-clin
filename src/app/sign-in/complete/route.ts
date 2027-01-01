import { redirect } from "next/navigation";
import { currentExperience } from "@/server/application/experience";

export async function GET() {
  const context = await currentExperience();
  if (!context) redirect("/sign-in");

  const { authorizedStaff, choices, rememberedExperience } = context;
  if (rememberedExperience === "personal") redirect("/learn");
  if (rememberedExperience === "institution" && choices.length) {
    redirect("/institution");
  }
  if (authorizedStaff) redirect("/admin");
  redirect(choices.length ? "/institution" : "/learn");
}

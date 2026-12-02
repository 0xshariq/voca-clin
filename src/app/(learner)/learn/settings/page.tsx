import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileSettingsScreen } from "@/features/profile/components/profile-settings-screen";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getLearnerProfileGoalsRuntime } from "@/server/application/composition/learner-profile-goals";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { getProfile } from "@/server/modules/learner-profile-goals";

export const metadata: Metadata = {
  title: "Profile & Settings | VocaClin",
  description: "Manage your private VocaClin learner profile and preferences.",
};

export const instant = false;

export default async function LearnerSettingsPage({
  searchParams,
}: PageProps<"/learn/settings">) {
  const user = await currentUser();
  if (!user) {
    redirect("/sign-in?redirect_url=%2Flearn%2Fsettings");
  }

  const identityRuntime = await getIdentityAccessRuntime();
  const actor = await resolveAuthenticatedActor(identityRuntime);
  if (!actor) {
    redirect("/sign-in?redirect_url=%2Flearn%2Fsettings");
  }

  const [learnerRuntime, params] = await Promise.all([
    getLearnerProfileGoalsRuntime(),
    searchParams,
  ]);
  const profile = await getProfile(
    {
      userId: actor.userId,
      initialDisplayName: user.fullName ?? "",
    },
    { profiles: learnerRuntime.profiles },
  );

  return (
    <ProfileSettingsScreen
      profile={profile}
      email={user?.primaryEmailAddress?.emailAddress ?? null}
      saved={params.saved === "1"}
      invalid={params.error === "invalid"}
    />
  );
}

import "server-only";
import { getDatabase } from "../infrastructure/persistence/mongodb";
import { membershipHasPermission } from "../modules/organizations";
import { getCurrentLearner } from "./auth/current-learner";
import { getOrganizationsRuntime } from "./composition/organizations";
import { evaluateCurrentStaffAccess } from "./composition/staff-access";

type Preference = {
  _id: string;
  experience: "personal" | "institution" | "staff";
  organizationId?: string;
};

export async function currentExperience() {
  const learner = await getCurrentLearner();
  if (!learner) return null;
  const userId = learner.actor.userId;
  const [runtime, database, staff] = await Promise.all([
    getOrganizationsRuntime(),
    getDatabase(),
    evaluateCurrentStaffAccess("search.staff"),
  ]);
  const preferences = database.collection<Preference>("experience_preferences");
  const [memberships, remembered] = await Promise.all([
    runtime.memberships.listForUser({ userId }),
    preferences.findOne({ _id: userId }),
  ]);
  const institutions = await Promise.all(
    memberships.map(async (membership) => {
      const organizationId = membership.organizationId;
      const org = await runtime.organizations.findByIdForTenant({
        organizationId,
      });
      if (org?.status !== "active") return null;
      const route = membershipHasPermission(
        membership,
        organizationId,
        "assignments:read",
      )
        ? "assignments"
        : membershipHasPermission(membership, organizationId, "members:read")
          ? "members"
          : membershipHasPermission(membership, organizationId, "cohorts:read")
            ? "cohorts"
            : null;
      return {
        id: organizationId,
        name: org.name,
        href: route
          ? `/institution/${route}?organizationId=${encodeURIComponent(organizationId)}`
          : "/institution",
      };
    }),
  );
  const choices = institutions.filter((org) => org !== null);
  const authorizedStaff =
    staff.outcome.status === "authorized" &&
    staff.outcome.actor.userId === userId;
  const selected = choices.find((org) => org.id === remembered?.organizationId);
  const destination =
    remembered?.experience === "staff" && authorizedStaff
      ? "/admin"
      : remembered?.experience === "institution" && selected
        ? selected.href
        : remembered?.experience === "institution" && choices.length
          ? "/institution"
          : "/learn";
  return {
    userId,
    preferences,
    choices,
    authorizedStaff,
    destination,
    rememberedExperience: remembered?.experience,
  };
}

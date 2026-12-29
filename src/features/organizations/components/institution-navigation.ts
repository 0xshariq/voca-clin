import {
  membershipHasPermission,
  type OrganizationMembership,
} from "@/server/modules/organizations";

export type InstitutionNavigationItem = Readonly<{
  href: string;
  label: string;
  active?: boolean;
}>;

export function buildInstitutionNavigation(input: {
  organizationId: string;
  membership: OrganizationMembership;
  activeLabel: string;
}): readonly InstitutionNavigationItem[] {
  const { organizationId, membership, activeLabel } = input;
  const query = `organizationId=${encodeURIComponent(organizationId)}`;
  const can = (permission: Parameters<typeof membershipHasPermission>[2]) =>
    membershipHasPermission(membership, organizationId, permission);
  const item = (
    href: string,
    label: string,
    allowed: boolean,
  ): InstitutionNavigationItem[] =>
    allowed ? [{ href, label, active: activeLabel === label }] : [];
  return [
    {
      href: "/institution",
      label: "Overview",
      active: activeLabel === "Overview",
    },
    ...item(`/institution/members?${query}`, "Members", can("members:read")),
    ...item(`/institution/cohorts?${query}`, "Cohorts", can("cohorts:read")),
    ...item(
      `/institution/assignments?${query}`,
      "Assignments",
      can("assignments:read"),
    ),
    ...item(
      `/institution/question-banks?${query}`,
      "Question Banks",
      can("question-banks:read"),
    ),
    ...item(
      `/institution/examinations?${query}`,
      "Examinations",
      can("examinations:read"),
    ),
    ...item(`/institution/settings?${query}`, "Settings", true),
    ...item(`/institution/support?${query}`, "Support", true),
    ...item(`/institution/reports?${query}`, "Reports", can("reports:view")),
  ];
}

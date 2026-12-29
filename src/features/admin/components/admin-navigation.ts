import type { StaffPermissionCode } from "@/server/modules/platform-operations";

export type AdminNavigationItem = Readonly<{
  href: string;
  label: string;
  permission: StaffPermissionCode | null;
  exact?: boolean;
}>;

/**
 * Platform Operations navigation. An item is only rendered when the actor's
 * effective capabilities include its permission; the destination page still
 * authorizes the request server-side.
 */
export const adminNavigation: readonly AdminNavigationItem[] = [
  {
    href: "/admin",
    label: "Operations Overview",
    permission: null,
    exact: true,
  },
  {
    href: "/admin/approvals",
    label: "Approval Center",
    permission: "approvals.read",
  },
  {
    href: "/admin/enquiries",
    label: "Institutional enquiries",
    permission: "enquiries.handle",
  },
  {
    href: "/admin/privacy",
    label: "Privacy requests",
    permission: "privacy.process",
  },
  {
    href: "/admin/privacy",
    label: "Privacy requests",
    permission: "privacy.triage",
  },
  { href: "/admin/users", label: "User Management", permission: "staff.read" },
  {
    href: "/admin/organizations",
    label: "Organization Management",
    permission: "organizations.read",
  },
  {
    href: "/admin/content",
    label: "Content",
    permission: "content.governance",
  },
  {
    href: "/admin/examinations",
    label: "Examination Governance",
    permission: "examinations.governance",
  },
  {
    href: "/admin/credentials",
    label: "Credential Management",
    permission: "credentials.read",
  },
  {
    href: "/admin/trust-safety",
    label: "Trust & Safety",
    permission: "trust_safety.read",
  },
  {
    href: "/admin/activity",
    label: "Activity Monitoring",
    permission: "activity.read",
  },
  {
    href: "/admin/analytics",
    label: "Analytics & Reporting",
    permission: "analytics.read",
  },
  {
    href: "/admin/audit",
    label: "Audit & Oversight",
    permission: "audit.read",
  },
  {
    href: "/admin/settings",
    label: "Staff & Settings",
    permission: null,
    exact: true,
  },
];

export function visibleAdminNavigation(
  capabilities: readonly string[],
): readonly AdminNavigationItem[] {
  return adminNavigation.filter(
    (item) =>
      item.permission === null || capabilities.includes(item.permission),
  );
}

export function isAdminNavigationActive(
  pathname: string,
  item: Pick<AdminNavigationItem, "href" | "exact">,
): boolean {
  if (item.href === "/admin") return pathname === "/admin";
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

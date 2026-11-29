export const userStatuses = ["active", "suspended", "deactivated"] as const;

export type UserStatus = (typeof userStatuses)[number];

const allowedTransitions: Readonly<Record<UserStatus, readonly UserStatus[]>> =
  {
    active: ["suspended", "deactivated"],
    suspended: ["active", "deactivated"],
    deactivated: [],
  };

export function canTransitionUserStatus(
  current: UserStatus,
  next: UserStatus,
): boolean {
  return current === next || allowedTransitions[current].includes(next);
}

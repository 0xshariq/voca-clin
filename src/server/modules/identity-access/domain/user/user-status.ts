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

export function getStatusUpdateTimestamp(
  requestedAt: Date,
  createdAt: Date,
  currentUpdatedAt: Date,
): Date {
  const timestamp = Math.max(
    requestedAt.getTime(),
    createdAt.getTime(),
    currentUpdatedAt.getTime(),
  );
  if (!Number.isFinite(timestamp)) {
    throw new Error("Status updates require valid timestamps.");
  }
  return new Date(timestamp);
}

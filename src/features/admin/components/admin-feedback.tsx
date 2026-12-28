import { AdminNotice } from "./admin-ui";

export type AdminSearchParams = Record<string, string | string[] | undefined>;

export function AdminFeedback({
  searchParams,
}: Readonly<{ searchParams: AdminSearchParams }>) {
  const rawError = searchParams.error;
  const rawNotice = searchParams.notice;
  const error = typeof rawError === "string" ? rawError : undefined;
  const notice = typeof rawNotice === "string" ? rawNotice : undefined;
  if (error) {
    return (
      <AdminNotice tone="critical">
        <span>{error}</span>
      </AdminNotice>
    );
  }
  if (notice) {
    return (
      <AdminNotice tone="success">
        <span>{notice}</span>
      </AdminNotice>
    );
  }
  return null;
}

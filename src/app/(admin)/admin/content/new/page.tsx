import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminNotice,
  AdminSection,
} from "@/features/admin/components/admin-ui";
import { saveReadingDraft } from "@/server/actions/admin/reading-drafts";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import { academicDomains } from "@/server/modules/governance";

export const metadata = { title: "New reading draft | VocaClin" };
export default async function NewReadingPage(
  props: PageProps<"/admin/content/new">,
) {
  const context = await evaluateCurrentStaffAccess("content.governance", {
    sensitive: true,
  });
  if (context.outcome.status !== "authorized")
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/content/new"
      />
    );
  return (
    <AdminShell
      activeLabel="Content"
      activePath="/admin/content"
      capabilities={context.permissions.map((p) => p.code)}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      <PageHeading
        title="New reading draft"
        description="Use original or licensed text. Keep clinical scenarios fictional and omit patient information."
      />
      <AdminFeedback searchParams={await props.searchParams} />
      {context.staff?.roles.includes("content_academic_administrator") ? (
        <AdminSection title="Reading activity">
          <form action={saveReadingDraft} className="grid gap-5">
            <div className="grid gap-2">
              <Label htmlFor="reviewDomain">Academic domain</Label>
              <select
                id="reviewDomain"
                name="reviewDomain"
                required
                defaultValue=""
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="" disabled>
                  Select a domain
                </option>
                {academicDomains.map((domain) => (
                  <option key={domain} value={domain}>
                    {domain.replaceAll("-", " ")}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="title">Title</Label>
              <Input id="title" name="title" required maxLength={200} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="text">Reading text</Label>
              <Textarea
                id="text"
                name="text"
                required
                rows={12}
                maxLength={50000}
                className="min-h-60"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="reason">Reason for creating this draft</Label>
              <Textarea id="reason" name="reason" required maxLength={1000} />
            </div>
            <div className="flex flex-wrap gap-3">
              <Button type="submit">Save draft</Button>
              <Link
                className={buttonVariants({ variant: "outline" })}
                href="/admin/content"
              >
                Cancel
              </Link>
            </div>
          </form>
        </AdminSection>
      ) : (
        <AdminNotice tone="critical">
          Only Content & Academic Admins can create drafts.
        </AdminNotice>
      )}
    </AdminShell>
  );
}

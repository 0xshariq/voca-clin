import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { AdminShell } from "@/features/admin/components/admin-shell";
import { AdminEmpty, AdminSection } from "@/features/admin/components/admin-ui";
import {
  createReferenceDraft,
  requestReferenceChange,
} from "@/server/actions/admin/reference-data";
import { getCurriculumRuntime } from "@/server/application/composition/curriculum";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import { referenceDataCategories } from "@/server/modules/curriculum";
import { academicDomains } from "@/server/modules/governance";

export const metadata = { title: "Reference data | VocaClin" };
export default async function ReferenceDataPage(
  props: PageProps<"/admin/content/reference-data">,
) {
  const context = await evaluateCurrentStaffAccess("content.governance");
  if (context.outcome.status !== "authorized")
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/content/reference-data"
      />
    );
  const author = context.staff?.roles.includes(
    "content_academic_administrator",
  );
  const items = await (
    await getCurriculumRuntime()
  ).referenceData.listForGovernance();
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
        title="Reference data"
        description="Drafts stay inactive until an independent approver authorizes the change."
      />
      <AdminFeedback searchParams={await props.searchParams} />
      {author && (
        <AdminSection title="New reference item">
          <form action={createReferenceDraft} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="category">Category</Label>
              <select
                id="category"
                name="category"
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
              >
                {referenceDataCategories.map((c) => (
                  <option key={c} value={c}>
                    {c.replaceAll("-", " ")}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="id">Stable identifier</Label>
              <Input
                id="id"
                name="id"
                required
                maxLength={128}
                pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]*"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="label">Label</Label>
              <Input id="label" name="label" required maxLength={160} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="reason">Reason</Label>
              <Input id="reason" name="reason" required maxLength={1000} />
            </div>
            <Button className="justify-self-start">Save draft</Button>
          </form>
        </AdminSection>
      )}
      <AdminSection
        title="Catalogue references"
        action={
          <Link
            href="/admin/approvals"
            className="text-brand-teal hover:underline"
          >
            Approval Center
          </Link>
        }
      >
        {items.length === 0 ? (
          <AdminEmpty>No reference items have been registered.</AdminEmpty>
        ) : (
          <ul className="grid gap-4">
            {items.map((item) => (
              <li key={item.id} className="grid gap-2 rounded-lg border p-4">
                <h3 className="font-semibold break-words">{item.label}</h3>
                <p className="break-words text-sm text-muted-foreground">
                  {item.category} · {item.id} ·{" "}
                  {item.editorialState ?? item.status}
                </p>
                {author &&
                  (item.editorialState === "draft" ||
                    item.status === "active") && (
                    <details>
                      <summary className="cursor-pointer py-2 text-sm font-medium text-brand-teal">
                        Request{" "}
                        {item.status === "active" ? "retirement" : "activation"}
                      </summary>
                      <form
                        action={requestReferenceChange}
                        className="grid gap-3"
                      >
                        <input type="hidden" name="id" value={item.id} />
                        <input
                          type="hidden"
                          name="version"
                          value={item.updatedAt.toISOString()}
                        />
                        <input
                          type="hidden"
                          name="operation"
                          value={
                            item.status === "active" ? "retire" : "activate"
                          }
                        />
                        <Label htmlFor={`${item.id}-domain`}>
                          Review domain
                        </Label>
                        <select
                          id={`${item.id}-domain`}
                          name="domain"
                          required
                          defaultValue=""
                          className="rounded-lg border p-2"
                        >
                          <option value="" disabled>
                            Select domain
                          </option>
                          {academicDomains.map((d) => (
                            <option key={d} value={d}>
                              {d.replaceAll("-", " ")}
                            </option>
                          ))}
                        </select>
                        <Label htmlFor={`${item.id}-review`}>
                          Independent reviewer qualification ID
                        </Label>
                        <Input
                          id={`${item.id}-review`}
                          name="reviewReference"
                          maxLength={1000}
                          required
                        />
                        <Label htmlFor={`${item.id}-reason`}>
                          Reason for change
                        </Label>
                        <Input
                          id={`${item.id}-reason`}
                          name="reason"
                          maxLength={1000}
                          required
                        />
                        <Button className="justify-self-start">
                          Submit for approval
                        </Button>
                      </form>
                    </details>
                  )}
              </li>
            ))}
          </ul>
        )}
      </AdminSection>
    </AdminShell>
  );
}

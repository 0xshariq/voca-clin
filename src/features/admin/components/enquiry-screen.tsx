import { Button } from "@/components/vocaclin/button";
import { Input } from "@/components/vocaclin/input";
import { Textarea } from "@/components/vocaclin/textarea";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { AdminShell } from "@/features/admin/components/admin-shell";
import { updateEnquiry } from "@/server/actions/admin/enquiries";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";

export async function EnquiryScreen({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const context = await evaluateCurrentStaffAccess("enquiries.handle", {
    sensitive: true,
  });
  if (context.outcome.status !== "authorized")
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/enquiries"
      />
    );
  const capabilities = context.permissions.map((p) => p.code);
  const admin = context.staff?.roles.includes("platform_administrator");
  const canAssign = admin && capabilities.includes("enquiries.assign");
  const params = await searchParams;
  const cursor = typeof params.cursor === "string" ? params.cursor : "";
  const [timestamp, id] = cursor.split(",");
  const createdAt = new Date(timestamp);
  const after =
    id && id.length <= 128 && Number.isFinite(createdAt.getTime())
      ? { createdAt, id }
      : undefined;
  const actor = context.outcome.actor;
  const runtime = await getPlatformOperationsRuntime();
  const records =
    admin || context.staff?.roles.includes("support_specialist")
      ? await runtime.operations.listEnquiries(
          admin ? null : actor.userId,
          after,
        )
      : [];
  return (
    <AdminShell
      activeLabel="Institutional enquiries"
      activePath="/admin/enquiries"
      capabilities={capabilities}
      sessionStartedAtIso={actor.sessionStartedAt?.toISOString() ?? null}
    >
      <h1 className="text-2xl font-semibold">Institutional enquiries</h1>
      <AdminFeedback searchParams={params} />
      {!records.length && <p>No enquiries available.</p>}
      {records.slice(0, 50).map(({ item, enquiry }) => (
        <article
          className="grid gap-3 rounded-lg border bg-card p-5"
          key={item.id}
        >
          <h2 className="font-bold">
            {enquiry.organisation} · {enquiry.country}
          </h2>
          <p className="break-words">
            {enquiry.contact} · {enquiry.email}
          </p>
          <p className="whitespace-pre-wrap break-words">{enquiry.message}</p>
          <p>Assigned to {item.assignedUserId ?? "no one"}</p>
          {enquiry.notes?.map((note) => (
            <p key={note.at.toISOString()}>
              {new Intl.DateTimeFormat("en", {
                dateStyle: "medium",
                timeStyle: "short",
              }).format(note.at)}{" "}
              · {note.actor} · {note.text}
            </p>
          ))}
          <form action={updateEnquiry} className="grid gap-3">
            <input type="hidden" name="id" value={item.id} />
            <input type="hidden" name="revision" value={item.revision} />
            {canAssign && (
              <div className="flex gap-2">
                <Input
                  name="assignee"
                  aria-label="Support Specialist user ID"
                  placeholder="Support Specialist user ID"
                />
                <Button
                  type="submit"
                  name="action"
                  value="assign"
                  formNoValidate
                >
                  Assign
                </Button>
              </div>
            )}
            <select
              name="status"
              aria-label="Enquiry status"
              defaultValue={item.status}
              className="rounded border p-2"
            >
              <option value="open">Open</option>
              <option value="in_progress">In progress</option>
              <option value="blocked">Blocked</option>
              <option value="done">Done</option>
            </select>
            <Textarea
              name="note"
              aria-label="Follow-up note"
              placeholder="Record follow-up"
              maxLength={1000}
              required
            />
            <Button type="submit" name="action" value="follow-up">
              Save follow-up
            </Button>
          </form>
        </article>
      ))}
      {after && <a href="/admin/enquiries">Newest enquiries</a>}
      {records.length > 50 && (
        <a
          href={`/admin/enquiries?cursor=${encodeURIComponent(`${records[49].item.createdAt.toISOString()},${records[49].item.id}`)}`}
        >
          Older enquiries
        </a>
      )}
    </AdminShell>
  );
}

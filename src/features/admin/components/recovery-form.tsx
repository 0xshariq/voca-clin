import { recoverWork } from "@/server/actions/admin/recover-work";
import { AdminSection } from "./admin-ui";
export function RecoveryForm({
  capabilities,
}: {
  capabilities: readonly string[];
}) {
  const has = (code: string) => capabilities.includes(code);
  return (
    <>
      {" "}
      {(has("deadlines.recover") || has("learning.recover")) && (
        <AdminSection title="Targeted recovery">
          <form action={recoverWork} className="grid gap-3">
            <select
              className="rounded border p-2"
              name="operation"
              aria-label="Recovery operation"
            >
              {has("deadlines.recover") && (
                <option value="deadline">Requeue parked deadline</option>
              )}
              {has("learning.recover") && (
                <>
                  <option value="completion">
                    Reconcile course completion
                  </option>
                  <option value="credential">Retry credential issuance</option>
                </>
              )}
            </select>
            <input
              className="rounded border p-2"
              name="id"
              aria-label="Attempt or enrolment ID"
              placeholder="Attempt or enrolment ID"
              required
            />
            {has("learning.recover") && (
              <input
                className="rounded border p-2"
                name="learner"
                aria-label="Learner ID for course or credential recovery"
                placeholder="Learner ID for course or credential recovery"
              />
            )}
            <input
              className="rounded border p-2"
              name="reason"
              aria-label="Recovery reason"
              placeholder="Recovery reason"
              required
              maxLength={500}
            />
            <button
              type="submit"
              className="rounded bg-brand-teal px-4 py-2 text-white"
            >
              Run selected recovery
            </button>
          </form>
        </AdminSection>
      )}
    </>
  );
}

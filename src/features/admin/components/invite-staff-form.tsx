"use client";

import { useActionState } from "react";
import {
  createStaffInvitationAction,
  type InvitationActionState,
} from "@/server/actions/admin/staff-actions";

const roleOptions = [
  [
    "platform_owner",
    "Platform Owner (requires Platform Owner authority and independent approval for protected changes)",
  ],
  ["platform_administrator", "Platform Admin"],
  ["trust_safety_officer", "Trust & Safety Officer"],
  ["content_academic_administrator", "Content & Academic Admin"],
  ["support_specialist", "Support Specialist"],
  ["auditor", "Auditor (cannot be combined with operational roles)"],
  ["operations_analyst", "Operations Analyst"],
] as const;

const initialState: InvitationActionState = { status: "idle" };

export function InviteStaffForm() {
  const [state, formAction, pending] = useActionState(
    createStaffInvitationAction,
    initialState,
  );
  return (
    <form action={formAction} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">
          Intended recipient email
          <input
            autoComplete="off"
            className="h-10 rounded-lg border border-input bg-background px-3"
            name="intendedEmail"
            required
            type="email"
          />
        </label>
        <label className="grid gap-1 text-sm">
          Reason
          <input
            className="h-10 rounded-lg border border-input bg-background px-3"
            name="reason"
            required
          />
        </label>
      </div>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-semibold">Approved roles</legend>
        <div className="grid gap-1 sm:grid-cols-2">
          {roleOptions.map(([value, label]) => (
            <label className="flex items-start gap-2 text-sm" key={value}>
              <input name="roles" type="checkbox" value={value} />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button
        className="min-h-10 w-fit rounded-lg bg-brand-teal px-4 text-sm font-semibold text-white disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Creating invitation…" : "Create pending staff invitation"}
      </button>
      {state.status === "created" && state.invitationLink ? (
        <div className="rounded-lg border border-success/40 bg-success/10 p-3 text-sm">
          <p>{state.message}</p>
          <p className="mt-2 break-all font-mono text-xs">
            {state.invitationLink}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            This link is shown once and is not stored. The recipient must sign
            in with the matching verified identity; holding the link alone
            grants nothing. Only the SHA-256 hash of the token is persisted.
          </p>
        </div>
      ) : null}
      {state.status === "error" ? (
        <p
          className="rounded-lg border border-coral/40 bg-coral/10 px-3 py-2 text-sm"
          role="alert"
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

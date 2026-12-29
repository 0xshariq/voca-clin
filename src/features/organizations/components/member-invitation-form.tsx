"use client";

import { useActionState, useState } from "react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/vocaclin/button";
import { Input } from "@/components/vocaclin/input";
import {
  type InviteMemberState,
  inviteMemberAction,
} from "@/server/actions/organizations/invite-member";

const initialState: InviteMemberState = { inviteUrl: null, error: null };

export function MemberInvitationForm({
  organizationId,
}: {
  organizationId: string;
}) {
  const [state, action, pending] = useActionState(
    inviteMemberAction,
    initialState,
  );
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  return (
    <section
      className="rounded-2xl border border-border bg-card p-5 md:p-6"
      aria-labelledby="invite-member-title"
    >
      <h2
        id="invite-member-title"
        className="font-heading text-xl text-foreground"
      >
        Invite a learner
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Invites expire in seven days. Email delivery is not configured, so share
        the generated link directly. The link is shown only once.
      </p>
      <form
        action={action}
        className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end"
      >
        <input type="hidden" name="organizationId" value={organizationId} />
        <div className="flex flex-1 flex-col gap-2">
          <Label htmlFor="invite-email">Invitee&apos;s email</Label>
          <Input
            id="invite-email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
          />
        </div>
        <label>
          <input type="checkbox" name="adult" value="yes" required /> I confirm
          the invited learner is at least 18.
        </label>
        <Button type="submit" disabled={pending}>
          {pending ? "Creating link…" : "Create invitation link"}
        </Button>
      </form>
      {state.error ? (
        <p className="mt-4 text-sm text-coral" role="alert">
          {state.error}
        </p>
      ) : null}
      {copyError ? (
        <p className="mt-3 text-sm text-coral" role="alert">
          {copyError}
        </p>
      ) : null}
      {state.inviteUrl ? (
        <output className="mt-5 rounded-xl border border-border bg-background p-4">
          <p className="text-sm font-semibold text-foreground">
            Invitation link ready
          </p>
          <p className="mt-1 break-all text-sm leading-relaxed text-muted-foreground">
            {state.inviteUrl}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <a
              className="text-sm font-semibold text-primary underline"
              href={state.inviteUrl}
            >
              Open invitation
            </a>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={async () => {
                if (!state.inviteUrl) return;
                setCopyError(null);
                const inviteUrl = new URL(
                  state.inviteUrl,
                  window.location.origin,
                ).toString();
                try {
                  await navigator.clipboard.writeText(inviteUrl);
                  setCopiedUrl(inviteUrl);
                } catch {
                  setCopyError(
                    "Could not access the clipboard. Copy the invitation link above manually.",
                  );
                }
              }}
            >
              {copiedUrl ===
              new URL(state.inviteUrl, window.location.origin).toString()
                ? "Copied"
                : "Copy link"}
            </Button>
          </div>
        </output>
      ) : null}
    </section>
  );
}

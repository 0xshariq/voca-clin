"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import {
  type InvitationActionState,
  resendInvitationAction,
  revokeInvitationAction,
} from "@/server/actions/organizations/manage-invitation";

const initialState: InvitationActionState = { inviteUrl: null, message: null };

export function InvitationManagement({
  organizationId,
  invitationId,
  email,
  expiresAt,
  expired,
}: {
  organizationId: string;
  invitationId: string;
  email: string;
  expiresAt: Date;
  expired: boolean;
}) {
  const [resendState, resendAction, resending] = useActionState(
    resendInvitationAction,
    initialState,
  );
  const [revokeState, revokeAction, revoking] = useActionState(
    revokeInvitationAction,
    initialState,
  );
  return (
    <li className="flex flex-col gap-3 border-b border-border px-5 py-4 last:border-b-0 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0">
        <p className="break-all text-sm font-medium text-foreground">{email}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {expired ? "Expired" : "Expires"}{" "}
          {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(
            expiresAt,
          )}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <form action={resendAction}>
          <input type="hidden" name="organizationId" value={organizationId} />
          <input type="hidden" name="invitationId" value={invitationId} />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={resending}
          >
            {resending ? "Resending…" : "Resend link"}
          </Button>
        </form>
        <form action={revokeAction}>
          <input type="hidden" name="organizationId" value={organizationId} />
          <input type="hidden" name="invitationId" value={invitationId} />
          <Button type="submit" variant="outline" size="sm" disabled={revoking}>
            Revoke
          </Button>
        </form>
      </div>
      {resendState.inviteUrl ? (
        <a
          className="text-sm font-semibold text-primary underline"
          href={resendState.inviteUrl}
        >
          Copy or open the new one-time link
        </a>
      ) : null}
      {resendState.message || revokeState.message ? (
        <output className="text-xs text-muted-foreground">
          {resendState.message ?? revokeState.message}
        </output>
      ) : null}
    </li>
  );
}

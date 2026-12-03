"use client";

import { useActionState, useState } from "react";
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
  status,
}: {
  organizationId: string;
  invitationId: string;
  email: string;
  expiresAt: Date;
  expired: boolean;
  status: "pending" | "revoked";
}) {
  const [resendState, resendAction, resending] = useActionState(
    resendInvitationAction,
    initialState,
  );
  const [revokeState, revokeAction, revoking] = useActionState(
    revokeInvitationAction,
    initialState,
  );
  const [latestOperation, setLatestOperation] = useState<"resend" | "revoke">(
    "resend",
  );
  const latestMessage =
    latestOperation === "resend"
      ? resending
        ? null
        : resendState.message
      : revoking
        ? null
        : revokeState.message;
  return (
    <li className="flex flex-col gap-3 border-b border-border px-5 py-4 last:border-b-0 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0">
        <p className="break-all text-sm font-medium text-foreground">{email}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {status === "revoked" ? "Revoked" : expired ? "Expired" : "Expires"}{" "}
          {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(
            expiresAt,
          )}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <form
          action={resendAction}
          onSubmit={() => setLatestOperation("resend")}
        >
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
        {status !== "revoked" ? (
          <form
            action={revokeAction}
            onSubmit={() => setLatestOperation("revoke")}
          >
            <input type="hidden" name="organizationId" value={organizationId} />
            <input type="hidden" name="invitationId" value={invitationId} />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={revoking}
            >
              Revoke
            </Button>
          </form>
        ) : null}
      </div>
      {resendState.inviteUrl ? (
        <a
          className="text-sm font-semibold text-primary underline"
          href={resendState.inviteUrl}
        >
          Copy or open the new one-time link
        </a>
      ) : null}
      {latestMessage ? (
        <output className="text-xs text-muted-foreground">
          {latestMessage}
        </output>
      ) : null}
    </li>
  );
}

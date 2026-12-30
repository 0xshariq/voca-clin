"use client";

import { SignInButton, useUser } from "@clerk/nextjs";
import { Landmark } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/vocaclin/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/vocaclin/card";
import { acceptInvitationAction } from "@/server/actions/organizations/accept-invitation";

export function InvitationAcceptance() {
  const { isLoaded, isSignedIn } = useUser();
  const [token, setToken] = useState("");
  const searchParams = useSearchParams();
  const error = searchParams.get("error") ?? "";
  const [state, action, pending] = useActionState(
    async (_previous: { error: string | null }, formData: FormData) => {
      await acceptInvitationAction(formData);
      return { error: null };
    },
    { error: null },
  );

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    setToken(fragment.get("token") ?? "");
  }, []);

  const message =
    error === "verify-email"
      ? "Verify the invited email address on your account, then reopen this invitation link."
      : error === "email-mismatch"
        ? "This invitation was sent to a different verified email address. Switch to the invited account and reopen this link, or ask the organization to send a new one."
        : error === "capacity"
          ? "This organization has no available seats. Contact its manager for help."
          : error === "retry"
            ? "We could not complete this request. Please try again."
            : error || state.error
              ? "This invitation is invalid, expired, or already used. Ask the organization to resend it."
              : null;

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-label="Invitation summary"
        className="flex items-center gap-4 rounded-2xl bg-ink p-5 text-inverse-foreground"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-inverse-surface-raised text-amber">
          <Landmark aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm text-inverse-muted">
            You&apos;re invited to join
          </p>
          <p className="mt-1 font-heading text-xl font-semibold">
            An organization
          </p>
        </div>
      </section>

      <Card>
        <CardHeader>
          <h2 className="text-balance font-heading text-2xl leading-tight text-foreground">
            Sign in to accept
          </h2>
          <CardDescription className="leading-relaxed">
            Use the VocaClin account with the invited verified email address. If
            you need an account, create it with that same address.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {message ? (
            <Alert className="border-coral bg-muted">
              <AlertDescription className="text-foreground">
                {message}
              </AlertDescription>
            </Alert>
          ) : null}
          {!isLoaded ? (
            <p className="text-sm text-muted-foreground">
              Checking your sign-in…
            </p>
          ) : !isSignedIn ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Sign in with that account. The invitation token stays in this
                browser and is not included in the sign-in URL.
              </p>
              <SignInButton mode="modal">
                <Button type="button" className="w-full">
                  Sign in
                </Button>
              </SignInButton>
            </div>
          ) : !token ? (
            <p className="text-sm text-muted-foreground">
              Invitation token missing. Open the complete invitation link you
              received.
            </p>
          ) : (
            <form action={action}>
              <input type="hidden" name="token" value={token} />
              <label>
                <input type="checkbox" name="adult" value="yes" required /> I am
                at least 18 years old.
              </label>
              <Button type="submit" className="w-full" disabled={pending}>
                {pending ? "Accepting…" : "Accept invitation"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <p className="px-2 text-center text-sm leading-relaxed text-muted-foreground">
        One person, one VocaClin identity. Secure sign-in is handled by Clerk.
      </p>
    </div>
  );
}

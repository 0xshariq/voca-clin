import Link from "next/link";
import { buttonVariants } from "@/components/vocaclin/button";
import { PageHeading } from "@/components/vocaclin/page-heading";
import type { StaffAccessOutcome } from "@/server/modules/identity-access";

type DeniedOutcome = Exclude<StaffAccessOutcome, { status: "authorized" }>;

/**
 * Restricted states for Platform Operations. Accounts that do not satisfy
 * staff MFA or fresh verification receive an actionable state; there is no
 * bypass, self-elevation or fallback approver.
 */
export function AdminAccessState({
  outcome,
  signInRedirectPath,
}: Readonly<{ outcome: DeniedOutcome; signInRedirectPath: string }>) {
  const signInHref = `/admin/sign-in?redirect_url=${encodeURIComponent(signInRedirectPath)}`;
  switch (outcome.status) {
    case "unauthenticated":
      return (
        <RestrictedPanel
          description="Platform Operations requires an authenticated staff identity. Signing in never grants staff access by itself."
          title="Staff sign-in required"
        >
          <Link className={buttonVariants()} href={signInHref}>
            Sign in
          </Link>
        </RestrictedPanel>
      );
    case "session-expired":
      return (
        <RestrictedPanel
          description="Your staff session reached its inactivity or absolute limit. The backend denied the request; sign in again to continue."
          title="Staff session expired"
        >
          <Link className={buttonVariants()} href={signInHref}>
            Sign in again
          </Link>
        </RestrictedPanel>
      );
    case "mfa-required":
      return (
        <RestrictedPanel
          description="Staff access requires verified multi-factor authentication with a passkey/WebAuthn or authenticator app (TOTP). SMS-only or email-OTP is insufficient. Enrol an approved factor in your account security settings, then sign in again."
          title="Multi-factor authentication required"
        >
          <p className="text-sm text-muted-foreground">
            If you already enrolled a factor, complete the second-factor
            verification during sign-in. The application never bypasses this
            requirement.
          </p>
        </RestrictedPanel>
      );
    case "reauth-required":
      return (
        <RestrictedPanel
          description="This sensitive operation requires a fresh multi-factor verification within the last 5 minutes. Re-verify your factor and return to the workspace."
          title="Fresh verification required"
        />
      );
    case "forbidden":
      return (
        <RestrictedPanel
          description="Your assigned capabilities do not include this workspace. If you believe you need access, ask a Platform Owner or Platform Admin to review your roles through staff governance."
          title="Not authorized for this workspace"
        />
      );
  }
}

function RestrictedPanel({
  title,
  description,
  children,
}: Readonly<{
  title: string;
  description: string;
  children?: React.ReactNode;
}>) {
  return (
    <div>
      <PageHeading description={description} title={title} />
      <div className="rounded-xl border border-border bg-card p-5 text-sm text-foreground">
        {children}
      </div>
    </div>
  );
}

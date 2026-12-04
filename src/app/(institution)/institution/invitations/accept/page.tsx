import type { Metadata } from "next";
import { Suspense } from "react";
import { AppBrand } from "@/components/shell/app-brand";
import { InvitationAcceptance } from "@/features/organizations/components/invitation-acceptance";

export const metadata: Metadata = {
  title: "Accept organization invitation | VocaClin",
  description:
    "Accept a single-use invitation to join a VocaClin organization.",
};

export default function AcceptOrganizationInvitationPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border">
        <div className="site-container flex h-16 items-center">
          <AppBrand />
        </div>
      </header>
      <main className="site-container flex w-full max-w-lg flex-1 flex-col justify-center gap-4 py-10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">
            Organization invitation
          </p>
          <h1 className="mt-2 text-balance font-heading text-3xl leading-tight text-foreground">
            Join an organization
          </h1>
        </div>
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">Loading invitation…</p>
          }
        >
          <InvitationAcceptance />
        </Suspense>
      </main>
    </div>
  );
}

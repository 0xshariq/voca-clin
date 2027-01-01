import { SignIn, SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";
import { LegalLinks } from "@/components/public/legal-links";
import { AppBrand } from "@/components/shell/app-brand";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";

type ClerkAccessPageProps = {
  mode: "sign-in" | "sign-up" | "staff-sign-in";
};

const appearance = {
  variables: {
    colorPrimary: "#0e7c86",
    colorBackground: "#ffffff",
    colorText: "#0b2e3a",
    colorTextSecondary: "#5b6f76",
    colorInputBackground: "#ffffff",
    colorInputText: "#0b2e3a",
    borderRadius: "12px",
  },
  elements: {
    rootBox: { width: "100%", maxWidth: "100%" },
    cardBox: { width: "100%", maxWidth: "100%", boxShadow: "none" },
    card: {
      width: "100%",
      border: "none",
      backgroundColor: "transparent",
      boxShadow: "none",
      padding: 0,
    },
    headerTitle: "sr-only",
    headerSubtitle: "sr-only",
    socialButtonsRoot: { display: "none" },
    socialButtonsBlockButton: { display: "none" },
    dividerRow: { display: "none" },
    formButtonPrimary:
      "bg-brand-teal text-white shadow-none hover:bg-brand-teal-hover",
    formFieldInput: "border-input bg-white text-foreground",
    footerActionLink: "text-brand-teal hover:text-brand-teal-hover",
  },
} as const;

const accessContent = {
  "sign-in": {
    heading: "Welcome back",
    description:
      "Use your VocaClin account for personal learning and any institution access you are authorized to use.",
    storyHeading: "Communicate with confidence in healthcare.",
    storyDescription:
      "Continue with the same identity used for your personal learning and any institution you are authorized to access.",
  },
  "sign-up": {
    heading: "Create your VocaClin account",
    description:
      "Use one account for your own learning and any institution you join.",
    storyHeading: "Build healthcare communication skills.",
    storyDescription:
      "Account access and course enrollment are separate. Learning access depends on available resources and your authorization.",
  },
  "staff-sign-in": {
    heading: "Staff sign-in",
    description: "Use your approved VocaClin staff account.",
    storyHeading: "Secure access for VocaClin staff.",
    storyDescription:
      "Staff access is governed by assigned roles, mandatory MFA and independent oversight.",
  },
} satisfies Record<
  ClerkAccessPageProps["mode"],
  {
    heading: string;
    description: string;
    storyHeading: string;
    storyDescription: string;
  }
>;

function AuthFormLoading() {
  return (
    <div>
      <span aria-live="polite" className="sr-only">
        Loading secure authentication form
      </span>
      <div aria-hidden="true" className="flex flex-col gap-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    </div>
  );
}

export function ClerkAccessPage({ mode }: ClerkAccessPageProps) {
  const isSignUp = mode === "sign-up";
  const isStaff = mode === "staff-sign-in";
  const content = accessContent[mode];

  return (
    <main
      className={`access-screen access-screen--${isSignUp ? "sign-up" : "sign-in"}`}
      id="main-content"
    >
      <a className="skip-link" href="#auth-form">
        Skip to authentication
      </a>
      <aside className="access-story-panel">
        <AppBrand tone="inverse" />
        <div className="access-story-copy">
          <h1>{content.storyHeading}</h1>
          <p>{content.storyDescription}</p>
          {mode === "sign-up" ? (
            <ul className="signup-benefits">
              <li>Use one account for personal and institution learning.</li>
              <li>Creating an account does not enroll you in a course.</li>
              <li>Your personal learning progress is private by default.</li>
            </ul>
          ) : (
            <Card className="continue-learning-card" role="note">
              <CardHeader>
                <CardDescription>One VocaClin account</CardDescription>
                <CardTitle>Your access follows your permissions.</CardTitle>
              </CardHeader>
              <CardContent>
                <p>
                  Signing in does not create an enrollment, institution
                  membership or staff permission.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
        <p className="access-copyright">© VocaClin</p>
      </aside>

      <section
        aria-label={content.heading}
        className="access-form-side"
        id="auth-form"
        tabIndex={-1}
      >
        <Card className="access-form-panel clerk-access-card">
          <CardHeader>
            <CardTitle>{content.heading}</CardTitle>
            <CardDescription>{content.description}</CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<AuthFormLoading />}>
              {isSignUp ? (
                <SignUp
                  appearance={appearance}
                  fallbackRedirectUrl="/sign-in/complete"
                  routing="hash"
                  signInUrl="/sign-in"
                />
              ) : (
                <SignIn
                  appearance={appearance}
                  fallbackRedirectUrl={isStaff ? "/admin" : "/sign-in/complete"}
                  routing="hash"
                  signUpUrl={isStaff ? undefined : "/sign-up"}
                />
              )}
            </Suspense>
            {isStaff ? (
              <p className="staff-access-note">
                Signing in does not grant staff permissions. VocaClin must
                verify an active staff role and MFA before enabling protected
                staff workspaces.
              </p>
            ) : null}
          </CardContent>
          <CardFooter className="clerk-access-footer flex-col gap-3">
            {isStaff ? (
              <Link href="/">Return to VocaClin</Link>
            ) : (
              <Link href={isSignUp ? "/sign-in" : "/admin/sign-in"}>
                {isSignUp
                  ? "Already have an account? Sign in"
                  : "VocaClin team member? Staff sign-in"}
              </Link>
            )}
            {isSignUp && <LegalLinks />}
          </CardFooter>
        </Card>
      </section>
    </main>
  );
}

import { clerkMiddleware } from "@clerk/nextjs/server";

function isWithinRoute(pathname: string, basePath: string): boolean {
  return pathname === basePath || pathname.startsWith(`${basePath}/`);
}

export default clerkMiddleware(
  async (auth, request) => {
    const { pathname } = request.nextUrl;
    const isStaffSignIn = pathname === "/admin/sign-in";
    const isInvitationAcceptance =
      pathname === "/institution/invitations/accept";

    if (isWithinRoute(pathname, "/admin") && !isStaffSignIn) {
      // Authentication is required; staff authorization, MFA assurance and
      // session limits are enforced server-side by each admin operation.
      await auth.protect();
    }

    if (
      isWithinRoute(pathname, "/account/appeals") ||
      isWithinRoute(pathname, "/learn") ||
      (isWithinRoute(pathname, "/institution") && !isInvitationAcceptance)
    ) {
      await auth.protect();
    }
  },
  (request) => ({
    signInUrl: isWithinRoute(request.nextUrl.pathname, "/admin")
      ? "/admin/sign-in"
      : "/sign-in",
  }),
);

export const config = {
  matcher: [
    "/learn/:path*",
    "/institution/:path*",
    "/admin/:path*",
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};

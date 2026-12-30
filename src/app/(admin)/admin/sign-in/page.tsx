import type { Metadata } from "next";
import { ClerkAccessPage } from "@/components/public/clerk-access-page";

export const metadata: Metadata = {
  title: "Staff sign-in | VocaClin",
  description: "Sign in to VocaClin staff access.",
};

export default function StaffSignInPage() {
  return <ClerkAccessPage mode="staff-sign-in" />;
}

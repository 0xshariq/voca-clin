import type { Metadata } from "next";
import { ClerkAccessPage } from "@/components/public/clerk-access-page";

export const metadata: Metadata = {
  title: "Sign in | VocaClin",
  description: "Securely sign in to your VocaClin account.",
};

export default function SignInPage() {
  return <ClerkAccessPage mode="sign-in" />;
}

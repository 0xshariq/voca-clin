import type { Metadata } from "next";
import { ClerkAccessPage } from "@/components/public/clerk-access-page";

export const metadata: Metadata = {
  title: "Create an account | VocaClin",
  description:
    "Create a VocaClin account to build healthcare communication skills.",
};

export default function SignUpPage() {
  return <ClerkAccessPage mode="sign-up" />;
}

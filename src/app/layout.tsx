import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "VocaClin | Healthcare language learning and assessment",
  description:
    "Build, practise and evidence healthcare communication skills with VocaClin.",
  applicationName: "VocaClin",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f6f8f7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <ClerkProvider
      localization={{
        signIn: {
          start: {
            title: "Sign in to VocaClin",
            subtitle: "Welcome back. Sign in to continue.",
          },
        },
        signUp: {
          start: {
            title: "Create your VocaClin account",
            subtitle: "Build your healthcare communication skills.",
          },
        },
      }}
    >
      <html
        lang="en"
        className={`${inter.variable} ${plusJakartaSans.variable} bg-background`}
      >
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}

import Link from "next/link";

export function LegalLinks() {
  return (
    <nav
      aria-label="Legal documents"
      className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm underline underline-offset-4"
    >
      <Link href="/privacy">Privacy Policy</Link>
      <Link href="/terms">Terms of Service</Link>
    </nav>
  );
}

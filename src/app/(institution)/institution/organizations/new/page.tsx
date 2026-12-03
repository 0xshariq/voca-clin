import type { Metadata } from "next";
import Link from "next/link";
import { OrganizationForm } from "@/features/organizations/components/organization-form";

export const metadata: Metadata = {
  title: "Create an organization | VocaClin",
  description: "Set up an institution workspace in VocaClin.",
};

export const instant = false;

export default async function NewOrganizationPage({
  searchParams,
}: PageProps<"/institution/organizations/new">) {
  const params = await searchParams;
  return (
    <main className="site-container flex min-h-screen flex-col gap-8 py-10 md:py-16">
      <Link
        className="text-sm font-medium text-primary hover:underline"
        href="/institution"
      >
        Back to organizations
      </Link>
      <header className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">
          Institution workspace
        </p>
        <h1 className="mt-3 text-balance font-heading text-3xl leading-tight text-foreground md:text-4xl">
          Create your organization
        </h1>
        <p className="mt-3 text-pretty text-base leading-relaxed text-muted-foreground">
          Start with an organization profile. You can manage members and
          learning groups after setup.
        </p>
      </header>
      <section aria-label="Organization details" className="w-full max-w-2xl">
        <OrganizationForm
          error={Array.isArray(params.error) ? params.error[0] : params.error}
        />
      </section>
    </main>
  );
}

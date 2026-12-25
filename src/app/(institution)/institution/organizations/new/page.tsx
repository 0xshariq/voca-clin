import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionShell } from "@/components/vocaclin/institution-shell";
import { PageHeading } from "@/components/vocaclin/page-heading";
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
    <InstitutionShell
      activeLabel="Create organization"
      navigation={[
        { href: "/institution", label: "Organizations" },
        {
          href: "/institution/organizations/new",
          label: "Create organization",
          active: true,
        },
      ]}
    >
      <main
        className="site-container flex flex-col gap-8 py-10 md:py-16"
        id="main-content"
        tabIndex={-1}
      >
        <Link
          className="text-sm font-medium text-primary hover:underline"
          href="/institution"
        >
          Back to organizations
        </Link>
        <PageHeading
          className="max-w-2xl"
          eyebrow="Institution workspace"
          title="Create your organization"
          description="Start with an organization profile. You can manage members and learning groups after setup."
        />
        <section aria-label="Organization details" className="w-full max-w-2xl">
          <OrganizationForm
            error={Array.isArray(params.error) ? params.error[0] : params.error}
          />
        </section>
      </main>
    </InstitutionShell>
  );
}

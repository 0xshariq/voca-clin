import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Button } from "@/components/vocaclin/button";
import { OrganizationForm } from "@/features/organizations/components/organization-form";
import { createOrganizationAction } from "@/server/actions/organizations/create-organization";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { institutionApplications } from "@/server/application/composition/institution-applications";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { applicationFields } from "@/shared/contracts/organizations/create-organization";

async function ApplicationPage({
  params,
  searchParams,
}: PageProps<"/institution/organizations/application/[applicationId]">) {
  await connection();
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect("/sign-in");
  const item = await (await institutionApplications()).findOne({
    _id: (await params).applicationId,
    applicant: actor.userId,
  });
  if (!item) notFound();
  const error = (await searchParams).error;
  const editable = ["draft", "additional information required"].includes(
    item.status,
  );
  return (
    <main className="site-container max-w-2xl space-y-5 py-10">
      <Link href="/institution">Your organizations</Link>
      <h1 className="text-3xl font-semibold">Institution application</h1>
      <p>Status · {item.status}</p>
      {item.note && <p>{item.note}</p>}
      {editable ? (
        <OrganizationForm
          id={item._id}
          values={item.values}
          error={error ? "invalid" : undefined}
        />
      ) : (
        <dl className="grid gap-3">
          {Object.entries(applicationFields).map(([key, label]) => (
            <div key={key}>
              <dt className="font-semibold">{label}</dt>
              <dd>{item.values[key]}</dd>
            </div>
          ))}
        </dl>
      )}
      {item.organizationId && (
        <Link
          href={"/institution/settings?organizationId=" + item.organizationId}
        >
          Open workspace settings
        </Link>
      )}
      {!["approved", "rejected", "withdrawn"].includes(item.status) && (
        <form action={createOrganizationAction}>
          <input type="hidden" name="id" value={item._id} />
          <Button variant="outline" name="operation" value="withdraw">
            Withdraw application
          </Button>
        </form>
      )}
    </main>
  );
}

export default function Page(props: Parameters<typeof ApplicationPage>[0]) {
  return (
    <Suspense fallback={<p className="site-container py-10">Loading…</p>}>
      <ApplicationPage {...props} />
    </Suspense>
  );
}

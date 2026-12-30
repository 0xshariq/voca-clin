import { ObjectId } from "mongodb";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LegalLinks } from "@/components/public/legal-links";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/vocaclin/button";
import { InstitutionShell } from "@/components/vocaclin/institution-shell";
import { buildInstitutionNavigation } from "@/features/organizations/components/institution-navigation";
import { saveInstitutionSettings } from "@/server/actions/organizations/settings";
import { loadInstitutionMembership } from "@/server/application/institution-context";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { organizationsCollectionName } from "@/server/modules/organizations/infrastructure/persistence/mongodb/organization-mongo-repository";

async function InstitutionSettings({
  searchParams,
}: PageProps<"/institution/settings">) {
  const params = await searchParams;
  const { organizationId, membership, organization } =
    await loadInstitutionMembership({
      organizationId: params.organizationId,
      path: "/institution/settings",
    });
  const item = await (await getDatabase())
    .collection(organizationsCollectionName)
    .findOne({ _id: new ObjectId(organizationId), status: "active" });
  if (!item) redirect("/institution");
  const owner = membership.roles.includes("owner");
  const edit = owner || membership.roles.includes("admin");
  const hidden = (
    <>
      <input type="hidden" name="organizationId" value={organizationId} />
      <input type="hidden" name="revision" value={item.updatedAt.getTime()} />
    </>
  );
  return (
    <InstitutionShell
      activeLabel="Settings"
      navigation={buildInstitutionNavigation({
        organizationId,
        membership,
        activeLabel: "Settings",
      })}
    >
      <main className="site-container max-w-2xl space-y-6 py-10">
        <h1 className="text-3xl font-semibold">Institution settings</h1>
        <p>
          {organization.name} · India ·{" "}
          {organization.legalName || "No separate legal name"}
        </p>
        {params.result === "saved" && <output>Saved.</output>}
        {params.result === "error" && (
          <p role="alert">
            Check the details and current permissions, then retry.
          </p>
        )}
        <form action={saveInstitutionSettings} className="grid gap-4">
          {hidden}
          <label htmlFor="name">
            Display name
            <Input
              id="name"
              name="name"
              defaultValue={organization.name}
              readOnly={!edit}
              required
              maxLength={120}
            />
          </label>
          <label htmlFor="contact">
            Contact email
            <Input
              id="contact"
              type="email"
              name="contact"
              defaultValue={item.contact}
              readOnly={!edit}
            />
          </label>
          <label htmlFor="website">
            Website
            <Input
              id="website"
              type="url"
              name="website"
              defaultValue={item.website}
              readOnly={!edit}
            />
          </label>
          <label htmlFor="timeZone">
            Time zone
            <Input
              id="timeZone"
              name="timeZone"
              value="Asia/Kolkata"
              readOnly
            />
          </label>
          {edit && (
            <Button name="operation" value="settings">
              Save settings
            </Button>
          )}
        </form>
        {edit &&
          (["legal", "closure", "sponsorship"] as const).map((operation) =>
            operation === "closure" && !owner ? null : (
              <section key={operation} className="space-y-3 border-t pt-4">
                <h2 className="text-xl font-semibold">
                  {operation === "closure"
                    ? "Institution closure"
                    : operation === "sponsorship"
                      ? "Sponsored access or renewal"
                      : "Legal identity correction"}
                </h2>
                {item[operation + "Request"] ? (
                  <p>Awaiting platform review.</p>
                ) : (
                  <form action={saveInstitutionSettings} className="grid gap-3">
                    {hidden}
                    {operation === "legal" && (
                      <label htmlFor="legalName">
                        Correct legal name
                        <Input
                          id="legalName"
                          name="legalName"
                          required
                          maxLength={160}
                        />
                      </label>
                    )}
                    <label htmlFor={operation + "-reason"}>
                      Reason
                      <Input
                        id={operation + "-reason"}
                        name="reason"
                        required
                        maxLength={500}
                      />
                    </label>
                    <Button
                      name="operation"
                      value={operation}
                      variant="outline"
                    >
                      Request review
                    </Button>
                  </form>
                )}
              </section>
            ),
          )}
        <LegalLinks />
      </main>
    </InstitutionShell>
  );
}

export default function Page(props: Parameters<typeof InstitutionSettings>[0]) {
  return (
    <Suspense fallback={<p className="site-container py-10">Loading…</p>}>
      <InstitutionSettings {...props} />
    </Suspense>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/vocaclin/button";
import { LearnerLearningShell } from "@/features/learning/components/learner-learning-shell";
import { requestPilot } from "@/server/actions/pilot";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { pilotRequests } from "@/server/application/composition/pilot";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { entitlementGrantsCollectionName } from "@/server/modules/commercial/infrastructure/persistence/mongodb/entitlement-grant-mongo-repository";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";

async function AccessPage({
  searchParams,
}: PageProps<"/learn/settings/access">) {
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect("/sign-in");
  const item = await (await pilotRequests()).findOne({ _id: actor.userId });
  const grants = await (await getDatabase())
    .collection(entitlementGrantsCollectionName)
    .find({ subjectUserId: actor.userId })
    .sort({ startsAt: -1 })
    .toArray();
  return (
    <LearnerLearningShell activePath="/learn/settings">
      <main className="site-container max-w-2xl space-y-5 py-10">
        <h1 className="text-3xl font-semibold">Pilot access</h1>
        <p>
          Free access to approved pilot resources requires an invitation and
          approval.
        </p>
        {(await searchParams).error && (
          <p role="alert">
            Verify your account email and confirm both eligibility requirements.
          </p>
        )}
        {item ? (
          <p>Application {item.status}</p>
        ) : (
          <form className="grid gap-4" action={requestPilot}>
            <label>
              <input type="checkbox" name="adult" value="yes" required /> I am
              at least 18 years old.
            </label>
            <label>
              <input type="checkbox" name="country" value="IN" required /> I
              live in India.
            </label>
            <Button>Request pilot access</Button>
          </form>
        )}
        <Link href="/learn/support" className="underline">
          Contact support about eligibility
        </Link>
        {grants.map((grant) => (
          <article key={String(grant._id)} className="rounded border p-4">
            <h2>
              {grant.source.kind} · {grant.capabilities.join(", ")}
            </h2>
            <p>
              {grant.startsAt.toUTCString()} ·{" "}
              {grant.revokedAt
                ? "Revoked"
                : (grant.endsAt?.toUTCString() ?? "Ongoing")}
            </p>
          </article>
        ))}
      </main>
    </LearnerLearningShell>
  );
}

export default function Page(props: Parameters<typeof AccessPage>[0]) {
  return (
    <Suspense fallback={<p className="site-container py-10">Loading…</p>}>
      <AccessPage {...props} />
    </Suspense>
  );
}

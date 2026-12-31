import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { LegalLinks } from "@/components/public/legal-links";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/vocaclin/button";
import { LearnerLearningShell } from "@/features/learning/components/learner-learning-shell";
import { requestPrivacyAction } from "@/server/actions/privacy";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import {
  privacyKinds,
  privacyRequests,
} from "@/server/application/composition/privacy";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";

async function PrivacyPage({
  searchParams,
}: PageProps<"/learn/settings/privacy">) {
  await connection();
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect("/sign-in");
  const params = await searchParams;
  const items = await (await privacyRequests())
    .find({ userId: actor.userId })
    .sort({ createdAt: -1 })
    .toArray();
  const consents = await (await getDatabase())
    .collection("learner_consent_records")
    .aggregate([
      { $match: { userId: actor.userId } },
      { $sort: { sequence: -1 } },
      {
        $group: {
          _id: { purpose: "$purposeId", category: "$dataCategoryId" },
          grant: { $first: "$_id" },
          decision: { $first: "$decision" },
        },
      },
      { $match: { decision: "granted" } },
    ])
    .toArray();
  return (
    <LearnerLearningShell activePath="/learn/settings">
      <main className="site-container max-w-2xl space-y-6 py-10">
        <h1 className="text-3xl font-semibold">
          Personal data and account requests
        </h1>
        <Link href="/learn/settings" className="underline">
          View and correct your profile
        </Link>
        <LegalLinks />
        <p>
          Sign in again within five minutes of sending a request or downloading
          a personal data export. Account closure and erasure require review.
        </p>
        {params.error && (
          <p role="alert">
            {params.error === "reauth"
              ? "Sign in again before submitting."
              : "Check the request details."}
          </p>
        )}
        {params.saved && <output>Your request was received.</output>}
        <form className="grid gap-4" action={requestPrivacyAction}>
          <label>
            Request type
            <select
              name="kind"
              className="block w-full rounded border bg-background p-3"
            >
              {privacyKinds.map((kind) => (
                <option key={kind}>{kind}</option>
              ))}
            </select>
          </label>
          {consents.length > 0 && (
            <label>
              Consent to withdraw
              <select
                name="consentGrantId"
                className="block rounded border p-2"
              >
                <option value="">Select a current consent</option>
                {consents.map((c) => (
                  <option key={String(c.grant)} value={String(c.grant)}>
                    {c._id.purpose} · {c._id.category}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label htmlFor="details">
            Details
            <Textarea id="details" name="details" required maxLength={2000} />
          </label>
          <Button type="submit">Submit request</Button>
        </form>
        <h2 className="text-xl font-semibold">Your requests</h2>
        {!items.length && <p>No requests yet.</p>}
        {items.map((item) => (
          <article key={item._id} className="space-y-2 rounded border p-4">
            <h3 className="font-semibold">
              {item.kind} · {item.createdAt.toISOString().slice(0, 10)}
            </h3>
            <p>{item.status}</p>
            <p>{item.details}</p>
            <p>{item.response}</p>
            {item.status === "ready" &&
              item.readyUntil &&
              (item.readyUntil > new Date() ? (
                <form action="/api/privacy/export" method="post">
                  <input type="hidden" name="id" value={item._id} />
                  <Button type="submit">
                    Download personal data before{" "}
                    {item.readyUntil.toUTCString()}
                  </Button>
                </form>
              ) : (
                <p>Download expired.</p>
              ))}
          </article>
        ))}
      </main>
    </LearnerLearningShell>
  );
}

export default function Page(props: Parameters<typeof PrivacyPage>[0]) {
  return (
    <Suspense fallback={<p className="site-container py-10">Loading…</p>}>
      <PrivacyPage {...props} />
    </Suspense>
  );
}

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { manageExamEligibility } from "@/server/actions/admin/exam-eligibility";
import { changeLearnerStatus } from "@/server/actions/admin/learner-account";
import { managePilot } from "@/server/actions/admin/pilot";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { AdminEmpty, AdminSection } from "./admin-ui";

export async function LearnerAccounts({ query }: { query: string }) {
  const db = await getDatabase();
  const prefix = query.trim().toLowerCase();
  const results = /^[0-9a-f-]{0,36}$/.test(prefix)
    ? await db
        .collection<{ _id: string; status: string }>("vc_identity_users")
        .aggregate<{ _id: string; status: string }>([
          { $match: { _id: { $regex: "^" + prefix } } },
          { $sort: { _id: 1 } },
          {
            $lookup: {
              from: "vc_staff_members",
              localField: "_id",
              foreignField: "userId",
              as: "staff",
            },
          },
          { $match: { "staff.0": { $exists: false } } },
          { $limit: 50 },
          { $project: { status: 1 } },
        ])
        .toArray()
    : [];
  return (
    <AdminSection title="Learner accounts">
      <form className="flex gap-2">
        <Input
          name="learner"
          aria-label="Learner ID"
          placeholder="Search by learner ID"
          maxLength={36}
          defaultValue={query}
        />
        <Button>Search</Button>
      </form>
      {results.length ? (
        <ul className="grid gap-2">
          {results.map((user) => (
            <li key={user._id}>
              <Link
                className="text-brand-teal underline"
                href={`/admin/users/${user._id}`}
              >
                {user._id}
              </Link>{" "}
              · {user.status}
            </li>
          ))}
        </ul>
      ) : (
        <AdminEmpty>No matching learners.</AdminEmpty>
      )}
    </AdminSection>
  );
}

export async function LearnerAccount({
  userId,
  capabilities,
}: {
  userId: string;
  capabilities: string[];
}) {
  const db = await getDatabase();
  const user = await db
    .collection<{ _id: string; status: string; createdAt: Date }>(
      "vc_identity_users",
    )
    .findOne({ _id: userId }, { projection: { status: 1, createdAt: 1 } });
  if (!user) return <AdminEmpty>Account unavailable.</AdminEmpty>;
  const has = (code: string) => capabilities.includes(code);
  const [grants, pilot, history] = await Promise.all([
    has("users.manage")
      ? db
          .collection("entitlement_grants")
          .find(
            { subjectUserId: userId },
            {
              projection: {
                capabilities: 1,
                startsAt: 1,
                endsAt: 1,
                revokedAt: 1,
                "source.kind": 1,
              },
            },
          )
          .sort({ startsAt: -1 })
          .limit(30)
          .toArray()
      : [],
    has("pilot.request")
      ? db
          .collection<{ _id: string; status: string }>("vc_pilot_requests")
          .findOne({ _id: userId }, { projection: { status: 1 } })
      : null,
    has("users.manage")
      ? db
          .collection("vc_audit_records")
          .find(
            {
              resourceId: userId,
              resourceType: { $in: ["learner", "pilot_request"] },
            },
            { projection: { action: 1, occurredAt: 1, outcome: 1 } },
          )
          .sort({ occurredAt: -1 })
          .limit(20)
          .toArray()
      : [],
  ]);
  return (
    <div className="grid gap-4">
      <AdminSection title="Learner account">
        <p>
          {userId} · {user.status}
        </p>
        <p>Created {user.createdAt.toISOString().slice(0, 10)}</p>
        {has("users.manage") && user.status !== "deactivated" && (
          <form action={changeLearnerStatus} className="grid gap-2">
            <input type="hidden" name="userId" value={userId} />
            <Input
              name="reason"
              aria-label="Reason for account change"
              placeholder="Reason"
              required
              maxLength={500}
            />
            <Button>
              Request {user.status === "active" ? "suspension" : "restoration"}
            </Button>
          </form>
        )}
      </AdminSection>
      {has("users.manage") && (
        <AdminSection title="Entitlements">
          {grants.map((g) => (
            <p key={String(g._id)}>
              {g.source.kind} · {g.capabilities.join(", ")} ·{" "}
              {g.revokedAt
                ? "Revoked"
                : g.endsAt
                  ? `Ends ${g.endsAt.toISOString().slice(0, 10)}`
                  : "No expiry"}
            </p>
          ))}
          {!grants.length && <p>No grants recorded.</p>}
        </AdminSection>
      )}
      {has("pilot.request") && (
        <AdminSection title="Pilot and examination access">
          <p>Pilot request {pilot?.status ?? "absent"}</p>
          {pilot?.status === "pending" && (
            <form action={managePilot} className="grid gap-2">
              <input type="hidden" name="userId" value={userId} />
              <Input
                name="reason"
                aria-label="Pilot reason"
                placeholder="Reason"
                required
              />
              <Button>Request pilot access</Button>
            </form>
          )}
          <form action={manageExamEligibility} className="grid gap-2">
            <input type="hidden" name="learner" value={userId} />
            <Input
              name="examId"
              aria-label="Exam ID"
              placeholder="Exam ID"
              required
            />
            <Input
              name="version"
              aria-label="Version"
              placeholder="Exact version"
              required
            />
            <Input
              name="reason"
              aria-label="Reason"
              placeholder="Reason"
              required
            />
            <Button name="operation" value="issue">
              Request eligibility
            </Button>
            <Button name="operation" value="revoke">
              Request revocation
            </Button>
          </form>
        </AdminSection>
      )}
      {has("users.manage") && (
        <AdminSection title="Account history">
          {history.map((entry) => (
            <p key={String(entry._id)}>
              {entry.occurredAt.toISOString().slice(0, 10)} · {entry.action} ·{" "}
              {entry.outcome}
            </p>
          ))}
          {has("privacy.process") && (
            <Link
              className="underline"
              href={`/admin/privacy?learner=${userId}`}
            >
              Privacy cases
            </Link>
          )}
          {has("trust_safety.read") && (
            <Link
              className="underline"
              href={`/admin/trust-safety?learner=${userId}`}
            >
              Support and enforcement
            </Link>
          )}
        </AdminSection>
      )}
    </div>
  );
}

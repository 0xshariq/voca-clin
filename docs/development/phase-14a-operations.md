# Phase 14A — operational security runbook (documentation only)

This document records the operational configuration and procedures that accompany
the Phase 14A implementation. None of the procedures below are executed by the
implementation approval; live identity-provider and infrastructure changes remain
separate operational actions requiring authorization.

## 1. Identity provider (Clerk) configuration

The application enforces session limits, staff MFA assurance and sensitive
reauthentication freshness server-side and never depends exclusively on Clerk
dashboard settings. The following Clerk settings should be configured to match the
approved policy when authorized:

| Policy | Value | Clerk setting to verify |
| --- | --- | --- |
| Staff MFA required | Approved factors: passkeys/WebAuthn (preferred) and TOTP authenticator apps; SMS-only or email-OTP-only insufficient; not both factors required simultaneously | User & authentication → Multi-factor: enable authenticator application and passkeys; do not rely on SMS or email codes for staff access. |
| Recovery codes | Single-use, auditable, no secrets in application logs/audit; recovery never creates a permanent MFA exception | Configure provider-supported backup codes if the current plan supports them securely; document a limitation and keep the gate if not. |
| Staff inactivity | 15 minutes (warn 2 minutes) | Sessions → maximum inactivity time. |
| Staff absolute lifetime | 12 hours (warn 15 minutes) | Sessions → maximum lifetime. |
| Learner inactivity | 30 minutes (warn 5 minutes) | Sessions → inactivity (applies to learner sessions). |
| Learner absolute lifetime | 30 days (warn 24 hours) | Sessions → maximum lifetime. |
| Sensitive reauthentication | Fresh MFA within 5 minutes | Provider must report the second-factor verification age (`fva`) on the session; the application computes freshness from it and fails closed when absent. |

The frontend `SessionActivityWarning` component is informational only: it watches
genuine user-initiated browser events locally and never sends heartbeats, polls or
background requests. The backend (`evaluateStaffAccess`) is authoritative.

## 2. Audit checkpoint signing keys (Ed25519)

- Configuration lives only in server-side environment variables:
  - `AUDIT_CHECKPOINT_KEYS`: JSON array of
    `{ "keyId": "key-2026-12", "publicKeyPem": "...", "privateKeyPem": "..." }`.
    Historical keys keep only `publicKeyPem`; the active key also carries its
    `privateKeyPem`.
  - `AUDIT_CHECKPOINT_ACTIVE_KEY_ID`: the active `keyId`.
- Generate a key pair (for example with `openssl genpkey -algorithm ed25519` and
  `openssl pkey -pubout`). Private keys must never be committed, logged, stored in
  audit records, placed in Blob storage or exposed to the client.
- Without a configured active key, checkpoint generation fails closed with an
  actionable configuration error.
- **Rotation**: add the new key to `AUDIT_CHECKPOINT_KEYS`, switch
  `AUDIT_CHECKPOINT_ACTIVE_KEY_ID`, keep the previous public key in the array.
  Historical checkpoints continue to verify because verification resolves the
  recorded `keyId`. Never remove a historical public key while checkpoints signed
  with it must remain verifiable.
- **Compromise response**: stop checkpoint generation, rotate the active key,
  preserve existing evidence, run authorised integrity verification, record the
  finding and follow the independent-review process. Never regenerate trusted
  checkpoints or overwrite anchors to conceal a discrepancy.

## 3. External anchor storage

- Private Vercel Blob storage via `BLOB_READ_WRITE_TOKEN` behind the
  `ExternalAuditAnchor` port (`VercelBlobExternalAuditAnchor`).
- Each anchor is written to `audit-anchors/<checkpointId>.json` with
  `access: "private"`, `allowOverwrite: false` and no random suffix. Anchors contain
  only anchor metadata and the checkpoint signature — no signing secrets or learner
  data.
- Verification detects missing anchors, altered anchors (hash/sequence/key/signature
  mismatch) and an anchor that is not the latest checkpoint.
- This is not WORM or guaranteed-immutable storage and is not claimed as regulatory
  compliance.

## 4. Checkpoint cadence and verification

- Manual authorised generation and verification are available from
  `/admin/audit` (capability `audit.integrity.manage`, fresh MFA required).
- Hourly checkpointing and daily verification are supported as idempotent
  invocations, but **no production scheduler is deployed**. Until a scheduler is
  approved, checkpoint generation depends on authorised manual runs; the
  application does not claim hourly production checkpointing.
- Integrity failures record a platform incident, an audit finding and a review
  flag, and block new critical/high-impact operations whose integrity guarantees
  cannot be established (`assertAuditIntegrityOperational`). Read-only
  investigation, denial and containment remain possible.

## 5. Migrations and recovery

- `pnpm db:migrate:phase14a` requires `PHASE14A_MIGRATION_ENVIRONMENT` to be set to
  `development`, `test` or `production` and loads the ordered
  `phase14aMigrations` composition (all earlier module migrations plus the new
  identity session-activity, platform-operations, audit-oversight and trust-safety
  migrations).
- Every migration is idempotent and non-destructive (index creation only).
- **Execution against development, shared, staging or production databases is not
  approved.** Migrations were exercised only against isolated test databases
  (`vc_test_*`).
- Recovery: if a migration fails, correct the cause and rerun; the runner records
  applied versions in `_voca_clin_migrations`.

## 6. First Platform Owner bootstrap

- `scripts/bootstrap-platform-owner.ts` requires:
  - `PHASE14A_BOOTSTRAP_ENVIRONMENT` set to `development` or `test`,
  - `PLATFORM_OWNER_BOOTSTRAP_EMAIL` set to the single allowlisted email,
  - a Clerk identity with that verified email,
  - no active Platform Owner and no existing staff record for the identity.
- Re-running for the already-bootstrapped identity is a no-op; it refuses to
  elevate anyone else. The staff insert is rolled back if the audit append fails.
- **Execution against a persistent or production environment is not approved.**

## 7. Unattended behaviours that remain unavailable

- Hourly scheduled checkpoints and daily scheduled verification (production
  scheduler), automated quarterly access-review task creation, privileged-access
  expiry notifications, due-soon assignment reminders and email delivery (B4).
- These gaps do not extend access: privileged/emergency grants, approvals and
  sessions are revalidated immediately on every protected request.

## 8. Testing limitations

- Authenticated staff browser/E2E verification with real Clerk staff identities is
  outstanding (C3); no production identities or authentication shortcuts were used.
- Verification relied on unit tests, isolated MongoDB database-integration tests
  against `vc_test_*` databases, request-level authorization logic tests, lint,
  typecheck and production build.

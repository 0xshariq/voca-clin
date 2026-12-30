# Local development

Use the repository's declared package manager and scripts. This phase configures local development and browser preview only; it does not select production hosting or service providers.

## Toolchain

- Package manager: pnpm `11.21.0`.
- Runtime: Next.js `16.4.6`, React `19.3.0`, TypeScript `^5`.
- Styling/components: Tailwind CSS v4 and shadcn/ui Base components.
- Formatting/lint: Biome `2.4.2`.
- Tests: Vitest for unit tests and Playwright for browser tests.
- The registered workspace preview runs `pnpm dev` on port 3000. Playwright reuses that development server locally when available.

## Setup and checks

1. Install the supported Node.js version and pnpm 11.21.0.
2. Run `pnpm install --frozen-lockfile`.
3. Run `pnpm dev` to start the app.
4. Use `pnpm typecheck`, `pnpm lint`, and `pnpm test` for local checks.
5. Install Playwright Chromium once if needed with `pnpm exec playwright install chromium`, then run `pnpm test:e2e`.
6. Run `pnpm build` for a production build. Do not use it to start the development preview.

For `pnpm dev` and `pnpm test:e2e`, copy `.env.example` to `.env.local` and configure the Clerk development instance values: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, and `CLERK_WEBHOOK_SIGNING_SECRET`. The publishable key is client-visible; the secret key and webhook signing secret are server secrets. Use Clerk-provided test/development values and never commit real credentials. The app also uses `MONGODB_URI` from the connected MongoDB Atlas integration; for local development, set it to a local MongoDB URI. `MONGODB_DATABASE` optionally selects the app database and defaults to `voca_clin`.

The Clerk webhook rate limiter requires an Upstash Redis REST endpoint. For local development, create a development Redis database in Upstash or use the connected Upstash for Redis integration, then set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in `.env.local` from that database's REST credentials. The connected Vercel integration may instead provide `KV_REST_API_URL` and `KV_REST_API_TOKEN`; the server-side limiter accepts either pair. Use the write-capable REST token, keep it server-only (never prefix it with `NEXT_PUBLIC_`), and never commit it. If neither credential pair is configured or Upstash is unavailable, the webhook returns 503 rather than processing without rate limiting. Only signature-verified webhook requests use the shared rate-limit bucket; caller-supplied forwarding headers are not trusted for rate-limit identity.

Do not commit `.env` files, secrets, user data or copied credentials.

## MongoDB integration tests

Run `pnpm test:database` with `MONGODB_URI` pointed at a development Atlas deployment or dedicated test deployment. Each test creates a random `vc_test_<id>` database and drops only its test-owned collections during cleanup. The suite must never use production connection strings or production credentials. Set `MONGODB_DATABASE` only when the application database should differ from `voca_clin`. Migration commands require an explicit phase environment variable (`PHASE4_MIGRATION_ENVIRONMENT` through `PHASE9_MIGRATION_ENVIRONMENT`) set to `development`, `test`, or `production`; they load that environment’s `.env.<environment>.local` file first, then `.env.local` and `.env` for missing settings. Phase 8 includes Phase 6 and 7 arrays plus learning. It does not include the entire Phase 4 or 5 arrays. Phase 9 combines the learner profile migrations, the Phase 8 array, goal indexes and progress indexes. Check migration history for identity, staff and profile/consent prerequisites separately. Audit and curriculum migrations overlap across arrays. On an isolated clean deployment verify the Phase 4 → 5 → 6 → 7 → 8 → 9 sequence and replay by migration ID, including unique indexes and validators. Confirm the selected target and database name before running any migration command; do not run Phase 8 or 9 migrations against a shared or production database without target verification and operational approval. Never use a production URI for tests.

## Still open

- Product-owner review gates for proposed feature routes and R1/later-release mappings remain open; the public homepage was explicitly authorized as a Phase 1 presentation surface.
- Production database hosting/environment strategy, production authentication configuration (Clerk selection approved under APP-04), production hosting, worker/queue hosting and CI remain later-phase decision gates in `scope.md`.
- Phase 8 content, organization-policy, completion-criteria, learner-screen and media-delivery gates are tracked in `scope.md` §14.6 and `docs/decisions/phase-8-learning-delivery.md`.

## Phase 10

See [the examination operations record](../decisions/phase-10-examinations.md#operations) before any authorized use of the migration or one-batch worker commands. Both write to MongoDB. Automated database checks use disposable test databases. Production scheduling and eligibility issuance are not configured.

## Phase 14B

The code-only migration command pnpm db:migrate:phase14b requires PHASE14B_MIGRATION_ENVIRONMENT=test, PHASE14B_TEST_URI pointing to a dedicated loopback MongoDB instance and PHASE14B_TEST_DATABASE matching vc_test_ plus 26 lowercase hexadecimal digits. Persistent execution remains unauthorized. Authenticated browser coverage requires isolated Clerk learner, multi-institution member, CAA, independent approver, PA, assigned and unassigned SS accounts with approved staff MFA and fresh reauthentication.

For isolated Phase 15 notification recovery, set PHASE15_MIGRATION_ENVIRONMENT=test, PHASE15_TEST_URI to a loopback MongoDB URI and PHASE15_TEST_DATABASE to vc_test_ followed by 26 lowercase hexadecimal digits. Use pnpm worker:notifications assignment for a single batch. Other source arguments are approval, staffInvitation, institutionInvitation, queue, emergency, investigation and appeal. Use synthetic records only. The worker performs writes and requires a transaction-capable MongoDB instance.

Phase 15 uses server-only AUDIT_CHECKPOINT_KEYS containing a JSON array of keyId, publicKeyPem and optional privateKeyPem records. Only the active signing key needs private material. AUDIT_CHECKPOINT_ACTIVE_KEY_ID identifies it. BLOB_READ_WRITE_TOKEN selects the private anchor store. Missing configuration cannot authorize checkpoint signing or protected operations requiring verified anchors. Keep all of these out of client variables.

The default email provider is disabled. Zoho CPaaS requires EMAIL_PROVIDER=zoho-cpaas and EMAIL_DELIVERY_ENABLED=true plus the regional origin, server credential and verified addresses from .env.example. Keep delivery disabled during local development. The recovery CLI accepts institutionApplication and enquiry in addition to the previous sources. There is no production worker endpoint. Pilot admission requires approval and recorded eligibility. No environment switch grants access to a user.

Use the five-mailbox example in .env.example. Leave EMAIL_CONFIRMED_SENDER empty until the technology lead confirms the exact provider-verified sender. The sending domain and reply address must match the configured domain. Use only mocked transport during automated tests. Access delivery review through /admin/settings with a designated staff identity.

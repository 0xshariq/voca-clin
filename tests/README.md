# Test strategy

Automated tests live outside `src/` and follow the ownership rules in `scope.md`.

## Commands

- `pnpm test` runs unit and module-integration tests with Vitest.
- `pnpm test:database` runs MongoDB integration tests against a development or dedicated test URI; never point it at production.
- `pnpm test:e2e` runs browser checks with Playwright. The Playwright config starts Next.js on port 3000 when no local server is already running, and reuses an existing server outside CI.
- On a fresh machine without a Playwright Chromium browser, run `pnpm exec playwright install chromium` once before `pnpm test:e2e`.

## Test ownership

- `tests/unit/` covers isolated, meaningful logic such as shared navigation behavior.
- `tests/e2e/` checks the rendered public foundation and responsive shell in a real browser.
- Add module, database and API tests only alongside the corresponding approved implementation phases. Keep fixtures and helpers under the existing `tests/fixtures/` and `tests/helpers/` directories.

## Phase 9 coverage

Unit tests cover goal lifecycle, evidence labels and unavailable media completion. Module tests exercise ingestion replay, candidate authorization, title normalization, partial availability, full prerequisite chains, long node IDs and bounded goal link retries. MongoDB tests exercise ownership, association history, concurrent archiving, lease handoff before evidence publication and exact completion across attempts. The [learner browser test](e2e/learner/progress-and-learning-path.spec.ts) verifies signed-out redirects for goals, progress and learning paths. See the [verification record](../docs/decisions/phase-9-learning-progress.md#full-review-verification) for results and limits.

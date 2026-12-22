# VocaClin

VocaClin is a healthcare-language learning and assessment platform. This repository is implementing Release 1 in the phase order defined by [`scope.md`](./scope.md). The current learner experience includes personal learning, generic goals, factual evidence and prerequisite-aware learning paths.

## Start here

- [`AGENTS.md`](./AGENTS.md): repository-wide implementation rules and release boundaries.
- [`scope.md`](./scope.md): authoritative Release 1 implementation plan, phase order, acceptance criteria and open decisions.
- [Design inventory and audit](./docs/design-inventory.md) maps 47 responsive screen pairs to current pages, planned work and deferred concepts. See the [design backlog](./docs/design-inventory.md#design-backlog) for missing views and states.
- [`docs/open-decisions.md`](./docs/open-decisions.md): owner-dependent implementation and launch gates.
- [`docs/architecture/`](./docs/architecture/): project structure, module ownership and dependency constraints.
- [`docs/development/local-development.md`](./docs/development/local-development.md): setup, development and verification commands.
- [`docs/decisions/README.md`](./docs/decisions/README.md): how durable engineering decisions are recorded.
- [Design system](./designs/design-system.png) defines the visual language. Use the [desktop](./designs/desktop/) and [mobile](./designs/mobile/) references together for each web experience. Follow the inventory for filenames that differ between viewports.

## Current state

[Phase 10 examinations](docs/decisions/phase-10-examinations.md) covers private authoring, versioned delivery, attempt history and local deadline processing. Production scheduling, eligibility issuance and marking remain gated.

Phases 0–10 have closed only within the boundaries in scope §27. Phase 8 covers enabled personal learning. The [Phase 9 record](docs/decisions/phase-9-learning-progress.md) describes the completed learner milestone, verification and remaining gates. Read the [pre-Phase 9 audit](docs/release-1-audit.md) for open work and verification limits. Protected editorial screens, real media upload/processing, and worker/queue processing remain deferred pending their approval gates. See [`scope.md`](./scope.md), [`docs/decisions/phase-7-foundation-boundaries.md`](./docs/decisions/phase-7-foundation-boundaries.md), and [`docs/decisions/phase-8-learning-delivery.md`](./docs/decisions/phase-8-learning-delivery.md) for authoritative status and boundaries. Do not implement deferred capabilities or infer features solely from a mockup.

## Local development

Use pnpm 11.21.0. Install with `pnpm install --frozen-lockfile`, then run `pnpm dev`. Available verification scripts are `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:database`, `pnpm test:e2e` and `pnpm build`. See [`docs/development/local-development.md`](./docs/development/local-development.md) for details. Do not commit environment files or credentials.

## Page implementation

UX Pilot covers only part of Release 1. Build all approved pages using the existing design system when a mockup is missing. Future designs are optional. See [scope §3.4.1](scope.md#341-pages-without-complete-ux-pilot-coverage).

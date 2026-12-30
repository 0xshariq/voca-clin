# VocaClin

VocaClin is a healthcare-language learning and assessment platform. This repository is implementing Release 1 in the phase order defined by [`scope.md`](./scope.md). The current learner experience includes personal learning, generic goals, factual evidence and prerequisite-aware learning paths.

## Start here

- [`AGENTS.md`](./AGENTS.md): repository-wide implementation rules and release boundaries.
- [`scope.md`](./scope.md): authoritative Release 1 implementation plan, phase order, acceptance criteria and open decisions.
- [Design inventory](docs/design-inventory.md) maps the 28 existing web pages and [remaining design work](docs/design-inventory.md#design-backlog). The [comparison guide](docs/design-comparison.md) explains how to replace the old designs folder.
- [`docs/open-decisions.md`](./docs/open-decisions.md): owner-dependent implementation and launch gates.
- [`docs/architecture/`](./docs/architecture/): project structure, module ownership and dependency constraints.
- [`docs/development/local-development.md`](./docs/development/local-development.md): setup, development and verification commands.
- [`docs/decisions/README.md`](./docs/decisions/README.md): how durable engineering decisions are recorded.
- [Design system](designs/design-system.png) defines the visual language. Open the [offline gallery](designs/figma-make/index.html) locally or browse the [138 paired views and states](docs/design-catalogue.md). Earlier layouts provide supplementary examples only.

## Current state

[Phase 15](docs/decisions/phase-15-release-readiness.md) records the final Release 1 engineering pass and local verification on phase-15-implementation. Signed-in acceptance and release approval remain open. Phase 11 is closed at its deterministic boundary. Phase 14B engineering is complete within its approved boundary. Phase 15 owns authenticated acceptance. See scope §27 for the current verification and remaining gates.

[Phase 10 examinations](docs/decisions/phase-10-examinations.md) covers private authoring, versioned delivery, attempt history and local deadline processing. [Phase 11](docs/decisions/phase-11-evaluation.md) is approved for a bounded deterministic evaluation core; its bounded implementation and verification are complete. Human evaluation, institution evaluator UI, AI-assisted evaluation and placement remain gated. [Phase 12](docs/decisions/phase-12-credentials.md) is complete at its approved bounded credentials and learner-journey scope: VocaClin course-completion records (never proficiency), self-reported external credential claims, deny-by-default credential administration, and the `/learn` dashboard with `/learn/credentials` views. Authenticated browser verification of signed-in screens remains an outstanding verification item, and R3 proficiency credentials, public verification, claim verification, staff credential administration (SPEC-26), institution-issued credentials, placement and assessment-backed claims remain gated.

Phases 0–10 and Phase 12 have closed only within the boundaries in scope §27; Phase 11 closed at its approved boundary on 2026-12-28. Phase 8 covers enabled personal learning. The [Phase 9 record](docs/decisions/phase-9-learning-progress.md) describes the completed learner milestone, verification and remaining gates. Read the [pre-Phase 9 audit](docs/release-1-audit.md) for open work and verification limits. Protected editorial screens, real media upload/processing, and worker/queue processing remain deferred pending their approval gates. See [`scope.md`](./scope.md), [`docs/decisions/phase-7-foundation-boundaries.md`](./docs/decisions/phase-7-foundation-boundaries.md), and [`docs/decisions/phase-8-learning-delivery.md`](./docs/decisions/phase-8-learning-delivery.md) for authoritative status and boundaries. Do not implement deferred capabilities or infer features solely from a mockup.

## Local development

Use pnpm 11.21.0. Install with `pnpm install --frozen-lockfile`, then run `pnpm dev`. Available verification scripts are `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:database`, `pnpm test:e2e` and `pnpm build`. See [`docs/development/local-development.md`](./docs/development/local-development.md) for details. Do not commit environment files or credentials.

## Page implementation

Approved pages can use the design system wherever a state or mockup is missing. See [scope §3.4.1](scope.md#341-pages-without-complete-ux-pilot-coverage).

Phase 15 includes the 16 planned paths and the final workflow follow-up. See the [Phase 15 record](docs/decisions/phase-15-release-readiness.md) for outstanding workflows and verification. The owner will conduct authenticated manual testing.

The [Phase 15 acceptance checklist](docs/phase-15-acceptance.md) covers local role testing, draft review, recovery and external gates. Current implementation status is in [scope §27](scope.md#27-phase-completion-record).

The [local maintenance guide](src/worker/README.md) documents the Release 1 worker commands. Practice drafts use the existing examination workspace and profile retention uses the privacy queue and Approval Center.

The [Phase 16 public website](docs/decisions/phase-16-public-website.md) adds informational routes and improves shared public navigation. The approved amendment uses repository-managed content.

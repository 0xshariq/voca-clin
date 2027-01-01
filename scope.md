# VocaClin Release 1 Implementation Scope

**Document type:** Internal engineering implementation roadmap  
**Project:** VocaClin  
**Scope:** Release 1  
**Status:** Phases 0–10 are complete for their reviewed or explicitly bounded scopes; Phase 5 is foundation-only, Phase 7 is complete at its approved backend-foundation boundary, and Phase 8 is complete at the owner-directed currently enabled personal-learning boundary. Phase 9 covers generic learner goals, factual evidence and prerequisite-aware paths only. Phase 12 is complete at the approved bounded credentials and learner-journey scope (§18.7). Independent gates remain open.
**Stack direction:** One Next.js App Router application, TypeScript, Node.js, MongoDB and a separately executable Node.js worker

---

## 1. Purpose and authority

This file is VocaClin's internal implementation roadmap. It is written for the people implementing the project. It is not a stakeholder proposal, product presentation or replacement for the PRD.

Its purpose is to answer, in implementation order:

- What functionality must be implemented in each phase?
- Which business logic must be written first, and why?
- Which existing files must be modified?
- Which exact new files are expected, and what logic belongs in each?
- Which modules, frontend features, routes, infrastructure and data stores are involved?
- Which tests must prove the work?
- What must be true before a phase can be marked complete?

The roadmap is deliberately file-oriented. A phase is not planned well enough merely because it names a feature or module. It must identify implementation responsibilities and expected file paths.

### 1.1 Source of truth

Use this order when resolving a question:

1. Explicit decisions approved by the product owner during VocaClin planning discussions.
2. This `scope.md`, after the relevant phase has been reviewed and approved.
3. VocaClin PRD v0.4(1), for product requirements, acceptance conditions, release boundaries and open specifications.
4. Existing architecture and development documents in `docs/`.
5. Current implementation, provided it does not contradict an approved decision.

The PRD is a proposed document and contains matters subsequently clarified during discussions. Approved discussions take precedence where they explicitly supersede an earlier PRD statement. This scope must not silently turn an unresolved PRD item into an approved product decision.

### 1.2 Status conventions

- **Approved:** The product owner approved the architectural or product direction.
- **Proposed:** A file path, implementation detail or sequence is recommended here and still requires phase review.
- **Open:** A product, company, legal, academic or technical decision is unresolved.
- **Conditional:** Create or implement only if the actual workflow requires it and the phase review confirms it.
- **Existing:** Present in the project tree supplied on 21 November 2026.
- **Modify:** Existing file to extend or update.
- **Create:** New file expected when its phase is approved.

A planned path is not proof that the file currently exists. File lists describe intended work, not a command to generate empty files in advance.

**December 19 review.** Use [the implementation audit](docs/release-1-audit.md) with §27. A closed milestone records the accepted slice. Each undelivered R1 requirement retains its original acceptance condition. Proposed sequencing below is for review under §1.3. It grants no phase, policy, provider, migration or release approval.

### 1.3 Change control

- Review and approve each phase before implementation.
- If implementation discovers a necessary change to an approved phase, record the reason and update this file before the change spreads.
- Do not silently expand Release 1 scope.
- Do not change an approved ownership boundary merely for implementation convenience.
- Keep future-release foundations separate from future user-facing functionality.
- If a proposed file proves unnecessary, omit it and record why during phase review. Do not create it merely because it appears in this proposal.
- Update paths and exit criteria when an approved plan changes.

---

### 1.4 Release 1 handoff procedure

1. At phase review, trace the relevant §26 outcomes to the preceding module's public operation, data version, actor and tenant. Check the dependency against code, configuration and migrations. A planned file or an empty export cannot satisfy the dependency.
2. List what can run now, what needs a decision and which later producer already owns a dependency. Use the [carry-forward register](docs/release-1-audit.md#carry-forward-register). A later consumer or verification phase alone does not allocate implementation.
3. For each approved workflow, implement contracts and validation → domain rules → persistence and migrations → application authorization and audit → composition → actions/routes and UI → tests. Reuse earlier module owners. Skip inapplicable layers with reasons.
4. Test the success path, denial, retries, interruption and previous consumers affected by the change. Record actual paths, environment, results and unrun checks. If a later producer unlocks an earlier consumer, run that integration before closing the dependency.
5. Update §§25–27 and the decision record together. Record the exact approved boundary and what remains. A change to an earlier public contract requires reviewing downstream consumers before rollout. Apply §24 independently of milestone labels.

## 2. Release 1 product outcome

Release 1 must deliver a usable, secure, responsive healthcare-language learning and assessment platform for individuals and institutions, together with the operational capabilities required for VocaClin to govern and run the platform.

### 2.1 Five required outcomes

1. **An individual can learn:** Register, create independent learning goals, optionally complete placement, access an appropriate English learning path and complete learning activities.
2. **An individual can improve:** Review skill-wise progress and evidence, practise, attempt assessments, understand results and receive useful recommendations.
3. **An institution can operate:** Manage members, roles and cohorts; assign platform programmes and private examinations; and access authorized reports.
4. **VocaClin can maintain trusted content:** Manage platform-owned curricula and examinations, preserve content and assessment history, and administer users and organizations.
5. **VocaClin can operate and govern itself:** Staff can use all eight Platform Operations workspaces with role-appropriate permissions, MFA, dual approval, audit integrity and operational workflows, without manual database changes or unauthorized workarounds.

### 2.2 Five web experiences

All five experiences are delivered by one responsive website. This scope does not include a native mobile application.

| Experience | Release 1 implementation |
|---|---|
| Public | Product information, supported-offer information, sign-up/sign-in entry, institutional enquiry and public discovery of eligible platform-owned learning/examination information. |
| Learner | Personal home, learning goals, optional placement, learning, practice, examinations, results, progress, credentials, profile and settings. |
| Institution | Organization setup, memberships, roles, cohorts, platform-course assignments, private examinations, authorized learner/cohort reports and institution settings. |
| Contributor | Foundation and narrow administrator-side handling of contributor-submitted examination material only. No public contributor application, public profile, public discovery or general publishing experience in R1. |
| Platform Operations | Complete R1 staff workspace with the eight approved functional areas and shared governance/security/operational capabilities. |

### 2.3 Release 1 content and assessment boundaries

- English is the first implemented learning language.
- Curriculum and data structures must be language-independent. Full German and French learning delivery is R2.
- Launch content is a shared healthcare-language foundation, relevant general-language foundations and selected professional pathways. First professions, English proficiency coverage, destination priorities and external examination programmes remain open specifications.
- The curriculum supports four interconnected layers: general language, healthcare language, professional learning, and destination/examination preparation. They are not mandatory sequential stages.
- Placement is optional, recommended and skippable. Its outcomes are indicative evidence, not official CEFR certification or prediction of external examination results.
- One generic examination engine serves platform, personal-private and institution-private examinations.
- Institutions may create private healthcare-language and medical-knowledge examinations. Institutional medical-knowledge content/results remain the institution's responsibility and are never treated as VocaClin language-proficiency evidence.
- Public contributor publishing and public question-bank publishing are deferred. R1 includes only the specified administrator-side handling of contributor-submitted public examination material; intake method and contributor eligibility remain open.
- VocaClin course-completion records are in R1. Validated VocaClin language-proficiency credentials are R3.
- AI is optional. Core learning, assessment and progress must work without it. The provider boundary, output provenance and consent/safety boundaries are established, but an optional R1 AI feature requires a separate decision.

### 2.4 Explicit Release 1 exclusions

Do not implement these as R1 user-facing capabilities:

- Full German and French curricula.
- Complete pathways for every profession, specialty or destination.
- Institution-created full courses and programmes.
- Public contributor registration, verification, profiles, public discovery and marketplace.
- Public question-bank publishing and public question-bank reuse.
- AI learning assistant, voice/text role-play, automated AI speaking assessment or AI-only high-stakes grading.
- Validated VocaClin language-proficiency credential issuance and public credential verification.
- Advanced adaptive learning, adaptive question selection and predictive analytics.
- Advanced reporting builder, scheduled advanced reports, advanced bulk operations and advanced case automation.
- Advanced multi-campus administration and complex external LMS/roster integrations.
- Medical diagnosis, treatment recommendations or a general medical-education curriculum.

R1 foundations may support later capabilities without implementing those capabilities prematurely.

---

## 3. Approved architecture and project rules

### 3.1 Application architecture

- One Next.js App Router application containing the experiences; do not introduce `apps/`, `packages/` or a monorepo layout.
- TypeScript and Node.js.
- Modular monolith with domain-owned modules.
- Domain and application logic must not depend on Next.js, React, Clerk SDKs or MongoDB driver objects.
- Server Components by default. Client Components only where interaction requires them.
- Server Actions for suitable UI-triggered mutations.
- Versioned REST Route Handlers under `/api/v1` for external/client APIs and integrations that need HTTP endpoints.
- Server Components call application operations directly; do not make unnecessary internal HTTP requests.
- A separately executable Node.js worker uses the same codebase and module/application logic.

**Company approval note:** Next.js as both frontend and backend is a product-owner-selected architecture requiring the Ricoz Express.js exception. Vercel, Clerk and managed MongoDB hosting also have separate company approval requirements. Do not describe product-owner selection as company approval. The Express.js fallback must preserve the same domain/application boundaries.

### 3.2 Backend module rules

- Each module owns its domain concepts, application operations and persisted data.
- Other modules use deliberate public operations exposed through the owning module's `index.ts`; they must not import another module's private domain or infrastructure implementation.
- A module must not query or modify another module's MongoDB collections directly.
- Module-to-module synchronous collaboration uses explicit application-facing interfaces.
- Domain events and background jobs are introduced only where asynchronous work or independent processing genuinely requires them.
- Use transactions only where atomicity requires them. Protect concurrent and repeatable operations with uniqueness, idempotency and concurrency controls.
- A module can be implemented across multiple phases. Do not create placeholder implementations for modules whose prerequisites have not arrived.

### 3.3 Type and contract rules

- Do not create a universal `src/types/` folder or central type registry.
- Domain types/entities/value objects/interfaces are owned by their domain module.
- Frontend feature view models/types belong with the relevant feature.
- Component-only prop types remain beside the component.
- Persistence document types and mappers belong to the relevant module's infrastructure.
- API request/response contracts that genuinely cross client/server boundaries are canonical under `src/shared/contracts/`, organized by capability and operation.
- Runtime schemas are co-located with the relevant contract or feature boundary where appropriate. Do not duplicate a type separately when it can be inferred from the canonical schema.
- Do not expose domain entities or internal persistence documents as public API responses.
- Zod 4 is the selected runtime validation library for shared and boundary schemas, recorded during Phase 2. This engineering choice does not approve any open product, provider or deployment decision.
- TypeScript compile-time typing does not replace validation of untrusted input.
- Do not add universal barrels that re-export every contract or every module's private types.

### 3.4 UI and frontend rules

- Use the approved UX Pilot design system as the visual reference.
- Translate the design system's palette, typography, spacing, component states, navigation and accessibility rules into the website.
- Use shadcn/ui primitives as the starting point for reusable components; customize them for VocaClin rather than rebuilding standard interaction primitives from scratch.
- Add only the shadcn components actually needed by implemented screens.
- Organize frontend implementation in `src/features/` by product capability, not by the five experiences.
- `src/app/` owns routes, layouts, loading/error/not-found boundaries, metadata and Route Handlers; it composes features rather than owning full business features.
- `src/components/ui/` owns reusable generic UI primitives; `src/components/shell/` owns shared layout/navigation building blocks. Feature-specific composite UI remains inside its feature unless genuine reuse is proven.
- Responsive website behaviour is required for desktop, tablet and mobile. No native app work.
- Accessibility and English-first localization foundations are Release 1 requirements. Specific formal accessibility standard/compliance target remains open.

#### 3.4.1 Pages without complete UX Pilot coverage

**Owner decision, 19 December 2026.** This applies to every Release 1 phase and experience, including public, authentication and protected pages. The design inventory is partial. Approved workflows determine which pages must exist. Missing artwork alone never blocks implementation, acceptance or launch. Future UX Pilot coverage is optional and may never be supplied.

| Available reference | Agent action |
|---|---|
| Desktop and mobile | Follow both where compatible with approved behavior. Derive tablet and intermediate layouts using the same components. |
| One viewport or only some states | Use the supplied reference for the covered layout. Complete other widths and states using the design system. |
| No page-specific reference | Build the complete approved page now using `designs/design-system.png`, the existing theme in `src/app/globals.css`, shadcn primitives and the closest implemented experience. Choose routine layout details without waiting for design approval. |
| A later approved reference arrives | Compare with the existing page, update the affected presentation in place and rerun responsive, accessibility and behavior checks. Preserve URLs, contracts, user data, permissions and workflow semantics unless separately approved. |

For each route, verify its phase, actor, access rules and intended outcome first. Reuse navigation, typography, spacing, color tokens and form patterns. Implement applicable loading, empty, validation, error, denied, disabled and success states. Check keyboard navigation, visible focus, readable labels, narrow layouts and long content. Verify the working flow with real application operations or approved test fixtures in tests. No placeholder screens, fake data or inactive controls presented as functional.

Record the route, basis for the design and verification in the inventory as each page is delivered. A design-system implementation can be accepted as final. If a reference conflicts with scope, preserve the approved behavior, document the conflict and seek a decision only on the unresolved part. This rule does not grant approval for new features, routes outside the agreed workflow or gated operations.

### 3.5 Testing rules

All automated tests live outside `src/` in `tests/`.

- Unit tests verify domain rules and isolated application logic.
- Module integration tests verify public module boundaries and cross-module workflows.
- Database integration tests use a real test database and verify repository, index, transaction and migration behaviour.
- API contract tests exercise the actual HTTP entry point and response, not only the underlying service.
- End-to-end tests verify complete learner, institution and Platform Operations workflows.
- Test fixtures and helpers remain under `tests/fixtures/` and `tests/helpers/`.
- Tests must not use production data or credentials and must not leak test-only code into production builds.
- No dummy tests, meaningless snapshots or tests created solely to inflate counts.
- A test must verify expected and failure behaviour at the appropriate boundary.

### 3.6 Data and persistence rules

- One MongoDB database with domain-owned collections.
- Official MongoDB Node.js Driver with typed repositories as the selected initial data-access direction.
- MongoDB ObjectId for document identifiers; Clerk IDs remain external identifiers mapped to internal VocaClin users.
- Hybrid embedding/referencing based on ownership, lifecycle and access patterns.
- Application validation plus MongoDB collection validators where appropriate.
- Query-driven indexes, uniqueness constraints and selective transactions.
- Versioned migrations.
- Object storage for large media, MongoDB for metadata and references.
- Private media by default; authorized temporary upload URLs; validate, quarantine and process lifecycle.
- Backups and tested restore procedures.
- Do not finalize exact schemas, indexes or collections before the phase's access patterns and workflows are understood.

### 3.7 Security, privacy and governance invariants

These apply in every phase and must not be postponed:

- Backend authorization on every protected operation; navigation visibility is never authorization.
- Current role, grant, restriction, scope and expiry are checked when access is exercised.
- Personal learning is private from institutions by default; institution access is limited to assigned and otherwise explicitly authorized data.
- Strict multi-tenant isolation.
- Consent is granular and withdrawable where applicable. Recordings/transcripts and AI processing require appropriate consent and transparency.
- No personal information sold or used for learner-data advertising.
- No private user data used to train AI without appropriate explicit authorization.
- Staff learner-data access categories A-F and access operations (view/modify/download/export/delete) are separately enforced. Categories C-F require documented case, minimum necessary scope, duration, independent approval, automatic expiry and audit.
- No staff impersonation or silent entry into a learner account.
- Mandatory MFA for all staff, secure sessions and fresh authentication for sensitive operations.
- High-impact actions require independent two-person approval; requester cannot approve own request; conflicts of interest block independent approval/review.
- Audit records are append-only and tamper-evident. Critical actions must fail safely if required audit records cannot be durably recorded.
- The Auditor is independently authorized and read-only; audit access does not grant access to underlying private learner data.
- Historical content, examinations, results, evidence and case records must not be silently overwritten or deleted.
- No secrets, tokens, full private conversations, recordings or unnecessary sensitive data in ordinary logs or audit payloads.

---

## 4. Existing project structure baseline

The project structure supplied on 21 November 2026 is the baseline. The following paths were present in that tree. Existing placeholder `index.ts` or README files should be extended only when they have a real purpose; they must not be treated as proof that a feature has been implemented.

```text
voca-clin/
├── AGENTS.md
├── README.md
├── biome.json
├── next-env.d.ts
├── next.config.ts
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── tsconfig.json
├── public/ (Next.js starter assets)
├── docs/
│   ├── architecture/{dependency-rules.md,module-boundaries.md,project-structure.md}
│   ├── decisions/README.md
│   └── development/local-development.md
├── src/
│   ├── app/
│   │   ├── (admin)/admin/
│   │   ├── (contributor)/contributor/
│   │   ├── (institution)/institution/
│   │   ├── (learner)/learn/
│   │   ├── api/v1/
│   │   ├── favicon.ico
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/{shell,ui}/
│   ├── features/README.md
│   ├── server/
│   │   ├── application/workflows/index.ts
│   │   ├── infrastructure/integrations/{ai,clerk,email,object-storage}/index.ts
│   │   ├── infrastructure/observability/index.ts
│   │   ├── infrastructure/persistence/mongodb/index.ts
│   │   └── modules/ (19 modules; each has domain, application, ports, infrastructure and root index.ts)
│   ├── shared/{README.md,constants/index.ts,contracts/index.ts,schemas/index.ts,types/index.ts,utils/index.ts}
│   └── worker/{handlers,jobs}/ and index.ts
└── tests/{README.md,api-contract,database-integration,e2e,fixtures,helpers,module-integration,unit}/
```

### 4.1 Existing backend modules

The following module directories already exist under `src/server/modules/`:

1. `identity-access`
2. `learner-profile-goals`
3. `organizations`
4. `curriculum`
5. `learning`
6. `question-bank`
7. `examinations`
8. `evaluation`
9. `progress-competencies`
10. `placement-assessment`
11. `governance`
12. `credentials`
13. `commercial`
14. `reporting`
15. `trust-safety`
16. `audit-oversight`
17. `platform-operations`
18. `community`
19. `ai-assistance`

Do not rename these module folders or introduce a second directory layout without an approved reason.

---

## 5. Phase overview

The roadmap covers Phases 0 through 15 and the approved Phase 16 public website amendment. The order is dependency-driven. A module may be touched in more than one phase: its foundational capability is implemented when first required, and its remaining Release 1 workflows are completed later.

| Phase | Name | Main outcome |
|---:|---|---|
| 0 | Scope and engineering baseline | Reviewed implementation scope, design inventory, dependency rules and unresolved-decision gates |
| 1 | Project/tooling and web foundation | Reliable local development, Next.js shell, design-system setup and responsive UI foundations |
| 2 | Server conventions, contracts and composition | Validated environment, common errors, runtime validation conventions and application composition |
| 3 | MongoDB and persistence foundation | Database lifecycle, migrations, repository conventions, indexes and test database support |
| 4 | Identity, authorization and audit core | Internal identity, Clerk, actor resolution, staff permission foundation and durable audit recording |
| 5 | Profile, consent and reference-data foundation | Profile/preferences, consent-history and canonical empty-catalog foundations; learner goals deferred until launch catalogs are approved |
| 6 | Organizations and commercial foundation | Multi-tenant organization, membership, cohort and entitlement foundation |
| 7 | Governance, curriculum and media | Controlled content lifecycle, curriculum structures, published versions and secure media processing |
| 8 | Learning delivery and activities | Learner enrolment, published lesson delivery, activity attempts, saving and resumption |
| 9 | Competencies, evidence and learning paths | Evidence-based progress, proficiency representations and explainable rule-based paths |
| 10 | Question bank and examination engine | Reusable versioned questions, examination builder, attempts and secure responses |
| 11 | Evaluation and placement | Objective/manual evaluation, results, placement journey and evidence handoff |
| 12 | Credentials and complete learner journey | Course-completion credentials and end-to-end individual learner experience |
| 13 | Institutional workflows and reporting | Institution assignments, private exams, tenant-scoped reports and institution experience |
| 14A | Platform Operations and Trust & Safety | Complete staff controls, operational workspaces and protected editorial workflows |
| 14B | Community, AI foundations and remaining integrations | Close limited community and AI foundations and remaining cross-experience integrations |
| 15 | Release hardening and launch readiness | Complete acceptance, security, recovery, accessibility, deployment and operational verification |
| 16 | Public website routes | Extend existing public pages and add informational routes within Release 1 |

Phase 16 is an owner-approved public route amendment. The Version 1.0 privacy and terms drafts are approved for display pending company approval. Both remain excluded from indexing and acceptance. The website uses repository-managed content, the existing experience shell and the public institutional enquiry. The [Phase 16 record](docs/decisions/phase-16-public-website.md) defines the approved boundary and verification.

# 6. Phase 0: Scope and engineering baseline

**Handoff for review.** Use §1.1 and the design inventory to identify the first approved slice. Carry unresolved approval IDs forward to the affected workflows.

**Status: Complete for the Phase 0 baseline and Phase 1–3 start gates — owner review recorded 2026-11-29. Separate company, legal, academic and later-phase approvals remain open in `docs/open-decisions.md`.**

## 6.1 Purpose

Finalize the engineering roadmap before production implementation begins. This phase makes the order, boundaries and open dependencies explicit. It is not a phase for creating empty implementation files.

## 6.2 Decisions and work

1. Review this complete `scope.md` and approve/revise each phase.
2. Confirm the module dependency graph and prohibited import directions.
3. Confirm the project-folder responsibilities already discussed.
4. Map the responsive website designs to experiences, routes and frontend features in the [design inventory](docs/design-inventory.md). Use the [catalogue](docs/design-catalogue.md) for current states and [comparison](docs/design-comparison.md) for earlier layouts. The separate `designs/design-system.png` remains the visual source of truth.
5. Identify which designs are Release 1 screens and which represent later-release concepts. A screen in the design set does not automatically authorize its full functionality in R1.
6. Confirm which screens share a responsive route and which are distinct route-level workflows.
7. Review the existing `AGENTS.md`, README and architecture documents for consistency with the approved project structure.
8. Decide the testing framework and test commands before writing production logic.
9. Decide the runtime validation library before creating shared runtime schemas.
10. Record required Ricoz approvals and technical dependencies separately from product-owner approvals.
11. Confirm initial profession, English coverage, content scope and any other launch-critical academic specifications before publishing claims that depend on them.
12. Confirm staff operational dependencies: enough eligible people for independent approvals, MFA mechanism, notification channels and initial operational coverage.

## 6.3 Files

| Path | Action | Responsibility |
|---|---|---|
| `scope.md` | Create (this file), then modify as phases are approved | Internal implementation roadmap and file-level plan |
| `AGENTS.md` | Modify only if needed | Repository-wide agent/development rules; include links to the approved scope and no-placeholder rule |
| `docs/architecture/project-structure.md` | Review/modify | Ensure it matches the actual approved project tree |
| `docs/architecture/module-boundaries.md` | Review/modify | Record the 19 module ownership boundaries |
| `docs/architecture/dependency-rules.md` | Review/modify | Record allowed dependencies, public interfaces and forbidden imports |
| `docs/development/local-development.md` | Review/modify | Ensure setup instructions match actual toolchain decisions |
| `docs/decisions/README.md` | Review/modify | Explain how approved/superseded engineering decisions are recorded |
| `docs/design-inventory.md` | Create/modify | Map the paired desktop/mobile designs to proposed experiences/routes/features and identify Release 1 versus later concepts |
| `docs/open-decisions.md` | Create/modify | Group scope decision IDs by owner and implementation gate without inventing approvals |
| `README.md` | Review/modify | Keep project overview, setup entry point and links accurate |

No production source files or test files are required in Phase 0.

## 6.4 Outputs

- Phase order reviewed for the current implementation slice; later phases remain gated before work starts.
- Design-to-route/feature inventory reviewed; unapproved mappings remain proposals in `docs/design-inventory.md`.
- Module boundaries and dependency directions reviewed; proposed cross-module edges remain subject to the owning phase review.
- Engineering conventions and testing strategy reviewed and in use.
- Open-decision register maintained with implementation gates; no owner or company approvals are inferred.
- No invented prices, assessment standards, review SLAs, retention periods or legal claims.

### Phase 0 review package (owner-reviewed; independent approval gates remain open)

The Phase 0 documentation baseline is prepared in `docs/architecture/project-structure.md`, `docs/architecture/module-boundaries.md`, `docs/architecture/dependency-rules.md`, `docs/design-inventory.md`, `docs/open-decisions.md`, `docs/development/local-development.md` and `docs/decisions/README.md`. The screen/route and module-dependency maps remain proposals except where the product owner has explicitly directed implementation. The homepage, sign-in, sign-up and institutional enquiry now have both desktop and mobile references. Email verification illustrates one authentication state. Use the shared identity flow and preserve all approved provider and access boundaries. Reconcile the original ten Platform Operations screens and the newer workflow variants against the eight approved functional areas and approve any other proposed URLs/release mappings before implementing those screens.

The repository review package records the observed structure, tooling and unresolved decisions; it does not resolve the independent company, legal, academic or operational gates in `docs/open-decisions.md`. The owner-directed review of the Phase 0 baseline and the start gates for Phases 1–3 was completed on 2026-11-29. Proposed routes and later-release mappings remain subject to their own review before those screens are implemented; this completion does not imply approval of those gates.

## 6.5 Exit criteria

- Every phase has been reviewed and approved at the level needed to start it.
- Phase 1 package/tooling choices and company-approval constraints are understood.
- No unresolved decision blocks the first implementation slice.
- The [design inventory](docs/design-inventory.md) distinguishes 138 Make pairs (including variants and the system view) from 20 earlier layout pairs. The [backlog](docs/design-inventory.md#design-backlog) identifies incomplete workflows and approval boundaries.

---

# 7. Phase 1: Project/tooling and web foundation

**Handoff for review.** Preserve the single app, responsive shell and alias conventions. Verify the public shell before adding server services.

**Status: Complete — audited 2026-11-29.**

## 7.1 Purpose

Make the existing Next.js project a reliable, consistent development environment and establish the minimal visual foundation for the website. Do not implement business features in this phase.

## 7.2 Implementation order

1. Inspect the generated Next.js project and remove only starter content that will not be used.
2. Confirm package manager and repository scripts.
3. Configure type checking, formatting, linting and build verification.
4. Configure path aliases and shadcn/ui to use the approved source layout.
5. Establish server-safe environment configuration entry points; actual environment validation logic is completed in Phase 2.
6. Apply the approved VocaClin global design tokens and typography.
7. Establish accessible shared layout primitives and the responsive shell required by approved screens.
8. Establish component conventions and add only the primitives needed by the shell.
9. Ensure the app can build and run on desktop and narrow/mobile viewports.

## 7.3 Files to modify

| Path | Responsibility |
|---|---|
| `package.json` | Add reviewed scripts for development, build, start, typecheck, format/lint and tests as tooling is selected; do not add speculative dependencies |
| `pnpm-lock.yaml` | Generated lockfile updates only when dependencies are actually installed/changed |
| `biome.json` | Configure formatting and lint rules consistently |
| `tsconfig.json` | Configure strict TypeScript and agreed path aliases |
| `next.config.ts` | Configure the selected Next.js application settings without deployment-specific assumptions that reduce portability |
| `src/app/layout.tsx` | Root HTML/layout, global stylesheet and metadata foundation |
| `src/app/globals.css` | VocaClin design tokens, responsive base styles, typography and global accessible defaults |
| `src/app/page.tsx` | Public landing page entry using the approved design; detailed content depends on the design inventory |
| `src/components/ui/` | Add shadcn-generated primitives only when required by the approved shell/screens |
| `src/components/shell/` | Add the shared shell components below |
| `README.md` | Update the actual install/dev/check commands after tooling is finalized |

## 7.4 Files to create

| Path | Responsibility |
|---|---|
| `components.json` | shadcn/ui CLI configuration and aliases, if the selected shadcn setup requires it |
| `.env.example` | Names and safe descriptions of required environment variables; never real secrets |
| `src/components/shell/app-brand.tsx` | Shared VocaClin brand mark/name treatment if reused across experiences |
| `src/components/shell/account-menu.tsx` | Shared account-control presentation; authentication behaviour comes later |
| `src/components/shell/experience-shell.tsx` | Shared structural shell with slots/regions for experience-specific navigation |
| `src/components/shell/primary-navigation.tsx` | Desktop primary-navigation structure |
| `src/components/shell/mobile-navigation.tsx` | Responsive mobile navigation behaviour |
| `src/shared/utils/cn.ts` | Class-name composition helper required by shadcn components, if not already provided by the chosen setup |

Only create individual files under `src/components/ui/` when Phase 1 or a later phase first needs them. Initial likely primitives are `button.tsx`, `avatar.tsx`, `dropdown-menu.tsx`, `separator.tsx`, `sheet.tsx`, `tooltip.tsx`, `card.tsx`, `input.tsx`, `label.tsx`, `textarea.tsx`, `select.tsx`, `checkbox.tsx`, `radio-group.tsx`, `tabs.tsx`, `table.tsx`, `badge.tsx`, `progress.tsx` and `dialog.tsx`. This is a candidate inventory, not a requirement to install every component immediately.

## 7.5 Tests and verification

| Path | Responsibility |
|---|---|
| `tests/README.md` | Update test commands and test-level ownership once framework is selected |
| `tests/e2e/app-shell.spec.ts` | Verify public entry and shell render at desktop/mobile viewport sizes, if E2E tooling is configured in this phase |
| `tests/unit/shared/cn.test.ts` | Test the class helper only if it contains meaningful logic and is not adequately covered by its use |

Also verify clean install, development server, production build, TypeScript and Biome checks. Do not create a test solely for a trivial library wrapper.

## 7.6 Exit criteria

- A clean dependency install succeeds.
- Build, typecheck, formatting/lint and test commands are defined and usable.
- The VocaClin shell and design tokens render responsively.
- shadcn primitives are integrated using the repository's approved aliases.
- No business logic is implemented in route components or UI components.
- No monorepo `apps/` or `packages/` layout has been introduced.

**Completion audit (2026-11-29):** Frozen dependency installation, TypeScript, Biome, unit tests (17 passed), production build and Playwright E2E (5 passed) all succeeded. The homepage matched the approved desktop/mobile references in a manual browser check at 1440×900 and 390×844. Existing shadcn aliases/primitives and single-app layout were verified.

---

# 8. Phase 2: Server conventions, contracts and composition

**Handoff for review.** Use the Phase 1 aliases and tooling. Keep validation, error mapping and private configuration behind the server boundary. Recheck imports as composition grows.

**Status: Complete — audited 2026-11-29.**

## 8.1 Purpose

Establish the small set of cross-cutting server conventions used by all modules: environment validation, server-only boundaries, error representation, request validation and application composition. Do not create a universal framework that every module must use regardless of need.

## 8.2 Implementation order

1. Define server-only environment access and validate required configuration at startup/runtime boundaries.
2. Define the application error categories and safe external error mapping.
3. Use the Phase 2 engineering selection, Zod 4, for runtime validation and inferred contract types.
4. Define the convention for application operations and dependency injection/composition.
5. Define API response/error conventions for versioned Route Handlers.
6. Define the shared contract/schema organization and inference rules.
7. Establish request correlation identifiers and safe structured logging context.
8. Prove the conventions with one small real example rather than generating a library of unused helpers.

## 8.3 Files to create

| Path | Responsibility |
|---|---|
| `src/server/infrastructure/config/env.ts` | Parse/validate server environment variables; never expose secrets to client code |
| `src/server/application/errors/application-error.ts` | Application-level error representation and safe error categories |
| `src/server/application/errors/error-code.ts` | Stable application error codes only when required by actual error mapping |
| `src/server/application/composition/create-application.ts` | Compose real application dependencies; add only once modules have concrete services to wire |
| `src/shared/contracts/common/api-error.ts` | Canonical public API error shape if shared API responses require it |
| `src/shared/schemas/common/api-error.schema.ts` | Runtime schema corresponding to the shared error contract, using the library selected in Phase 0/2 |
| `src/server/infrastructure/observability/logger.ts` | Structured logger entry point with sensitive-data redaction |
| `src/server/infrastructure/observability/request-context.ts` | Request/correlation context only if needed by the selected observability implementation |

## 8.4 Existing files to modify

- `src/shared/contracts/index.ts`: keep minimal or remove the assumption that it is a global registry; do not re-export every contract.
- `src/shared/schemas/index.ts`: same rule; retain only useful intentional exports.
- `src/shared/utils/index.ts`: avoid turning this into a universal dump. Add direct exports only when justified.
- `src/server/infrastructure/observability/index.ts`: expose the real observability entry points when implemented.
- `src/server/README.md`, `src/shared/README.md`: document conventions actually adopted.
- `docs/architecture/dependency-rules.md`: record the agreed composition and import direction.

## 8.5 Tests

- `tests/unit/server/application-error.test.ts`
- `tests/unit/server/env-validation.test.ts`
- `tests/unit/server/api-error-mapping.test.ts`
- Add tests only for behaviour implemented; do not test a schema library's own functionality.

## 8.6 Exit criteria

- Server secrets cannot be imported into browser code through the agreed boundary.
- Invalid required environment configuration fails clearly and safely.
- Internal errors are not leaked as stack traces/secrets in public responses.
- Runtime validation convention is documented and usable.
- Dependency composition does not create circular module imports.
- Shared contracts are organized by capability/operation rather than giant global files.

**Completion audit (2026-11-29):** Server-only environment access, Zod validation, safe error mapping, request correlation and allowlisted structured logging are implemented and covered by unit tests. Typecheck, lint, unit tests and production build passed; route/UI code has no persistence or private server imports. No concrete business services exist yet, so the composition root remains intentionally deferred as scoped.

---

# 9. Phase 3: MongoDB and persistence foundation

**Handoff for review.** Use Phase 2 configuration and error contracts. Verify isolation, migration replay and module-owned indexes before enabling writes.

## 9.1 Purpose

Implement the shared MongoDB connection and lifecycle, database access conventions, migrations, indexes and real database test support. Domain-specific repositories are added in the phase that introduces their first actual collection.

## 9.2 Implementation order

1. Confirm the managed/local MongoDB connection options and environment variables.
2. Implement one reusable MongoDB client lifecycle with safe connection reuse.
3. Expose a database handle without exposing the client throughout domain code.
4. Define migration conventions and migration execution.
5. Define how module-owned collections, validators and indexes are registered/created.
6. Establish typed repository conventions using the official MongoDB Node.js Driver.
7. Establish test database setup and cleanup.
8. Verify uniqueness constraints, transaction support where required, migration repeatability and recovery behaviour.

## 9.3 Files to create

| Path | Responsibility |
|---|---|
| `src/server/infrastructure/persistence/mongodb/client.ts` | Create/reuse the MongoDB client and manage connection lifecycle |
| `src/server/infrastructure/persistence/mongodb/database.ts` | Provide the configured database handle |
| `src/server/infrastructure/persistence/mongodb/migration.ts` | Migration metadata/type and execution contract, only if needed by the chosen migration runner |
| `src/server/infrastructure/persistence/mongodb/migration-runner.ts` | Discover/apply versioned migrations with recorded execution state |
| `src/server/infrastructure/persistence/mongodb/index.ts` | Export only the actual shared database facilities |
| `tests/helpers/mongodb-test-database.ts` | Create/connect/clean isolated test database resources |
| `tests/database-integration/migrations/migration-runner.test.ts` | Verify migration ordering, repeatability and failure handling |

Module-owned indexes, validators and migrations must be located under the respective module's `infrastructure/persistence/mongodb/` area when that module first introduces its collection. Do not create nineteen empty migration directories.

## 9.4 Files to modify

- `src/server/infrastructure/persistence/mongodb/index.ts` (existing placeholder).
- `src/server/README.md` and `docs/development/local-development.md` for connection/setup instructions.
- `package.json` for migration/test scripts once the runner is selected.
- `.env.example` for database variable names only.

## 9.5 Tests

- `tests/database-integration/mongodb-connection.test.ts`
- `tests/database-integration/migrations/migration-runner.test.ts`
- `tests/helpers/mongodb-test-database.ts`
- Add a real module repository integration test alongside the first repository in the later phase; do not create a generic fake repository test suite now.

## 9.6 Exit criteria

- Database connection lifecycle is reusable and safe for the selected runtime.
- Domain/application code does not create its own MongoDB client.
- Versioned migration execution is repeatable and failure-aware.
- Index and validator creation can be owned by the module adding the data.
- Test data is isolated from production data and credentials.
- Shared infrastructure exposes a typed database handle; module-owned repositories use the official Node.js Driver when the owning module introduces its first collection, as described in 9.1.

**Status: Complete — shared persistence foundation audited 2026-11-29.**

**Completion audit (2026-11-29; rechecked during review):** The Atlas-backed client lifecycle, configured database handle, versioned migration runner and isolated test database support are in place. The original phase audit passed frozen install, TypeScript, Biome, production build, 20 unit tests and 4 live MongoDB integration tests. Test coverage includes client reuse, controlled failed-connection cleanup/retry, migration ordering/repeatability/failure recovery, queueing across separate handles for the same client/database, unique indexes and collection validation. In this review, the controlled retry test, TypeScript and Biome passed; the live MongoDB suite could not be rerun because `MONGODB_URI` is not available in this execution environment. No domain module owns a collection yet; accordingly, its typed repository and repository integration test are added alongside the first real collection, not as a placeholder now. No current operation requires a multi-document transaction. Test cleanup removes only collections inside generated test databases.

**Release 1 progress (2026-12-02):** Phases 1–5 of the 15 implementation phases are complete for their reviewed scopes: **33% by phase count**. Phase 0 is planning and is excluded; this is a coarse milestone estimate, not a weighted feature-completion metric.

# 10. Phase 4: Identity, authorization and audit core

**Handoff for review.** Use Phase 3 uniqueness and transactions for internal identity and durable audit. Carry actor identity into every owner-scoped operation. Track remaining controls under Phase 14A.

## 10.1 Purpose

Implement the internal identity foundation and the minimum staff governance/audit controls before protected personal, institutional and administrative workflows are built.

This phase establishes the initial core of `identity-access`, `platform-operations` and `audit-oversight`. Their remaining user-facing and operational capabilities are completed later. Clerk (APP-04) is approved. On 2026-11-30, the product owner approved learner session limits of 30 minutes inactivity / 30 days absolute, staff limits of 15 minutes / 12 hours, mandatory MFA for all seven staff roles, and private application-enforced append-only, tamper-evident Vercel Blob anchors for R1 (without a WORM claim). Permission-governance principles are approved, but the seven-role permission matrix remains open. Audit signing-key management, checkpoint cadence, retention and operational verification/failure handling remain to be specified.

## 10.2 Implementation order

1. Define internal user and external authentication identity domain concepts.
2. Define repository ports owned by `identity-access`.
3. Implement MongoDB persistence and unique identity mapping constraints.
4. Implement the Clerk adapter behind the authentication-provider port.
5. Verify Clerk webhook signatures and handle events idempotently.
6. Implement internal user provisioning/resolution and limited profile synchronization.
7. Implement authenticated actor resolution.
8. Establish authorization context and the staff-policy provider inversion boundary.
9. Implement the first staff identity/role/permission model and current permission evaluation.
10. Implement append-only audit recording before enabling consequential operations.
11. Implement private, application-enforced append-only Vercel Blob audit anchors behind the external-anchor port; use hash-chain linkage, signed periodic checkpoints and independent verification without claiming WORM. Signing-key management, cadence, retention, and operational failure handling remain open implementation gates.
12. Establish the approved learner/staff session limits and mandatory staff MFA policy through the selected Clerk capabilities. Preserve the centralized policy boundary so values can change without rewriting authorization logic; implement expiry warning, meaningful-activity tracking, session revocation and audited recovery without assuming unspecified warning lead times or role-specific permissions.
13. Add the sign-in/sign-up experience and protected-route checks.

## 10.3 `identity-access` files

| Path | Responsibility |
|---|---|
| `src/server/modules/identity-access/domain/user/user.ts` | Internal VocaClin user identity and invariants |
| `src/server/modules/identity-access/domain/user/user-status.ts` | Account status and permitted transitions |
| `src/server/modules/identity-access/domain/auth-identity/auth-identity.ts` | Internal user to external provider identity mapping |
| `src/server/modules/identity-access/domain/errors/identity-error.ts` | Identity-specific domain failures |
| `src/server/modules/identity-access/application/identity/ensure-internal-user.ts` | Idempotently create or retrieve the internal user for a verified identity |
| `src/server/modules/identity-access/application/identity/resolve-authenticated-actor.ts` | Resolve authenticated provider identity to internal actor context |
| `src/server/modules/identity-access/application/identity/synchronize-identity-profile.ts` | Synchronize only the approved minimal external identity projection |
| `src/server/modules/identity-access/ports/user-repository.ts` | User persistence contract |
| `src/server/modules/identity-access/ports/auth-identity-repository.ts` | External identity mapping persistence contract |
| `src/server/modules/identity-access/ports/authentication-provider.ts` | Provider-neutral authentication/session capability needed by the module |
| `src/server/modules/identity-access/ports/access-policy-provider.ts` | Inverted policy-provider boundary for staff and other policy domains |
| `src/server/modules/identity-access/infrastructure/persistence/mongodb/user-mongo-repository.ts` | MongoDB implementation of user repository |
| `src/server/modules/identity-access/infrastructure/persistence/mongodb/auth-identity-mongo-repository.ts` | MongoDB implementation of external identity mapping repository |
| `src/server/modules/identity-access/infrastructure/persistence/mongodb/mappers/user-mapper.ts` | Convert persisted user document to/from domain representation |
| `src/server/modules/identity-access/infrastructure/persistence/mongodb/mappers/auth-identity-mapper.ts` | Convert identity mapping document to/from domain representation |
| `src/server/modules/identity-access/index.ts` | Export deliberate public identity/actor operations and types |

## 10.4 Clerk integration files

| Path | Responsibility |
|---|---|
| `src/server/infrastructure/integrations/clerk/clerk-authentication-provider.ts` | Clerk adapter implementing the identity-owned provider port |
| `src/server/infrastructure/integrations/clerk/clerk-webhook-verifier.ts` | Verify provider webhook authenticity |
| `src/server/infrastructure/integrations/clerk/clerk-webhook-handler.ts` | Translate verified provider events into identity application operations; idempotent handling |
| `src/server/infrastructure/integrations/clerk/index.ts` | Export implemented Clerk integration capabilities |
| `src/app/api/v1/webhooks/clerk/route.ts` | Clerk webhook HTTP entry point; delegates to the verified adapter/application workflow |

Authentication UI route paths must follow the Phase 0 design/route inventory and the actual Clerk integration. Do not create duplicate auth pages or implement custom credential storage.

## 10.5 Initial staff governance files

| Path | Responsibility |
|---|---|
| `src/server/modules/platform-operations/domain/staff-governance/staff-member.ts` | Staff membership/status linked to internal user ID |
| `src/server/modules/platform-operations/domain/staff-governance/staff-role.ts` | Seven approved role identifiers and role assignment rules |
| `src/server/modules/platform-operations/domain/staff-governance/effective-permissions.ts` | Pure permission composition: role permissions + grants - restrictions, with safeguards |
| `src/server/modules/platform-operations/application/staff/activate-staff-member.ts` | Controlled staff activation |
| `src/server/modules/platform-operations/application/staff/assign-staff-role.ts` | Assign/remove approved staff roles under authority checks |
| `src/server/modules/platform-operations/application/staff/grant-staff-permission.ts` | Create a documented scoped individual permission grant |
| `src/server/modules/platform-operations/application/staff/restrict-staff-permission.ts` | Add an overriding individual restriction |
| `src/server/modules/platform-operations/ports/staff-repository.ts` | Staff governance persistence port |
| `src/server/modules/platform-operations/ports/staff-permission-policy.ts` | Staff permission policy provider contract/implementation boundary |
| `src/server/modules/platform-operations/infrastructure/authorization/staff-access-policy-provider.ts` | Implements the identity-access policy-provider port using current staff role/grant/restriction state |
| `src/server/modules/platform-operations/infrastructure/persistence/mongodb/staff-mongo-repository.ts` | Persist staff identity/status and role relationships |
| `src/server/modules/platform-operations/infrastructure/persistence/mongodb/staff-permission-mongo-repository.ts` | Persist individual grants/restrictions if a separate lifecycle is required |
| `src/server/modules/platform-operations/index.ts` | Export approved staff governance operations and the policy provider |

The exact default role-permission contents must follow the approved Appendix D matrix. Do not invent permissions. Do not allow self-modification outside authorized governance.

## 10.6 Initial audit files

| Path | Responsibility |
|---|---|
| `src/server/modules/audit-oversight/domain/audit-record/audit-record.ts` | Required actor/action/resource/time/outcome/reason/approval attribution |
| `src/server/modules/audit-oversight/application/recording/append-audit-record.ts` | Validate and append an audit record |
| `src/server/modules/audit-oversight/ports/audit-record-repository.ts` | Append/query port with no ordinary update/delete operation |
| `src/server/modules/audit-oversight/ports/audit-integrity-verifier.ts` | Integrity verification contract |
| `src/server/modules/audit-oversight/infrastructure/persistence/mongodb/audit-record-mongo-repository.ts` | MongoDB persistence under separated audit storage permissions |
| `src/server/modules/audit-oversight/infrastructure/persistence/mongodb/mappers/audit-record-mapper.ts` | Persisted record mapping |
| `src/server/modules/audit-oversight/infrastructure/integrity/audit-integrity-verifier.ts` | Selected tamper-evidence verification implementation; exact mechanism approved in this phase |
| `src/server/modules/audit-oversight/index.ts` | Expose append and authorized read capabilities |

Audit write authority, read-only Auditor authority and database/operator permissions must be separated as far as the selected hosting/runtime permits. Critical action failure behaviour must be implemented before high-impact actions are exposed.

## 10.7 Frontend and API files

- Add staff sign-in route and staff access denial/verification states according to the approved design inventory.
- Add `src/app/(admin)/admin/layout.tsx` only when the protected staff shell is ready.
- Add the initial personal sign-in/sign-up routes according to the approved route map.
- Add API/webhook routes only for actual external integration requirements; do not create Route Handlers for every application operation.

## 10.8 Tests

- `tests/unit/identity-access/user.test.ts`
- `tests/unit/identity-access/auth-identity.test.ts`
- `tests/unit/platform-operations/effective-permissions.test.ts`
- `tests/unit/audit-oversight/audit-record.test.ts`
- `tests/module-integration/identity-access/internal-user-provisioning.test.ts`
- `tests/module-integration/identity-access/clerk-webhook-idempotency.test.ts`
- `tests/module-integration/platform-operations/staff-authorization-provider.test.ts`
- `tests/database-integration/identity-access/identity-repositories.test.ts`
- `tests/database-integration/audit-oversight/audit-append-and-integrity.test.ts`
- `tests/api-contract/clerk-webhook.test.ts`
- `tests/e2e/authentication/internal-identity.spec.ts`
- `tests/e2e/platform-operations/staff-authentication.spec.ts`

## 10.9 Phase 4 foundation exit criteria

- One verified external identity maps to exactly one internal VocaClin user.
- Duplicate/concurrent provisioning cannot create duplicate internal identities.
- Webhook authenticity is verified and webhook handling is idempotent.
- Authentication and authorization are separate.
- Staff permission evaluation uses current grants/restrictions and expiry behind the approved policy-provider boundary.
- Staff authorization fails closed unless Clerk reports second-factor assurance; validating the actual approved factor method remains a Phase 14A deliverable.
- Audit records are append-only and verifiable through the canonical hash chain; external anchoring and operational verification are Phase 14A deliverables.
- No consequential workflow is exposed without fail-safe durable audit recording.
- No protected route relies only on hidden navigation controls.

**Phase 4 completion record (2026-12-01):** The identity, webhook, staff-policy and audit-chain foundations are complete. Phase 14A explicitly owns the remaining operational security and audit-oversight implementation: approved-factor enforcement and Clerk configuration, learner/staff inactivity and absolute session limits, meaningful-activity tracking, expiry warnings, session revocation and audited recovery, the seven-role permission matrix, and private Vercel Blob anchors with signed checkpoints and independent verification. Audit key custody, checkpoint cadence, retention and verification/failure operations remain owner-decision gates within that future work. The development migration remains unauthorized and was not run; it is not treated as permission to alter a database or as a completed operational step. Phase 4 is complete as a foundation milestone, not a claim that these Phase 14A controls are already launch-ready.

---

# 11. Phase 5: Profile, consent and reference-data foundation

**Handoff for review.** Resolve the Phase 4 actor before profile and consent access. Keep reference-data reads separate from catalog approval. Revisit goal ownership before Phase 9 goal-dependent work.

**Status (2026-12-02): Complete — foundation-only scope.** The product owner confirmed that Phase 5 delivers profile/preferences, consent-history and canonical reference-data foundations only. SPEC-01 through SPEC-04 remain open; no production catalog values are seeded, and goal creation/management is explicitly deferred to a later reviewed phase after those catalogs are approved. Optional consent grants/toggles remain unavailable until a specific purpose, data category, notice and service are approved. The product owner conditionally authorized the Phase 5 migration against development after target verification, duplicate-data preflight and documented backup/recovery. The migration now uses a database-level consent-write gate that drains in-flight appends and blocks new writes through the backfill and index creation; a failed migration leaves the gate closed for recovery. The backup/recovery and target evidence are not established, so the migration remains unrun as a separate operational gate.

## 11.1 Purpose

Deliver reusable foundations for the learner profile, preferences, consent history and canonical reference data. This is deliberately not the complete personal goal workflow. The product owner confirmed this foundation-only boundary on 2026-12-02 so later reviewed phases can add approved catalogs and goal functionality without inventing launch requirements now.

## 11.2 Implementation order

1. Define a stable, category-based canonical reference-data model and read/write repository contract.
2. Implement profile and preferences domain types, application operations and owner-scoped persistence.
3. Implement purpose/category-specific append-only consent history and safe latest-decision ordering; keep optional grants unavailable without an approved purpose.
4. Add indexes/migrations and isolated database tests for the foundation. The consent sequence backfill must take a database-level write gate, drain active consent appends, and hold the gate through backfill and index creation; a failed migration stays fail-closed pending recovery.
5. Provide the limited profile/settings experience and explain unsupported or gated capabilities.
6. Verify profile ownership, reference-data lifecycle, consent history and migration behavior.

Deferred: seed no production launch catalog values; do not implement learning-goal entities, repositories, operations, endpoints, forms or routes in Phase 5. Assign those workflows to a later phase review after SPEC-01 through SPEC-04 are resolved. That review must preserve goal independence, ownership, evidence history and controlled-reference validation.

## 11.3 `curriculum` reference data files

| Path | Responsibility |
|---|---|
| `src/server/modules/curriculum/domain/reference-data/reference-item.ts` | Stable controlled reference item and lifecycle |
| `src/server/modules/curriculum/application/reference-data/list-reference-items.ts` | Retrieve supported reference items by category |
| `src/server/modules/curriculum/application/reference-data/get-reference-item.ts` | Retrieve/validate a referenced item where a use case needs it |
| `src/server/modules/curriculum/ports/reference-data-repository.ts` | Canonical reference-data read/persistence contract |
| `src/server/modules/curriculum/infrastructure/persistence/mongodb/reference-data-mongo-repository.ts` | MongoDB reference data repository |
| `src/server/modules/curriculum/infrastructure/persistence/mongodb/seed-reference-data.ts` | Seed only approved launch reference values; no invented profession/destination list |
| `src/server/modules/curriculum/index.ts` | Export the narrow reference-data reader operations |

## 11.4 `learner-profile-goals` foundation files

| Path | Responsibility |
|---|---|
| `src/server/modules/learner-profile-goals/domain/profile/profile.ts` | Editable VocaClin personal profile |
| `src/server/modules/learner-profile-goals/domain/preferences/user-preferences.ts` | Supported interface and notification preference foundation |
| `src/server/modules/learner-profile-goals/domain/consent/consent-record.ts` | Purpose/data-category decision and append-only history |
| `src/server/modules/learner-profile-goals/application/profile/get-profile.ts` | Retrieve the current owner-scoped profile |
| `src/server/modules/learner-profile-goals/application/profile/update-profile.ts` | Update editable profile fields |
| `src/server/modules/learner-profile-goals/application/preferences/get-preferences.ts` | Retrieve preferences |
| `src/server/modules/learner-profile-goals/application/preferences/update-preferences.ts` | Update preferences |
| `src/server/modules/learner-profile-goals/application/consent/record-consent.ts` | Record a decision only for an injected, active purpose/category |
| `src/server/modules/learner-profile-goals/application/consent/has-active-consent.ts` | Check the latest decision for a specific purpose/category |
| `src/server/modules/learner-profile-goals/application/consent/get-consent-history.ts` | Retrieve owner-scoped consent history |
| `src/server/modules/learner-profile-goals/ports/profile-repository.ts` | Profile persistence port |
| `src/server/modules/learner-profile-goals/ports/preferences-repository.ts` | Preferences persistence port |
| `src/server/modules/learner-profile-goals/ports/consent-repository.ts` | Consent persistence port |
| `src/server/modules/learner-profile-goals/ports/consent-purpose-reader.ts` | Require an active purpose/category before recording a grant |
| `src/server/modules/learner-profile-goals/ports/reference-data-reader.ts` | Read canonical curriculum references without collection access |
| `src/server/modules/learner-profile-goals/infrastructure/persistence/mongodb/profile-mongo-repository.ts` | Profile repository implementation |
| `src/server/modules/learner-profile-goals/infrastructure/persistence/mongodb/preferences-mongo-repository.ts` | Preferences persistence implementation |
| `src/server/modules/learner-profile-goals/infrastructure/persistence/mongodb/consent-mongo-repository.ts` | Append-only, sequence-aware consent persistence |
| `src/server/modules/learner-profile-goals/infrastructure/persistence/mongodb/consent-write-gate.ts` | Coordinate active consent appends with exclusive sequence migrations |
| `src/server/modules/learner-profile-goals/index.ts` | Export only public foundation operations and types |

The preferences collection is not mandatory; embedding may be selected when justified by access and lifecycle. Goal entities, repositories, operations and routes are deferred, not missing prerequisites for this narrowed Phase 5 milestone.

## 11.5 Contracts, server actions, routes and frontend files

- `src/shared/contracts/learner-profile-goals/profile-update.ts` and its matching runtime schema validate the actual profile-update boundary.
- `src/server/actions/learner-profile-goals/update-profile.ts` handles the profile UI mutation.
- `src/features/profile/components/profile-settings-screen.tsx` and `src/app/(learner)/learn/settings/page.tsx` provide the limited profile/settings experience, supported English-interface status and privacy/gating explanations.
- Do not expose optional-consent controls, goal forms, goal routes or a duplicate REST API in this foundation phase.

## 11.6 Tests

- `tests/unit/learner-profile-goals/profile.test.ts`
- `tests/unit/learner-profile-goals/preferences.test.ts`
- `tests/unit/learner-profile-goals/consent-record.test.ts`
- `tests/unit/learner-profile-goals/profile-update-schema.test.ts`
- `tests/unit/curriculum/reference-item.test.ts`
- `tests/module-integration/curriculum/reference-data-operations.test.ts`
- `tests/database-integration/phase5-foundations.test.ts`

These tests use only isolated database fixtures. They do not imply that production launch catalogs or optional processing purposes have been approved.

## 11.7 Exit criteria

- An authenticated internal user has one owner-scoped profile; supported profile fields can be updated without crossing owners.
- Preferences have a stable domain and persistence boundary; only currently supported choices are exposed.
- Canonical reference-data categories and repository operations exist; production catalogs remain empty until explicit approval.
- Consent decisions are append-only and ordered per user/purpose/category, with withdrawal represented as a new decision.
- No purpose is configured for optional processing, so no optional grant UI or production grant path is enabled.
- Phase-specific unit, module-integration and isolated database-integration tests pass.
- Goal creation/management and its remaining catalog decisions are explicitly deferred to a later reviewed phase; they are not represented as completed Phase 5 functionality.
- `ProfileMongoRepository.getOrCreate` must refuse profile access or creation until the exact unique `unique_profile_user` index exists. Before creating that index in a shared environment, resolve duplicate profile rows by `userId` and complete target verification and backup/recovery preflight. The migration gate must be active through backfill and unique-index creation; on failure, consent writes remain paused until the incomplete migration is reviewed and safely rerun.

# 12. Phase 6: Organizations and commercial foundation

**Handoff for review.** Use internal identity for memberships. Preserve tenant boundaries and independent grants. Verify capacity under contention. Assignment records alone cannot authorize Phase 8 enrollment.

## 12.1 Purpose

Implement the organization side of the shared platform foundation: organizations, memberships, invitations, roles, cohorts, cohort enrolments, assignments and entitlement resolution. Do not build the complete institutional course-authoring platform or payment checkout.

### Phase 6 approved decisions (2026-12-03)

- Organization roles are **Owner, Admin, Coordinator, Teacher, Evaluator, and Learner**. They are tenant-scoped, distinct from Platform Operations staff roles, and follow least privilege. Evaluator qualification and permissions remain bounded by unresolved SPEC-06; no evaluator may perform qualification-gated evaluation work until that policy is approved.
- Organization invitations expire after **7 days** and are single-use. Store only a digest of a cryptographically random token, bind acceptance to the invitee's verified email, and support revocation and resend. Resending invalidates the prior token and starts a new expiry window. Invitation links may be copied/shared out of band; email delivery is deferred while SPEC-20 is open.
- Capacity counts **accepted memberships only**; pending invitations do not reserve seats. Enforce a cap only when an approved policy explicitly defines one. The cap remains unset until SPEC-09 is resolved; do not invent a default capacity.
- Entitlement resolution is an independent grant union: access is allowed if either a current personal grant or a current organization grant independently permits the requested capability. Keep source/grant context for attribution and usage; never merge grant ownership or usage. Do not add a default free tier, prices, paid plans, or usage limits before SPEC-09 is resolved.
- Organization onboarding does not require verification in this phase. Do not represent organizations as verified or claim verification; SPEC-05 remains open. Paid workflows remain excluded regardless of these decisions.
- Member role changes remain gated in the institution UI until explicitly approved for implementation. Keep memberships read-only by role in that UI; do not add role-edit controls or grants from the UI.

## 12.2 Implementation order

1. Implement organization identity, profile and lifecycle.
2. Implement memberships keyed by internal user ID and organization ID.
3. Implement invitation lifecycle and secure acceptance.
4. Implement the six approved organization roles and permission evaluation.
5. Implement cohorts and separate cohort-membership relationships.
6. Implement course/examination assignment records that reference owned resources rather than copying them.
7. Implement commercial entitlement policies and grants.
8. Implement personal/institution entitlement resolution and overlap rules.
9. Implement capacity checks using organization membership data and concurrency protection.
10. Integrate assignment notifications using the email adapter (provider decision remains open).
11. Implement first institution routes/screens for setup and member management according to UX designs.

## 12.3 `organizations` files

Domain:

- `src/server/modules/organizations/domain/organization/organization.ts`
- `src/server/modules/organizations/domain/membership/membership.ts`
- `src/server/modules/organizations/domain/membership/organization-role.ts`
- `src/server/modules/organizations/domain/invitation/organization-invitation.ts`
- `src/server/modules/organizations/domain/cohort/cohort.ts`
- `src/server/modules/organizations/domain/cohort/cohort-membership.ts`
- `src/server/modules/organizations/domain/assignment/organization-assignment.ts`

Application:

- `src/server/modules/organizations/application/organizations/register-organization.ts`
- `src/server/modules/organizations/application/organizations/get-organization.ts`
- `src/server/modules/organizations/application/organizations/update-organization.ts`
- `src/server/modules/organizations/application/memberships/invite-member.ts`
- `src/server/modules/organizations/application/memberships/accept-invitation.ts`
- `src/server/modules/organizations/application/memberships/change-member-roles.ts`
- `src/server/modules/organizations/application/memberships/remove-member.ts`
- `src/server/modules/organizations/application/memberships/list-members.ts`
- `src/server/modules/organizations/application/cohorts/create-cohort.ts`
- `src/server/modules/organizations/application/cohorts/update-cohort.ts`
- `src/server/modules/organizations/application/cohorts/manage-cohort-membership.ts`
- `src/server/modules/organizations/application/assignments/create-assignment.ts`
- `src/server/modules/organizations/application/assignments/update-assignment.ts`
- `src/server/modules/organizations/application/assignments/list-assignments.ts`

Ports:

- `src/server/modules/organizations/ports/organization-repository.ts`
- `src/server/modules/organizations/ports/membership-repository.ts`
- `src/server/modules/organizations/ports/invitation-repository.ts`
- `src/server/modules/organizations/ports/cohort-repository.ts`
- `src/server/modules/organizations/ports/cohort-membership-repository.ts`
- `src/server/modules/organizations/ports/assignment-repository.ts`
- `src/server/modules/organizations/ports/user-identity-reader.ts`
- `src/server/modules/organizations/ports/assignment-resource-reader.ts`
- `src/server/modules/organizations/ports/entitlement-checker.ts`

Infrastructure:

- `src/server/modules/organizations/infrastructure/persistence/mongodb/organization-mongo-repository.ts`
- `src/server/modules/organizations/infrastructure/persistence/mongodb/membership-mongo-repository.ts`
- `src/server/modules/organizations/infrastructure/persistence/mongodb/invitation-mongo-repository.ts`
- `src/server/modules/organizations/infrastructure/persistence/mongodb/cohort-mongo-repository.ts`
- `src/server/modules/organizations/infrastructure/persistence/mongodb/cohort-membership-mongo-repository.ts`
- `src/server/modules/organizations/infrastructure/persistence/mongodb/assignment-mongo-repository.ts`

## 12.4 `commercial` files

- `src/server/modules/commercial/domain/entitlement-policy/entitlement-policy.ts`
- `src/server/modules/commercial/domain/entitlement-grant/entitlement-grant.ts`
- `src/server/modules/commercial/domain/entitlement-usage/entitlement-usage.ts` (only when an R1 plan has a real usage limit)
- `src/server/modules/commercial/application/policies/get-entitlement-policy.ts`
- `src/server/modules/commercial/application/entitlements/grant-entitlement.ts`
- `src/server/modules/commercial/application/entitlements/revoke-entitlement.ts`
- `src/server/modules/commercial/application/access/evaluate-entitlement.ts`
- `src/server/modules/commercial/application/access/check-institution-capacity.ts`
- `src/server/modules/commercial/ports/entitlement-policy-repository.ts`
- `src/server/modules/commercial/ports/entitlement-grant-repository.ts`
- `src/server/modules/commercial/ports/capacity-usage-reader.ts`
- `src/server/modules/commercial/infrastructure/persistence/mongodb/entitlement-policy-mongo-repository.ts`
- `src/server/modules/commercial/infrastructure/persistence/mongodb/entitlement-grant-mongo-repository.ts`

Do not implement payment transactions, checkout, invoices, refunds or provider webhooks until payment provider and company billing decisions are approved.

## 12.5 Contracts, routes, actions and frontend files

Contracts:

- `src/shared/contracts/organizations/create-organization.ts`
- `src/shared/contracts/organizations/invite-member.ts`
- `src/shared/contracts/organizations/accept-invitation.ts`
- `src/shared/contracts/organizations/update-member-roles.ts`
- `src/shared/contracts/organizations/create-cohort.ts`
- `src/shared/contracts/organizations/create-assignment.ts`
- `src/shared/contracts/commercial/entitlement-decision.ts`
- Add corresponding runtime schemas only where input crosses an untrusted/client boundary.

Server Actions:

- `src/server/actions/organizations/create-organization.ts`
- `src/server/actions/organizations/invite-member.ts`
- `src/server/actions/organizations/manage-membership.ts`
- `src/server/actions/organizations/manage-cohort.ts`
- `src/server/actions/organizations/create-assignment.ts`

Frontend:

- `src/features/organizations/components/organization-form.tsx`
- `src/features/organizations/components/organization-switcher.tsx`
- `src/features/organizations/components/member-list.tsx`
- `src/features/organizations/components/member-invitation-form.tsx`
- `src/features/organizations/components/role-assignment-control.tsx`
- `src/features/organizations/components/cohort-list.tsx`
- `src/features/organizations/components/cohort-form.tsx`
- `src/features/organizations/components/assignment-form.tsx`
- `src/features/organizations/types/organization-view-model.ts` (if needed)
- `src/app/(institution)/institution/page.tsx`
- `src/app/(institution)/institution/organizations/new/page.tsx`
- `src/app/(institution)/institution/members/page.tsx`
- `src/app/(institution)/institution/cohorts/page.tsx`
- `src/app/(institution)/institution/assignments/page.tsx`

Add or adjust route files to match the Phase 0 design inventory. Avoid duplicate page implementations for mobile; the same website route must respond at mobile breakpoints.

## 12.6 Tests

- `tests/unit/organizations/membership-permissions.test.ts`
- `tests/unit/organizations/invitation-lifecycle.test.ts`
- `tests/unit/commercial/entitlement-resolution.test.ts`
- `tests/module-integration/organizations/invitation-and-membership.test.ts`
- `tests/module-integration/organizations/entitlement-capacity.test.ts`
- `tests/database-integration/organizations/organization-repositories.test.ts`
- `tests/database-integration/organizations/tenant-isolation.test.ts`
- `tests/e2e/institution/organization-members-and-cohorts.spec.ts`

## 12.7 Exit criteria

- One user can have several organization memberships without identity duplication.
- Organization roles are distinct from platform staff roles.
- All organization queries and writes enforce tenant context.
- Invitation acceptance is secure and idempotent.
- Cohort relationships support multiple cohorts per learner.
- Assignments reference resources and preserve their source/ownership.
- Personal and institution entitlements remain independent.
- Capacity checks cannot be bypassed through concurrent requests.
- No payment provider or pricing assumptions have been implemented.

---

# 13. Phase 7: Governance, curriculum and media

**Handoff for review.** Combine Phase 4 actor and audit boundaries with Phase 5 reference data. Verify exact publication, rights, retirement and immutable curriculum references before Phase 8 delivery. Track the private media producer separately.

## 13.1 Purpose

Implement the trusted educational-content foundation: ownership and licensing metadata, review and publication governance, controlled curriculum hierarchy, immutable published content references and the media lifecycle required by learning content.

## 13.2 Implementation order

1. Implement the common content registry and source/owner references.
2. Implement rights and permission records without inventing legal licence wording.
3. Implement content review records and content-type-specific review dimensions.
4. Implement approval/publication eligibility and publication state transitions.
5. Integrate exact type-specific version references; do not move payload/version ownership into governance.
6. Implement curriculum hierarchy and associations to published content versions.
7. Implement curriculum selection by language/profession/specialty/level using approved controlled references.
8. Implement secure upload metadata and object-storage adapter.
9. Implement temporary upload URL, validation, quarantine, processing and controlled delivery.
10. Add worker processing only for real media jobs. Queue/provider choice is subject to company approval.
11. Build platform editorial screens for the approved R1 content lifecycle.

## 13.3 `governance` files

Domain:

- `src/server/modules/governance/domain/content-record/content-record.ts`
- `src/server/modules/governance/domain/ownership-rights/content-rights.ts`
- `src/server/modules/governance/domain/review/content-review.ts`
- `src/server/modules/governance/domain/publication/publication-decision.ts`

Application:

- `src/server/modules/governance/application/content/register-content-record.ts`
- `src/server/modules/governance/application/content/get-content-governance.ts`
- `src/server/modules/governance/application/rights/record-content-permission.ts`
- `src/server/modules/governance/application/review/start-content-review.ts`
- `src/server/modules/governance/application/review/record-review-decision.ts`
- `src/server/modules/governance/application/publication/check-publication-eligibility.ts`
- `src/server/modules/governance/application/publication/publish-content-version.ts`
- `src/server/modules/governance/application/publication/unpublish-content.ts`
- `src/server/modules/governance/application/publication/retire-content.ts`

Ports/infrastructure:

- `src/server/modules/governance/ports/content-registry-repository.ts`
- `src/server/modules/governance/ports/content-review-repository.ts`
- `src/server/modules/governance/ports/content-version-reader.ts`
- `src/server/modules/governance/ports/content-access-policy.ts`
- `src/server/modules/governance/infrastructure/persistence/mongodb/content-registry-mongo-repository.ts`
- `src/server/modules/governance/infrastructure/persistence/mongodb/content-review-mongo-repository.ts`
- `src/server/modules/governance/infrastructure/persistence/mongodb/content-permission-mongo-repository.ts`

The `contentPermissions` persistence implementation is conditional on the approved rights-record lifecycle. Do not create duplicate rights fields in every content module.

## 13.4 `curriculum` files

- `src/server/modules/curriculum/domain/curriculum/curriculum.ts`
- `src/server/modules/curriculum/domain/curriculum/curriculum-node.ts`
- `src/server/modules/curriculum/domain/curriculum/published-content-reference.ts`
- `src/server/modules/curriculum/application/curriculum/create-curriculum.ts`
- `src/server/modules/curriculum/application/curriculum/get-curriculum.ts`
- `src/server/modules/curriculum/application/curriculum/update-curriculum-structure.ts`
- `src/server/modules/curriculum/application/curriculum/list-available-curricula.ts`
- `src/server/modules/curriculum/ports/curriculum-repository.ts`
- `src/server/modules/curriculum/ports/published-content-reader.ts`
- `src/server/modules/curriculum/infrastructure/persistence/mongodb/curriculum-mongo-repository.ts`
- `src/server/modules/curriculum/infrastructure/persistence/mongodb/curriculum-node-mongo-repository.ts` (only if nodes are separately persisted)

## 13.5 Media infrastructure and worker files

- `src/server/infrastructure/integrations/object-storage/object-storage-provider.ts`
- `src/server/infrastructure/integrations/object-storage/create-upload-url.ts`
- `src/server/infrastructure/integrations/object-storage/create-download-url.ts`
- `src/server/infrastructure/integrations/object-storage/index.ts`
- `src/server/infrastructure/persistence/mongodb/media-metadata-mongo-repository.ts` (only if a shared metadata capability is justified; ownership and access policy stay with the relevant domain)
- `src/worker/index.ts` (modify to become a real independently startable process when worker technology is approved)
- `src/worker/bootstrap.ts`
- `src/worker/jobs/media/process-upload.ts`
- `src/worker/handlers/media/process-upload-handler.ts`

The exact queue adapter/connection files depend on the approved queue technology. BullMQ + managed Redis is a candidate, not a confirmed decision. Do not create a fake queue implementation. Add quarantine and evidence-file access controls as separate policies; Trust & Safety evidence must not share ordinary public media delivery.

## 13.6 Frontend files

- `src/features/curriculum/components/curriculum-tree.tsx`
- `src/features/curriculum/components/curriculum-node-form.tsx`
- `src/features/content-governance/components/content-review-panel.tsx`
- `src/features/content-governance/components/publication-status.tsx`
- `src/features/content-governance/components/content-version-history.tsx`
- `src/server/actions/governance/submit-content-for-review.ts`
- `src/server/actions/governance/record-review-decision.ts`
- `src/server/actions/governance/publish-content.ts`
- `src/app/(admin)/admin/content/page.tsx`
- `src/app/(admin)/admin/curriculum/page.tsx`

Only include authoring/review screens present in the approved UX inventory. Institution-created full course authoring remains R2.

## 13.7 Tests

- `tests/unit/governance/content-rights.test.ts`
- `tests/unit/governance/publication-lifecycle.test.ts`
- `tests/unit/curriculum/curriculum-hierarchy.test.ts`
- `tests/module-integration/governance/publish-content-version.test.ts`
- `tests/module-integration/curriculum/published-content-reference.test.ts`
- `tests/database-integration/governance/content-governance-repositories.test.ts`
- `tests/database-integration/curriculum/curriculum-repositories.test.ts`
- `tests/e2e/platform-operations/platform-content-lifecycle.spec.ts`
- `tests/module-integration/media/secure-upload-lifecycle.test.ts`

## 13.8 Full capability criteria

These criteria describe the full Phase 7 capability set from the original roadmap. The product owner later approved closing Phase 7 at the bounded backend-foundation scope recorded in §13.9. Criteria not delivered in that bounded scope remain explicit follow-on Release 1 work; marking the bounded Phase 7 milestone complete does not mark these capabilities implemented.

- Platform-owned content follows draft/review/approval/publication lifecycle.
- Owner and permitted-use information are preserved without assuming legal wording.
- Published versions cannot be silently edited in place.
- Curriculum nodes reference the appropriate published content version.
- Historical curriculum use can be reconstructed.
- Content modules retain their own content payloads and versions.
- Media is private by default and follows authorized temporary upload, validation, quarantine and processing.
- Background media processing is durable/idempotent under the selected approved worker/queue setup.

## 13.9 Approved bounded implementation status (2026-12-10; completion clarified 2026-12-12)

**Status:** Phase 7 is complete for the approved backend-only foundation scope. This is a scope-bound completion decision, not a claim that every full capability criterion in §13.8 is implemented.

The product owner approved a backend-only foundation boundary for this phase:

- Record neutral ownership, source, permitted-use and permission-evidence metadata without inventing licence wording or implying legal approval.
- Implement generic review records and decisions without configuring reviewer staffing, content-type-specific review dimensions or service levels.
- Bind rights, reviews and publication decisions to exact content versions; keep content payload and version ownership in their owning modules.
- Implement versioned curriculum structures and draft/published/retired lifecycle. A revised curriculum creates a new draft version; available-curriculum queries return the latest published version.
- Require exact-version rights evidence, an approved governance review and published referenced content before curriculum publication.
- When the final active rights record for a published content version is revoked, atomically unpublish that version and record both the publication decision and audit events. If another active rights record remains for that exact version, it can remain published.
- Use separate `/admin/content` and `/admin/curriculum` routes when the protected editorial screens are approved.
- Add a provider-neutral object-storage port only.

The following full-capability work remains open and is not represented as delivered by Phase 7: LEG-01 legal approval before rights are relied on as a legal basis; SPEC-08 editorial staffing, review dimensions and service levels; SPEC-26 protected staff screens and server actions; approved storage and file-validation/quarantine/delivery policies; and APP-05, APP-06 and SPEC-25 worker, queue and durable-workflow deployment. These are carried forward as dependencies for later Release 1 work: Phase 8's published-content and authorized-media delivery, Phase 14A's staff permissions and editorial workspace, and Phase 15's release-readiness verification of private media, quarantine and durable jobs. Any required implementation and company/legal approvals must be completed before the dependent later-phase exit criteria or release claims; this Phase 7 status does not waive them. No Phase 7 migration has been run against a shared database.

The review submitter cannot decide that same review. Proposed editorial roles/dimensions and Vercel Blob, Vercel Daemons, Vercel Queues and Vercel Workflow SDK remain recommendations only; they do not resolve company/legal/security approvals. See `docs/open-decisions.md` for the pending recommendation details. Phase 7 is complete at its approved boundary; deferred capabilities remain open and must not be reported as implemented.

See [`docs/decisions/phase-7-foundation-boundaries.md`](docs/decisions/phase-7-foundation-boundaries.md) for the recorded implementation boundary and clarification.

---

# 14. Phase 8: Learning delivery and activities

**Handoff for review.** Combine Phase 6 grants and Phase 7 exact references. Verify attempt ownership, revision and enrollment context. See §14.7 before consuming completion downstream.

## 14.1 Purpose

Implement the actual learner experience of enrolling in an eligible learning programme, accessing published content, completing activities, preserving responses and resuming interrupted work.

## 14.2 Implementation order

1. Define learning enrolment and its relationship to the internal user, learning goal, curriculum/content version and optional organization assignment.
2. Implement enrolment creation/eligibility checks through organizations and commercial ports.
3. Implement published curriculum/content retrieval through public module operations.
4. Define the extensible activity representation and type-specific payloads for R1 activity types.
5. Implement activity attempt lifecycle and response persistence.
6. Implement save/resume/complete behaviour with idempotency and concurrency handling.
7. Implement course/lesson navigation and activity delivery.
8. Implement audio/video playback using authorized media delivery.
9. Implement healthcare communication practice scenarios that do not provide diagnosis or treatment decisions.
10. Connect activity completion to progress evidence in Phase 9; do not calculate proficiency inside learning.

### Phase 8 decisions confirmed 2026-12-17

- Use `/learn/courses`, `/learn/courses/[courseId]`, `/learn/courses/[courseId]/lessons/[lessonId]`, `/learn/practice`, and `/learn/practice/[activityId]`.
- Learning-goal association is optional. Enrolment is denied unless an existing personal or organization entitlement grant permits access; do not invent a free tier or pricing rule.
- Language skills are `reading`, `listening`, `writing`, and `speaking`; activities can target one or more skills. The approved activity types are `reading`, `listening`, `video`, `single_choice`, `multiple_choice`, `true_false`, `fill_in_the_blank`, `matching`, `ordering`, `short_answer`, `extended_response`, and `speaking_practice`. Do not add types without approval.
- Activity payloads are versioned and discriminated, with runtime validation and shared client/server contracts. Keep learner-facing content separate from answer keys and evaluation data. Deterministic activities may show per-item correctness and an optional explanation after response; compare accepted text answers using Unicode-normalized, case-insensitive matching with repeated whitespace collapsed, and show multi-part correctness per part. Do not add total scores, pass thresholds, subjective/AI grading, speech recognition or pronunciation scoring.
- Reading content uses safe structured blocks for headings, paragraphs, lists and quotations. Media references use opaque IDs plus immutable versions; never send storage URLs or credentials to the client.
- Governance publication version IDs are opaque and distinct from numeric learning-activity schema versions. Persist an immutable mapping between them, resolve and revalidate it server-side for delivery and every attempt operation, and persist the exact published ID on attempts. Never substitute a latest version when an exact mapping is missing; retain historical mappings and attempts, and deny a historical version only when that exact version is unpublished or otherwise unauthorized.
- Keep media delivery provider-neutral. Actual audio/video delivery remains gated on the required storage-provider, security and delivery-policy approvals. No AI feedback is included in Phase 8.
- Do not seed unapproved launch catalog or learning content. Use fixtures only in tests until approved published content is available.
- Enrollment is idempotent by learner, immutable curriculum version, and personal/institutional context (organization and independently tracked assignment where applicable). Return the existing active enrollment only after revalidating authorization; enforce uniqueness atomically. Preserve completed/withdrawn history, create a new enrollment after withdrawal, and do not reactivate, reset, or retake completed enrollments.
- Lifecycle states are `active`, `completed`, and `withdrawn`. Permit learner withdrawal for personal enrollment and only explicitly permitted optional institutional enrollment; deny institutional withdrawal when policy is undefined and disallow withdrawal from mandatory assignments. Authorization loss restricts access without deleting progress or changing lifecycle.
- Personal enrollment requires applicable personal entitlement and no organization context. Institutional enrollment requires the matching organization entitlement and active membership. Institutional self-directed enrollment additionally requires explicit policy permission; assignment enrollment requires a matching active assignment, active membership, correct tenant/resource/version, learner targeting, availability, and eligibility. Derive context from trusted records; never substitute personal and institutional grants. Fail closed if policy cannot be established.
- Completion must be determined server-side from approved curriculum completion criteria. Current organization assignment records lack institutional self-directed, availability-window, and mandatory-withdrawal policies, and no completion-criteria evaluator exists; do not infer these policies or enable the affected paths until resolved.
- The learner routes and Server Actions use a composed authorized exact-version content reader, current personal entitlement checks, and active personal-enrollment checks for course activities. Missing exact publication mappings fail closed. Supplied learning goals remain unavailable unless the owning goal reader can verify them. Institutional routes/actions remain blocked where policy is absent. Phase 8 migrations are test-verified only and must not be run against shared databases without target verification and operational approval.

## 14.3 `learning` files

Domain:

- `src/server/modules/learning/domain/enrolment/learning-enrolment.ts`
- `src/server/modules/learning/domain/activity/learning-activity.ts`
- `src/server/modules/learning/domain/activity/activity-content.ts`
- `src/server/modules/learning/domain/activity/activity-attempt.ts`
- `src/server/modules/learning/domain/activity/activity-response.ts`

The activity payload should be type-specific/discriminated. Do not create one huge generic object with irrelevant optional fields for every activity.

Application:

- `src/server/modules/learning/application/enrolment/enrol-in-learning-resource.ts`
- `src/server/modules/learning/application/delivery/get-learning-content.ts`
- `src/server/modules/learning/application/activity/start-activity-attempt.ts`
- `src/server/modules/learning/application/activity/save-activity-response.ts`
- `src/server/modules/learning/application/activity/resume-activity-attempt.ts`
- `src/server/modules/learning/application/activity/complete-activity-attempt.ts`
- `src/server/modules/learning/application/activity/get-learning-history.ts`

Ports:

- `src/server/modules/learning/ports/learning-repository.ts`
- `src/server/modules/learning/ports/activity-attempt-repository.ts`
- `src/server/modules/learning/ports/curriculum-reader.ts`
- `src/server/modules/learning/ports/learning-goal-reader.ts`
- `src/server/modules/learning/ports/assignment-reader.ts`
- `src/server/modules/learning/ports/entitlement-checker.ts`

Infrastructure:

- `src/server/modules/learning/infrastructure/persistence/mongodb/learning-enrolment-mongo-repository.ts`
- `src/server/modules/learning/infrastructure/persistence/mongodb/activity-attempt-mongo-repository.ts`

Add a separate response collection only if response size, concurrency or lifecycle requires it. Keep bounded activity response state within the attempt where appropriate.

## 14.4 Contracts, actions and frontend files

Contracts:

- `src/shared/contracts/learning/start-activity-attempt.ts`
- `src/shared/contracts/learning/save-activity-response.ts`
- `src/shared/contracts/learning/complete-activity-attempt.ts`
- `src/shared/contracts/learning/activity-delivery.ts`

Server Actions:

- `src/server/actions/learning/start-activity.ts`
- `src/server/actions/learning/save-activity-response.ts`
- `src/server/actions/learning/complete-activity.ts`

Frontend:

- `src/features/learning/components/course-overview.tsx`
- `src/features/learning/components/lesson-viewer.tsx`
- `src/features/learning/components/activity-renderer.tsx`
- `src/features/learning/components/activity-navigation.tsx`
- `src/features/learning/components/activity-progress.tsx`
- `src/features/learning/components/media-player.tsx`
- `src/features/learning/components/practice-scenario.tsx`
- `src/app/(learner)/learn/courses/page.tsx`
- `src/app/(learner)/learn/courses/[courseId]/page.tsx`
- `src/app/(learner)/learn/courses/[courseId]/lessons/[lessonId]/page.tsx`
- `src/app/(learner)/learn/practice/page.tsx`
- `src/app/(learner)/learn/practice/[activityId]/page.tsx`

These Phase 8 routes were confirmed on 2026-12-17 and are recorded in `docs/decisions/phase-8-learning-delivery.md`. Other route names remain subject to the Phase 0 UX inventory review.

## 14.5 Tests

- `tests/unit/learning/activity-content.test.ts`
- `tests/unit/learning/activity-attempt.test.ts`
- `tests/module-integration/learning/published-content-delivery.test.ts`
- `tests/module-integration/learning/activity-save-resume.test.ts`
- `tests/database-integration/learning/learning-repositories.test.ts`
- `tests/e2e/learner/lesson-activity-completion.spec.ts`
- `tests/e2e/learner/resume-interrupted-activity.spec.ts`

## 14.6 Exit criteria

- Learner can access only published, authorized content.
- Activity types support the R1 list without hardcoding the entire engine to one type.
- Activity responses persist and can be resumed after interruption.
- Repeated saves/completion requests do not create duplicate completion outcomes.
- Learning goal and organization contexts are preserved.
- Healthcare practice scenarios remain communication-only, not clinical decision tools.
- No AI dependency exists in the learning workflow.
- Do not claim audio/video delivery is complete until the required provider, security and delivery-policy approvals are obtained and authorized playback is verified.

### Phase 8 implementation checkpoint — 2026-12-18

**Status: Complete at the owner-directed currently enabled personal-learning boundary; open gates and unsatisfied full-scope criteria remain explicit.**

- Shared versioned activity-content, response, delivery, enrollment, start, save, completion and learner-view contracts. Protected answer-key/evaluation schemas remain server-side; learner delivery projects only safe content and attempt fields.
- Domain models for the approved activity taxonomy, deterministic per-part feedback, attempt save/resume/completion, and enrollment identity/history. No curriculum completion operation is exposed until an approved server-side completion evaluator exists.
- Learner course and practice routes, responsive screens, profile navigation, and enrollment/withdrawal/start/save/complete Server Actions are connected to the composed learning-delivery runtime. Course activities require active personal enrollment; practice and course content are checked against exact published versions and current personal entitlement.
- Governance opaque publication IDs map immutably to numeric activity versions. Exact mapping IDs are stored on attempts; start, save, resume and completion reauthorize the same version. Missing, conflicting or unpublished exact mappings fail closed. Historical mappings and attempts are retained.
- Personal enrollment checks the exact published curriculum version and applicable current personal `learn` grant before returning or creating enrollment. A supplied goal is checked through its owning-module reader; it fails closed if it cannot be verified. Institutional enrollment and withdrawal fail closed while policy sources are missing.
- MongoDB enrollment and activity-attempt repositories persist bounded responses, use compare-and-set revisions, enforce active enrollment uniqueness by learner/curriculum version/context, and enforce attempt-start idempotency. Learning repository integration tests cover exact mapping, conflicts, concurrency and historical retention.
- Phase 8 migration definitions and guarded `db:migrate:phase8` command are present. No shared or production database migration has been run.
- Review follow-up fixes exact-mapping failure handling, active enrolled-version discovery, response size and identifier validation, unsaved-response completion protection, catalog pagination, publication revocation ordering, and enrollment/completion race handling. Focused unit tests and TypeScript checks pass; final full-suite verification is recorded in the phase completion table.
- Final verification on 2026-12-18 after the review follow-up: `pnpm typecheck`, `pnpm lint`, `pnpm test` (55 files/173 tests), `pnpm test:database` (12 files/45 tests), and `pnpm build` passed. `pnpm test:e2e` remains skipped at the user's direction; authenticated browser acceptance remains unverified.

The original §14.6 exit criteria are unchanged. By the owner's completion decision recorded 2026-12-18, the Phase 8 milestone is closed at the currently enabled personal-learning boundary; this does not assert that every original exit criterion is satisfied. Outstanding work is classified below so implementation gaps, approvals, later-phase ownership, and verification are not conflated. This boundary decision neither assigns currently unowned work to a later phase nor waives any approval or release gate.

#### Open gates and full-scope criteria not satisfied by this completion boundary

| Area | Remaining work / decision | Dependency and acceptance evidence |
|---|---|---|
| Learning goals | Goal-free personal enrollment works. Implement the owning learner-goal persistence/read operation and connect it before accepting a supplied goal; never trust a client-supplied goal as proof of ownership. | Phase 5 explicitly deferred goals and SPEC-01–SPEC-04 pending a later reviewed scope. Verify ownership and independent goal context through the owning module before marking goal association satisfied. |
| Institutional self-directed enrollment/withdrawal | Implement only after an explicit policy defines eligibility, entitlement, active membership, and permitted withdrawal. Current flows fail closed. | Phase 6 provides organization/commercial foundations but does not establish these policies. Product/organization policy must resolve them; do not infer permission. |
| Assignment enrollment/withdrawal | Implement trusted assignment matching, learner targeting, tenant/resource/version validation, availability, eligibility, and mandatory-versus-optional withdrawal enforcement. | Assignment workflows are owned by Phase 13. Phase 13 must expose trusted policy/data; preserve the Phase 8 fail-closed behavior until integration and tests prove the full context is enforced. |
| Curriculum completion | Define approved curriculum completion criteria and implement a server-side evaluator; do not let callers assert completion or infer it from one activity attempt. | No evaluator or approved criteria exist, and no later phase is currently assigned this Phase 8 criterion. Product/academic decision and implementation are still required within the approved scope. |
| Approved launch catalog and healthcare communication scenarios | Obtain approved content and scenarios; keep routes empty where no approved published content exists. Do not use test fixtures, free-access claims, or unapproved clinical dialogue as launch content. Scenarios must remain communication-only. | Requires content-owner/academic approval and the Phase 7 governance publication/rights path described below. No approval or launch content is claimed. |

#### External/company approvals and Phase 7 dependencies

Phase 7 is complete only at its bounded backend-foundation scope (§13.9). That foundation supplies generic rights/review records, exact-version publication decisions, curriculum references, and a provider-neutral object-storage port; it does **not** make the following full media/content capabilities operational:

| Gate | Required approval or Phase 7 capability | Phase 8 dependency and exit evidence |
|---|---|---|
| Content rights and publication | LEG-01 written legal/company approval before rights metadata is relied on as a legal basis; approved rights evidence and publication decisions for each exact content version. SPEC-08 editorial staffing/review dimensions and SPEC-26 protected editorial access remain open. | Only approved exact-version curriculum/activity content may be delivered. Verify its rights, review and publication history; do not infer licensing from stored metadata. Editorial screens and policies remain owned by Phase 14A. |
| Media storage and delivery | Company/security approval of a storage provider and policies for permitted media types/limits, temporary upload/delivery, validation, quarantine, processing, retention and authorized playback. No provider or policy is selected by this checkpoint. | Implement Phase 7's deferred private media lifecycle and an authorized exact-version playback integration before claiming audio/video delivery. Keep media references opaque and do not expose storage URLs meanwhile. |
| Durable media processing | APP-05 worker-hosting approval, APP-06 queue/provider approval, and SPEC-25 workflow-engine decision where durable processing requires it. These are not resolved by the provider-neutral port. | Implement only the approved worker/queue/workflow path; then verify idempotent processing and failure/recovery behavior. No worker, queue or shared migration is claimed here. |
| Release verification | Phase 15 verification of private delivery, quarantine controls and durable jobs after approved implementation exists. | Preserve as a Phase 15 dependency. Phase 8 must still verify authorized playback for its own media-delivery exit criterion; Phase 15 does not waive that requirement. |

#### Later-phase ownership (not silently deferred or treated as complete)

- Phase 9 owns activity-completion evidence intake, competencies, proficiency and learning paths. Phase 8 does not emit progress evidence or calculate proficiency.
- Phase 13 owns assignment enrollment workflows and institutional reporting; the Phase 8 assignment path remains unavailable until its trusted policies are implemented and integrated.
- Phase 14A owns the staff permission matrix and editorial workspace; SPEC-26 remains a prerequisite for protected editorial screens/actions.
- Phase 15 owns release-hardening verification of private media, quarantine and durable jobs, after Phase 7 full-capability implementation and required approvals.

#### Verification and operational acceptance still required

- The scope-listed E2E cases for lesson completion and interrupted-activity resume (§14.5) remain unverified. `pnpm test:e2e` was attempted but could not launch Chromium in this environment; the user requested skipping Playwright for now. The uploaded suite does not contain either planned learner spec. Implement both before running authenticated browser acceptance. Installing a browser alone cannot verify these journeys.
- The passing unit, database, typecheck, lint and build commands verify the current implementation; they do not prove authenticated browser completion/resume behavior or satisfy the outstanding policy/content/media criteria.
- Phase 8 migrations have only been exercised by isolated database tests. No shared/production migration has been run. Verify the exact target, preflight data, and obtain operational approval before any shared migration or release.

These remain outstanding acceptance criteria, not approvals or implicit waivers. Phase 8's bounded milestone is complete by the owner's decision, but the original full-scope criteria remain open until their required implementation, approvals and verification are recorded. Work without an existing later-phase owner remains unassigned pending a future scope decision.

#### Phase 9 prerequisite assessment — resolved at bounded scope

The product owner approved the bounded Phase 9 scope recorded in [`docs/decisions/phase-9-learning-progress.md`](docs/decisions/phase-9-learning-progress.md). This approval follows Phase 8's owner-directed milestone and covers generic goals, exact-source factual evidence and deterministic prerequisite-aware paths only. It does not imply that Phase 8's independent media, curriculum-completion, content, institutional or browser-acceptance gates are closed.

The implementation consumes exact Phase 8 activity and attempt contracts. Learning owns the replayable source reader, and progress owns idempotent evidence intake; goal attribution is explicit through owner-scoped associations. Academic definitions, mappings and proficiency interpretation remain bounded by the recorded decisions: no production seeds, inferred thresholds or CEFR claims. Evaluation/placement evidence remains Phase 11-owned. See §15.8 for the implementation and remaining acceptance gates.

## 14.7 Phase 8 to 9 contract review

The review was completed in the bounded Phase 9 decision record. The following decisions preserve the December 18 Phase 8 milestone and govern the current implementation.

1. **Source identity.** Learning owns the persisted completed attempt. Preserve learner, attempt ID, opaque publication ID, numeric activity revision, activity type, completion time and applicable enrollment/assignment references. Resolve the exact historical mapping, never the latest mapping. A retry may return the same completed attempt.
2. **Eligibility decision.** Reading can contribute participation only. Deterministic supported activities may contribute server-evaluated per-part outcomes. Listening/video/speaking-practice evidence remains excluded until verified media/participation exists. A completion alone proves neither proficiency nor curriculum completion.
3. **Delivery decision.** Use a replayable learning-owned completion reader and bounded idempotent consumer with per-learner checkpoint leases. A source may map to multiple competencies; use logical source/target identity. Keep raw source payloads with learning. No queue choice is implied.
4. **Goal decision.** Generic learner-authored goals are independent of academic catalogs. Support create/list/edit/pause/resume/archive and explicit many-to-many links to owned enrollment/evidence records. Keep goal completion gated; a nullable enrollment goal field does not establish attribution.
5. **Historical and later sources.** Backfill only historically verifiable attempts. Preserve earned evidence through ordinary content retirement. Phase 11 adds evaluation/placement sources after its own approved contracts exist.
6. **Path decision.** Use deterministic, explainable recommendations from exact authorized learning, completion and explicit curriculum prerequisites. Do not infer prerequisites from hierarchy/order; return unavailable where dependencies cannot be verified.

# 15. Phase 9: Competencies, evidence and learning paths

**Handoff for review.** Read §14.7 first. Review competency identity independently. Require approved source eligibility and replay behavior before intake, and owned goals before goal-specific summaries or paths.

## 15.1 Purpose

Implement canonical competency definitions and the evidence/progress foundation. Build explainable rule-based learning paths from a goal, curriculum prerequisites and available evidence. This phase extends the progress module first introduced through reference-data ownership decisions.

## 15.2 Implementation order

1. Define the competency hierarchy and stable identifiers owned by `progress-competencies`.
2. Connect curriculum and learning activity mappings to these canonical competency IDs.
3. Define eligible evidence types and evidence source references.
4. Implement idempotent evidence intake from completed learning activities.
5. Implement competency state representation: Not assessed, Developing, Demonstrated, Needs reassessment.
6. Implement skill-wise proficiency evidence and confidence as separate information.
7. Implement source-specific evidence intake from evaluation/placement later in Phase 11.
8. Implement goal-specific progress summaries without duplicating source records.
9. Implement rule-based learning-path generation inside the learning application layer.
10. Explain why each recommended next activity is suggested.
11. Keep exact thresholds/interpretation rules open until academically specified and validated; do not infer CEFR from quiz percentages.

## 15.3 `progress-competencies` files

Domain:

- `src/server/modules/progress-competencies/domain/competency/competency.ts`
- `src/server/modules/progress-competencies/domain/evidence/progress-evidence.ts`
- `src/server/modules/progress-competencies/domain/proficiency/proficiency-estimate.ts`
- `src/server/modules/progress-competencies/domain/progress/competency-progress.ts`
- `src/server/modules/progress-competencies/domain/progress/progress-summary.ts`

Application:

- `src/server/modules/progress-competencies/application/competencies/list-competencies.ts`
- `src/server/modules/progress-competencies/application/evidence/record-progress-evidence.ts`
- `src/server/modules/progress-competencies/application/evidence/list-progress-evidence.ts`
- `src/server/modules/progress-competencies/application/proficiency/get-skill-proficiency.ts`
- `src/server/modules/progress-competencies/application/progress/get-goal-progress.ts`
- `src/server/modules/progress-competencies/application/progress/update-competency-state.ts` (only when transition rules are specified and evidence-backed)

Ports:

- `src/server/modules/progress-competencies/ports/competency-repository.ts`
- `src/server/modules/progress-competencies/ports/evidence-repository.ts`
- `src/server/modules/progress-competencies/ports/progress-repository.ts`
- `src/server/modules/progress-competencies/ports/evidence-source-reader.ts`

Infrastructure:

- `src/server/modules/progress-competencies/infrastructure/persistence/mongodb/competency-mongo-repository.ts`
- `src/server/modules/progress-competencies/infrastructure/persistence/mongodb/evidence-mongo-repository.ts`
- `src/server/modules/progress-competencies/infrastructure/persistence/mongodb/competency-progress-mongo-repository.ts`
- `src/server/modules/progress-competencies/infrastructure/persistence/mongodb/progress-summary-mongo-repository.ts` (only if persisted summaries are needed for real access patterns; otherwise compute summary from authoritative records)

## 15.4 `learning` learning-path files

- `src/server/modules/learning/domain/learning-path/learning-path-recommendation.ts`
- `src/server/modules/learning/application/learning-path/generate-learning-path.ts`
- `src/server/modules/learning/application/learning-path/explain-learning-recommendation.ts`
- `src/server/modules/learning/ports/progress-evidence-reader.ts`
- `src/server/modules/learning/ports/competency-reader.ts`

Do not create a generic recommendation engine or a persisted `learningPaths` collection unless a real requirement demonstrates it is needed.

## 15.5 Frontend files

- `src/features/progress/components/goal-progress-overview.tsx`
- `src/features/progress/components/skill-progress-card.tsx`
- `src/features/progress/components/competency-progress-list.tsx`
- `src/features/progress/components/evidence-history.tsx`
- `src/features/learning-path/components/learning-path-view.tsx`
- `src/features/learning-path/components/recommendation-reason.tsx`
- `src/app/(learner)/learn/progress/page.tsx`
- `src/app/(learner)/learn/learning-path/page.tsx`

## 15.6 Tests

- `tests/unit/progress-competencies/competency-state.test.ts`
- `tests/unit/progress-competencies/proficiency-evidence.test.ts`
- `tests/module-integration/progress-competencies/learning-evidence-ingestion.test.ts`
- `tests/module-integration/learning/learning-path-generation.test.ts`
- `tests/module-integration/learning/path-candidates.test.ts`
- `tests/module-integration/learner-profile-goals/goal-association-retry.test.ts`
- `tests/database-integration/learning/activity-attempt-repository.test.ts`
- `tests/database-integration/progress-competencies/progress-repositories.test.ts`
- `tests/e2e/learner/progress-and-learning-path.spec.ts`

## 15.7 Exit criteria

- Competency definitions have one canonical owner.
- Activity completion can create traceable evidence exactly once.
- Evidence records refer to source records rather than copying entire source payloads.
- Competency states are supported without invented thresholds.
- Language skill proficiency is represented separately by skill; confidence remains distinct.
- Medical-knowledge evidence is kept separate from healthcare-language proficiency/communication competency.
- Multiple goals retain independent evidence, progress and path context.
- Every recommendation has an understandable reason and respects applicable prerequisites.

## 15.8 Bounded implementation record

**Full-review follow-up.** On `phase-9-implementation`, evidence publication and goal link writes now check ownership in MongoDB transactions. Paths retain exact historical completion, validate the entire prerequisite chain and disclose unavailable linked learning alongside verified suggestions. See the [Phase 9 record](docs/decisions/phase-9-learning-progress.md) for implementation details. The follow-up passed all checks recorded in §27.

**Status:** Complete at the approved boundary on 2026-12-20. See the verification results and remaining gates in [`docs/decisions/phase-9-learning-progress.md`](docs/decisions/phase-9-learning-progress.md). This is not a claim that every original Phase 9 exit criterion or independent Release 1 gate is satisfied.

- `learner-profile-goals` now owns generic learner goals, optimistic revisions, lifecycle operations, owner-scoped persistence and explicit many-to-many enrollment/evidence associations. Association revocation is retained as history. Goal completion is not exposed.
- `progress-competencies` owns versioned hierarchical competency definitions, exact-source evidence mappings, per-source processing state, factual evidence and replayable checkpoint persistence. No production competencies or mappings are seeded, and no public mapping-authoring action is provided.
- `learning` projects exact-version attempt records into a reduced evidence-source contract. It computes deterministic part outcomes from Learning-owned response/evaluation data; raw responses, answer keys and media payloads are not copied into evidence.
- The evidence consumer uses stable learner/source/competency/item identity, supports multiple mapping targets, bounded batches and retry/concurrency leases. Unverified or ineligible sources are excluded; absent exact mappings or competency definitions are surfaced as unresolved source checks. The user-triggered sync processes at most 50 source attempts per action and may be repeated.
- Curriculum nodes support explicit prerequisite IDs with validation for duplicate, missing, self and cyclic references. Learning-path generation considers active personal enrollments linked to an active goal, exact published curriculum/activity versions, completion state and those explicit prerequisites. It does not use sort order or hierarchy as a prerequisite, and every returned item has a reason.
- `/learn/goals` supports the generic goal lifecycle and explicit link/unlink of active personal enrollments and learner-owned evidence. `/learn/progress` shows factual evidence and processing states without score/proficiency claims. `/learn/learning-path` requires an owned active goal with linked learning and reports unavailable dependencies rather than inventing recommendations.
- The responsive learner shell follows the [design inventory](docs/design-inventory.md). Paired `goals`, `progress` and `learning-path` references now exist under `designs/figma-make/{desktop,mobile}/learner/`. Templates, goal completion metrics, proficiency charts and achievements remain outside this milestone.
- `pnpm db:migrate:phase9` composes prior required migrations with goal and progress indexes. The command was added but not run against any shared database; migration execution remains an operational action requiring its own target verification and authorization.

**Not implemented or still gated:** production academic definitions/mappings and their approval/permission workflow; evidence from listening, video, speaking, evaluation or placement sources; proficiency thresholds, estimates/confidence, evidence-backed state transitions or credentials; goal/curriculum completion criteria; institutional progress/reporting; media delivery, AI, and any unapproved catalog or launch content. SPEC-01–04, SPEC-07/08, SPEC-26, LEG-01 and the relevant content/media approvals retain their existing scope.

---

# 16. Phase 10: Question bank and examination engine

**Handoff for review.** Reuse publication, rights, grants and exact versions. Keep exam attempts and marking rules separate from learning feedback. Supply immutable exam and question references for Phase 11.

## 16.1 Purpose

Implement the generic, reusable assessment engine. Question definitions and versions are owned by `question-bank`; examination definitions, examination versions, attempts and responses are owned by `examinations`.

## 16.2 Implementation order

1. Implement question identity, question type and classification.
2. Implement personal, institution-owned and platform-owned question-bank ownership/access.
3. Implement type-specific question payloads and shared passage/audio/case stimulus relationships.
4. Implement draft/edit/retire lifecycle and immutable question versions once used.
5. Implement examination identity, source, ownership, domain, visibility, purpose, difficulty and framework classification.
6. Implement examination builder and settings.
7. Validate and pin exact question-version references into a new examination version.
8. Publish/activate eligible examination versions through governance where applicable.
9. Implement attempt start and access eligibility.
10. Implement question order/option order and persist the presentation order for each attempt.
11. Implement response saving, review-before-submit, confirmed submission, timing, attempt limits and interruption recovery.
12. Construct learner-safe question delivery models that never expose protected answer keys.
13. Preserve attempt/examination/question version relationships.

## 16.3 `question-bank` files

Domain:

- `src/server/modules/question-bank/domain/question/question.ts`
- `src/server/modules/question-bank/domain/question/question-content.ts`
- `src/server/modules/question-bank/domain/question/question-version.ts`
- `src/server/modules/question-bank/domain/question-bank/question-bank.ts`
- `src/server/modules/question-bank/domain/question-bank/question-bank-membership.ts` (only if membership has an independent lifecycle/queries)

Application:

- `src/server/modules/question-bank/application/questions/create-question.ts`
- `src/server/modules/question-bank/application/questions/update-question-draft.ts`
- `src/server/modules/question-bank/application/questions/create-question-version.ts`
- `src/server/modules/question-bank/application/questions/retire-question.ts`
- `src/server/modules/question-bank/application/questions/get-question-version.ts`
- `src/server/modules/question-bank/application/banks/create-question-bank.ts`
- `src/server/modules/question-bank/application/banks/list-accessible-question-banks.ts`
- `src/server/modules/question-bank/application/banks/add-question-to-bank.ts`

Ports:

- `src/server/modules/question-bank/ports/question-repository.ts`
- `src/server/modules/question-bank/ports/question-version-repository.ts`
- `src/server/modules/question-bank/ports/question-bank-repository.ts`
- `src/server/modules/question-bank/ports/question-access-policy.ts`

Infrastructure:

- `src/server/modules/question-bank/infrastructure/persistence/mongodb/question-mongo-repository.ts`
- `src/server/modules/question-bank/infrastructure/persistence/mongodb/question-version-mongo-repository.ts`
- `src/server/modules/question-bank/infrastructure/persistence/mongodb/question-bank-mongo-repository.ts`

## 16.4 `examinations` files

Domain:

- `src/server/modules/examinations/domain/examination/examination.ts`
- `src/server/modules/examinations/domain/examination-version/examination-version.ts`
- `src/server/modules/examinations/domain/attempt/examination-attempt.ts`
- `src/server/modules/examinations/domain/attempt/examination-response.ts`

Application:

- `src/server/modules/examinations/application/examinations/create-examination.ts`
- `src/server/modules/examinations/application/examinations/update-examination-draft.ts`
- `src/server/modules/examinations/application/examinations/create-examination-version.ts`
- `src/server/modules/examinations/application/examinations/publish-examination.ts`
- `src/server/modules/examinations/application/examinations/get-examination-delivery.ts`
- `src/server/modules/examinations/application/attempts/start-examination-attempt.ts`
- `src/server/modules/examinations/application/attempts/get-examination-attempt.ts`
- `src/server/modules/examinations/application/attempts/save-examination-response.ts`
- `src/server/modules/examinations/application/attempts/submit-examination-attempt.ts`
- `src/server/modules/examinations/application/attempts/list-examination-history.ts`

Ports:

- `src/server/modules/examinations/ports/examination-repository.ts`
- `src/server/modules/examinations/ports/examination-version-repository.ts`
- `src/server/modules/examinations/ports/attempt-repository.ts`
- `src/server/modules/examinations/ports/response-repository.ts` (only if response lifecycle/storage is separate)
- `src/server/modules/examinations/ports/question-version-reader.ts`
- `src/server/modules/examinations/ports/evaluation-service.ts`
- `src/server/modules/examinations/ports/examination-access-policy.ts`

Infrastructure:

- `src/server/modules/examinations/infrastructure/persistence/mongodb/examination-mongo-repository.ts`
- `src/server/modules/examinations/infrastructure/persistence/mongodb/examination-version-mongo-repository.ts`
- `src/server/modules/examinations/infrastructure/persistence/mongodb/attempt-mongo-repository.ts`
- `src/server/modules/examinations/infrastructure/persistence/mongodb/response-mongo-repository.ts` (conditional)

## 16.5 Contracts and frontend files

Contracts:

- `src/shared/contracts/question-bank/create-question.ts`
- `src/shared/contracts/question-bank/question-version-response.ts`
- `src/shared/contracts/examinations/create-examination.ts`
- `src/shared/contracts/examinations/start-examination-attempt.ts`
- `src/shared/contracts/examinations/save-examination-response.ts`
- `src/shared/contracts/examinations/examination-delivery.ts`
- `src/shared/contracts/examinations/submit-examination-attempt.ts`

Server Actions:

- `src/server/actions/question-bank/create-question.ts`
- `src/server/actions/question-bank/update-question.ts`
- `src/server/actions/examinations/create-examination.ts`
- `src/server/actions/examinations/start-attempt.ts`
- `src/server/actions/examinations/save-response.ts`
- `src/server/actions/examinations/submit-attempt.ts`

Frontend:

- `src/features/question-bank/components/question-editor.tsx`
- `src/features/question-bank/components/question-type-fields.tsx`
- `src/features/question-bank/components/question-bank-list.tsx`
- `src/features/examinations/components/examination-builder.tsx`
- `src/features/examinations/components/examination-settings-form.tsx`
- `src/features/examinations/components/examination-player.tsx`
- `src/features/examinations/components/examination-question.tsx`
- `src/features/examinations/components/examination-timer.tsx`
- `src/features/examinations/components/examination-review.tsx`
- `src/app/(admin)/admin/examinations/page.tsx`
- `src/app/(admin)/admin/question-banks/page.tsx`
- `src/app/(learner)/learn/assessments/page.tsx`
- `src/app/(learner)/learn/assessments/[examinationId]/page.tsx`

Institution examination creation and assignment UI is completed in Phase 13 after institution workflows are connected.

## 16.6 Tests

- `tests/unit/question-bank/question-versioning.test.ts`
- `tests/unit/question-bank/question-classification.test.ts`
- `tests/unit/examinations/examination-version.test.ts`
- `tests/unit/examinations/attempt-lifecycle.test.ts`
- `tests/module-integration/examinations/question-version-snapshot.test.ts`
- `tests/module-integration/examinations/answer-key-protection.test.ts`
- `tests/module-integration/examinations/attempt-save-resume.test.ts`
- `tests/database-integration/question-bank/question-repositories.test.ts`
- `tests/database-integration/examinations/examination-and-attempt-repositories.test.ts`
- `tests/api-contract/examinations/examination-contracts.test.ts`
- `tests/e2e/learner/examination-attempt-and-resume.spec.ts`
- `tests/e2e/platform-operations/examination-governance.spec.ts`

## 16.7 Exit criteria

- Reusable private personal/institution question banks and platform-owned banks work.
- All approved R1 question types are represented with suitable type-specific structures.
- Shared passage/audio/case material stays associated with its questions.
- Used question versions cannot be silently changed.
- One generic engine supports platform, personal-private and institution-private exams.
- Examination versions pin exact question versions and settings.
- Timed/untimed attempts, answer saving, review and confirmed submission work.
- Interruption does not lose saved answers or randomized question order.
- Unpublished answer keys are never exposed.
- Historical attempts remain tied to their original examination and question versions.

## 16.8 Approved milestone and implementation handoff

**Review follow-up (2026-12-21).** See `docs/decisions/phase-10-examinations.md` for autosave replay, ID-bound private key rendering, effective-time access checks and bounded worker retries. Migration `2026-12-21-examination-002` adds retry and idle-bucket TTL indexes. The owner approved 30 starts/resumes and 60 authoring writes per learner per rolling minute, independently. Sustained storage growth remains open under SPEC-09. Review verification passed 215 unit/module, 58 database, 10 serial browser and one isolated learner check. Repository lint flags the unrelated Greptile configuration. See the phase record for reruns and handoff.

On 21 December 2026 the owner approved the shared engine, personal authoring and eight learner routes, with the amended eligibility, deadline, key protection and evaluation-intent rules in [the Phase 10 record](docs/decisions/phase-10-examinations.md). That record maps the consolidated domain, persistence, action and UI files to §16.2–16.7. Administrative routes are reservations only. Institutional delivery, issuance, evaluation, media services and guaranteed unattended production scheduling remain gated. The approved local milestone was verified on 21 December 2026. See the Phase 10 record for test coverage and operational limits.

# 17. Phase 11: Evaluation and placement

**Handoff for review.** Consume Phase 10 submissions and approved evaluator permissions. Connect evaluated and placement sources back to Phase 9 with retry tests. Require owned goals and SPEC-07 before placement claims.

## 17.1 Purpose

Implement authoritative automatic and human evaluation, rubrics, result finalization and the placement journey by reusing the examination engine.

## 17.2 Implementation order

1. Implement rubric identity, criteria, scoring definitions and immutable rubric versions.
2. Implement automatic objective evaluation based on the marking definitions pinned to the attempted question/examination version.
3. Implement evaluation records with method, actor/system provenance and rubric version.
4. Implement explicit evaluator authorization using organization/platform policy capabilities.
5. Implement manual evaluation queue/assignment where needed, criterion marking and feedback.
6. Implement result aggregation and prevent finalization while required manual evaluation remains pending.
7. Preserve finalized result history and corrections.
8. Implement placement journey and its association with a learning goal.
9. Implement the two placement areas and references to generic examination attempts.
10. Implement skip and self-reported starting levels with explicit provenance.
11. Pass eligible evaluated placement evidence to progress; never create a duplicate proficiency source.
12. Keep the exact placement methodology, scoring and CEFR interpretation blocked until academic specifications are validated.

## 17.3 `evaluation` files

- `src/server/modules/evaluation/domain/rubric/rubric.ts`
- `src/server/modules/evaluation/domain/rubric/rubric-version.ts`
- `src/server/modules/evaluation/domain/evaluation/evaluation-record.ts`
- `src/server/modules/evaluation/domain/result/assessment-result.ts`
- `src/server/modules/evaluation/application/automatic/evaluate-objective-responses.ts`
- `src/server/modules/evaluation/application/manual/assign-manual-evaluation.ts`
- `src/server/modules/evaluation/application/manual/submit-manual-evaluation.ts`
- `src/server/modules/evaluation/application/results/finalize-assessment-result.ts`
- `src/server/modules/evaluation/application/results/get-assessment-result.ts`
- `src/server/modules/evaluation/ports/rubric-repository.ts`
- `src/server/modules/evaluation/ports/evaluation-repository.ts`
- `src/server/modules/evaluation/ports/result-repository.ts`
- `src/server/modules/evaluation/ports/submitted-response-reader.ts`
- `src/server/modules/evaluation/ports/evaluator-access-policy.ts`
- `src/server/modules/evaluation/infrastructure/persistence/mongodb/rubric-mongo-repository.ts`
- `src/server/modules/evaluation/infrastructure/persistence/mongodb/evaluation-mongo-repository.ts`
- `src/server/modules/evaluation/infrastructure/persistence/mongodb/result-mongo-repository.ts`

## 17.4 `placement-assessment` files

- `src/server/modules/placement-assessment/domain/placement/placement-assessment.ts`
- `src/server/modules/placement-assessment/domain/placement/placement-area.ts`
- `src/server/modules/placement-assessment/application/placement/initiate-placement.ts`
- `src/server/modules/placement-assessment/application/placement/skip-placement.ts`
- `src/server/modules/placement-assessment/application/placement/record-self-reported-levels.ts`
- `src/server/modules/placement-assessment/application/placement/associate-examination-attempt.ts`
- `src/server/modules/placement-assessment/application/placement/complete-placement.ts`
- `src/server/modules/placement-assessment/application/placement/get-placement-history.ts`
- `src/server/modules/placement-assessment/ports/placement-repository.ts`
- `src/server/modules/placement-assessment/ports/learning-goal-reader.ts`
- `src/server/modules/placement-assessment/ports/examination-service.ts`
- `src/server/modules/placement-assessment/ports/evaluation-result-reader.ts`
- `src/server/modules/placement-assessment/ports/progress-evidence-service.ts`
- `src/server/modules/placement-assessment/infrastructure/persistence/mongodb/placement-mongo-repository.ts`

## 17.5 Contracts and frontend files

- `src/shared/contracts/evaluation/manual-evaluation.ts`
- `src/shared/contracts/evaluation/assessment-result.ts`
- `src/shared/contracts/placement-assessment/placement-status.ts`
- `src/shared/contracts/placement-assessment/self-reported-levels.ts`
- `src/server/actions/evaluation/submit-manual-evaluation.ts`
- `src/server/actions/placement-assessment/start-placement.ts`
- `src/server/actions/placement-assessment/skip-placement.ts`
- `src/server/actions/placement-assessment/submit-self-reported-levels.ts`
- `src/features/evaluation/components/rubric-evaluation-form.tsx`
- `src/features/evaluation/components/evaluation-feedback.tsx`
- `src/features/placement-assessment/components/placement-introduction.tsx`
- `src/features/placement-assessment/components/placement-progress.tsx`
- `src/features/placement-assessment/components/self-reported-level-form.tsx`
- `src/features/placement-assessment/components/placement-results.tsx`
- `src/app/(learner)/learn/placement/page.tsx`
- `src/app/(learner)/learn/assessments/results/[attemptId]/page.tsx`
- `src/app/(institution)/institution/evaluations/page.tsx` (only if present in the approved institution design inventory)

## 17.6 Tests

- `tests/unit/evaluation/objective-marking.test.ts`
- `tests/unit/evaluation/rubric-version.test.ts`
- `tests/unit/evaluation/result-finalization.test.ts`
- `tests/module-integration/evaluation/mixed-automatic-manual-result.test.ts`
- `tests/module-integration/placement-assessment/placement-examination-flow.test.ts`
- `tests/module-integration/placement-assessment/skip-and-self-report.test.ts`
- `tests/database-integration/evaluation/evaluation-repositories.test.ts`
- `tests/database-integration/placement-assessment/placement-repository.test.ts`
- `tests/e2e/learner/placement-flow.spec.ts`
- `tests/e2e/evaluator/manual-evaluation.spec.ts`

## 17.7 Exit criteria

- Objective responses are evaluated against the exact marking definition used.
- Manual evaluators require explicit current permissions.
- Evaluation records identify automatic/human/AI-assisted provenance and rubric version as applicable.
- Mixed automatic/manual assessment is not finalized before required human marking completes.
- Result corrections preserve historical result information.
- Placement is optional and skippable.
- Self-reported levels are labelled as self-reported, not assessed.
- Placement retains skill-wise results and the two assessment areas separately.
- No official CEFR certification or external exam prediction is claimed.
- Placement uses the generic examination/evaluation capabilities.

### 17.8 Approved bounded Phase 11 implementation (2026-12-25)

The product owner approved the evaluation core only. The implementation and verification handoff are recorded in [`docs/decisions/phase-11-evaluation.md`](docs/decisions/phase-11-evaluation.md). Work is on `phase-11-implementation`; attempt history routes active attempts to their player, result totals are validated against item outcomes, and standalone result/audit writes share an automatic transaction. Review fixes pass focused and full tests, typecheck and build; Phase 11 closure remains in progress because repository-wide lint still fails on unrelated baseline diagnostics.

- Evaluate supported objective responses only against exact Phase 10 pinned question and examination versions. Use the authored answer keys literally: no case/whitespace normalization, partial credit, weights, thresholds, percentage scores, proficiency interpretation or placement claims.
- Use an immutable objective-rubric identity/version derived from the pinned examination version. Record automatic system provenance. Keep human and AI evaluation paths disabled; do not assign evaluator authority or add role grants.
- Keep pending results undisclosed until all required work is deterministically complete; release complete objective-only results as a separate state. Keep corrected revisions append-only and preserve prior releases. The learner detail route is `/learn/assessments/results/[attemptId]`.
- Placement is deferred entirely until SPEC-07 and owned-goal requirements are resolved. The institution evaluator screen and human evaluation policy remain blocked by SPEC-06 and SPEC-26. AI-assisted evaluation remains blocked by SPEC-15 and LEG-05. No evaluation-to-progress evidence handoff is added because the current Phase 9 contract only accepts learning-owned activity evidence.
- The Phase 11 MongoDB migration is code-only until a separate target/environment review and migration authorization. No shared or production migration is authorized or run by this approval.

The full Phase 11 work listed in §§17.2–17.7 is not implicitly approved or complete beyond these bullets. See [`docs/decisions/phase-11-evaluation.md`](docs/decisions/phase-11-evaluation.md) for the scoring boundary, data flow, permissions, routes, migration and verification record.

---

# 18. Phase 12: Credentials and complete learner journey

**Handoff for review.** Verify qualifying outcomes from the appropriate learning or assessment owner. Require SPEC-23 and applicable LEG-04 decisions before issuance. Test replay, revocation and learner history.

## 18.1 Purpose

Complete Release 1 VocaClin course-completion credential handling and close the connected individual learner journey from registration through learning, assessment, progress and results.

## 18.2 Implementation order

1. Implement the five-category credential taxonomy in a way that distinguishes authority and release availability.
2. Implement eligibility reading from learning/course completion.
3. Implement VocaClin course-completion issuance and duplicate-event protection.
4. Implement credential status/correction history and authorized administration.
5. Implement learner-supplied institution/external credential claims and supported verification information.
6. Ensure VocaClin cannot modify/revoke institution-issued or external credentials.
7. Connect course-completion status to the learner experience without treating it as proficiency.
8. Complete learner dashboard, recent activity, progress, result and credential views using authoritative module data.
9. Complete navigation and experience-switcher behaviour required by the selected initial navigation approach.

## 18.3 `credentials` files

- `src/server/modules/credentials/domain/credential/credential.ts`
- `src/server/modules/credentials/domain/credential/credential-category.ts`
- `src/server/modules/credentials/domain/credential/credential-status.ts`
- `src/server/modules/credentials/domain/credential-claim/credential-claim.ts`
- `src/server/modules/credentials/application/issuance/check-course-completion-eligibility.ts`
- `src/server/modules/credentials/application/issuance/issue-course-completion-credential.ts`
- `src/server/modules/credentials/application/claims/record-credential-claim.ts`
- `src/server/modules/credentials/application/claims/update-verification-status.ts`
- `src/server/modules/credentials/application/administration/correct-credential.ts`
- `src/server/modules/credentials/application/administration/change-credential-status.ts`
- `src/server/modules/credentials/application/administration/get-credential-history.ts`
- `src/server/modules/credentials/ports/credential-repository.ts`
- `src/server/modules/credentials/ports/credential-claim-repository.ts`
- `src/server/modules/credentials/ports/completion-eligibility-reader.ts`
- `src/server/modules/credentials/infrastructure/persistence/mongodb/credential-mongo-repository.ts`
- `src/server/modules/credentials/infrastructure/persistence/mongodb/credential-claim-mongo-repository.ts`

## 18.4 Frontend and server action files

- `src/server/actions/credentials/record-credential-claim.ts`
- `src/server/actions/credentials/issue-course-completion.ts` (only if an authorized UI workflow requires a Server Action; automated eligibility/issuance may be invoked by an application workflow)
- `src/features/credentials/components/credential-list.tsx`
- `src/features/credentials/components/credential-details.tsx`
- `src/features/credentials/components/credential-claim-form.tsx`
- `src/app/(learner)/learn/credentials/page.tsx`
- `src/app/(learner)/learn/page.tsx` (complete the learner dashboard using authoritative data from goals, learning, progress, evaluation and credentials)

Shell/navigation files may be modified to expose the approved routes. Do not create navigation links to R2/R3 functionality as though it were available.

## 18.5 Tests

- `tests/unit/credentials/credential-lifecycle.test.ts`
- `tests/unit/credentials/course-completion-eligibility.test.ts`
- `tests/module-integration/credentials/course-completion-issuance.test.ts`
- `tests/module-integration/credentials/external-credential-claim.test.ts`
- `tests/database-integration/credentials/credential-repositories.test.ts`
- `tests/e2e/learner/course-completion-credential.spec.ts`
- `tests/e2e/learner/complete-learning-journey.spec.ts`

## 18.6 Exit criteria

- Eligible course completion can produce a VocaClin course-completion record once.
- Course completion is never labelled as a proficiency level or official external qualification.
- Institution-issued and external credentials remain under their original issuers' authority.
- Credential status/correction history is preserved.
- Required administrative approvals are enforced for high-impact actions.
- Learner can complete the personal end-to-end journey and view meaningful progress/results.

### 18.7 Approved bounded Phase 12 implementation (2026-12-26; complete at the approved bounded scope)

The product owner approved a bounded Phase 12 implementation recorded in [`docs/decisions/phase-12-credentials.md`](docs/decisions/phase-12-credentials.md). Work is on `phase-12-implementation` (PR #17). On the product owner's direction, Phase 12 is recorded as **complete at this approved bounded scope**; this is a scope-bound completion decision and not a claim that all §18.2–18.6 work is delivered.

Verification after the review follow-up: `pnpm typecheck`, `pnpm test` (70 files / 264 tests), `pnpm test:database` (17 files / 65 tests against isolated test databases), `pnpm build` and `pnpm exec biome check src tests` pass. Repository-wide `pnpm lint` still fails only on pre-existing baseline diagnostics outside `src`/`tests` (`designs/preview/**` and `.greptile/config.json`); that baseline is recorded, not waived, and was neither introduced nor resolved by Phase 12. Authenticated browser verification could not be completed because no Clerk learner session was available; unauthenticated route redirects and the production route build were verified, and signed-in screen rendering/form submission remains an explicit outstanding verification item. The Phase 12 migrations are code-only and were not run against any shared or production database.

Valid automated-review findings were fixed before closure: per-learner self-reported claim cap (50) with bounded listing, draft-preserving claim form with per-field errors and issuer reset on Clear, transactional credential/history writes with issued-event repair, repeat-safe completion reconciliation for active enrolments, completed-course redirect with completion notice instead of a missing-lesson 404, distinct dashboard row keys via attempt ID, and a scoped `(dashboard)` route group for the dashboard loading/error boundaries. Details are in the decision record.

- **SPEC-23 (bounded):** VocaClin issues a course-completion record only, one per completed personal enrolment of an exact published curriculum version. It records course completion only and is never proficiency, a CEFR level or an official/external qualification. R3 proficiency credentials remain unissuable.
- **R10 (bounded):** an active personal enrolment completes when completed attempts, matched on exact activity and published version, cover every required activity of the enrolment's exact curriculum version. Ordering is not required; withdrawn/institutional enrolments are ineligible; no transition occurs when the exact version/content is no longer published; a recorded completion survives later retirement.
- **LEG-04 (bounded):** neutral display-only wording is used for completion records. No PDF, print, download, QR, share link or public verification is added. Jurisdiction obligations and public market claims remain open.
- **External credentials:** institution and external credentials are learner-owned, self-reported claims only, always marked unverified, never issued or changed by VocaClin, with no document uploads and no verification change path in R1.
- **Administration:** status/correction use cases require authorization gates whose production binding denies all actors. The external-credential protection and append-only history are enforced by the domain and repositories. No role grants, staff UI or admin route are added; SPEC-26 remains open.
- **Learner journey:** `/learn` dashboard (goals, recorded activity, 7-day UTC counts, recent exact-version activity, credentials summary, continue-learning or empty hero) and `/learn/credentials` overview, owner-scoped detail/history and self-reported claims views are added with Dashboard and Credentials navigation in the existing learner shell.

The Phase 12 closure is bounded to these bullets. The full Phase 12 work listed in §§18.2–18.6 is not implicitly approved or complete beyond them. R3 proficiency credentials, public verification, share/download artifacts, claim verification/documents, SPEC-26 staff permissions and admin screens, institution-issued credentials, placement (SPEC-07) and assessment/placement claims (SPEC-24) remain gated.

---

# 19. Phase 13: Institutional workflows and reporting

**Handoff for review.** Integrate Phase 6 tenant membership and assignments with Phase 8 delivery. Recheck Phase 9–12 read access for institutional reporting. Test wrong tenant, revoked access and mandatory withdrawal denial.

## 19.1 Purpose

Complete the institutional experience over the shared learning and assessment engines, enforce strict tenant isolation, and deliver basic learner/cohort reporting plus the required report foundations.

## 19.2 Implementation order

1. Connect organization assignments to platform curriculum/course resources.
2. Connect assignments to private platform/institution examinations.
3. Implement learner enrolment from an authorized organization assignment.
4. Enforce assignment deadlines, availability and attempt limits through the owning modules.
5. Implement teacher/evaluator permission boundaries.
6. Implement institution learner and cohort views using organization-owned records.
7. Implement reporting read capabilities from source modules; do not directly query their collections.
8. Implement learner report and institution report definitions/metrics.
9. Implement staff analytics source interfaces required by Platform Operations, while the staff UI is completed in Phase 14A.
10. Implement aggregated exports only where the R1 reporting requirement needs them, with separate authorization and audit.
11. Verify personal and institutional access never merge merely because one person belongs to an institution.

## 19.3 `reporting` files

- `src/server/modules/reporting/domain/report-definition/report-definition.ts`
- `src/server/modules/reporting/domain/report-definition/metric-definition.ts`
- `src/server/modules/reporting/domain/report-access/report-access-classification.ts`
- `src/server/modules/reporting/application/learner-reports/get-learner-progress-report.ts`
- `src/server/modules/reporting/application/institution-reports/get-institution-learner-report.ts`
- `src/server/modules/reporting/application/institution-reports/get-cohort-report.ts`
- `src/server/modules/reporting/application/staff-analytics/get-platform-metrics.ts`
- `src/server/modules/reporting/application/report-export/export-aggregated-report.ts`
- `src/server/modules/reporting/ports/learner-report-source.ts`
- `src/server/modules/reporting/ports/institution-report-source.ts`
- `src/server/modules/reporting/ports/platform-metrics-source.ts`
- `src/server/modules/reporting/index.ts`

No reporting MongoDB collection is required by default. Persist generated report configuration/artifacts only if an R1 workflow needs them. Metric definitions should be version-controlled and domain-owner reviewed; do not create a database-driven report/metric editor in R1.

## 19.4 Frontend files

- `src/features/organizations/components/assignment-list.tsx`
- `src/features/organizations/components/assignment-details.tsx`
- `src/features/organizations/components/cohort-overview.tsx`
- `src/features/reporting/components/learner-progress-report.tsx`
- `src/features/reporting/components/cohort-report.tsx`
- `src/features/reporting/components/report-filters.tsx`
- `src/app/(institution)/institution/assignments/page.tsx`
- `src/app/(institution)/institution/assignments/new/page.tsx`
- `src/app/(institution)/institution/cohorts/[cohortId]/page.tsx`
- `src/app/(institution)/institution/reports/page.tsx`
- `src/app/(learner)/learn/results/page.tsx`

## 19.5 Tests

- `tests/module-integration/organizations/course-assignment-flow.test.ts`
- `tests/module-integration/organizations/examination-assignment-flow.test.ts`
- `tests/module-integration/reporting/institution-report-data-scope.test.ts`
- `tests/module-integration/reporting/goal-specific-learner-report.test.ts`
- `tests/module-integration/commercial/institution-capacity-concurrency.test.ts`
- `tests/e2e/institution/course-assignment-and-progress.spec.ts`
- `tests/e2e/institution/private-examination-assignment.spec.ts`
- `tests/e2e/institution/cohort-report.spec.ts`

## 19.6 Exit criteria

- Institution can invite/manage authorized members, roles and cohorts.
- Institution can assign platform learning programmes and private examinations.
- Assigned learners can complete the same shared learning/examination workflows as individuals.
- Institution reports show only permitted learners and data.
- One learner's membership in multiple institutions does not leak data across tenants.
- Personal learning remains private by default outside assigned/explicitly authorized scope.
- Basic learner, institution and staff report capabilities have centrally defined metrics and authorization.
- Viewing, downloading, exporting and external sharing are separate permissions.

## 19.7 Verification record and completion status (2026-12-27; review follow-up 2026-12-27)

Implemented on branch `phase-13-implementation`. Decisions are recorded in [`docs/decisions/phase-13-institutional-workflows.md`](docs/decisions/phase-13-institutional-workflows.md).

| Check | Result |
|---|---|
| `pnpm test` | Passed — 78 files / 323 tests (includes Phase 13 unit and module-integration suites) |
| `pnpm test:database` | Passed — 19 files / 73 tests against isolated test databases only |
| `pnpm typecheck` | Passed |
| `pnpm exec biome check src tests scripts` | Passed — 657 files, no findings |
| `pnpm build` | Passed |
| `pnpm test:e2e` | 4 request-based specs passed (reserved admin routes 404; unauthenticated report/authoring requests do not disclose or execute). 13 browser-launch specs did not run: Playwright's Chromium executable is not installed in this workspace. |
| agent-browser (unauthenticated) | `/institution/assignments?organizationId=org-1` redirects to `/sign-in?redirect_url=...`; `/sign-in` renders at 1280×800 and 375×812 with the email field visible; `/admin/examinations`, `/admin/question-banks` and `/admin/reports` return 404. |

**Outstanding verification items:**

- Authenticated browser checks of the new institution screens (assignments, member roles, cohort detail, question banks, examinations, reports) and learner `/learn/results` were not executed because no signed-in Clerk test session is available in this workspace. The authenticated E2E specs are written but cannot reach those states without either a session or the missing Playwright browser.
- `pnpm db:migrate:phase13` was **not** run against any database. Phase 13 migrations are code-only and remain behind the `PHASE13_MIGRATION_ENVIRONMENT` guard and separate authorization.
- Platform metrics have a backend source port only; production report authorization stays deny-by-default pending the Phase 14A staff policy (Q21).
- Export/download/share actions fail closed as designed; no export UI exists in Release 1.

**Review follow-up (2026-12-27).** Two Greptile findings were resolved before completion:

- Assignment draft edits (`/institution/assignments`) defaulted the resource picker to the first assignable option, so a title-only save could replace the draft's pinned resource. The picker now preselects the assignment's saved resource and keeps an unassignable saved resource visible as the selected "(currently assigned)" option; unit tests: `tests/unit/organizations/assignment-resource-options.test.ts`.
- The institution examination builder rendered interactive-looking controls before React hydrated while "Save draft" stayed disabled until hydration, so early interactions on a cold preview were silently dropped (TREX P1). The examination builder and institution question-bank editors now show a "Preparing the … editor…" status placeholder until hydrated, and the institution examination create/edit pages load question lists in parallel.

Checks rerun after the follow-up: `pnpm test` passed (79 files / 325 tests), `pnpm test:database` passed (19 files / 73 tests, isolated test databases only), `pnpm typecheck` passed, and `pnpm exec biome check src tests scripts` passed (659 files). A temporary unauthenticated probe route (removed before commit) confirmed that the server response contains only the pending placeholder and that, after hydration, "Add section" adds a section and "Save draft" is enabled. `pnpm build` and `pnpm test:e2e` were not rerun for the follow-up; the results in the table above remain the latest evidence for those checks, and authenticated browser verification remains outstanding as listed above.

**Phase 13 completion status:** Phase 13 is complete for the approved Q1–Q30 institutional-workflows boundary recorded in [`docs/decisions/phase-13-institutional-workflows.md`](docs/decisions/phase-13-institutional-workflows.md). Completion is bounded: it does not certify the outstanding authenticated browser verification, does not include a run of `pnpm db:migrate:phase13` against any database, and does not resolve the deferred gates in Q10/Q21 (SPEC-05, SPEC-06, SPEC-09, SPEC-20, SPEC-26, payments, Platform Operations staff analytics UI in Phase 14A, institution-issued credentials, AI/manual evaluation, placement, institution-created full courses and public contributor workflows).

# 20. Phase 14A: Platform Operations, Trust & Safety and remaining foundations

**Handoff for review.** Complete Phase 4 staff controls before protected operations. Connect Phase 7 editorial actions and Phase 8 version registration. Recheck downstream readers after publication changes and audit failures.

## 20.1 Purpose

Complete the internal staff operating experience and the Trust & Safety case lifecycle, using the identity, staff policy, approval, audit, domain modules and reporting foundations already implemented.

This is the largest operational phase. It does not create duplicate business-management modules; Platform Operations composes the workspaces from the owning modules.

## 20.2 Implementation order

1. Complete seven staff roles and the approved default permission matrix.
2. Complete staff invitations, activation/deactivation, offboarding, role combinations, grants, restrictions, expiry and access reviews.
3. Complete mandatory MFA, including enforcement of approved factor methods and Clerk factor/recovery configuration; enforce approved learner/staff inactivity and absolute session limits, meaningful-activity tracking, expiry warnings (after the lead time is decided), session visibility/revocation, sensitive reauthentication, audited recovery and security-event workflows.
4. Implement Approval Center: requester, eligible independent approvers, conflict/self-approval checks, expiry, decisions and authorized execution handoff.
5. Implement privileged learner-data request/scope/dual-approval/grant/expiry/termination workflow across categories A-F and separate access operations.
6. Implement emergency access, notifications, expiry and retrospective review.
7. Complete `audit-oversight`: seven categories, search/filter, review flags, read-only Auditor workspace, findings, corrective actions and independent verification; connect private Vercel Blob anchors with hash-chain linkage and signed checkpoints after owner decisions on key custody, checkpoint cadence, retention and verification/failure operations are recorded. Do not claim WORM or compliance-grade immutability.
8. Implement Trust & Safety report intake and report categorization; identified/anonymous handling as approved.
9. Implement case lifecycle, case assignments, evidence references, append-only case entries, internal/external communication boundaries and appeals.
10. Connect enforcement operations to owning modules; never change their records directly.
11. Implement operational workspace, assigned/shared queues, P0-P3 priorities, handoffs, notifications and recurring responsibilities.
12. Implement platform incidents, change/release records, readiness checks, deployment history and rollback/mitigation documentation.
13. Implement internal runbooks/procedures and essential platform configuration with required approvals.
14. Complete all eight Platform Operations workspaces and dashboard using reporting/domain interfaces.
15. Complete basic authorized global search across permitted staff records; no advanced search/bulk system.
16. Verify the Panel can operate the platform without manual database changes or unauthorized workarounds.

## 20.3 `platform-operations` files

Staff/permission governance files created initially in Phase 4 are extended, not duplicated.

Domain:

- `src/server/modules/platform-operations/domain/approval/approval-request.ts`
- `src/server/modules/platform-operations/domain/approval/approval-decision.ts`
- `src/server/modules/platform-operations/domain/privileged-access/privileged-access-request.ts`
- `src/server/modules/platform-operations/domain/privileged-access/privileged-access-grant.ts`
- `src/server/modules/platform-operations/domain/operations/operational-task.ts`
- `src/server/modules/platform-operations/domain/operations/platform-incident.ts`
- `src/server/modules/platform-operations/domain/operations/platform-change.ts`
- `src/server/modules/platform-operations/domain/operations/platform-release.ts`
- `src/server/modules/platform-operations/domain/operations/operational-procedure.ts`
- `src/server/modules/platform-operations/domain/configuration/platform-setting.ts`

Application:

- `src/server/modules/platform-operations/application/approvals/create-approval-request.ts`
- `src/server/modules/platform-operations/application/approvals/record-approval-decision.ts`
- `src/server/modules/platform-operations/application/approvals/execute-approved-action.ts`
- `src/server/modules/platform-operations/application/privileged-access/request-learner-data-access.ts`
- `src/server/modules/platform-operations/application/privileged-access/grant-approved-access.ts`
- `src/server/modules/platform-operations/application/privileged-access/expire-or-revoke-access.ts`
- `src/server/modules/platform-operations/application/workspace/get-staff-workspace.ts`
- `src/server/modules/platform-operations/application/operations/manage-operational-task.ts`
- `src/server/modules/platform-operations/application/operations/manage-incident.ts`
- `src/server/modules/platform-operations/application/operations/manage-change.ts`
- `src/server/modules/platform-operations/application/operations/manage-release.ts`
- `src/server/modules/platform-operations/application/operations/manage-operational-procedure.ts`
- `src/server/modules/platform-operations/application/configuration/update-platform-setting.ts`
- `src/server/modules/platform-operations/application/search/search-authorized-platform-records.ts`

Ports (add only those needed by actual use cases):

- `src/server/modules/platform-operations/ports/approval-repository.ts`
- `src/server/modules/platform-operations/ports/privileged-access-repository.ts`
- `src/server/modules/platform-operations/ports/operational-task-repository.ts`
- `src/server/modules/platform-operations/ports/incident-repository.ts`
- `src/server/modules/platform-operations/ports/change-repository.ts`
- `src/server/modules/platform-operations/ports/release-repository.ts`
- `src/server/modules/platform-operations/ports/procedure-repository.ts`
- `src/server/modules/platform-operations/ports/platform-setting-repository.ts`
- `src/server/modules/platform-operations/ports/approval-authority-reader.ts`
- `src/server/modules/platform-operations/ports/audit-recorder.ts`

Infrastructure:

- `src/server/modules/platform-operations/infrastructure/persistence/mongodb/approval-mongo-repository.ts`
- `src/server/modules/platform-operations/infrastructure/persistence/mongodb/privileged-access-mongo-repository.ts`
- `src/server/modules/platform-operations/infrastructure/persistence/mongodb/operational-task-mongo-repository.ts`
- `src/server/modules/platform-operations/infrastructure/persistence/mongodb/incident-mongo-repository.ts`
- `src/server/modules/platform-operations/infrastructure/persistence/mongodb/change-mongo-repository.ts`
- `src/server/modules/platform-operations/infrastructure/persistence/mongodb/release-mongo-repository.ts`
- `src/server/modules/platform-operations/infrastructure/persistence/mongodb/procedure-mongo-repository.ts`
- `src/server/modules/platform-operations/infrastructure/persistence/mongodb/platform-setting-mongo-repository.ts`

Do not create a second audit repository, generic workflow engine, full CI/CD platform, duplicate Trust & Safety case repository or duplicate business records.

## 20.4 `audit-oversight` remaining files

- `src/server/modules/audit-oversight/domain/audit-review/audit-review.ts`
- `src/server/modules/audit-oversight/domain/audit-finding/audit-finding.ts`
- `src/server/modules/audit-oversight/application/review/search-audit-records.ts`
- `src/server/modules/audit-oversight/application/review/get-triggered-audit-reviews.ts`
- `src/server/modules/audit-oversight/application/findings/create-audit-finding.ts`
- `src/server/modules/audit-oversight/application/findings/record-corrective-action.ts`
- `src/server/modules/audit-oversight/application/findings/verify-corrective-action.ts`
- `src/server/modules/audit-oversight/ports/audit-finding-repository.ts`
- `src/server/modules/audit-oversight/infrastructure/persistence/mongodb/audit-finding-mongo-repository.ts`

## 20.5 `trust-safety` files

Domain:

- `src/server/modules/trust-safety/domain/report/report.ts`
- `src/server/modules/trust-safety/domain/case/trust-safety-case.ts`
- `src/server/modules/trust-safety/domain/evidence/case-evidence.ts`
- `src/server/modules/trust-safety/domain/enforcement/enforcement-decision.ts`
- `src/server/modules/trust-safety/domain/appeal/appeal.ts`

Application:

- `src/server/modules/trust-safety/application/reports/submit-report.ts`
- `src/server/modules/trust-safety/application/reports/assess-and-route-report.ts`
- `src/server/modules/trust-safety/application/cases/create-case.ts`
- `src/server/modules/trust-safety/application/cases/assign-case.ts`
- `src/server/modules/trust-safety/application/cases/record-investigation-entry.ts`
- `src/server/modules/trust-safety/application/evidence/attach-case-evidence.ts`
- `src/server/modules/trust-safety/application/enforcement/request-enforcement-action.ts`
- `src/server/modules/trust-safety/application/enforcement/record-enforcement-outcome.ts`
- `src/server/modules/trust-safety/application/appeals/submit-appeal.ts`
- `src/server/modules/trust-safety/application/appeals/review-appeal.ts`
- `src/server/modules/trust-safety/application/appeals/close-appeal.ts`

Ports:

- `src/server/modules/trust-safety/ports/report-repository.ts`
- `src/server/modules/trust-safety/ports/case-repository.ts`
- `src/server/modules/trust-safety/ports/case-evidence-repository.ts`
- `src/server/modules/trust-safety/ports/appeal-repository.ts`
- `src/server/modules/trust-safety/ports/enforcement-action-provider.ts`

Infrastructure:

- `src/server/modules/trust-safety/infrastructure/persistence/mongodb/report-mongo-repository.ts`
- `src/server/modules/trust-safety/infrastructure/persistence/mongodb/case-mongo-repository.ts`
- `src/server/modules/trust-safety/infrastructure/persistence/mongodb/case-evidence-mongo-repository.ts`
- `src/server/modules/trust-safety/infrastructure/persistence/mongodb/appeal-mongo-repository.ts`

Evidence files use separately protected object-storage access and recorded access. Never use normal public media delivery for investigation evidence.

## 20.6 Reporting completion files

Extend `reporting` with staff-specific report operations and access classification:

- `src/server/modules/reporting/application/staff-analytics/get-content-governance-metrics.ts`
- `src/server/modules/reporting/application/staff-analytics/get-credential-metrics.ts`
- `src/server/modules/reporting/application/staff-analytics/get-trust-safety-metrics.ts`
- `src/server/modules/reporting/application/staff-analytics/get-operational-metrics.ts`
- `src/server/modules/reporting/domain/report-access/report-access-policy.ts`

Only add source-specific reader ports required for these reports. Staff dashboard default must be aggregated/de-identified, Operations Analyst has no individual-level access by default, small cohorts must protect against re-identification, and sensitive reports must follow the privileged learner-data access workflow.

## 20.7 Frontend files

Shared staff shell/workspace:

- `src/app/(admin)/admin/layout.tsx`
- `src/app/(admin)/admin/page.tsx`
- `src/features/platform-operations/components/staff-workspace.tsx`
- `src/features/platform-operations/components/staff-navigation.tsx`
- `src/features/platform-operations/components/work-queue.tsx`
- `src/features/platform-operations/components/approval-center.tsx`
- `src/features/platform-operations/components/approval-request-details.tsx`
- `src/features/platform-operations/components/privileged-access-request-form.tsx`
- `src/features/platform-operations/components/operational-task-details.tsx`
- `src/features/platform-operations/components/incident-details.tsx`
- `src/features/platform-operations/components/change-release-details.tsx`
- `src/features/platform-operations/components/platform-configuration-form.tsx`

Workspace route pages (adjust only to match the Phase 0 approved screen inventory):

- `src/app/(admin)/admin/users/page.tsx`
- `src/app/(admin)/admin/organizations/page.tsx`
- `src/app/(admin)/admin/content/page.tsx`
- `src/app/(admin)/admin/examinations/page.tsx`
- `src/app/(admin)/admin/credentials/page.tsx`
- `src/app/(admin)/admin/trust-safety/page.tsx`
- `src/app/(admin)/admin/activity/page.tsx`
- `src/app/(admin)/admin/analytics/page.tsx`
- `src/app/(admin)/admin/audit/page.tsx`
- `src/app/(admin)/admin/approvals/page.tsx`
- `src/app/(admin)/admin/settings/page.tsx`

Feature components for specific workspaces should be placed under `src/features/` by capability, not all inside one large Platform Operations feature:

- `src/features/trust-safety/components/report-inbox.tsx`
- `src/features/trust-safety/components/case-investigation.tsx`
- `src/features/trust-safety/components/appeal-review.tsx`
- `src/features/audit-oversight/components/audit-search.tsx`
- `src/features/audit-oversight/components/audit-finding-details.tsx`
- `src/features/reporting/components/platform-analytics-dashboard.tsx`
- `src/features/credentials/components/admin-credential-details.tsx`
- `src/features/governance/components/admin-content-review.tsx`
- `src/features/organizations/components/admin-organization-details.tsx`

## 20.8 Tests

- `tests/unit/platform-operations/approval-independence.test.ts`
- `tests/unit/platform-operations/privileged-access-scope.test.ts`
- `tests/unit/platform-operations/operational-priority.test.ts`
- `tests/unit/trust-safety/report-and-case-lifecycle.test.ts`
- `tests/unit/trust-safety/appeal-independence.test.ts`
- `tests/module-integration/platform-operations/dual-approval-execution.test.ts`
- `tests/module-integration/platform-operations/privileged-learner-access.test.ts`
- `tests/module-integration/platform-operations/emergency-access-review.test.ts`
- `tests/module-integration/trust-safety/enforcement-through-owning-module.test.ts`
- `tests/module-integration/audit-oversight/critical-action-audit-failure.test.ts`
- `tests/database-integration/platform-operations/approval-and-access-repositories.test.ts`
- `tests/database-integration/trust-safety/case-evidence-history.test.ts`
- `tests/e2e/platform-operations/all-eight-workspaces-permissions.spec.ts`
- `tests/e2e/platform-operations/dual-approval.spec.ts`
- `tests/e2e/platform-operations/privileged-learner-access.spec.ts`
- `tests/e2e/platform-operations/auditor-read-only.spec.ts`
- `tests/e2e/platform-operations/trust-safety-case-and-appeal.spec.ts`
- `tests/e2e/platform-operations/incident-and-release-management.spec.ts`

## 20.9 Exit criteria

- All eight staff workspaces are usable with role-appropriate permissions.
- Seven staff roles and effective permission rules match approved matrices.
- MFA/session security and backend authorization are enforced.
- Approval requests cannot execute before required independent approvals; no alternate route bypasses approval.
- Sensitive learner data access is case-based, scoped, time-limited, dual-approved and audited; view permission does not imply modify/download/export/delete.
- Emergency access is logged, scoped, expires and receives the required independent review.
- Audit records cannot be edited/deleted through the Panel, including by Platform Owner; Auditor is read-only.
- Trust & Safety can complete reports, investigations, enforcement coordination and appeals with evidence/history.
- Native operational tasks, incidents, changes, releases and runbooks work end to end.
- Staff reports obey aggregation and sensitive data rules.
- Staff can operate the platform without manual DB changes or unauthorized workarounds.

---

# 21. Phase 14B: Community, AI foundations and remaining cross-experience integrations

**Handoff for review.** Use the authorized operations from earlier phases for navigation, search and notifications. Recheck visibility after revocation. Preserve the independent AI and contributor gates.

## 21.1 Purpose

Finish the explicitly required R1 community foundation and AI boundary, then close the remaining public/discovery/navigation/notification/localization integration gaps. Do not expand into the R2 contributor or AI experiences.

## 21.2 Implementation order

1. Confirm the Release 1 contributor examination-submission intake mechanism and contributor eligibility decision (SPEC-22). If unresolved, do not invent an intake flow; leave the dependent feature gated and record the blocker.
2. Implement only the submission provenance/attribution capability required by that approved mechanism.
3. Connect submission intake to governance review and Platform Operations staff handling.
4. Establish the provider-neutral AI task boundary and consent/policy checks. Do not implement an actual AI user feature unless SPEC-15 is separately approved.
5. Complete search for published platform learning/examination information with full-text search behind an abstraction; provider depends on MongoDB hosting decision.
6. Complete invitation, assignment and staff notifications through an email adapter; channels/providers remain open.
7. Complete polling-first updates where required. Do not introduce SSE/WebSockets without a measured need.
8. Complete Option B navigation: personal home, experience switcher, institution selector, remembered last active experience and always-reachable personal home.
9. Complete public information/enquiry pages and approved public discovery screens.
10. Ensure Contributor entry-point treatment follows approved design while not implying public contributor onboarding or publishing is available in R1.
11. Complete English interface localization readiness, Unicode/accent handling and language-independent data structures.
12. Review all five experiences against approved R1 journeys, including pages absent from the inventory. Apply §3.4.1 to each route.

## 21.3 `community` files

Only after the submission intake mechanism is approved:

- `src/server/modules/community/domain/contribution-submission/contribution-submission.ts`
- `src/server/modules/community/application/submissions/register-contribution-submission.ts`
- `src/server/modules/community/application/submissions/get-contribution-submission.ts`
- `src/server/modules/community/ports/contribution-submission-repository.ts`
- `src/server/modules/community/ports/contribution-source-reader.ts`
- `src/server/modules/community/infrastructure/persistence/mongodb/contribution-submission-mongo-repository.ts` (only if provenance cannot be safely maintained within existing governance intake records)
- `src/server/modules/community/index.ts`
- `src/features/community/components/contribution-submission-status.tsx` (only if a contributor-facing R1 submission status screen is approved; otherwise staff-only)

Do not create a public contributor profile, verification or marketplace implementation.

## 21.4 `ai-assistance` files

Foundation only:

- `src/server/modules/ai-assistance/domain/task-policy/ai-task-policy.ts`
- `src/server/modules/ai-assistance/ports/ai-provider.ts`
- `src/server/modules/ai-assistance/application/task-execution/execute-approved-ai-task.ts` (conditional on an approved actual task)
- `src/server/modules/ai-assistance/index.ts`
- `src/server/infrastructure/integrations/ai/provider-adapter.ts` (only when a provider is selected and an R1 task is approved)
- `src/server/infrastructure/integrations/ai/index.ts`

Consent must be checked through `learner-profile-goals`; commercial usage entitlement through `commercial`; AI-provider credentials remain server-side. No AI database collections by default. No AI assistant, conversation store, memory system or agent framework in R1.

## 21.5 Search and notification files

- `src/server/modules/reporting` is not the search owner. Add a dedicated search module only if the approved module architecture changes; otherwise place a narrow search application capability under the module that owns the searchable resource and share only the provider adapter.
- `src/server/infrastructure/integrations/email/email-provider.ts`
- `src/server/infrastructure/integrations/email/send-email.ts`
- `src/server/infrastructure/integrations/email/index.ts`
- `src/server/infrastructure/integrations/search/full-text-search-provider.ts` (new integration directory only if full-text search is used and the provider is approved)
- `src/server/infrastructure/integrations/search/index.ts` (conditional)
- `src/app/api/v1/health/route.ts` (only if required by the selected hosting/health-check design)

Do not create notification database collections until notification history/preferences/acknowledgement requirements and retention are specified. Staff notification persistence, if needed for OPS-001/005, belongs to Platform Operations.

## 21.6 Navigation and public frontend files

- `src/app/layout.tsx` (complete global metadata/shell integration)
- `src/app/page.tsx` (complete public landing experience)
- `src/components/shell/experience-switcher.tsx`
- `src/components/shell/institution-selector.tsx`
- `src/components/shell/notification-menu.tsx`
- `src/features/navigation/experience-preference.ts` (only if a frontend model is needed; persistence owned by profile/preferences)
- Add public route pages under `src/app/` only as identified in the UX design inventory; do not invent marketing page scope.

## 21.7 Tests

- `tests/module-integration/community/submission-governance-handoff.test.ts` (conditional)
- `tests/unit/ai-assistance/task-policy.test.ts`
- `tests/module-integration/ai-assistance/consent-and-provider-boundary.test.ts` (only if a real task exists)
- `tests/e2e/navigation/experience-switching.spec.ts`
- `tests/e2e/public/public-information-and-enquiry.spec.ts`
- `tests/e2e/search/published-content-search.spec.ts`
- `tests/e2e/notifications/invitation-and-assignment-notifications.spec.ts`

The 2026-12-29 amendment adds the configurable five-mailbox routing, bound-address checks, cohort and assignment recovery and staff delivery review in src/server/application/notifications, src/server/infrastructure/integrations/email, src/server/actions/admin/delivery-recovery.ts and /admin/settings. See the Phase 14B decision record. Verification pending.

## 21.8 Exit criteria

- R1 contributor submission handling exists only if intake mechanism/eligibility are approved; otherwise the open decision remains clearly gated.
- Ownership, licence and review remain in governance; examination payload remains in examinations/question-bank.
- AI provider can be replaced through the provider-neutral boundary.
- No R1 workflow depends on AI.
- Optional AI processing cannot bypass consent or commercial usage rules.
- Published platform content is discoverable through the approved search capability.
- Required email notifications work without exposing unnecessary learner information.
- Experience switching works without signing out; institution selection is scoped; personal home remains reachable.
- Contributor shell entry does not imply public contributor functionality.
- Public and shared navigation cover approved journeys and follow §3.4.1 regardless of reference availability.

---

# 22. Phase 15: Release hardening and launch readiness

**Handoff for review.** Reconcile all earlier open R1 rows against §26. Verify deployment, recovery, browser journeys, media and staff controls using approved environments. Route missing implementations back to their owners before release sign-off.

## 22.1 Purpose

Verify the entire Release 1 product against functional acceptance, security, privacy, data integrity, accessibility, responsive design, observability, backup/restore and operational readiness. This phase is not a place to add new unapproved features.

## 22.2 Implementation order

1. Run all unit and module-integration suites.
2. Run database integration tests against isolated test databases.
3. Run API contract tests against actual Route Handlers.
4. Run all primary learner, institution and staff E2E journeys at desktop and mobile breakpoints.
5. Verify all 29 PRD acceptance conditions ACC-001 through ACC-029, including the revised Platform Operations requirements and release exclusions.
6. Perform authorization and tenant-isolation testing on direct route/API/Server Action calls.
7. Perform sensitive learner-data access, consent withdrawal and deletion/export/correction policy tests.
8. Verify examination integrity, attempt recovery, immutable versions, answer-key protection and evaluation finalization.
9. Verify audit integrity, audit write failure handling, dual approval and emergency review.
10. Verify object storage upload quarantine, private delivery and evidence access controls.
11. Verify worker retry/idempotency/dead-letter/failure handling and monitoring for actual jobs.
12. Verify logs contain no secrets or unnecessary sensitive data.
13. Verify backup restoration and migration recovery.
14. Verify keyboard, screen-reader, focus, contrast, forms, responsive layout and non-audio alternatives.
15. Verify no R2/R3 UI is presented as available R1 functionality.
16. Complete production configuration, deployment approval, release record, monitoring and rollback/mitigation plan.
17. Obtain company approvals and launch-specific legal/academic decisions required for the selected release scope.

## 22.3 Phase 15 file review

ACC-019 protected record access extends src/server/application/composition/protected-reader.ts, src/features/admin/components/protected-view.tsx and src/server/modules/examinations/infrastructure/persistence/mongodb/institution-participation.ts. Tests use tests/unit/phase15-protected-reader.test.ts.

Phase 14B follow-up uses src/server/application/notifications/assignment-outbox.ts and invitation-recipient.ts, src/server/actions/admin/reminders.ts, src/features/admin/components/queue-refresh.tsx and the existing assignment, invitation, staff and settings paths. ACC-011, 023 and 027 use tests/unit/phase14b-review.test.ts and tests/database-integration/phase15-outbox.test.ts.

Q81 uses withAuditTransaction in platform-operations.ts for staff roles, credential administration and discovery execution. See the Phase 15 verification record.

Q83 extends manage-audit-integrity.ts, the external Blob adapter and audit-oversight.ts. The affected staff, governance, credentials, discovery and operations actions verify integrity before critical changes. See the Phase 15 verification record.

Q82 uses protected-denial.ts and phase-15-migrations.ts for transactional denial counters and audit. See the Phase 15 verification record.

Q78–80 use the existing case status reader port, Trust & Safety repository, manage-privileged-access.ts, governance-actions.ts and platform-operations.ts to check linked reports and independent reviewers and commit governance changes with their audit. See the Phase 15 decision record for verification.

The local Phase 14B worker uses scripts/notification-recovery.ts and pnpm worker:notifications for a single bounded source. See the Phase 15 verification record.

Q71 and Q84–85 extend the existing approval, invitation, work item, emergency and trust-safety MongoDB repositories with atomic delivery intent. The notice-delivery.ts infrastructure, events.ts dispatcher, existing action paths and phase-15-migrations.ts cover ACC-021, 023 and 027. See the Phase 14B integration record for eligibility, recovery and verification.

The [approved decisions](docs/decisions/phase-15-release-readiness.md) govern this phase. The following implementation plan supersedes earlier proposed paths. Existing public module interfaces are extended through their index.ts entry points. The Phase 11 closure audit and Phase 14B carry-forward work belong on this branch.

- Reconciliation: biome.json, package.json, .greptile/config.json, designs/preview/biome.json, docs/decisions/phase-15-release-readiness.md, docs/open-decisions.md and scope.md.
- Security (ACC-015–021, 025, 028): src/server/modules/platform-operations/domain/privileged-access/privileged-access.ts, application/privileged-access/manage-privileged-access.ts, infrastructure/persistence/mongodb/privileged-access-mongo-repository.ts, application/approvals/manage-approvals.ts and domain/staff-governance/permission-catalog.ts under that module. Extend src/server/application/composition/platform-operations.ts, src/server/actions/admin/governance-actions.ts, src/server/infrastructure/integrations/clerk/clerk-authentication-provider.ts, src/server/modules/audit-oversight/application/integrity/manage-audit-integrity.ts and src/app/(admin)/admin/approvals/page.tsx. Test in tests/unit/platform-operations/phase14a-governance.test.ts and tests/database-integration/platform-operations/phase14a-governance-flow.test.ts.
- Catalogue and learning (ACC-001–004, 008–010, 013, 022): src/server/modules/governance/domain/ownership-rights/content-rights.ts, infrastructure/persistence/mongodb/content-permission-mongo-repository.ts under governance, src/server/application/composition/{discovery,learning-delivery,examinations}.ts, src/shared/contracts/examinations/examination.ts, src/server/modules/examinations/domain/examination.ts and src/server/modules/learner-profile-goals/domain/goals/learning-goal.ts. Extend the curriculum, progress-competencies, commercial, question-bank and examinations public operations. Use src/server/actions/admin/catalogue.ts and src/server/actions/admin/entitlements.ts for new actions. Test in tests/unit/phase15-catalogue.test.ts and tests/database-integration/phase15-catalogue.test.ts.
- Institutions and privacy (ACC-005–007, 012, 028–029): src/server/modules/organizations/infrastructure/persistence/mongodb/organization-registration-mongo-repository.ts, src/server/actions/admin/trust-safety-actions.ts, src/server/actions/organizations/registration.ts and src/server/actions/privacy.ts. Test in tests/database-integration/phase15-institutions.test.ts.
- Integration (ACC-011, 023–027): src/server/application/notifications/{events,notification-store,run-reminders}.ts, src/server/application/experience.ts, src/server/infrastructure/integrations/email/{email-provider,send-email,zoho-provider}.ts, src/worker/handlers/outbox.ts and src/server/application/composition/phase-15-migrations.ts. Add a guarded scripts/migrate-phase15.ts. Preserve existing grant history, add indexed job identity and due-state lookups, and enforce unique event keys. Test in tests/database-integration/phase15-outbox.test.ts and tests/unit/phase14b-review.test.ts.
- Verification: vitest.api.config.mts, tests/api-contract/clerk-webhook.test.ts, tests/api-contract/notifications.test.ts, playwright.config.ts and the five release-acceptance specs listed below. Use the existing test helpers and operational documentation.

The 2026-12-29 reviewer amendment adds /admin/content/reviewers, reviewer-qualifications.ts, reviewer-qualification.ts and reviewer-qualification-mongo-repository.ts. The existing staff grant and approval flows control designation and decisions. Governance checks current domain authority and stores the verification snapshot. See the Phase 15 decision record for permissions and verification.

Q36–39 use content-release.ts, governance-actions.ts and the content and approval detail pages for protected rights and release changes. The governance rights model, learning delivery and examination deadline reader check expiry. Verification pending.

### Canonical pages

The 2026-12-29 route audit found all 16 planned new page paths present. Route coverage is separate from functional acceptance. Reading drafts, reference data, curriculum drafting, competency proposals, platform bank editing and examination staging are available. The Phase 15 record lists remaining functional and verification work. The remaining recovery and acceptance checks are tracked in the Phase 15 record.

- Implemented src/app/(admin)/admin/content/new/page.tsx
- Implemented src/app/(admin)/admin/content/curricula/page.tsx
- Implemented src/app/(admin)/admin/content/reference-data/page.tsx
- Implemented src/app/(admin)/admin/content/competencies/page.tsx
- Implemented src/app/(admin)/admin/examinations/question-banks/page.tsx
- Implemented src/app/(admin)/admin/examinations/create/page.tsx
- Existing src/app/(admin)/admin/users/[userId]/page.tsx
- Existing src/app/(admin)/admin/organizations/[organizationId]/page.tsx
- Existing src/app/(admin)/admin/settings/page.tsx
- Implemented src/app/(institution)/institution/settings/page.tsx
- Existing src/app/(institution)/institution/organizations/new/page.tsx
- Implemented src/app/(institution)/institution/organizations/application/[applicationId]/page.tsx
- Implemented src/app/(institution)/institution/support/page.tsx
- Implemented src/app/(institution)/institution/support/reports/page.tsx
- Implemented src/app/(institution)/institution/support/appeals/page.tsx
- Implemented src/app/(learner)/learn/settings/privacy/page.tsx
- Implemented src/app/(learner)/learn/support/page.tsx
- Implemented src/app/(learner)/learn/support/reports/page.tsx
- Implemented src/app/(learner)/learn/support/appeals/page.tsx
- Implemented src/app/account/appeals/page.tsx

The 30 December foundation amendment adds practice draft staging at /admin/examinations, profile-specific retention decisions at /admin/privacy and bounded local work through pnpm worker:maintenance. See the Phase 15 record for authorization and verification.

Q59 and Q86 connect reviewed account closure to the Approval Center and existing identity deactivation transaction. The profile download includes optional personalization.

Q57 adds replacement authorization in admin/attempt-replacement.ts, examination allowance checks and a single-use claim in examStore. The original attempt remains available for history.

Q69 adds bounded recovery in /admin/settings and admin/recover-work.ts. The deadline worker still owns finalization and the existing learning and credential services own issuance.

ACC-022 uses admin/trust-safety-actions.ts and composition/enforcement.ts for independent requests, transactional decision execution and the affected learner's appeal scope.

Q27 extends /admin/content/new with validated structured text activities and protected answer keys in the existing review flow. See the Phase 15 record.

Q49 and Q75–76 add independent capacity changes at /admin/approvals using admin/capacity.ts and the existing pilot, resource and organization guards. See the Phase 15 record for verification.

Q47 and Q86 add exact-version approval execution in admin/exam-eligibility.ts and account closure reconciliation in identity-mongo-unit-of-work.ts. Verification pending.

Q27, Q34 and Q77 add the offline review package in docs/catalogue, optional profile preferences on /learn/settings, deadline display in /api/v1/notifications and operation limits in src/server/application/request-limits.ts. See the Phase 15 record for controls and verification. Drafts require independent review, clearance and publication.

Q74–76 use src/shared/contracts/examinations/examination.ts and src/server/infrastructure/persistence/mongodb/resource-capacity.ts for new version validation and transaction-scoped limits. See the Phase 15 record for affected repositories and verification.

Q46–49 add sponsored access and renewal through admin/sponsorship.ts, sponsorship.ts and pilot-grants.ts. The organization invitation and membership repositories enforce initial seat limits. See the Phase 15 record for verification.

Q70–71 connect verified notification recipients and enquiry acknowledgements to the disabled-by-default Zoho provider in src/server/infrastructure/integrations/email with attempt limits, deduplication and uncertain outcome handling. See the Phase 15 record for remaining delivery work.

Q45–47, Q50–51, Q59, Q61 and Q67 add institution applications, settings, support and privacy routes. Pilot access uses /learn/settings/access and the Approval Center. The implementation uses src/server/actions/pilot.ts, admin/pilot.ts, organizations/create-organization.ts, admin/institution-applications.ts, organizations/settings.ts, admin/institution-settings.ts, support.ts and privacy.ts. The privacy export endpoint is /api/privacy/export. See the Phase 15 decision record for authorization, data and verification details.

Use /admin/content/curricula instead of the historical /admin/curriculum proposal. Keep /learn/settings as the profile route. Media-dependent delivery, manual evaluation, contributor intake, placement and public credential verification remain excluded.

### Release verification files

- `README.md` — verified setup, build, test and deployment entry points.
- `AGENTS.md` — final development rules and links to current scope/architecture docs.
- `docs/development/local-development.md` — actual environment and run/test commands.
- `docs/architecture/project-structure.md` — reflect the implemented structure, not a speculative one.
- `docs/architecture/module-boundaries.md` — final module ownership and public operations.
- `docs/architecture/dependency-rules.md` — final allowed dependency graph and import constraints.
- `docs/decisions/` — record decisions made during implementation, including superseded choices and approved provider/hosting/security mechanisms.
- `tests/README.md` — verified test commands and test data rules.
- `tests/e2e/release-acceptance/learner-core-journey.spec.ts`
- `tests/e2e/release-acceptance/institution-core-journey.spec.ts`
- `tests/e2e/release-acceptance/platform-operations-core.spec.ts`
- `tests/e2e/release-acceptance/privacy-and-authorization.spec.ts`
- `tests/e2e/release-acceptance/examination-integrity.spec.ts`
- Add operational runbook and release documentation under `docs/development/` only where the team will actually use it.

Do not add artificial `release-report.ts`, `compliance-proof.ts` or generic health abstractions unless a concrete implementation requirement exists.

## 22.4 Exit criteria

- Every R1 acceptance condition has a passing test or documented, approved manual verification where automation is unsuitable.
- No critical authorization, tenant-isolation, privacy, audit-integrity or examination-integrity defect remains open.
- All approved pages work responsively, including pages created from the design system alone (§3.4.1).
- Production configuration contains no committed secrets.
- Backup restoration is tested.
- Migrations and worker jobs are observable and failure-aware.
- Operational staff can perform required R1 tasks from the Panel.
- Deployment and rollback/mitigation procedures are documented and verified.
- All required company, legal and academic approvals/specifications are resolved for the actual launch scope.
- Product owner signs off the Release 1 acceptance checklist.

---

## 23. Cross-phase file and implementation rules

### 23.1 Exact path rule

Every phase review must update the file list to the final exact paths before that phase begins. The paths proposed above are the initial detailed plan. During review, a path may be moved or removed if the responsibility is better owned elsewhere, but the change must be agreed and reflected here.

### 23.2 No-formality rule

Do not create:

- Empty `index.ts` files in every subfolder.
- Interfaces with no real consumer or dependency inversion need.
- Repository wrappers around simple data access that provide no boundary value.
- Generic managers/factories/services for every domain object.
- Duplicate API DTOs, frontend models and domain types with identical responsibilities.
- A universal types folder.
- Placeholder modules or fake adapters.
- Unused database collections, event types or queue jobs.
- A generic workflow engine when a direct application workflow is sufficient.
- Abstractions for hypothetical future providers/features without a current requirement.

A file must exist because it owns meaningful logic, a necessary boundary, a real adapter, a tested contract or a user-facing composition responsibility.

### 23.3 Public module interface rule

Each module's root `index.ts` exposes only deliberate public operations and public types. Internal files should be imported directly only within that module. Do not use a root barrel to expose all implementation details.

### 23.4 Server Action and API rule

- Server Actions are server-side entry points for appropriate UI mutations and live under `src/server/` as approved.
- Route Handlers live under `src/app/api/v1/` and remain thin HTTP adapters.
- Both call the same application operations when they represent the same business use case.
- Do not duplicate domain logic in React components, Route Handlers or Server Actions.
- Do not create REST endpoints for every internal operation when no HTTP consumer exists.

### 23.5 UI rule

- Design screens are route/feature compositions, not independent business modules.
- Shared primitives come from shadcn/ui and are customized as needed.
- Keep feature-specific state and view types inside the owning frontend feature.
- Do not build desktop/mobile as separate apps. Use responsive layouts and the approved designs.
- Loading, empty, error, success, disabled, locked and validation states must be implemented where relevant.

### 23.6 Data and history rule

- Every persisted entity must have a clear owner and lifecycle.
- Referential integrity, unique constraints, indexes, transaction boundaries and idempotency are planned with the workflow that needs them.
- Immutable versions must be enforced by application and persistence policies, not just UI conventions.
- Business history and authoritative audit records remain distinct.
- Exact retention periods and legal wording must not be invented.

### 23.7 Worker rule

- Worker code shares application/domain logic with the web process.
- Jobs are idempotent, have bounded retries/backoff and observable failure/dead-letter behaviour.
- Use queue/outbox patterns where workflow consistency requires them; not for every operation.
- Never rely on a web request staying alive for long-running media or other asynchronous processing.

---

## 24. Global Definition of Done

A feature or phase is not complete just because a screen renders, an endpoint responds or TypeScript compiles.

For each implemented capability, verify the applicable items:

1. Correct business logic exists in the owning module.
2. The implementation follows the approved module dependency rules.
3. Inputs are validated at untrusted boundaries.
4. Authentication and authorization are enforced on the server.
5. Tenant, ownership and learning-goal context are validated.
6. Data changes preserve required history and immutable versions.
7. Duplicate requests and relevant concurrency cases are handled safely.
8. Errors are safe and understandable; secrets and sensitive data are not leaked.
9. Loading, empty, error, success and relevant edge states are handled in the UI.
10. Desktop, tablet and mobile layouts pass §3.4.1 using available references or the design system alone. Missing page artwork is not an outstanding acceptance condition.
11. Required unit/module/database/API/E2E tests pass.
12. Documentation reflects the implementation and actual decisions.
13. No unused placeholder files, speculative features or unnecessary abstractions were introduced.
14. The feature does not accidentally activate an R2/R3 capability.

---

## 25. Open specifications and implementation gates

These items are not to be guessed. They must be resolved before the implementation step that depends on them. A non-blocking open item may remain open while independent work continues.

| ID / area | Open decision | Blocks or gates |
|---|---|---|
| APP-01 | Ricoz approval for Next.js backend exception; fallback Express.js uses same domain/application layers | Final backend framework approval/deployment |
| APP-02 | Ricoz approval for Vercel-first deployment | Production hosting |
| APP-03 | Managed MongoDB provider/hosting approval; search choice depends on it | Production DB/search |
| APP-05 | Worker hosting: Vercel Daemons or managed container host | Production worker deployment |
| APP-06 | BullMQ + managed Redis candidate/provider approval | Durable worker queue |
| SPEC-01 | First profession pathways and specialty taxonomy | Production catalog seeding and later goal/curriculum workflows; not the Phase 5 foundation milestone |
| SPEC-02 | English proficiency coverage at launch | CEFR-backed goal, placement and learning-path features; not the Phase 5 foundation milestone |
| SPEC-03 | Destination priorities | Later destination goal/reference-data and curriculum workflows; not the Phase 5 foundation milestone |
| SPEC-04 | External examination programmes | Exam-preparation catalog and mapping workflows; not the Phase 5 foundation milestone |
| SPEC-05 | Contributor/organization verification evidence | R2 contributor ecosystem; R1 intake eligibility if affected |
| SPEC-06 | Evaluator qualifications and permissions | Manual evaluation assignments and policy |
| SPEC-07 | Placement methodology, validation and score interpretation | Assessed placement outputs/level claims |
| SPEC-08 | Content review staffing and service levels | Editorial operating readiness |
| SPEC-09 | Subscription pricing, free-tier limits, usage limits, checkout/payment/refund policies | Activation of paid commercial workflows |
| SPEC-11 | Success targets | Pilot and launch performance evaluation |
| SPEC-12 | Product name, trademark and domain | Public commercial launch as appropriate |
| SPEC-13 | Institutional content sharing/public submission rules | Any institutional content-sharing expansion |
| SPEC-14 | Formal proficiency credential standards | R3 proficiency credentials |
| SPEC-15 | Whether limited optional AI learning support enters R1 | Any actual R1 AI task |
| SPEC-16 | Applicable accessibility standard and compliance target | Formal accessibility compliance claims |
| SPEC-17 | P0-P3 response/resolution targets and escalation timings | Operational SLA configuration |
| SPEC-18 | Staffing, coverage and enough eligible approvers | Operational readiness/dual-approval availability |
| SPEC-19 | Approved: learner 30-minute inactivity / 30-day absolute; staff 15-minute inactivity / 12-hour absolute | Provider configuration and runtime enforcement |
| SPEC-20 | Notification providers and channels | Production notification delivery |
| SPEC-21 | Approved: all seven staff roles require MFA; passkeys preferred, TOTP supported, audited recovery | Provider configuration and operational recovery workflows |
| SPEC-22 | R1 contributor submission intake mechanism and eligibility | Community R1 submission workflow |
| SPEC-23 | Learning-achievement credential definition/criteria | Any learning-achievement issuance |
| SPEC-24 | Release cadence, maintenance windows, deployment/CI tooling | Production release process |
| SPEC-25 | Queue/workflow engine for approvals, work items and scheduled reports | Durable workflow/job implementation where needed |
| SPEC-26 | Seven-role matrix and detailed permission templates beyond approved governance principles; learner visibility of significant staff access | Related detailed staff permissions/UI |
| LEG-01 | Creator licence wording and permissions | Content rights/licensing activation |
| LEG-02 | Retention periods by category | Retention/deletion scheduling and production policy |
| LEG-03 | Age eligibility/minor protections | Registration eligibility and public launch |
| LEG-04 | Credential/result wording and jurisdiction-specific obligations | Credential/public claims and market launch |
| LEG-05 | AI provider data handling, consent and model-training terms | Any external AI processing |
| LEG-06 | Jurisdiction-specific security/privacy notification duties | Incident-response legal procedures |

Company approval and legal review are separate from product-owner architecture approval. A technically implemented foundation is not permission to make unsupported legal, academic or regulatory claims.

**Resolved owner decisions:** APP-04 — Clerk approved for Release 1 on 2026-11-29. On 2026-11-30, SPEC-19 session values, SPEC-21 mandatory staff MFA policy, SPEC-26 permission-governance principles, and private application-enforced Vercel Blob anchors for R1 were approved. SPEC-26's seven-role permission matrix remains open. Audit signing-key management, checkpoint cadence, retention and independent-verification operations remain open implementation gates. Migration target is recorded as development, but migration execution still requires separate explicit authorization.

---

### 25.1 Decisions spanning multiple existing IDs

For the affected phase review, resolve the open questions in the [audit register](docs/release-1-audit.md#carry-forward-register). Record decision authority, date, owning phase, affected contracts, acceptance examples and remaining restrictions. Keep approved provider selection separate from production configuration. Unassigned work stays open until the proposed allocation is accepted.

## 26. Requirement traceability

During phase reviews and implementation, link each relevant PRD requirement/acceptance ID to the phase and tests that satisfy it. The following acceptance conditions are mandatory Release 1 checkpoints:

- `ACC-001`: independent learning goals and explainable path/prerequisite handling.
- `ACC-002`: optional placement and self-reported starting levels clearly labelled.
- `ACC-003`: interrupted examination attempt recovery and immutable examination/question/marking versions.
- `ACC-004`: mixed automatic/manual result finalization and evaluation provenance.
- `ACC-005`: institution private examination creation/assignment/access/results/history.
- `ACC-006`: institution member/role/cohort/assignment/report workflow.
- `ACC-007`: data separation between organizations and personal learning.
- `ACC-008`: platform content draft/review/approval/publication and immutable versions.
- `ACC-009`: issuer-aware results/credentials; course completion is not proficiency.
- `ACC-010`: personal subscriptions and institution-sponsored access operate independently.
- `ACC-011`: navigation/experience switcher and direct-request authorization.
- `ACC-012`: consent withdrawal, recording/AI safeguards and user data export.
- `ACC-013`: meaningful free learning and selected platform-created practice examinations.
- `ACC-014`: all eight Platform Operations areas usable with correct permissions.
- `ACC-015`: seven staff roles, grants/restrictions, expiry and permission history.
- `ACC-016`: staff MFA, session limits/revocation and fresh authentication.
- `ACC-017`: backend authorization on direct protected operations.
- `ACC-018`: independent dual approval, no self/conflicted approval and no bypass route.
- `ACC-019`: case-based scoped/time-limited dual-approved learner-data access and separated operations.
- `ACC-020`: append-only/tamper-evident audit, failure alerts, critical action fail-safe and read-only Auditor.
- `ACC-021`: scoped emergency access, expiry, notification and retrospective review.
- `ACC-022`: complete enforcement, content/exam lifecycle, credential administration and Trust & Safety case workflows.
- `ACC-023`: operational work assignment, handoffs, priorities and notifications.
- `ACC-024`: aggregated staff analytics, privacy guards, exports and operational monitoring.
- `ACC-025`: incident lifecycle and corrective actions.
- `ACC-026`: change/release records, readiness, deployment history and rollback/mitigation.
- `ACC-027`: operational Release 1 without manual DB changes or unauthorized workarounds.
- `ACC-028`: ownership boundaries; suspensions do not cascade incorrectly; institution/external credentials are not altered or revoked by VocaClin.
- `ACC-029`: no R1 public contributor applications/profiles/discovery/marketplace, no proficiency credential issuance and correct appeal boundary.

The full acceptance wording remains in PRD v0.4(1), Section 21.3. This list is a traceability index, not a replacement for the actual acceptance tests.

---

## 27. Phase completion record

Use this table during implementation. Do not mark a phase complete on the basis of file creation alone.

| Phase | Reviewed/approved | Implemented | Tests passed | Exit criteria verified | Notes |
|---:|---|---|---|---|---|
| 0 | Owner baseline review 2026-11-29 | Complete | N/A — documentation phase | Yes — baseline and Phase 1–3 start gates reviewed | Independent company, legal, academic and later-phase approvals remain open |
| 1 | Audited 2026-11-29 | Complete | Frozen install, TypeScript, Biome, 17 unit tests, production build, 5 E2E tests | Yes | Responsive shell and approved design references verified at desktop and mobile sizes |
| 2 | Audited 2026-11-29 | Complete | TypeScript, lint, unit tests, production build | Yes | Server-only env access, Zod validation, safe errors, request context and logging implemented; composition root deferred until concrete services exist |
| 3 | Audited 2026-11-29 | Complete | Historical audit: frozen install, TypeScript, Biome, production build, 20 unit tests, 4 live MongoDB tests; current review: retry test, TypeScript, Biome | Yes | Client lifecycle, separate-handle queueing coverage and isolated test database; live suite not rerun (MONGODB_URI unavailable); module-owned repository remains deferred until its first collection |
| 4 | APP-04 (Clerk), session/MFA policy values, permission-governance principles and private Blob anchor approach approved 2026-11-30 | Complete — foundation | Historical audit: frozen install, TypeScript, Biome, 31 unit tests, production build and agent-browser sign-in/responsive/redirect checks; Playwright E2E blocked (missing Chromium). Current review: 60 unit tests, TypeScript and Biome pass | Yes — foundation criteria | Phase 14A owns approved-factor enforcement, full session controls, role matrix, Blob anchor/checkpoint operations and independent verification; owner decisions remain gates before those implementations. Development migration remains unauthorized and was not run. |
| 5 | Reviewed for foundation scope | Complete — foundation only | Current suite: unit, module-integration, MongoDB database-integration, TypeScript, Biome, production build | Yes — foundation criteria | Learner goals and launch catalogs remain deferred; no optional consent grant path enabled |
| 6 | Approved decisions recorded 2026-12-03 | Complete for reviewed foundation scope | `pnpm test`, `pnpm test:database`, `pnpm typecheck`, `pnpm exec biome check .`, `pnpm test:e2e` (7 passed), `pnpm build` | Yes — reviewed foundation criteria | Role-edit UI remains gated; SPEC-05/06/09/20 and later institution/reporting workflows remain open |
| 7 | Backend-only foundation boundary approved 2026-12-10; completion at that boundary clarified 2026-12-12 | Complete for approved backend-foundation scope; follow-on capabilities remain open | `pnpm test` (136 passed), `pnpm test:database` (31 passed), `pnpm typecheck`, `pnpm lint`, `pnpm build` | Yes — approved bounded Phase 7 scope; full capability criteria in §13.8 are not all implemented | Follow-on dependencies: Phase 8 media/content delivery, Phase 14A staff/editorial access, Phase 15 release verification; see §13.9 and `docs/decisions/phase-7-foundation-boundaries.md`; no shared-database migration run |
| 8 | Product scope, routes and activity taxonomy confirmed 2026-12-17; exact opaque publication-to-activity version mapping confirmed during implementation; bounded completion decision recorded 2026-12-18 | Complete at the owner-directed currently enabled personal-learning boundary; full-scope acceptance criteria and independent gates remain open | `pnpm test` (55 files/173 tests), `pnpm test:database` (12 files/45 tests), `pnpm typecheck`, `pnpm lint`, and `pnpm build` passed; `pnpm test:e2e` remains skipped at the user's direction because Chromium is unavailable | Yes — bounded milestone only; original §14.6 full-scope criteria are not all satisfied | See §14.6 for implementation status, open content/media/policy gates, later-phase ownership, unverified browser acceptance, and Phase 9 prerequisite assessment. No shared-database migration run |
| 9 | Bounded scope approved 2026-12-19 and reviewed 2026-12-20 | Complete for generic goals, exact-source evidence and deterministic paths | 195 unit/module, 49 MongoDB and 8 Chromium tests passed, plus typecheck, lint and production build | Yes for the approved milestone only | See §15.8 and the [verification record](docs/decisions/phase-9-learning-progress.md). Authenticated browser journeys, mapping policy, academic interpretation and independent gates remain open. |
| 10 | Approved 2026-12-21 with amendments | Complete within §16.8 | 212 unit/module, 53 MongoDB, 10 Chromium checks and one synthetic learner journey, lint, typecheck and build | Yes for the approved local milestone | [Verification and deferred integrations](docs/decisions/phase-10-examinations.md) |
| 11 | Approved 2026-12-25 for bounded evaluation core; placement deferred | Complete at the approved deterministic evaluation boundary, 2026-12-28 | Unit/module 227, MongoDB 59, Chromium E2E 10, synthetic learner journey, typecheck and build passed; focused Biome passed; repository-wide lint fails on unrelated baseline diagnostics | Yes — §17.8 audited; Q54 and authenticated acceptance tracked in Phase 15 | Human/AI workflows and institution evaluator UI remain gated by SPEC-06/SPEC-26; placement by SPEC-07. See §17.8 and the Phase 11 decision record. |
| 12 | Approved 2026-12-26 for a bounded credentials and learner-journey boundary; completion at that boundary recorded 2026-12-26 | Complete at the approved bounded scope; §18.2–18.6 work beyond the §18.7 bullets and deferred gates remain open | `pnpm typecheck`, `pnpm test` (70 files/264 tests), `pnpm test:database` (17 files/65 tests), `pnpm build` and `pnpm exec biome check src tests` passed; repository-wide `pnpm lint` still fails only on pre-existing baseline diagnostics outside `src`/`tests` | Yes for the approved bounded milestone only; authenticated-browser verification remains an explicit outstanding verification item | See §18.7 and the [Phase 12 decision record](docs/decisions/phase-12-credentials.md), including the review follow-up fixes. R3 proficiency credentials, public verification, claim verification/documents, SPEC-26 staff permissions and admin screens, institution-issued credentials, placement (SPEC-07) and assessment/placement claims (SPEC-24) remain gated. Phase 12 migrations are code-only and were not run against shared or production databases. |
| 13 | All 11 work items approved 2026-12-27 (Q1–Q30) | **Complete** at the approved institutional-workflows boundary; review follow-up fixes applied 2026-12-27 | `pnpm test` (79 files/325 tests after follow-up; 78/323 at initial verification), `pnpm test:database` (19 files/73 tests), `pnpm typecheck`, `pnpm exec biome check src tests scripts` (659 files), `pnpm build` (initial verification); `pnpm test:e2e` 4 request specs passed, 13 browser specs not run (Playwright Chromium unavailable); agent-browser unauthenticated redirect, responsive sign-in and temporary builder probe checks | Yes — for the approved implementation boundary recorded in §19.7; not a full exit-criteria certification (authenticated browser verification and authenticated E2E remain outstanding) | See §19.7 and `docs/decisions/phase-13-institutional-workflows.md`; `db:migrate:phase13` not run; staff analytics UI, SPEC-05/06/09/20/26, payments and deferred Phase 13 exclusions remain open |
| 14A | All 11 work items approved 2026-12-27 (Q1–Q30); implementation approved 2026-12-28 | Complete at the approved Phase 14A boundary — see `docs/decisions/phase-14a-platform-operations.md` | `pnpm test` (83 files/361 tests), `pnpm test:database` (20 files/79 tests on isolated test databases), typecheck, `biome check src tests scripts` (758 files), `pnpm build` | Yes for the approved implementation scope; operational gates recorded separately | Built on `phase-14a-implementation` from `477db68`; gates remaining: production scheduler deployment, Ed25519 key provisioning, live Clerk configuration, non-test migration execution, owner bootstrap execution, authenticated staff E2E (C3), email delivery (B4) and the open legal/spec decisions listed in the decision record |
| 14B | Approved 2026-12-28 | Complete at the approved engineering boundary, 2026-12-29 | Verified recipient binding, discovery, enquiries, polling, reminders, transactional outbox and mocked delivery recovery. Signed-in acceptance transferred to Phase 15 under Q4. | — | [Decisions and handoff](docs/decisions/phase-14b-integrations.md) |
| 15 | Approved 2026-12-28, full Release 1 engineering scope restored 2026-12-30 | Final engineering pass implemented and locally verified | 403 unit/module, 9 API, 117 database, 100 public and signed-out browser cases including reruns. Lint, typecheck, build, boundaries and migration replay passed. Signed-in acceptance and external approvals remain open. Owner bootstrap and privacy and recovery form fixes verified locally. See the Phase 15 review record for outstanding browser and build checks. | — | [Implementation and manual checklist](docs/phase-15-acceptance.md) |
| 16 | Approved route-only amendment, 2026-12-30 | Complete within the approved public route scope | All 15 public checks passed. Full browser suite 114/115, then WebKit 23/23 on rerun | Company content and signed-in acceptance | [Phase 16 record](docs/decisions/phase-16-public-website.md) |
| Release 1 acceptance | Owner-authorized continuation after Phase 16 | Defect stabilization in progress on phase-acceptance-implementation | Partial verification recorded, dashboard routing tests passed, registration redirect retest pending | Signed-in workflows and external gates open | [Acceptance record](docs/phase-15-acceptance.md) |

**Historical status (2026-12-27):** Phases 0–10 are complete for their approved/reviewed or explicitly bounded scopes; Phase 5 is foundation-only, Phase 6 is the organization/commercial foundation rather than the complete institutional experience, Phase 7 is complete at its approved backend-foundation boundary, and Phase 8 is complete at the owner-directed currently enabled personal-learning boundary. Phase 8's outstanding full-scope acceptance criteria and Phase 7's unimplemented full-capability criteria remain explicit dependencies and are not represented as complete. Phase 9 is complete within §15.8. Phase 10 is complete within §16.8. Phase 11's approved evaluation-core implementation and verification handoff are recorded in §17.8 and its decision record; bounded completion remains pending repository-wide lint remediation and exit-criteria audit. Phase 12 is complete at the approved bounded credentials and learner-journey scope recorded in §18.7 and its decision record; authenticated browser verification of signed-in screens remains an explicit outstanding verification item, the pre-existing repository-wide lint baseline outside `src`/`tests` is recorded but not waived, and all deferred Phase 12 gates remain open. Phase 13 is complete at the approved institutional-workflows boundary recorded in §19.7 and its decision record, including the review follow-up fixes; authenticated browser verification of signed-in institution and learner screens remains an explicit outstanding verification item, `db:migrate:phase13` was not run, the pre-existing repository-wide lint baseline outside `src`/`tests` is recorded but not waived, and the deferred gates in Q10/Q21 remain open. Phases 14A–15 remain pending. Phase count is not a measure of Release 1 functionality. Independent company, legal, academic, operational, and later-phase approval gates remain open.

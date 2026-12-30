# Phase 16 · Release 1 public website

30 December 2026. The owner approved the route-only proposal on phase-16-implementation based on merged main 73f8966. This extends the public website within Release 1. The earlier CMS proposal, general enquiry intake, recruitment administration, uploads, paid services and changes to staff authority require separate approval.

## Implementation

- The existing home page, public resource search and institutional enquiry reuse the public navigation. The home and search pages share the footer. The enquiry links to contact, privacy and terms. Existing home anchors and the institutional submission action remain available.
- src/app/(website) adds /about, /products, /blog, /careers, /contact, /partners, /testimonials, /faq, /privacy and /terms. The route group composes the existing experience shell with the public footer. Page headings, cards, buttons and accordions reuse VocaClin primitives and the existing responsive design system. The supplied desktop and mobile home references informed the public layout.
- Products and FAQ reuse the homepage learning overview and questions. Contact sends the visitor to their email client using the approved care and feedback addresses, or to the existing institutional enquiry and authenticated data request routes. No message is sent by visiting a page.
- The blog contains one original English communication exercise. The article and career detail routes look up known slugs in src/features/website/website-content.ts. Unknown slugs render the website missing-page state. Careers has no company-confirmed listings. Partners and testimonials have honest empty states. No customer claim or job record was invented.
- Privacy and terms originally provided operational information pending draft wording. Both remain excluded from indexing and the sitemap until the company and legal authority supply approved text. These pages do not introduce legal acceptance or replace the authenticated data rights workflow.
- Metadata, robots and sitemap use the approved vocaclin.cv domain. Only public routes and known content are listed. The robots rules exclude private workspaces and authentication routes. Authorization remains with the existing server-side controls.

## Verification

30 December 2026 · phase-16-implementation

- pnpm lint --reporter=summary passed with 101 informational suggestions. pnpm typecheck, node scripts/check-boundaries.mjs and git diff --check passed.
- pnpm test passed 406 tests in 96 files. pnpm test:api passed nine tests in four files.
- pnpm test:database --maxWorkers=2 --testTimeout=90000 passed 117 tests in 31 files on an isolated MongoDB 8.0 replica set. The initial run timed out after the test server stopped. The full rerun passed after restarting the replica set, which was then shut down.
- pnpm build generated 114 pages with Turbopack. An earlier pnpm build --webpack compiled without the configured Tailwind loader. Its browser run exposed mobile overlay click failures. The standard build included the missing styles.
- pnpm test:e2e --config=/tmp/vc16-browser/built.config.ts --workers=2 --timeout=90000 uses temporary browser libraries and pnpm exec next start -p 32176 with a 20-second assertion timeout. Port 3000 was occupied. The browser runner logged NO_COLOR and host validation notices. The suite covers signed-out access and public navigation. Live account and company content verification remain separate.

The five-project run passed 114 of 115 tests, including all 15 Phase 16 cases in tests/e2e/phase16-public-website.spec.ts. Desktop WebKit exceeded the redirect limit during the Clerk handshake for /learn/goals. The isolated rerun with --workers=1 --project=webkit tests/e2e/learner/progress-and-learning-path.spec.ts reproduced the failure. The full project rerun passed 23 of 23 with pnpm test:e2e --config=/tmp/vc16-browser/built.config.ts --workers=1 --timeout=90000 --project=webkit. The intermittent redirect remains a regression risk. No tests were skipped.

The approved route work is complete. The next step is owner review of the local commit. Approved legal wording, verified opportunities, partner information and testimonials remain company inputs.

## Version 1.0 draft content update

30 December 2026. The supplied Privacy Policy and Terms of Service drafts replace the interim copy on /privacy and /terms. The repository stores each document separately in src/features/website with a version, nullable effective date and ordered sections. The shared legal document view uses the public layout, linked contents, section headings and return links. Registration, learner settings, personal data requests, institution settings, the public footer and institutional enquiry link to the drafts. Existing access and data request routes remain available.

Ricoz Innovation approval is pending. The drafts have no effective date. The existing repository review and release process can replace the document records after approval. Publication, effective dates, indexing and any acceptance requirement remain separate decisions. The update introduces no acceptance event, provider change or new permission.

The stored document records matched all 119 nonblank lines of each supplied draft after whitespace normalization. pnpm lint --reporter=summary (101 informational suggestions), pnpm typecheck, node scripts/check-boundaries.mjs, pnpm test (406), pnpm test:api (9), pnpm test:database --maxWorkers=2 --testTimeout=90000 (117 on a disposable replica set) and pnpm build (114 pages) passed. The comparison used Node's TypeScript support and reported a module type warning. The five-project run passed all 125 tests with pnpm test:e2e --config=/tmp/vc16-browser/built.config.ts --workers=1 --timeout=90000. The temporary production configuration used port 32176 and logged the same browser environment notices as the preceding run. Both new cases passed on all five projects. Signed-in account verification remains manual.

## Public route review

The crawler rules now cover the exact institution dashboard, its query strings and workspace paths while keeping the public enquiry crawlable. The header switches to its existing menu at 1080px and below. The FAQ page uses 1rem for questions and answers and adds six questions about access, invitations, deadlines, examinations, reporting and legal documents. The homepage retains its four questions. The Phase 16 row now renders inside the roadmap table.

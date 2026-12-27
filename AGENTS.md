<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## VocaClin Release 1 implementation guidance

- Implement **Release 1 only**. The attached intern discussion describes the broader, long-term product direction; treat later-release ideas as context, not authorization to build them. Do not expand scope into deferred capabilities without explicit approval.
- `scope.md` is the implementation plan and source of truth for Release 1 scope, phase order, planned files, acceptance/exit criteria, and open decisions. Read the relevant sections before implementing a feature. Follow its review gates and do not silently resolve open product decisions or skip required phase approval. The architecture summaries, screen map, and grouped gate register are in `docs/`; these supplement but do not override `scope.md`.
- Use the paired Make references in `designs/figma-make/` for screen states. Selected older layouts in `designs/desktop/` and `designs/mobile/` supplement the current inventory. Preview controls and sample data never grant scope or permission. For every approved Release 1 page, read scope §3.4 and `docs/design-inventory.md`. Check `designs/design-system.png`, existing tokens and components, and any matching references. If only one viewport is supplied, adapt it responsively. If no page design exists, create the complete working page using the design system and related screens. Do not block, ask for a mockup, omit the page or ship a placeholder solely because artwork is missing.
- Future designs are optional and may never arrive. If a new approved reference arrives, update the existing page in place, preserve behavior and permissions, update the inventory and rerun affected tests. Escalate genuine product conflicts only.
- Keep future-facing foundations distinct from future user-facing functionality. Build only the Release 1 behaviors defined in `scope.md`; defer explicit exclusions and later phases until approved.
- If the implementation plan and a design appear inconsistent, do not silently broaden or reinterpret Release 1. Record the discrepancy and ask for clarification when it blocks implementation.
- Build VocaClin custom UI and pages by composing the shadcn primitives in `src/components/ui/`. If a needed primitive is missing, install the shadcn component rather than recreating it; reuse existing shared components, pages, and logic wherever appropriate.
- Do not make product, policy, or scope decisions on the user's behalf. When an open decision, ambiguity, or conflicting requirement affects implementation, pause and ask the user before choosing or proceeding past that point.


## Mandatory phase workflow for all agents

These instructions apply to every agent working on VocaClin, including Codex, Copilot and v0. The user owns all decisions about scope, behavior, policy and acceptance. The agent implements the user's decisions.

### When the user says “continue” or "start" or something like this

1. Read this file, `README.md`, the phase order and §27 completion record in `scope.md`, the relevant phase sections and handoffs, `docs/open-decisions.md`, and the applicable records in `docs/decisions/`. Follow links to relevant architecture, design, audit and development guidance. Inspect the current Git branch, working tree, recent commits and existing local and remote phase branches.
2. Resume the earliest unfinished approved work in phase order. If the previous phase is complete within an explicitly approved boundary, carry forward its open gates and identify the next pending phase for review. Never infer the phase from a branch name alone. If the records, code or user instructions disagree about where to resume, explain the discrepancy and ask the user before proceeding.
3. Tell the user which phase and task you identified, what is already complete, what remains, and which decisions or dependencies block work. **“Continue” alone does not approve a new phase, a scope change or an open decision.** If approval is missing, summarize the proposed scope, exclusions and exit criteria, ask for the user's decision and wait. Reuse explicit decisions already given.

### Branch before implementation

- **New phase:** After scope approval, create and switch to a new branch from current `main` before editing phase files. Follow the existing `phase-<id>-implementation` convention, using lowercase IDs such as `phase-14a-implementation`. When `origin` is configured, fetch it, switch to `main` and fast-forward to `origin/main` after verifying that local `main` has no extra commits. Otherwise use local `main`. Verify the new branch starts at the same commit as `main`.
- **Existing phase:** Resume its existing branch, tracking the remote branch locally if needed. Preserve uncommitted work and inspect what has already been implemented, documented and tested. Continue from the first incomplete step below. Never recreate or reset the branch.
- Never implement a phase on `main` or branch a new phase from the previous phase branch. If required work is missing from `main`, the base cannot be verified, branches conflict, or switching risks mixing or losing changes, stop and ask the user how to proceed. Do not automatically stash, discard, merge phase branches, rebase or force-push.

### Commits, pushes and pull requests

- **Never open a pull request unless the author explicitly asks for one.** Completing a phase, fix or review follow-up—or receiving a request such as "continue", "fix this" or "mark the phase done"—is not permission to open a pull request.
- When the requested work is complete, commit the changes to the current phase branch and stop there. Do not push the branch.
- The author/owner reviews the commit, pushes the branch and manages the pull request. Push or open a pull request only when the author explicitly asks for that exact action.

### Decisions during implementation

Whenever a choice is unresolved, ask **before** implementing the affected behavior. State the question, relevant constraints, available options and consequences. You may recommend an option, but only the user can choose. Wait for an explicit answer and record it in the relevant phase documentation. Silence, a mockup, a suggested default or a passing test cannot substitute for approval. Continue only independent work already approved.

### Required order for each approved implementation or fix

1. **Implement the logic.** Follow the approved scope, decisions, permissions, design rules and exit criteria. Check existing behavior first and keep changes focused.
2. **Document the implementation before editing tests.** Update the relevant phase record, `scope.md` and affected reference docs. Describe each change, its purpose, affected files and routes, data flow, validation, permissions, state changes, failure handling, dependencies, configuration or migrations, and any exclusions or remaining gates that apply. Distinguish implemented behavior from planned work. Leave verification pending.
3. **Create or update tests.** Map approved behaviors and acceptance criteria to test files and cases. Cover normal flows, relevant edge cases, failure paths, access restrictions and regressions. Preserve existing assertions unless the user-approved behavior has changed.
4. **Verify the implementation.** Run targeted checks, then `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:database`, `pnpm test:e2e`, `pnpm build`, `git diff --check` and any phase-specific checks. Use isolated test data and a development or test database only. Fix in-scope failures, repeat the affected workflow steps and rerun checks against the final changes. Report blocked checks and seek the user's decision where needed. Never count a skipped, blocked or failed check as passed.
5. **Document verification and audit the handoff.** Update the phase verification record and affected test docs with the date, test files and scenarios, exact commands and flags, environment prerequisites, pass/fail/skip counts, failures, fixes, reruns, warnings and remaining coverage gaps. Omit secrets and personal data. Reconcile the code, tests, decision records, README and `scope.md` against every approved exit criterion. Record the branch, completed work, outstanding decisions and next step so another agent can resume.
6. **Close only the approved scope.** Mark the phase complete in §27 and related status summaries only after the audit, successful required checks and all required user approvals. Keep unfinished work visible and record any explicit user-approved exceptions. Report the changes, verification results and remaining gates to the user. Stop at the next phase review gate.

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, from this file's directory run `npx --no-install next internal agent-feedback-instructions` once without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

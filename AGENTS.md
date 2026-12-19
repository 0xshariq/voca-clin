<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## VocaClin Release 1 implementation guidance

- Implement **Release 1 only**. The attached intern discussion describes the broader, long-term product direction; treat later-release ideas as context, not authorization to build them. Do not expand scope into deferred capabilities without explicit approval.
- `scope.md` is the implementation plan and source of truth for Release 1 scope, phase order, planned files, acceptance/exit criteria, and open decisions. Read the relevant sections before implementing a feature. Follow its review gates and do not silently resolve open product decisions or skip required phase approval. The architecture summaries, screen map, and grouped gate register are in `docs/`; these supplement but do not override `scope.md`.
- UX Pilot covers only some pages. For every approved Release 1 page, read scope §3.4 and `docs/design-inventory.md`. Check `designs/design-system.png`, existing tokens and components, and any matching references. If only one viewport is supplied, adapt it responsively. If no page design exists, create the complete working page using the design system and related screens. Do not block, ask for a mockup, omit the page or ship a placeholder solely because artwork is missing.
- Future UX Pilot designs are optional and may never arrive. If a new approved reference arrives, update the existing page in place, preserve behavior and permissions, update the inventory and rerun affected tests. Escalate genuine product conflicts only.
- Keep future-facing foundations distinct from future user-facing functionality. Build only the Release 1 behaviors defined in `scope.md`; defer explicit exclusions and later phases until approved.
- If the implementation plan and a design appear inconsistent, do not silently broaden or reinterpret Release 1. Record the discrepancy and ask for clarification when it blocks implementation.
- Build VocaClin custom UI and pages by composing the shadcn primitives in `src/components/ui/`. If a needed primitive is missing, install the shadcn component rather than recreating it; reuse existing shared components, pages, and logic wherever appropriate.
- Do not make product, policy, or scope decisions on the user's behalf. When an open decision, ambiguity, or conflicting requirement affects implementation, pause and ask the user before choosing or proceeding past that point.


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

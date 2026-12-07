# All Project Cards Show Context Type Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every current portfolio project an explicit internal/external type and show that type on both project-card surfaces without removing the existing category label.

**Architecture:** Keep `ProjectItem.projectType` optional for future legacy records. Add explicit types to the current data in place, pass the optional type through the existing allowlisted homepage projection, and render one shared type badge in the `/projects/` listing and homepage stack. Do not infer type from URL, category, or whether a link is public.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, JSON content, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-all-project-types-design.md`

## Global Constraints

- Keep the current order and IDs of all 12 records.
- DAS Badung is External; the remaining 11 existing projects are Internal.
- Use only factual internal context values; for the CTF forensic challenge, leave context unspecified.
- Do not invent a client, team, role, fee, or engagement.
- Keep `projectType` optional in the schema for future and synthetic legacy records.
- Keep category visible and separate from the type badge.
- Do not send complete project records to the homepage client component; add only `projectType` to its existing projection.
- Do not change project titles, summaries, descriptions, links, images, fees, or production integrations in this task.
- Do not add/delete/reorder projects. Do not commit, push, merge, or deploy.
- Preserve unrelated local files, including `.claude/` worktree entries.

## Review Focus

- A record whose type is omitted in a future/legacy dataset remains valid and renders no fabricated badge — covered by the schema and badge unit tests in Task 1 and Task 2.
- Project classification must not follow `projectUrl` or `category` mechanically; verify the exact per-ID mapping below — covered by the Task 1 current-record type/context test.
- The first six homepage cards include the explicit type but no inactive metadata or full rich description — covered by the Task 2 projection test.
- Internal and external badges remain distinct from category labels on both card surfaces — covered by Task 2 component and E2E tests.
- Existing project identity and order remain stable while only intended type/context metadata is added — covered by the Task 1 ordered-ID assertion and final JSON diff review.

---

### Task 1: Mark Every Current Project with an Explicit Type

**Files:**
- Modify: `content/projects.json`
- Modify: `tests/unit/project-content.test.ts`

**Classification to persist:**

| Existing ID | Type | Internal context |
|---|---|---|
| `das-badung-interactive-flood-story-idn-times` | `external` | none |
| `cachyos-niri-daily-driver-linux-desktop` | `internal` | `personal`, contextLabel `Personal Linux desktop` |
| `mic-bot-class-accountability-bot` | `internal` | `competition`, no contextLabel (specific competition not verified) |
| `islet-dynamic-island-for-linux` | `internal` | `open-source` |
| `homelab-self-hosted-deployment-platform` | `internal` | `personal`, contextLabel `Personal homelab project` |
| `orbit-bioenergy-impact-tracker` | `internal` | `competition`, contextLabel `JA WE Challenge 2026` |
| `internext-xi-international-class-hub` | `internal` | `school`, contextLabel `Class hub` |
| `e-pilketos-school-council-e-voting` | `internal` | preserve its existing `school` context unchanged |
| `panduan-kuliah-luar-negeri-beasiswa-fully-funded-untuk-siswa-indonesia` | `internal` | `research`, contextLabel `University and scholarship research` |
| `devsecops-dashboard` | `internal` | preserve its existing `personal` context unchanged |
| `challenge-ctf-forensic-quasso-tv` | `internal` | leave unspecified |
| `personal-portfolio-website-development` | `internal` | `personal`, contextLabel `Personal project` |

- [ ] **Step 1: Write a failing data test** in `tests/unit/project-content.test.ts` named `assigns an explicit project type to all current records without changing their order`. Assert the exact 12-ID sequence above, assert the DAS ID is `external`, assert every other ID is `internal`, and assert only the supported contexts/context labels listed above. In the existing legacy-schema test, separately assert that parsing the synthetic `legacyProject` without `projectType` still succeeds.
- [ ] **Step 2: Run the focused test and confirm RED.** Run `pnpm --dir /home/claritys/homelab/coolify/RevPortfolioClaritys exec vitest run tests/unit/project-content.test.ts`. Expected: the new current-record type assertion fails for the nine currently untyped records; the legacy fixture remains schema-valid.
- [ ] **Step 3: Add only the missing `projectType` and supported internal context values** to the corresponding existing objects in `content/projects.json`. Do not edit any other field or reorder any object. Leave already-present DAS, Pilketos, and DevSecOps type/context values unchanged.
- [ ] **Step 4: Run the focused test and confirm GREEN.** Run the same focused Vitest command. Expected: all tests in `project-content.test.ts` pass.
- [ ] **Step 5: Validate the whole content file.** Run `pnpm --dir /home/claritys/homelab/coolify/RevPortfolioClaritys verify:content`. Expected: 12 projects and 0 errors.

### Task 2: Show Type Badges on Both Project-Card Surfaces

**Files:**
- Create: `src/components/site/project-type-badge.tsx`
- Modify: `src/lib/project-content.ts`
- Modify: `src/components/site/project-stack.tsx`
- Modify: `src/app/(site)/projects/page.tsx`
- Modify: `tests/unit/project-content.test.ts`
- Create: `tests/unit/project-type-badge.test.ts`
- Modify: `e2e/public.spec.ts`

**Interfaces:**
- `ProjectTypeBadge({ type }: { type?: ProjectType })` renders `Internal project` or `External project` with class `project-type-badge`; it renders nothing when `type` is absent.
- `homeProjectStackItems(projects)` adds only `projectType?: ProjectType` to its current output shape. It must not pass external/internal objects, fee, credits, or long description to the client.

- [ ] **Step 1: Add failing unit tests first.** Extend the homepage projection test to expect `projectType` and prove the projected JSON still excludes full descriptions, fee, client, internal organization/team, and credits. Add component tests asserting exact badge text for `internal` and `external`, and no rendered badge for `undefined`.
- [ ] **Step 2: Run focused unit tests and confirm RED.** Run `pnpm --dir /home/claritys/homelab/coolify/RevPortfolioClaritys exec vitest run tests/unit/project-content.test.ts tests/unit/project-type-badge.test.ts`. Expected: the projection lacks `projectType`, and the badge component is not yet available; no unrelated failures.
- [ ] **Step 3: Add failing E2E assertions** in `e2e/public.spec.ts`: on `/projects/`, assert the card count is 12, the ordered badge texts match the explicit type assigned to each project ID (one external DAS Badung card and eleven internal cards), and every existing category remains visible; on `/`, assert the six visible homepage badges correspond to the explicit types of the first six projects in the preserved source order and their category labels remain visible.
- [ ] **Step 4: Run the targeted E2E assertions and confirm RED.** Start/use the local built static Portfolio on port 3100 or 4400 and run the matching tests with the existing Playwright config pointed at that local server. Expected: badge locators are absent before implementation.
- [ ] **Step 5: Implement the narrow projection and badge.** Add only `project.projectType` to `homeProjectStackItems`; render the shared badge component beside the separate category label in both card surfaces. Leave detail metadata, card order, category text, navigation, and external URL behavior unchanged.
- [ ] **Step 6: Verify GREEN.** Rerun the focused Vitest command and the targeted project-card E2E cases on desktop/mobile/reduced-motion. Expected: all pass and each badge uses the explicit `projectType`, not URL or category inference.

### Task 3: Full Local Verification

**Files:** No planned source changes. If a failure proves a new defect from Tasks 1–2, stop and diagnose before editing; any needed fix requires a failing test first.

- [ ] **Step 1: Run Portfolio unit tests.** `pnpm --dir /home/claritys/homelab/coolify/RevPortfolioClaritys test` — expected all tests pass.
- [ ] **Step 2: Run lint and typecheck.** `pnpm --dir /home/claritys/homelab/coolify/RevPortfolioClaritys lint` and `pnpm --dir /home/claritys/homelab/coolify/RevPortfolioClaritys typecheck` — expected exit 0.
- [ ] **Step 3: Run content validation.** `pnpm --dir /home/claritys/homelab/coolify/RevPortfolioClaritys verify:content` — expected 12 projects and 0 errors.
- [ ] **Step 4: Build and verify static output.** Run `pnpm --dir /home/claritys/homelab/coolify/RevPortfolioClaritys build`, then `pnpm --dir /home/claritys/homelab/coolify/RevPortfolioClaritys verify:output` — expected 12 project routes, all sitemap URLs valid, and 0 output errors.
- [ ] **Step 5: Run public project E2E** on the built local output. Run all relevant project tests at desktop, mobile, and reduced-motion; report unrelated flaky tests by name rather than hiding them.
- [ ] **Step 6: Run `git diff --check`** in the Portfolio primary checkout and review the final `content/projects.json` diff. Expected: only the 9 missing types and supported internal contexts changed in data; same 12 IDs/order; no fees or newly invented sensitive metadata.
- [ ] **Step 7: Confirm no Git publication actions.** Leave all changes uncommitted and unpushed; do not merge or deploy.

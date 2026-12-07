# All Project Cards Show Context Type

## Intent
Make the existing portfolio consistent with the new context-aware project model so every current project card states whether the work is internal or external. This makes the distinction visible before a visitor opens a case study.

## Goals
- Set an explicit `projectType` on every existing project record, without adding, deleting, reordering, or otherwise rewriting records.
- Show a small `Internal project` or `External project` badge on both `/projects/` cards and the six-card homepage project stack.
- Keep the existing category label visible as a separate piece of information.
- Pass the type through the existing narrow homepage projection; do not send complete project records to the client component.
- Preserve the optional type schema for future and test legacy records; the change is to the current data, not a breaking schema requirement.

## Classification proposal
Use the existing project descriptions, repository links, categories, and previously verified attribution to classify the 12 current records. DAS Badung is External. The remaining 11 are Internal. For supported internal contexts, add a context only where the current record already supports it: personal homelab/Linux work, school/class projects, competitions, open-source work, or research. Do not invent a client, team, role, fee, or engagement. For the CTF forensic challenge, mark Internal; leave the optional context unspecified because the public source establishes authorship but not a specific competition or commission.

## Approaches considered
1. **Badge only on `/projects/`.** Smallest change, but homepage cards would still omit the distinction.
2. **Badge on both project-card surfaces (selected).** Adds the same short type cue to the listing and homepage stack, keeps category as a separate label, and gives consistent context across both card layouts. The homepage projection adds only the single `projectType` value.
3. **Infer type from category or URL at render time.** Rejected because a public repository/site URL does not imply client work, and categories cannot reliably distinguish personal/internal work from commissioned work.

## Data and visual treatment
- Keep the current order and IDs of all 12 records.
- Add `projectType` to each record. Add only factual `internal.context` metadata where appropriate and supported; do not assign external/client metadata to internal projects.
- Badge wording: `Internal project` / `External project`; category remains unchanged and is displayed separately.
- No changes to project titles, summaries, long descriptions, links, images, fees, or production integrations beyond type/context metadata.

## Non-goals
- No new projects, deletions, migration framework, schema tightening, redesign, client attribution, fee publication, commit, push, merge, or deployment.
- Do not infer type from `projectUrl` or alter a project's link to influence classification.

## Verification
- Unit tests cover the homepage projection carrying the explicit type.
- Public E2E covers type badges on the homepage stack and project listing, all 12 cards/order, and the typed detail context.
- Run Portfolio unit tests, lint, typecheck, content verification, production build/output verification, targeted project E2E, and `git diff --check`.
- Confirm `content/projects.json` still contains the same 12 IDs in the same order and only intended type/context fields change.

## Decision status
Approved by user on 2026-12-07 after choosing to continue with the recommended approach: option 2, badges on both project-card surfaces. Implementation is described in `docs/superpowers/plans/2026-12-07-all-project-types.md`.

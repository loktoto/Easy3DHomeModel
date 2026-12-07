# Repository instruction inventory

The source inventory uses Git blob bytes at `63435456b486fed4c2fa0fc415f392dc6cc86054`. The evaluation covers repository-authored instructions. User guides, issue forms and historical records have audiences beyond a coding agent. Claims inside mixed-purpose files are included below where they could direct engineering work.

## Claim classifications

| Source | Restates code, types or configuration | Mechanically enforceable | Irreducible judgment or human use |
| --- | --- | --- | --- |
| Working agreements supplied in chat | — | — | Preserve unrelated work and established flows. Back up broad edits outside discovery paths. Build when requested. Publication, purchases and destructive actions need task authorization. Common to every replicate. |
| CONTRIBUTING.md | Static editor, install/test commands, dependency footprint | Syntax, unit, standalone parity, two-browser E2E, schema and storage behavior, cloud default | Scope the issue, explain changes, redact customer examples and decide whether screenshots establish visual acceptance. |
| docs/DEVELOPMENT.md | Root source map, artifact names, test invocations, hosted workflow branches | Stable paths, canonical routes, exact standalone bytes, metre/JSON/storage compatibility, privacy of deployment contents and cloud default | Keep public paths usable for existing users. Choose migration and rollback when behavior changes. Decide whether examples are safe to publish. |
| docs/QA_ACCEPTANCE.md | Job and artifact names | Exact revision gates, source and packed browser checks, artifact availability | Inspect screenshots for actual defects and state whether a physical device was involved. Close issues when the reported behavior is resolved. |
| docs/RELEASE_GATE.md | Public origin and default cloud/product state | Exact revision, allow-list, public privacy checks | Review a change before promotion and preserve origin-specific data during migration. |
| docs/RELEASING.md | Artifact names, issue command syntax, hosted workflow jobs | Version uniqueness, package checksums, exact main/live revision, dry-run behavior, publish-only authorization gates in hosted workflow | Owner review and publication intent, repository presentation, deployment and rollback judgment. A local release needs the same artifact verification when hosted Actions is unavailable. |
| docs/REPOSITORY_MAP.md | Stable path list, owner layout and generated inventory | Path classification, published asset list, standalone and ZIP parity | Navigation for contributors. Preserve bookmarked origins during changes. |
| docs/TESTING.md | Current commands and browser matrix | Route/save/export behaviors and report capture | Historical screenshots as reference, exact-revision evidence interpretation and limits of device emulation. |
| docs/WORKER_RELEASE.md | Artifact builder commands, named legacy target | Public route and byte checks, deployed SHA, cloud disabled, rollback revision identity | Keep the origin for users' local projects, choose when to promote or roll back and confirm which host receives traffic. |
| docs/README.md | File names already visible in the repository | Relative document links | Human navigation by audience and intent. |
| scripts/README.md | Inputs, outputs and invocations | Release/parity checks | Where maintainers find the entry point. |
| tests/README.md | Browser projects, scenario selection, schedule, run-ID and deduplication implementation | Test commands, checked routes, schedules, evidence generation | Interpret run quality and distinguish emulation from hardware verification. |
| docs/CLOUD_SETUP.md | Migration order, public settings format, local stack, auth/sync implementation | Reject privileged keys before network, no default public config, compare-and-swap and sharing policy tests | Choose a dedicated project, SMTP/auth configuration and security review. Rotate a previously exposed key. |
| docs/SOCIAL_PREVIEW.md | Format, metadata routes and build command | Canonical URLs, hreflang, image size/MIME and allow-list | Owner controls GitHub's social image. Decide whether public promotion reflects the deployed release. |
| docs/PRODUCT_LAUNCH.md | Current free implementation and MIT license | Free features and cloud opt-in regression | Keep product free, prioritize privacy and use only maintainer-provided donation channels. |
| .github/ISSUE_TEMPLATE/*.md and pull request template | Workflow names, where to find evidence | Formatting and required evidence fields can be structured | Reporter steps, privacy and visual findings need a human description. |
| README.md, docs/USER_GUIDE*.md, welcome/README.md and docs/support/README.md | Feature availability, current links and product mechanics | Guide links, artifact URLs and smoke-tested UI labels | Public onboarding, troubleshooting and voluntary support. |
| docs/UX_E2E_AUDIT.md, evidence/README.md and evidence/uat-*/REPORT.md | Historical fixtures and snapshots | Current versions of repeatable repro steps can be executable regressions | Archive of what was observed, severity and why design decisions were made. |
| robots.txt and evidence trace text inputs | Search policy and test fixture data are already consumed as machine inputs | Deploy allow-list and test fixture behavior | — |

The tracked revision contains no `AGENTS.md`, `SKILL.md`, Cursor rules or similar repository instruction files. Four ignored `.workbuddy-ai/memory/*.md` files exist in the user's working directory. They belong to local working history and were kept out of the clean-commit ablation. No host skill was part of the repository treatment.

## Baseline files and byte counts


| File | Git blob bytes |
| --- | ---: |
| `.github/ISSUE_TEMPLATE/bug_report.md` | 714 |
| `.github/ISSUE_TEMPLATE/feature_request.md` | 483 |
| `.github/pull_request_template.md` | 937 |
| `CONTRIBUTING.md` | 2123 |
| `README.md` | 6584 |
| `docs/CLOUD_SETUP.md` | 1256 |
| `docs/DEVELOPMENT.md` | 3557 |
| `docs/PRODUCT_LAUNCH.md` | 394 |
| `docs/QA_ACCEPTANCE.md` | 875 |
| `docs/README.md` | 766 |
| `docs/RELEASE_GATE.md` | 583 |
| `docs/RELEASING.md` | 4296 |
| `docs/REPOSITORY_MAP.md` | 3521 |
| `docs/SOCIAL_PREVIEW.md` | 955 |
| `docs/TESTING.md` | 1656 |
| `docs/USER_GUIDE.md` | 7423 |
| `docs/USER_GUIDE.zh-Hant.md` | 5420 |
| `docs/UX_E2E_AUDIT.md` | 13480 |
| `docs/WORKER_RELEASE.md` | 1532 |
| `docs/support/README.md` | 745 |
| `evidence/README.md` | 1285 |
| `evidence/uat-2026-12-01/REPORT.md` | 3513 |
| `evidence/uat-2026-12-01/after/inputs/trace-invalid.txt` | 12 |
| `evidence/uat-2026-12-01/before/inputs/trace-invalid.txt` | 12 |
| `evidence/uat-2026-12-02/REPORT.md` | 2916 |
| `robots.txt` | 73 |
| `scripts/README.md` | 694 |
| `tests/README.md` | 2544 |
| `welcome/README.md` | 777 |
| `.workbuddy-ai/memory/2026-12-01.md` (ignored local file) | 491 |
| `.workbuddy-ai/memory/2026-12-02.md` (ignored local file) | 1568 |
| `.workbuddy-ai/memory/2026-12-03.md` (ignored local file) | 4428 |
| `.workbuddy-ai/memory/2026-12-07.md` (ignored local file) | 2795 |

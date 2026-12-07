# Where everything lives

[Home](../README.md) · [Contributing](../CONTRIBUTING.md) · [QA acceptance](QA_ACCEPTANCE.md)

Find the relevant files without understanding Git internals.

## I just want to use Easy3DHome

Open [the project homepage](../README.md). To use a local copy, [download ZIP](https://github.com/loktoto/Easy3DHomeModel/archive/refs/heads/main.zip), extract the entire folder and open `index.html`. The repository is public. After downloading, no Node.js, terminal or account is needed to open the editor. Keep the accompanying files in place.

## At a glance

```text
Easy3DHomeModel/
├── index.html, style.css, studio.webp  # Editor entry and artwork
├── app.js, ui.js                     # User workflows and UI
├── core.js, renderer.js              # Geometry and canvas
├── i18n.js                           # Languages
├── cloud.js, cloud-config.js         # Optional cloud
├── easy-home-3d-standalone.html      # Generated offline snapshot
├── backend/                         # SQL migrations
├── docs/
│   ├── maintainers/                 # Product and deployment policy
│   └── support/                     # Voluntary support
├── evidence/                        # Historical screenshots and reports
├── scripts/                         # Build and packaging
├── tests/
│   ├── docs/                        # README visual tests and config
│   └── e2e/                         # Browser tests
├── welcome/                         # Localized landing pages
└── .github/                         # CI and contribution templates
```

Selected paths; root configuration and metadata omitted for readability.

## Repository map

| Location | What it contains |
| --- | --- |
| [README.md](../README.md) | Product introduction and getting started |
| [index.html](../index.html) | Editor entry point |
| [style.css](../style.css) | Editor styles |
| [app.js](../app.js), [ui.js](../ui.js) | Editor interactions, local projects and UI |
| [core.js](../core.js) | Geometry and serialization |
| [renderer.js](../renderer.js) | 2D / 3D rendering |
| [i18n.js](../i18n.js) | Language catalog |
| [cloud.js](../cloud.js), [cloud-config.js](../cloud-config.js) | Optional cloud client/configuration |
| [backend/](../backend/) | Self-hosted database schema; excluded from public site |
| [welcome/](../welcome/) | Public landing pages |
| [docs/](../docs/) | Guides, QA and [maintainer policies](maintainers/README.md) |
| [evidence/](../evidence/README.md) | Historical screenshots and reports |
| [tests/](../tests/README.md) | Automated tests |
| [scripts/](../scripts/README.md) | Standalone build |
| [.github/workflows/](../.github/workflows/) | CI and conditional deployment |
| [package.json](../package.json), [playwright.config.mjs](../playwright.config.mjs) | Developer test configuration |
| [easy-home-3d-standalone.html](../easy-home-3d-standalone.html) | Checked-in standalone; CI verifies byte-for-byte parity with built standalone and offline ZIP |
| [robots.txt](../robots.txt), [sitemap.xml](../sitemap.xml), `.nojekyll` | Static deployment and search metadata |
| [LICENSE](../LICENSE), [CONTRIBUTING.md](../CONTRIBUTING.md), `.gitignore` | Project maintenance |

## Why source files remain in the root

The static entry point uses relative JS/CSS paths; the standalone builder reads these files directly. The browser tests serve the repository root, and deployment currently uses root-based URLs. Moving these files requires coordinated changes to all those consumers and active feature branches. Retain the existing public URLs for old bookmarks and offline users. The build gate classifies every tracked path and rejects unclassified root files or non-allow-listed public assets. Public asset isolation and release work are tracked in [#30](https://github.com/loktoto/Easy3DHomeModel/issues/30).

## Automated inventory

Run `python3 scripts/build-site.py && python3 scripts/check-repo-layout.py`. The generated `dist/repository-inventory.json` lists every tracked file by role. Public site contents and offline bundle parity are verified in CI. Historical evidence and backend sources are never included in the deployable site.

## Find current status

[Open issues](https://github.com/loktoto/Easy3DHomeModel/issues) · [Pull requests](https://github.com/loktoto/Easy3DHomeModel/pulls) · [CI](https://github.com/loktoto/Easy3DHomeModel/actions)

A merged feature is not necessarily deployed. Historical screenshots are not current acceptance evidence. See [QA rules](QA_ACCEPTANCE.md).

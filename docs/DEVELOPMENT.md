# Development and deployment

[Home](../README.md) · [Contributing](../CONTRIBUTING.md) · [Testing](TESTING.md)

## Source layout

The root files are intentionally kept in place: the static deployment, standalone builder, offline ZIP and existing feature branches depend on these paths.

| Path | Purpose |
| --- | --- |
| `index.html` / `style.css` | Editor structure and responsive styles |
| `i18n.js` | UI language catalog |
| `core.js` | Geometry, data model, safe serialization |
| `renderer.js` | 2D drawing and 3D rendering |
| `app.js` / `ui.js` | Editor interactions, local storage and projects |
| `cloud.js` / `cloud-config.js` | Optional cloud client and public configuration |
| `backend/` | Self-hosted database migrations; never deploy as static assets |
| `easy-home-3d-standalone.html` | Generated standalone snapshot; CI verifies parity with modular source and offline ZIP |
| `welcome/` | Product landing pages and language variants |
| `scripts/` | Standalone build tooling |
| `tests/` | Node unit and Playwright browser tests |
| `evidence/` | Historical screenshots, synthetic plans and QA reports |
| `docs/` | User and contributor documentation |
| `.github/workflows/` | CI and conditional Pages deployment |

## Architecture

Native HTML/CSS and JavaScript, separate geometry and serialization, and Canvas 2D/perspective 3D rendering. Browser storage and JSON backups support local-first use; optional Supabase/PostgreSQL cloud services are separate from the public static deployment. The core editor has no npm runtime dependencies. This is a lightweight planning renderer, not a photorealistic or certified CAD engine.

## Run and test

Open `index.html` directly, or serve the repository with a local static server. The editor has no npm runtime dependencies; Node.js, Python 3 and Playwright are needed for development/testing.

```bash
node --check i18n.js
node --check core.js
node --check renderer.js
node --check app.js
node --check ui.js
npm install
npm run test:unit
npm run build
npx playwright install --with-deps chromium webkit
npm run test:e2e
```

The Python builder generates `dist/easy-home-3d.html` and `dist/easy-home-3d-convika.zip` (ZIP contains `index.html`). The CI artifact is named `easy-home-3d-convika`. Keep modular source authoritative and rebuild the standalone after source changes. See [release guide](RELEASING.md).

## Deployment

- **GitHub Pages:** repository owners can enable Settings → Pages → Build and deployment → Source: GitHub Actions. The existing workflow checks whether Pages is enabled before publishing. Expected URL: https://loktoto.github.io/Easy3DHomeModel/ — not confirmed live as of 27 November 2026.
- **Cloudflare:** primary site at https://easy3dhome.pages.dev/. Check its /version.json against the approved commit. Legacy Worker remains available for origin-specific data migration. See [Worker release](maintainers/WORKER_RELEASE.md).
- **Other static hosts:** run `python3 scripts/build-site.py` and deploy only `dist/site/`, or build a single HTML file. Never publish the whole checkout.

Production readiness is tracked in [#30](https://github.com/loktoto/Easy3DHomeModel/issues/30). Verify all public links, editor entry points, language landing pages, mobile/desktop navigation and rollback before release.

## Data and compatibility

Internal geometry uses metres. Keep persisted schema, localStorage keys and import/export compatibility unless a tested migration is provided. Use only synthetic plans in tests. Do not include private original-prototype data, addresses, tokens or cloud credentials. Optional cloud features are free and self-hostable. The public build is local-only until a dedicated hosted Supabase instance is configured. See [Cloud setup](CLOUD_SETUP.md).

Follow [QA acceptance](QA_ACCEPTANCE.md) before merging changes.

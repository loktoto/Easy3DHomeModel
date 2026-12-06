<div align="center">

# Easy3DHome

**Plan your space. Make it fit. See it in 3D.**

Free, MIT-licensed 2D floor plan and 3D home planner for homeowners, renters, designers and anyone arranging a room. Use the online editor without creating an account.

[![Open planner](https://img.shields.io/badge/OPEN-FREE%20ONLINE%20PLANNER-167D6B?style=for-the-badge)](https://easy3dhome.pages.dev/)
[![Offline ZIP](https://img.shields.io/badge/DOWNLOAD-OFFLINE%20ZIP-34495E?style=for-the-badge)](https://github.com/loktoto/Easy3DHomeModel/releases/latest/download/Easy3DHome-offline.zip)
[![Buy me a coffee](https://img.shields.io/badge/SUPPORT-BUY%20ME%20A%20COFFEE-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black)](docs/support/README.md)

[![MIT license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Build](https://github.com/loktoto/Easy3DHomeModel/actions/workflows/site.yml/badge.svg)](https://github.com/loktoto/Easy3DHomeModel/actions/workflows/site.yml)
[![Browser tests](https://github.com/loktoto/Easy3DHomeModel/actions/workflows/e2e.yml/badge.svg)](https://github.com/loktoto/Easy3DHomeModel/actions/workflows/e2e.yml)

[Features](#what-you-can-do) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Developers](#developers) · [Support](#support-the-project)

[English](docs/USER_GUIDE.md) · [繁體中文](docs/USER_GUIDE.zh-Hant.md) · [简体中文](docs/QUICKSTART_LANGUAGES.md#zh-hans) · [Español](docs/QUICKSTART_LANGUAGES.md#es) · [日本語](docs/QUICKSTART_LANGUAGES.md#ja) · [Deutsch](docs/QUICKSTART_LANGUAGES.md#de) · [Français](docs/QUICKSTART_LANGUAGES.md#fr) · [한국어](docs/QUICKSTART_LANGUAGES.md#ko) · [Português](docs/QUICKSTART_LANGUAGES.md#pt)

<img src="evidence/v1.1.0-two-floor-3d.png" alt="Actual 3D editor showing a two-floor home" width="900">

*Actual v1.1.0 editor, synthetic two-floor example captured on the public site (commit bfc413b).*

</div>

## Quick start

| Online — recommended | Offline — desktop |
| --- | --- |
| [Open Easy3DHome](https://easy3dhome.pages.dev/) | [Download the release ZIP](https://github.com/loktoto/Easy3DHomeModel/releases/latest/download/Easy3DHome-offline.zip) |
| Modern browser, no account required. | Extract the whole ZIP, then open index.html. No runtime installation required. |

> **Repository access:** This GitHub repository is currently private. The online planner is intended for public use; GitHub downloads, source, issues and contributions require repository access until the owner changes visibility. [Check deployment revision](https://easy3dhome.pages.dev/version.json).

1. **Draw:** Start with a blank project, template or home wizard. Alternatively trace an image using a known measurement.
2. **Arrange:** Add walls, doors, windows and furniture. Enter real dimensions and rotate or lock objects.
3. **Inspect:** Switch from 2D to 3D, measure clearances and review warnings.
4. **Save:** Export JSON for an editable backup, or export PNG / a scaled PDF for sharing.

[Follow the illustrated examples and beginner guide](docs/USER_GUIDE.md) · [Multilingual quick starts](docs/QUICKSTART_LANGUAGES.md)

## See it in action

### 2D — design with dimensions

<img src="evidence/v1.1.0-ground-floor-2d.png" alt="Actual dimensioned 2D floor plan with furniture" width="900">

*Actual v1.1.0 ground-floor example from the same synthetic layout.*

### Desktop and mobile

| Desktop 3D | Mobile editor |
| --- | --- |
| <img src="evidence/ui-redesign/desktop-3d.png" alt="Historical desktop 3D editor capture" width="580"> | <img src="evidence/ui-redesign/mobile-3d.png" alt="Historical mobile 3D editor capture" width="260"> |

*Historical browser screenshots, not current-release acceptance evidence. On a phone, scroll the tool bar, pinch to zoom and open the properties inspector.*

[More screenshots and evidence](docs/TESTING.md) · [Current CI runs](https://github.com/loktoto/Easy3DHomeModel/actions)

## What you can do

| Area | Capabilities |
| --- | --- |
| Floor plans | Draw rooms and walls, place doors/windows, measure lengths, annotate area, scale, compass and openings. |
| Furniture | Add, move, rotate, resize, duplicate, lock and delete; edit width, depth and height. |
| 3D & floors | Inspect layouts in 3D; up to five floors; one- or two-floor home wizard. |
| Import & trace | Trace a local image, calibrate scale, adjust opacity; import editable JSON. |
| Projects | Multiple local projects, autosave, undo/redo, snapshots and local version history. |
| Export | Editable JSON, high-resolution PNG, scaled PDF, shopping/budget CSV, optional report branding. |
| Planning | Clearance and collision warnings, furniture shopping list, renovation budget and client/project details. |
| Preferences | Light/dark themes, metres/cm/mm/ft-in, responsive layout and nine language options. |
| Optional cloud | Self-hosted sync, sharing and version history; disabled in the public build unless configured. |

**Languages:** English, 繁體中文 and 简体中文; Español, 日本語, Deutsch, Français, 한국어 and Português are beta. [Language landing pages](welcome/README.md) · [Translate or improve a language](CONTRIBUTING.md).

**Useful for:** planning a move, testing furniture before buying, comparing renovation layouts, small apartments, multi-floor houses and sharing early design ideas.

## How it works

```mermaid
flowchart LR
    A[Draw or trace plan] --> B[Geometry and project model]
    F[Furniture and dimensions] --> B
    B --> C[2D and 3D renderer]
    B --> D[Local projects and snapshots]
    B --> E[JSON / PNG / PDF / CSV]
    D -. optional configured backend .-> G[Self-hosted cloud]
```

The browser editor uses HTML, CSS and JavaScript. Geometry is stored in metres; the renderer draws the same model in 2D and 3D. Plans are saved locally by default, and JSON backups can be transferred between devices. No npm runtime installation is required.

**Privacy and limits:** clearing browser data or switching browser profiles/origins can make local plans unavailable. Export JSON backups regularly. Public hosting may retain ordinary access logs. The planner is not a certified survey, structural design tool or building-code compliance checker; verify real-world measurements and printed scale.

If you used the [legacy site](https://easy-home-3d-open-source.bballinbrowser-loktoto.workers.dev/), export JSON there and import on the current site; browser storage is origin-specific.

## Developers

Clone once you have repository access. Node.js, Python 3 and Playwright are development/test tools, not requirements for everyday editing.

```bash
git clone https://github.com/loktoto/Easy3DHomeModel.git
cd Easy3DHomeModel
python3 -m http.server 8000
```

Open http://localhost:8000 in your browser. In another terminal:

```bash
npm install
npm run test:unit
npm run build
npx playwright install chromium webkit
npm run test:e2e
```

Linux CI may need `npx playwright install --with-deps chromium webkit`. For public self-hosting, build the allow-listed site using `python3 scripts/build-site.py` and publish only `dist/site/`, not the repository checkout.

| Source | Responsibility |
| --- | --- |
| [core.js](core.js) | Geometry, model and serialization |
| [renderer.js](renderer.js) | 2D and 3D rendering |
| [app.js](app.js) · [ui.js](ui.js) | Editor interactions, projects and UI |
| [i18n.js](i18n.js) | Language catalog |
| [cloud.js](cloud.js) · [backend](backend/) | Optional cloud adapter and migrations |
| [scripts](scripts/) · [tests](tests/) | Build, packaging and verification |

[Developer guide](docs/DEVELOPMENT.md) · [Cloud setup](docs/CLOUD_SETUP.md) · [Repository map](docs/REPOSITORY_MAP.md) · [Release guide](docs/RELEASING.md)

## Free and open source

There are no paid feature tiers or subscription requirements. All editor features remain free under the [MIT License](LICENSE). Cloud hosting infrastructure may have its own costs. Anyone with access to the source may use, modify and redistribute it subject to the license.

## Support the project

[![Buy me a coffee](https://img.shields.io/badge/BUY%20ME%20A%20COFFEE-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black)](docs/support/README.md)

If Easy3DHome helps you, a star, bug report, translation, contribution or voluntary donation is appreciated. Support options are the maintainer's existing [PayMe, FPS, Binance Pay and network-specific crypto details](docs/support/README.md), shared with ArtQR Studio. Donations never unlock features. No third-party payment account is required to use the editor.

## Need help?

| Goal | Resource |
| --- | --- |
| Learn and troubleshoot | [English guide](docs/USER_GUIDE.md) · [繁體中文](docs/USER_GUIDE.zh-Hant.md) · [More languages](docs/QUICKSTART_LANGUAGES.md) |
| Report a bug / suggest a feature | [GitHub issues](https://github.com/loktoto/Easy3DHomeModel/issues/new/choose) |
| Contribute code, docs or translations | [Contributing](CONTRIBUTING.md) |
| Report a security problem | [Security policy](.github/SECURITY.md) |
| Inspect QA and releases | [Testing](docs/TESTING.md) · [Acceptance rules](docs/QA_ACCEPTANCE.md) · [Releases](https://github.com/loktoto/Easy3DHomeModel/releases) |
| Browse all documentation | [Documentation index](docs/README.md) |

---

<div align="center">

Designed for anyone who wants to make better use of their space.

[Open Easy3DHome](https://easy3dhome.pages.dev/) · [Star the project](https://github.com/loktoto/Easy3DHomeModel) · [MIT License](LICENSE)

</div>

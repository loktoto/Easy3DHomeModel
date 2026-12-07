<div align="center">

# Easy3DHome

**Plan your home, not your subscription.**

Free, open-source 2D floor planning and 3D home design. Measure your space, arrange furniture, check clearances and estimate renovation costs — right in your browser.

**No sign-up · No installation · No paid feature tiers · Local-first**

[![Open planner](https://img.shields.io/badge/OPEN-ONLINE%20DEMO-167D6B?style=for-the-badge)](https://easy3dhome.pages.dev/)
[![Download](https://img.shields.io/badge/DOWNLOAD-OFFLINE%20ZIP-34495E?style=for-the-badge)](https://github.com/loktoto/Easy3DHomeModel/releases/latest/download/Easy3DHome-offline.zip)

[User guide](docs/USER_GUIDE.md) · [繁體中文教學](docs/USER_GUIDE.zh-Hant.md) · [Features](#from-a-rough-sketch-to-a-measured-plan) · [Developer guide](docs/DEVELOPMENT.md) · [Support](#support-the-project)

[![MIT license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Build](https://github.com/loktoto/Easy3DHomeModel/actions/workflows/site.yml/badge.svg)](https://github.com/loktoto/Easy3DHomeModel/actions/workflows/site.yml)
[![Browser tests](https://github.com/loktoto/Easy3DHomeModel/actions/workflows/e2e.yml/badge.svg)](https://github.com/loktoto/Easy3DHomeModel/actions/workflows/e2e.yml)
[![Release](https://img.shields.io/github/v/release/loktoto/Easy3DHomeModel)](https://github.com/loktoto/Easy3DHomeModel/releases/latest)

<img src="evidence/v1.1.0-two-floor-3d.png" alt="Actual 3D editor showing a two-floor home" width="900">

*Actual Easy3DHome v1.1.0 editor: synthetic two-floor example captured on the public site (commit `bfc413b`).*

</div>

## Why Easy3DHome?

| Your goal | What makes Easy3DHome useful |
| --- | --- |
| **Design without paying for upgrades** | Up to five floors, dimensioned plans, high-resolution PNG, scaled PDF printing and budget tools are part of the free editor. |
| **Start immediately** | Open the web app without an account or installation. The downloadable editor also runs locally. |
| **Keep control of your plans** | Local autosave and portable JSON backups; no cloud account required for the core editor. |
| **Measure before buying** | Trace and calibrate a floor plan, enter real furniture dimensions and check approximate collisions and clearances. |
| **Plan the renovation, not just the picture** | Combine room design, shopping lists, renovation budgets and printable reports in one workflow. |
| **Take the tool anywhere** | Self-contained HTML includes the editor's CSS, scripts and artwork; keep a copy for offline work or self-host under MIT. |

[Open the free planner](https://easy3dhome.pages.dev/)

## Start designing

| Online | Offline |
| --- | --- |
| [Open Easy3DHome](https://easy3dhome.pages.dev/) | [Download the release ZIP](https://github.com/loktoto/Easy3DHomeModel/releases/latest/download/Easy3DHome-offline.zip) |
| Use a modern browser. No account required. | Extract the entire folder, then open `index.html`. |

Use the planner at [easy3dhome.pages.dev](https://easy3dhome.pages.dev/) without signing in. The repository is public. Download the [single HTML file](https://github.com/loktoto/Easy3DHomeModel/releases/latest/download/Easy3DHome.html) or the ZIP; the offline editor runs locally without signing in. See [release notes and checksums](https://github.com/loktoto/Easy3DHomeModel/releases/latest). The tagged release, main branch and live site may differ. [Deployment status](https://easy3dhome.pages.dev/version.json). Existing users of the [legacy URL](https://easy-home-3d-open-source.bballinbrowser-loktoto.workers.dev/) should export their projects as JSON there and import them on the new site; browser storage is isolated by origin. The legacy site remains available.

## From a rough sketch to a measured plan

**Start from scratch** with the home wizard, or **trace an existing plan** from an image and calibrate its scale using a known measurement. Switch between 2D editing and 3D as you refine the space. Save a JSON backup to move the plan between browsers or devices.

### Editing and exports

| | |
| --- | --- |
| **Draw in 2D** — rooms, walls, doors and windows | **Explore in 3D** — rotate and inspect your layout |
| **Use real dimensions** — edit sizes and positions | **Arrange furniture** — move, rotate, lock and duplicate |
| **Build multiple floors** — up to five levels | **Start faster** — home wizard and design templates |
| **Save your work** — local autosave and JSON backups | **Share a picture** — high-resolution PNG export |
| **Trace an existing plan** — calibrate an image with a known distance | **Print a plan** — scaled PDF and optional report branding |
| **Estimate costs** — furniture shopping list and renovation budget | **Manage projects** — client details and local version history |
| **Bluetooth laser metering** — Leica DISTO, Bosch GLM, BLE & HID input | **LiDAR scan import** — iPhone/iPad Pro OBJ, PLY, GLB, USDA, USDZ, RoomPlan JSON & WebXR AR |
| **Check your layout** — clearance and collision warnings | **Plan annotations** — area estimates, north arrow, scale and openings |
| **Choose your preferences** — light/dark themes and m/cm/mm/ft-in units | **Work in your language** — nine editor language options (six in beta) |

<img src="evidence/v1.1.0-ground-floor-2d.png" alt="Actual dimensioned 2D floor plan with furniture" width="900">

*Actual v1.1.0 ground-floor example from the same synthetic layout. [See testing evidence and current CI results](docs/TESTING.md).*

**Languages:** English · 繁體中文 · 简体中文 · Español (beta) · 日本語 (beta) · Deutsch (beta) · Français (beta) · 한국어 (beta) · Português (beta). See [landing pages](welcome/README.md).

Sensor features depend on compatible hardware, file formats and browser capabilities; scan import is not a guarantee of automatic or survey-grade reconstruction.

## Your first room, in three steps

1. **Lay out the room.** Draw it in 2D or start from the home wizard.
2. **Make it fit.** Add doors, windows and furniture, then enter the real dimensions.
3. **Check and save.** Switch to 3D to inspect the layout, then export a JSON backup.

[Read the beginner guide →](docs/USER_GUIDE.md)

## Free and open source. Always.

Easy3DHome is licensed under [MIT](LICENSE). There are no paid feature tiers or subscription requirements. The local editor works without an account, and your plans stay in your browser by default.

Optional cloud sync, sharing and version history are available for [self-hosted setups](docs/CLOUD_SETUP.md). They are disabled in the public build until configured. [See the roadmap](https://github.com/loktoto/Easy3DHomeModel/issues).

## Built to be understood, tested and self-hosted

| Layer | Implementation |
| --- | --- |
| Editor | Native HTML, CSS and JavaScript; no npm runtime dependencies |
| Geometry and rendering | Dedicated geometry/data model and Canvas 2D + perspective 3D renderer |
| Persistence | Browser storage and portable JSON; optional Supabase/PostgreSQL backend |
| Distribution | Python build tools, self-contained HTML and ZIP, allow-listed Cloudflare Pages deployment |
| Quality | Node.js unit tests, Playwright desktop Chromium and emulated mobile WebKit, GitHub Actions, screenshots and traces |
| Internationalization | Nine language options, localized landing pages and locale regression tests |

```mermaid
flowchart LR
  A[Editor UI] --> B[Geometry and project model]
  B --> C[2D and 3D canvas]
  B --> D[Local storage and JSON]
  B -. optional .-> E[Self-hosted cloud]
```

The core editor does not require a cloud backend. The optional cloud services require configuration; the public build is local-first. [Architecture and setup](docs/DEVELOPMENT.md) · [Repository map](docs/REPOSITORY_MAP.md) · [Test suite](tests/README.md) · [Live CI](https://github.com/loktoto/Easy3DHomeModel/actions)

## Support the project

If Easy3DHome is useful, a star, bug report, translation or contribution is appreciated.

☕ **[Buy me a coffee — voluntary support](docs/support/README.md)** via Binance Pay or network-specific crypto. All features remain free; donations never unlock features.

[Star on GitHub](https://github.com/loktoto/Easy3DHomeModel) · [Contribute](CONTRIBUTING.md)

## Need help?

| I want to… | Go here |
| --- | --- |
| Learn the editor | [User guide](docs/USER_GUIDE.md) · [繁體中文](docs/USER_GUIDE.zh-Hant.md) |
| Fix a problem | [FAQ and troubleshooting](docs/USER_GUIDE.md#troubleshooting-and-faq) |
| Report a bug or request a feature | [Get help on GitHub](https://github.com/loktoto/Easy3DHomeModel/issues/new/choose) |
| Build, self-host or contribute | [Developer guide](docs/DEVELOPMENT.md) · [Contributing](CONTRIBUTING.md) |
| Browse the source | [Repository map](docs/REPOSITORY_MAP.md) |
| Find versioned downloads | [Releases](https://github.com/loktoto/Easy3DHomeModel/releases) |
| Maintain or publish releases | [Maintainer documentation](docs/maintainers/README.md) · [Release guide](docs/RELEASING.md) |
| Check project quality | [Testing](docs/TESTING.md) · [CI](https://github.com/loktoto/Easy3DHomeModel/actions) |

**Privacy:** Export JSON backups regularly. Clearing browser data can erase local plans. **Accuracy:** This is a planning aid, not certified CAD, construction or structural advice. Verify measurements on site.

---

<div align="center">

Made for anyone who wants to make better use of their space.

[Documentation](docs/README.md) · [MIT License](LICENSE)

</div>

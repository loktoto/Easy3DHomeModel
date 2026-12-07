<div align="center">

# Easy3DHome

**Plan your home, not your subscription.**

Free, open-source 2D floor planning and 3D home design — from real measurements to furniture layouts and renovation budgets.

**No sign-up · No installation · No paid feature tiers · Local-first**

[![Open planner](https://img.shields.io/badge/OPEN-ONLINE%20DEMO-167D6B?style=for-the-badge)](https://easy3dhome.pages.dev/)
[![Download](https://img.shields.io/badge/DOWNLOAD-OFFLINE%20ZIP-34495E?style=for-the-badge)](https://github.com/loktoto/Easy3DHomeModel/releases/latest/download/Easy3DHome-offline.zip)

[User guide](docs/USER_GUIDE.md) · [繁體中文教學](docs/USER_GUIDE.zh-Hant.md) · [Features](#from-a-rough-sketch-to-a-measured-plan) · [Developer guide](docs/DEVELOPMENT.md) · [Support](#support-the-project)

[![MIT license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/loktoto/Easy3DHomeModel)](https://github.com/loktoto/Easy3DHomeModel/releases/latest)

<img src="evidence/v1.1.0-two-floor-3d.png" alt="Actual 3D editor showing a two-floor home" width="900">

*Actual Easy3DHome v1.1.0 editor: synthetic two-floor example captured on the public site (commit `bfc413b`).*

</div>

## Why Easy3DHome?

- **Free by design:** plan up to five floors, arrange furniture, export PNGs, print scaled PDFs and estimate renovation costs without paid feature tiers.
- **Ready to use:** open the browser editor or download a self-contained HTML file. No account or installation is required for the core editor.
- **Your plans stay yours:** local autosave and editable JSON backups let you move your work between devices.
- **Measure before you buy:** calibrate an existing plan, enter furniture dimensions, import supported scans or use a compatible laser meter.
- **Plan beyond the picture:** check approximate clearances, build a shopping list and estimate renovation costs.
- **Open and portable:** MIT-licensed source, self-hosting and optional cloud integration.

[Start designing for free](https://easy3dhome.pages.dev/)

## Start designing

- **Online:** [Open Easy3DHome](https://easy3dhome.pages.dev/) in a modern browser.
- **Offline:** [Download the ZIP](https://github.com/loktoto/Easy3DHomeModel/releases/latest/download/Easy3DHome-offline.zip), extract it, then open `index.html`.

Use the planner or open the downloaded editor without signing in. [Single HTML download](https://github.com/loktoto/Easy3DHomeModel/releases/latest/download/Easy3DHome.html) · [Versioned release and checksums](https://github.com/loktoto/Easy3DHomeModel/releases/latest). The tagged download, main and deployed revision may differ. If you saved a plan on the [legacy site](https://easy-home-3d-open-source.bballinbrowser-loktoto.workers.dev/), export it as JSON there and import it on the current site. [Deployment status](https://easy3dhome.pages.dev/version.json).

## From a rough sketch to a measured plan

**Start from scratch** with the home wizard, or **trace an existing plan** from an image and calibrate its scale using a known measurement. Switch between 2D editing and 3D as you refine the space. Save a JSON backup to move the plan between browsers or devices.

### Editing and exports

- **Draw in 2D** — rooms, walls, doors and windows
- **Explore in 3D** — rotate and inspect your layout
- **Use real dimensions** — edit sizes and positions
- **Arrange furniture** — move, rotate, lock and duplicate
- **Build multiple floors** — up to five levels
- **Start faster** — home wizard and design templates
- **Save your work** — local autosave and JSON backups
- **Share a picture** — high-resolution PNG export
- **Trace an existing plan** — calibrate an image with a known distance
- **Print a plan** — scaled PDF and optional report branding
- **Estimate costs** — furniture shopping list and renovation budget
- **Manage projects** — client details and local version history
- **Laser metering** — Bluetooth LE profiles, keyboard mode and manual entry
- **LiDAR scan import** — turn exports from your iPhone or iPad into editable plans
- **Check your layout** — clearance and collision warnings
- **Plan annotations** — area estimates, north arrow, scale and openings
- **Choose your preferences** — light/dark themes and m/cm/mm/ft-in units
- **Work in your language** — nine editor language options (six in beta)

<img src="evidence/v1.1.0-ground-floor-2d.png" alt="Actual dimensioned 2D floor plan with furniture" width="900">

*Actual v1.1.0 ground-floor example from the same synthetic layout. [See testing evidence and current CI results](docs/TESTING.md).*

**Languages:** English · 繁體中文 · 简体中文 · Español (beta) · 日本語 (beta) · Deutsch (beta) · Français (beta) · 한국어 (beta) · Português (beta). See [landing pages](welcome/README.md).

## Your first room, in three steps

1. **Lay out the room.** Draw it in 2D or start from the home wizard.
2. **Make it fit.** Add doors, windows and furniture, then enter the real dimensions.
3. **Check and save.** Switch to 3D to inspect the layout, then export a JSON backup.

[Read the beginner guide →](docs/USER_GUIDE.md)

## Start from a real room

**Use a laser meter.** Open **Bluetooth Meter** in Chrome or Edge and take a reading with a compatible meter. Assign it to a wall, furniture, an opening or a trace calibration. On iPhone and iPad, use your meter's keyboard mode if it has one, or enter the reading.

**Bring in an iPhone LiDAR scan.** Export a RoomPlan JSON or a metric OBJ, PLY, or GLB from your scanning app. Open **LiDAR Scan** to preview the walls and create a project. Try **Load Sample LiDAR Scan** with no equipment. Scans are processed on your device. [Supported formats and device setup](docs/USER_GUIDE.md#measure-and-import-a-real-room).

<img src="evidence/v1.2.0-sample-scan-3d.png" alt="Example scan imported as an editable room with five walls and a doorway" width="900">

*Built-in sample scan after import, shown in the 3D editor.*

## Free and open source. Always.

Easy3DHome is licensed under [MIT](LICENSE). There are no paid feature tiers or subscription requirements. The local editor works without an account, and your plans stay in your browser by default.

Optional cloud sync, sharing and version history are available for [self-hosted setups](docs/CLOUD_SETUP.md). They are disabled in the public build until configured. [See the roadmap](https://github.com/loktoto/Easy3DHomeModel/issues).

## Engineering and quality

- **Editor:** native HTML, CSS and JavaScript; no npm runtime dependencies.
- **Rendering:** dedicated geometry and Canvas 2D / perspective 3D renderer.
- **Data:** browser storage, JSON backups and optional self-hosted Supabase/PostgreSQL.
- **Distribution:** Python packaging, standalone HTML, ZIP, allow-listed Cloudflare deployment and SHA-256 release checksums.
- **Testing:** Node.js unit tests, Playwright desktop Chromium and emulated mobile WebKit, GitHub Actions, screenshots and traces.
- **Languages:** nine editor options and localized landing pages; six editor languages remain beta.

Editor UI → geometry/project model → Canvas rendering, local storage and optional cloud.

[Architecture and setup](docs/DEVELOPMENT.md) · [Repository map](docs/REPOSITORY_MAP.md) · [Test suite](tests/README.md) · [CI](https://github.com/loktoto/Easy3DHomeModel/actions)

## Support the project

If Easy3DHome is useful, a star, bug report, translation or contribution is appreciated.

☕ **[Buy me a coffee — voluntary support](docs/support/README.md)** via Binance Pay or network-specific crypto. All features remain free; donations never unlock features.

[Star on GitHub](https://github.com/loktoto/Easy3DHomeModel) · [Contribute](CONTRIBUTING.md)

## Need help?

- **Learn the editor:** [User guide](docs/USER_GUIDE.md) · [繁體中文](docs/USER_GUIDE.zh-Hant.md)
- **Fix a problem:** [FAQ and troubleshooting](docs/USER_GUIDE.md#troubleshooting-and-faq)
- **Report a bug or request a feature:** [Get help on GitHub](https://github.com/loktoto/Easy3DHomeModel/issues/new/choose)
- **Build, self-host or contribute:** [Developer guide](docs/DEVELOPMENT.md) · [Contributing](CONTRIBUTING.md)
- **Browse the source:** [Repository map](docs/REPOSITORY_MAP.md)
- **Find versioned downloads:** [Releases](https://github.com/loktoto/Easy3DHomeModel/releases)
- **Maintain the project:** [Maintainer guide](docs/maintainers/README.md)
- **Check project quality:** [Testing](docs/TESTING.md) · [CI](https://github.com/loktoto/Easy3DHomeModel/actions)

**Privacy:** Export JSON backups regularly. Clearing browser data can erase local plans. **Accuracy:** This is a planning aid, not certified construction or structural advice. Verify measurements on site.

---

<div align="center">

Made for anyone who wants to make better use of their space.

[Documentation](docs/README.md) · [MIT License](LICENSE)

</div>

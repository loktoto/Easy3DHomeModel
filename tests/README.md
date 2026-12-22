# Automated tests

Run `npm run test:all` from the repository root. `npm run test:unit` exercises geometry, persistence, and data boundaries. `npm run test:e2e` covers the editor in Chromium and emulated mobile WebKit.

## Run locally

```sh
npm install
npm run test:unit
npm run build
npx playwright install --with-deps chromium webkit
npm run test:e2e
```

The local editor itself does not need npm. Browser testing uses a local static server, desktop Chromium, and emulated mobile WebKit. Compact mobile Chromium is opt-in with `E2E_INCLUDE_COMPACT=1`.

## Scheduled core and full E2E

The dedicated workflow in `.github/workflows/scheduled-e2e.yml` runs a short core check every five minutes, at minutes 5 through 55 of each hour. The top-of-hour run replaces that short check with the complete E2E suite, so the core journey is included without launching two runs at once. GitHub schedule events can be delayed. Core and full runs use separate concurrency groups; within a group GitHub allows one running and one pending run and may replace an older pending run with a newer one.

The five-minute core check runs one journey from a deterministic five-slot cycle on desktop Chromium, emulated mobile WebKit, and 320px compact Chromium: (0) home-wizard geometry and persistence, (1) furniture customization, (2) budget calculation, (3) client records, and (4) a two-floor home with floor-specific furniture. `E2E_ROTATION_SLOT` is the workflow run number modulo five, so every five scheduled workflow runs cover all five journeys; the hourly full run uses the same slot for its scheduled journey. Every GitHub run ID and attempt produces distinct synthetic data; dimensions rotate across 40,401 combinations before the numeric geometry pair can repeat. The full suite still executes every existing regression case on every hourly run, so no full-coverage case is removed or deferred.

Each hourly full run executes all Playwright E2E specs on three projects: desktop Chromium (1440×900), emulated iPhone 13 WebKit (390×844), and emulated Pixel 5 Chromium in a 320×720 compact viewport. The mobile projects are Playwright browser/device emulations of viewports, not physical-phone tests or real-device coverage. Manual workflow dispatch can run either the core or full tier. To include compact in local runs, prefix the Playwright command with `E2E_INCLUDE_COMPACT=1`.

The previous compact false-positive in the locale/help matrix is addressed by using `Projects > projectHelpButton` for both compact Chromium and mobile WebKit, where the local `helpButton` is hidden. UAT-010 uses the same confirmed navigation branch and a 90-second case timeout; the prior compact timeout cause remains unconfirmed and is not treated as a product defect or issue.

If an E2E case fails, Playwright screenshots and traces are uploaded as a 14-day Actions artifact. The workflow publishes PNG evidence to the `qa/scheduled-e2e-evidence` branch and creates one detailed GitHub Issue per distinct failure fingerprint; later recurrences update the same Issue rather than opening duplicates. Issues include the failing test file and source link, browser project, observed cause, analysis, a focused rerun command, and screenshot evidence. A failure before the page or screenshot is produced is retained in the Actions log/artifact rather than represented as a product screenshot. Missing screenshot evidence for one failure does not prevent other screenshot-backed failures from being published.

## Find the right test

| Area | Location |
| --- | --- |
| Geometry and data model | [core.test.cjs](core.test.cjs) |
| Full editor journey | [user-journey](e2e/user-journey.spec.mjs) |
| Onboarding and templates | [onboarding](e2e/onboarding.spec.mjs) · [templates](e2e/templates.spec.mjs) |
| Furniture and autosave | [furniture](e2e/furniture-validation.spec.mjs) · [autosave](e2e/autosave.spec.mjs) |
| Mobile and 3D | [navigation](e2e/navigation.spec.mjs) · [mobile targets](e2e/mobile-targets.spec.mjs) · [3D fit](e2e/mobile-3d-fit.spec.mjs) |
| Undo and export | [undo](e2e/undo-floor.spec.mjs) · [PNG](e2e/png-export.spec.mjs) |
| Branding and languages | [branding](e2e/branding.spec.mjs) · [i18n](e2e/i18n.spec.mjs) · [landing](e2e/landing.spec.mjs) |

Use [Actions](https://github.com/loktoto/Easy3DHomeModel/actions) to find results and screenshot artifacts. Passing CI does not replace visual review or physical-device testing.

The [release verifier](../scripts/verify-release.py) includes the packaged-site tests. See [local setup](../docs/DEVELOPMENT.md) for current development instructions.

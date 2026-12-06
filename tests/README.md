# Automated tests

Run `npm run test:all` from the repository root. `npm run test:unit` exercises geometry, persistence, and data boundaries. `npm run test:e2e` covers the editor in Chromium and emulated mobile WebKit.

The [release verifier](../scripts/verify-release.py) includes the packaged-site tests. The [scheduled browser workflow](../.github/workflows/scheduled-e2e.yml) defines its current schedule and evidence handling. [Local setup](../docs/DEVELOPMENT.md).

## Scheduled core and full E2E

The dedicated workflow in `.github/workflows/scheduled-e2e.yml` runs a short core check every five minutes, at minutes 5 through 55 of each hour. The top-of-hour run replaces that short check with the complete E2E suite, so the core journey is included without launching two runs at once. GitHub schedule events can be delayed. Core and full runs use separate concurrency groups; within a group GitHub allows one running and one pending run and may replace an older pending run with a newer one.

The five-minute core check runs one rotating journey on both desktop Chromium and emulated mobile WebKit: home-wizard geometry and persistence, furniture customization, budget calculation, client records, or a two-floor home with floor-specific furniture. Every GitHub run ID and attempt produces distinct synthetic data; dimensions rotate across 40,401 combinations before the numeric geometry pair can repeat. The other cases in the full suite are standard regression tests and may repeat between runs.

Each hourly full run executes all Playwright E2E specs on three projects: desktop Chromium (1440×900), emulated iPhone 13 WebKit (390×844), and emulated Pixel 5 Chromium in a 320×720 compact viewport. The mobile projects are browser/device emulations, not physical-phone tests. Manual workflow dispatch can run either the core or full tier. To include compact in local runs, prefix the Playwright command with `E2E_INCLUDE_COMPACT=1`.

If an E2E case fails, Playwright screenshots and traces are uploaded as a 14-day Actions artifact. The workflow publishes PNG evidence to the `qa/scheduled-e2e-evidence` branch and creates one detailed GitHub Issue per distinct failure fingerprint; later recurrences update the same Issue rather than opening duplicates. Issues include the failing test file and source link, browser project, observed cause, analysis, a focused rerun command, and screenshot evidence. A failure before the page or screenshot is produced is retained in the Actions log/artifact rather than represented as a product screenshot. Missing screenshot evidence for one failure does not prevent other screenshot-backed failures from being published.

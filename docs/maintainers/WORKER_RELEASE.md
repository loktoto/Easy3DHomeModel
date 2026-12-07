# Hosting and rollback

The primary site is [easy3dhome.pages.dev](https://easy3dhome.pages.dev/). Build the site from the release revision with [the verifier](../../scripts/verify-release.py). Keep the prior deployment ID available and verify a preview before moving production traffic.

The [legacy Worker](https://easy-home-3d-open-source.bballinbrowser-loktoto.workers.dev/) gives existing users access to plans in that origin's browser storage. Before changing the legacy origin, provide time and steps to export those projects. Use `dist/worker.mjs` if you need the self-contained Worker package. [Release guide](../RELEASING.md).

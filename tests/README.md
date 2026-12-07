# Automated tests

Run `npm run test:all` from the repository root. `npm run test:unit` exercises geometry, persistence, and data boundaries. `npm run test:e2e` covers the editor in Chromium and emulated mobile WebKit.

The [release verifier](../scripts/verify-release.py) includes the packaged-site tests. The [scheduled browser workflow](../.github/workflows/scheduled-e2e.yml) defines its current schedule and evidence handling. [Local setup](../docs/DEVELOPMENT.md).

# Development

Open `index.html` in a browser to use the source editor. Install Node.js and Python 3 for development. Use `python3` on systems where Python is installed under that name.

```sh
npm install
npx playwright install chromium webkit
npm run test:all
```

To build and verify the public downloads, run `python scripts/verify-release.py`. Add `--with-browsers` to run the editor, README, and packaged-site browser checks. Use `PLAYWRIGHT_PORT` if another app is using port 4173.

Existing plans and browser-local projects need a migration plan if their persisted format or origin changes. [Release guide](RELEASING.md) · [Cloud setup](CLOUD_SETUP.md).

## Architecture

The native HTML/CSS/JavaScript editor uses a dedicated geometry model and Canvas 2D/perspective 3D renderer. Local storage and JSON backups are the default; optional Supabase/PostgreSQL is separate from the public build. The editor has no npm runtime dependencies. Python packaging and the release verifier check standalone parity, public asset isolation and checksums. See [repository map](REPOSITORY_MAP.md) and [test suite](../tests/README.md).

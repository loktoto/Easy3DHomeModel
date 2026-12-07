# Repository map

[Home](../README.md) · [Development](DEVELOPMENT.md) · [Documentation](README.md)

```text
Easy3DHomeModel/
  index.html, style.css, studio.webp  Editor entry and artwork
  app.js, ui.js                      Workflows and interface
  core.js, renderer.js               Geometry and rendering
  i18n.js                            Language catalog
  cloud.js, cloud-config.js          Optional cloud
  easy-home-3d-standalone.html        Generated offline snapshot
  backend/                           SQL migrations
  docs/                              User and developer guides
    maintainers/                     Product and deployment policy
    support/                         Voluntary support
  evidence/                          Historical screenshots and reports
  scripts/                           Build, packaging and verification
  tests/                             Unit, browser and README tests
  welcome/                           Localized landing pages
  .github/                           Workflows and templates
```

Selected paths only; root configuration and metadata are omitted.

- [Editor](../index.html), [application](../app.js), [UI](../ui.js)
- [Geometry and project files](../core.js), [rendering](../renderer.js), [translations](../i18n.js)
- [Tests](../tests/README.md), [build tooling](../scripts/README.md), [historical evidence](../evidence/README.md)
- [Maintainer policies](maintainers/README.md), [release guide](RELEASING.md)

Keep static runtime paths and the release verifier's configuration paths stable: the source editor, offline bundle, packaged deployment and browser tests rely on them. The tracked standalone is generated; CI verifies package parity. Run `python scripts/verify-release.py` (or `python3`) to generate the machine-checked inventory at `dist/repository-inventory.json`. Add `--with-browsers` for the full browser checks.

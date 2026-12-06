# Public repository readiness checklist

[Home](../README.md) · [Release gate](RELEASE_GATE.md) · [Release procedure](RELEASING.md)

The online editor and the GitHub source have separate visibility settings. GitHub lists this repository as private, and v1.1.0 release downloads require repository access. The repository’s Website field links to the [public editor](https://easy3dhome.pages.dev/). The MIT license permits redistribution under its terms.

## Owner / maintainer actions before changing visibility

- [ ] Review the complete Git history, branches, tags, releases, archived artifacts, issue/PR comments and screenshots for private home layouts, addresses, personal data, secrets, tokens and confidential material. Scan history, not only HEAD; rotate any exposed credentials. Remove or replace sensitive evidence before making it public. A clean HEAD does not establish a clean history.
- [ ] Confirm redistribution rights for bundled images, code and all assets, plus permission to publicize existing donation details.
- [ ] Resolve existing launch/CI blockers; review exact-head build, desktop Chromium and mobile WebKit screenshots and required release evidence per QA rules. Do not bypass billing restrictions.
- [ ] GitHub Settings → General → Danger Zone → Change repository visibility → Public, only after the review. Review any warnings presented by GitHub.
- [ ] Verify the About Website link, description and topics after changing visibility.
- [ ] Enable private vulnerability reporting if appropriate; review issue permissions, branch rules and Actions permissions for public contributions.
- [ ] Verify signed-out access to README, screenshots, source, release ZIP, issue creation guidance, donation page and license. Check the public editor and version.json on desktop and mobile.
- [ ] After visibility changes, update private-access notices in README and guides, rerun documentation tests, and verify anonymous download and clean install.
- [ ] Verify all public links including language landing pages and donation destinations. Do not submit a test payment merely to validate documentation.

The release gate remains in force. This checklist is not a claim that a privacy audit, publication or full accessibility audit has been completed.

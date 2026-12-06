# Security policy

## Reporting a vulnerability

Please do not post exploitable details, credentials, private floor plans or personal information in a public issue. If GitHub's private vulnerability reporting is enabled, use the repository's [Security advisories](https://github.com/loktoto/Easy3DHomeModel/security/advisories). Otherwise contact the maintainer privately through an existing trusted channel; no dedicated security email has been established here.

Include the affected revision, browser, minimal synthetic reproduction, impact and suggested mitigation if known. Do not test against another person's account or data.

## Scope

The browser editor, project imports, rendering, exports, optional self-hosted cloud and release pipeline are in scope. The public editor is local-first; hosting providers may retain access logs. Cloud administrators must configure access policies, credentials and backups in their own environment. Never expose service-role keys in the browser.

See [cloud setup](../docs/CLOUD_SETUP.md), [QA rules](../docs/QA_ACCEPTANCE.md) and [release gate](../docs/RELEASE_GATE.md). No security response SLA or formal audit is claimed.

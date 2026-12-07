# Instruction ablation, 7 December 2026

The preregistered rule selected **minimal root instructions**. All nine runs passed all eight automated probes and both criteria from the blinded judge. Neither larger instruction set cleared the two-point median threshold.

| Condition | Candidate text | Replicate scores | Median | Median cumulative input tokens |
| --- | ---: | --- | ---: | ---: |
| A · Full current repository guidance | 22,147 bytes | 10, 10, 10 | 10 | 419,786 |
| B · Release and development guidance | 9,968 bytes | 10, 10, 10 | 10 | 405,650 |
| C · Minimal root instructions | 0 additional bytes | 10, 10, 10 | 10 | 344,743 |

The token counts include reused context over all turns. They describe these runs and do not measure the size of one context window.

## Method

Nine independent GPT-6.2 Sol sessions implemented release-version metadata for the packaged site and Worker. The base trees were identical outside the candidate Markdown files. The root agreements were common, and host memories, plugins and skill discovery were disabled. A preliminary batch failed to open the checkout under the Windows workspace sandbox and was excluded before scoring. The scored runs used separate repositories with no remotes and the same local execution access.

The automated probes exercised default and prerelease builds, metadata and archive parity, Worker GET and HEAD behavior, cache headers, private-path rejection, malformed version rejection, and backwards-compatible Worker callers. GPT-6.2 Astra awarded two points from shuffled diffs and generated artifact observations, with task paths, Git identities, and run labels removed. [Preregistered protocol](PROTOCOL.md) · [Task prompt](prompt.txt).

## Transcript audit

All nine sessions explicitly read the same root agreements. No command directly opened any of the Markdown guides under test. Three broader searches returned excerpts from some release guides, two in A and one in B. Shell logs contained no observed cross-checkout reads of other submissions, the assignments, the preregistration, or the rubric. Raw transcripts stay local.

A single task with all scores at the ceiling cannot tell us whether a longer guide helps a different task. These results support pruning repeated release guidance for this repository change.

## Changes

The root working agreements cover preservation, backups, builds and task authorization. The local release verifier now also drives the site CI job. It checks syntax, unit tests, public file allow-list and cloud defaults, standalone parity, ZIP integrity, release checksums and the Worker package. Browser checks cover Chromium, mobile WebKit, README rendering and the packaged site. The evaluated guides went from 22,147 bytes to 6,588 bytes before adding this report. Their remaining text serves navigation and human review.

[File sizes and claim classifications](INVENTORY.md).

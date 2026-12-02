# UAT fix evidence — issues #116–#122

Reproduced and re-tested on desktop Chromium, 1440×900, against a local static server. Each issue has a `before/` and `after/` screenshot plus machine-readable `results.json`. The `before` run used a pristine `HEAD` checkout on port 4174; the `after` run used the patched tree on port 4173.

| Issue | Before | After | Proof |
| --- | --- | --- | --- |
| #116 Trace Apply locks after bad upload | Apply disabled after a `.txt` upload even though a trace already existed | Existing trace restored and Apply remains usable | [before](before/issue-116-trace-lock.png) · [after](after/issue-116-trace-apply.png) |
| #117 3D drag flies away | Bookshelf moved 55.22 m to `(-53.8, 17.4)` | Bookshelf moved 2.30 m to `(-1, 5.95)`, staying beside the house | [before](before/issue-117-3d-drag.png) · [after](after/issue-117-3d-drag.png) |
| #118 3D selection picks wall / wrong floor | Only 1 of 9 furniture items selectable; 8 picked a wall or another object | All 9 ground-floor items selected correctly | [before](before/issue-118-3d-selection.png) · [after](after/issue-118-3d-selection.png) |
| #119 Missing import fields silently defaulted | `furniture[0].x` missing → imported as `x=0` | Import rejected: `furniture[0].x: (missing) → 0` | [before](before/issue-119-import.png) · [after](after/issue-119-import.png) |
| #120 Wizard plan contradicts checker | Checker said pass while door-swing list showed 2 warnings | 4×4 wizard plan has 0 swing warnings and checker passes | [before](before/issue-120-check.png) · [after](after/issue-120-check.png) |
| #121 Negative furniture coordinates imported silently | Sofa imported at `(-5, -5)` outside the plan | Import rejected with both coordinates listed as outside plan area | [before](before/issue-121-import.png) · [after](after/issue-121-import.png) |
| #122 Truncated PNG accepted as blank trace | Half-decoded preview, no error, Apply created a 48,207-char trace | Status `圖片無效或太大`, Apply stays disabled, no trace created | [before](before/issue-122-trace-corrupt.png) · [after](after/issue-122-trace-corrupt.png) |

## What changed

- `app.js`: restore the existing trace after a failed upload; ignore translucent/wrong-floor 3D faces and prefer furniture in hit testing; freeze projection bounds during a 3D drag; surface door-swing warnings consistently in the checker; reject damaged trace containers before decoding.
- `core.js`: settle wizard door swings and keep stairs clear of door arcs; report missing mandatory import fields and out-of-range furniture coordinates; add `imageLooksComplete()` PNG/JPEG/WebP container validation.
- `renderer.js`: tag 3D faces with floor/alpha/depth and project 3D drags against a fixed bounds snapshot.
- `tests/core.test.cjs`: unit coverage for the new image-container validator.
- `scripts/uat-proof.mjs`: reproducible before/after screenshot runner.

## Verification

- `npm run test:unit`: **35/35 passed** (includes new `imageLooksComplete` coverage).
- Trace-focused desktop e2e: **19/19 passed**.
- Full desktop e2e: **246 passed, 1 failed**. The sole failure is `i18n-six-coverage.spec.mjs`, which string-splits `i18n.js` on `\n`; this checkout is CRLF-normalised, so the test parser fails before reaching any app code. `i18n.js` and that test are unchanged by this PR.

Raw measurements are in [before/results.json](before/results.json) and [after/results.json](after/results.json). Upload fixtures are in each phase's `inputs/` directory.

# UAT round two — reopened issues #119 and #122

After PR #123 (`6b252e7`), UAT re-opened #119 and #121 because 11 user-data fields and 5 out-of-house coordinate values were still silently defaulted. This round closes those gaps.

`before` was captured from pristine `6b252e7` on port 4175; `after` from the patched tree on port 4173. Both phases used the same deterministic 11×7 m, two-floor fixture with non-default values (`Custom plan`, locked sofa, `rotation=1.57`, `wall thickness=0.2`, `wall height=3.5`, `door height=2.4`, `window sill=1.2`).

| Variant | Before | After | Proof |
| --- | --- | --- | --- |
| #119 missing `furniture[0].locked` | imported silently, `true → false` | `furniture[0].locked: (missing) → false` | [before](before/119-furniture-locked.png) · [after](after/119-furniture-locked.png) |
| #119 missing `walls[0].thickness` | imported silently, `0.2 → 0.13` | `walls[0].thickness: (missing) → 0.13` | [before](before/119-walls-thickness.png) · [after](after/119-walls-thickness.png) |
| #119 missing project `name` | imported silently, `Custom plan → 匯入平面圖` | `name: (missing) → "匯入平面圖"` | [before](before/119-project-name.png) · [after](after/119-project-name.png) |
| #121 `x=500` on an 11 m house | imported silently; plan shrank to a tiny corner | `furniture[0].x: 500 → "(outside house bounds)"` | [before](before/121-x-500.png) · [after](after/121-x-500.png) |

The full 16-variant matrix is in [before/results.json](before/results.json) and [after/results.json](after/results.json). Before: **0/15 invalid variants rejected**. After: **15/15 invalid variants rejected**, while the in-bounds control `x=5` is still accepted.

Verification: `npm run test:unit` **38/38 passed**; targeted import e2e **17/17 passed**; full desktop e2e **246 passed / 1 failed**. The only failure is the same pre-existing CRLF-sensitive `i18n-six-coverage.spec.mjs` parser test, unrelated to these files. The `UAT-081` fixture was updated to use `EasyHomeCore.fileExport(...)` because a raw in-memory model is no longer a valid exchange file.

## What changed

- `fileExport()` now exports the sanitized document, so a one-floor wizard plan gains explicit `floor: 0` fields and legacy round-trips stay byte-stable apart from `exportedAt`.
- `importCorrections()` now treats every exported field as required: `id`, `name`, `locked`, `rotation`, `color`, `floor`, `height`, `thickness`, `sill`, top-level name/dimensions, etc. `openings.floor` remains exempt because it is losslessly derived from its wall.
- Furniture coordinates are now checked against the wall footprint of their floor plus a 5 m margin, not just the old `0–1000` range. This rejects `x=250/500/750/1000` on small plans.
- Correction alerts now show up to 24 examples instead of 12, so one bad file can explain all changed fields.
- `scripts/uat-proof-round2.mjs` reproduces both phases.

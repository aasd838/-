# Release ledger and asset retention

[`release-ledger.csv`](release-ledger.csv) records the published immutable releases through 1.0.20. Asset counts and presence in this ledger describe the exact **1.0.20 release snapshot**, not a claim about what later deploys serve. The Pages run links identify the source commit of each original deployment. The 1.0.7 and 1.0.8 assets had already been removed before 1.0.20; this ledger does not restore them.

- GitHub Pages serves the default branch root under `/-/`. `index.html` and `sw.js` are stable entry URLs. Each published worker selects its own versioned shell and precache. Do not reuse a released immutable path for different bytes.
- The 1.0.20 worker precaches 18 current immutable paths and bridges **180** URLs from ten older releases: 1.0.19, 1.0.18 R2, 1.0.17, 1.0.16, 1.0.15, 1.0.14, 1.0.13, 1.0.12, 1.0.10 and 1.0.9. If an older cache entry is missing, its exact URL can be requested from the network. The separate v41 worker used 12 unversioned compatibility assets in addition to the entry URLs. Matching content at a different path does not replace a required URL.
- Keep the active and previous releases and the exact recovery set. Default for other retired runtime assets: preserve their URLs for at least 90 days after replacement. Only consider pruning when 30-day path-level logs prove zero requests with full coverage and cached-client tests pass. Repository traffic counts and absence of logs are not proof of zero. If the owner explicitly retires old clients instead, document the accepted compatibility break and independently test the exact deletion candidate; do not call the deletion transparent to those clients.
- Review a candidate by exact commit and file digest. Preview the Pages output rather than assuming the repository tree and deployed paths are identical. Keep docs/CI, runtime pruning, and ref pruning in separate batches. Keep Git history and GitHub-managed PR refs intact. Git history is not a way to keep old Pages URLs live.

## Exact post-pruning baseline

The separate runtime-only commit `b88b934acc938f15a178aa1092dbed713ffeb570` retired 404 paths: 12 unversioned v41 compatibility assets and 392 versioned files older than 1.0.19. The owner accepted that older installations may lose an asset if its cached copy is missing. This was an explicit retirement exception, not a finding of zero requests. GitHub Pages [deployment 8806237241](https://github.com/aasd838/-/actions/runs/51461284551/job/159027266839) was verified live: all 404 removed routes returned HTTP 404 and all 39 protected routes (including the root alias) returned the exact expected bytes.

The 1.0.20 worker did not change. It still knows 180 older URLs: the 18 immutable 1.0.19 bridge URLs remain live; the [162 exact retired fallback URLs](../tests/browser/retired-fallback-urls.txt) do not. CI verifies those sets exactly, protects all 40 post-pruning paths, and pins all but the editable README to their reviewed bytes. It does not permit an extra missing asset or a changed fallback list. Historical v41/R2 tests mount pinned files only while simulating those original deployments.

## Recovery for the 1.0.20 runtime

Recover only if separately authorized. Prepare a direct child of the actual live candidate; do not force push a past snapshot or use an older prepared sibling. Restore `index.html` and `sw.js` from published 1.0.19 commit `19859f78a600f4bc8cdd699d155468bda15aaf61`; preserve its 18 immutable assets, the 18 immutable 1.0.20 assets for open clients, tests and docs. Never use exact 1.0.18 R2 as production recovery. Neither this recovery nor re-upgrade restores any of the 404 retired paths. No branch name is required by this procedure.

| 1.0.19 entry | SHA-256 |
| --- | --- |
| `index.html` | `0d9c9afb2f8476132565d5279f27cddf404f833ffd7e912cfbea41f77f8b1b72` |
| `sw.js` | `ffc18f8b73d1a24630d231c82325390b36533bd290e19909d5b3a32be2e9dc4a` |

Rehearse online recovery, offline restart and re-upgrade with synthetic fixtures before approval. Verify the actual worker and asset hashes again after any authorized deployment. Don't ask a user to clear site data for an ordinary update.

## 1.0.24 architecture pilot: Garden stage extraction

Candidate `release-e3a6bab934d417cdddbd` moves the Garden growth-stage rule out of `app.js` into `src/_runtime/garden-stage.js`. `_build/build.py` inlines that module at its `// @@INLINE:garden-stage.js@@` marker, so the release still ships one `app.js` and no separate Garden stage module. The Pages inventory adds 18 new immutable URLs (158 to 176), with no removals. The source module and QA pins are not served. `GardenArt.stage(n)`, `GardenArt.stages` and `GardenArt.labels` keep their previous values and thresholds 0/1/7/21/45/90; no caller, markup, storage, sync or loader code changed, and Garden activation stays null.

The assembled release differs from `release-27fed63e8b8a5f669171` only in the inlined module, the three delegating lines in `GardenArt`, and the previous-build bridge entry in `sw.js`. Every other asset is byte-identical apart from the build-id substitution. The 1.0.24 About release stays hosted and becomes a bridged build (18 immutable assets); the 162 retired fallback URLs stay absent and no retired path returns. Runtime pins are stored in the Jekyll-excluded `tests/_pins/runtime-1.0.24-garden-stage.json` path. These claims describe the candidate checkout, not a published deployment.

## 1.0.21 candidate checkpoint

The read-only, counts-only stats panel uses 18 new immutable assets under `release-226275629527453fb411`. The 1.0.21 worker also bridges 198 older URLs: 36 byte-exact files from 1.0.20 and 1.0.19 remain hosted, and the same 162 retired fallback URLs are still absent. None of the 404 retired paths is restored. These claims describe the candidate checkout, not a published deployment. The [runtime pins](../tests/browser/runtime-1.0.21.json) cover both stable entries and all 18 new assets; CI also checks the published bytes of both older footprints. Add deployment details to the release ledger only after an authorized publication is verified.

If the owner separately approves recovery from a published 1.0.21, prepare a direct child of the actual live commit restoring only `index.html` and `sw.js` from published 1.0.20 commit `94cf3131ae49035084b7d7f7d3b4a4db58ff036a`. Retain all three immutable footprints, the exact retired-path lists, and QA/docs. The 1.0.20 worker predates the 1.0.21 footprint, so it cannot promise its cached assets to a new 1.0.21 document after rollback. Do not delete caches or ask users to clear storage.

| 1.0.20 entry | SHA-256 |
| --- | --- |
| `index.html` | `4f297396b61910f85d29a710aab314d7e5d0fcf7399f17f994a1f215d2c35513` |
| `sw.js` | `b38d0d55ba5fb316469f5c6554f8cc09fe390dc33916c06302734056dec1467a` |

## 1.0.22 editor candidate

The editor release is a direct child of published 1.0.21 at `0de515e0b1bcb91b1f102d6132cbf037440b533d`. Keep all 54 immutable paths from the three published footprints. The worker retains those paths and the same 162 retired fallback URLs. All 404 retired paths remain absent. `tests/browser/runtime-1.0.22.json` pins the two entries and 18 new immutable assets. The new editor uses the existing storage keys, with exact no-op saves and sparse patches. The editor and export preserve valid existing reminder arrays on unrelated saves. A new import or habit, or an intentional reminder edit, uses the existing validated, distinct ascending order. Runtime reads keep the previous ascending order (with active overrides applied as before). Window reminders still derive from the window start. An exact 1.0.21 rollback can canonical-sort an already persisted unsorted list when that older app itself saves; it does not remove any valid distinct time. No recovery bytes were changed.

If the owner separately approves recovery after publishing this candidate, prepare a direct child of the actual live commit restoring only `index.html` and `sw.js` from published 1.0.21. Retain all four immutable footprints and exact retired-path lists. The recovery worker predates the editor candidate and cannot promise its cached assets to an editor-candidate document after rollback. Do not clear user storage or caches.

## 1.0.23 garden candidate

The read-only garden candidate is based on published 1.0.22 `6dce208ab92132a36c1cd3e78dd87dd6d9af826f` (Pages deployment [8808180914](https://github.com/aasd838/-/actions/runs/51478636497/job/159085880614)). The worker keeps all 72 immutable files across 1.0.19 through 1.0.22 and the same 162 retired fallback references. None of the 404 retired routes is restored. The [1.0.23 manifest](../tests/browser/runtime-1.0.23.json) pins the two entry points and 18 current immutable files. The garden uses an inline shared SVG symbol; there is no additional offline asset or cache dependency.

If separately authorized to recover from a published 1.0.23, prepare a direct child of the actual live commit restoring only the exact published 1.0.22 `index.html` and `sw.js` pinned in [the 1.0.22 manifest](../tests/browser/runtime-1.0.22.json). Retain all five immutable footprints and the exact retired-path lists. The 1.0.22 worker cannot promise cached assets for an already-open 1.0.23 document after rollback. No storage or cache reset is needed for ordinary updates.

## 1.0.24 garden-growth review candidate

Direct child of 1.0.23 `9e5b1772a0e2fa143c11fcdbfc09c611aaae918d`. The [1.0.24 manifest](../tests/browser/runtime-1.0.24.json) pins both stable entries and 18 immutable files. The 90 preceding assets are retained byte-for-byte, including all 18 1.0.23 assets, with the same 162 retired bridge references and 404 retired paths absent. The tree art is inline and adds no request. Before actual activation, the release must explicitly specify one announced civil date and timezone convention and pass a fresh exact-byte review. Production activation in this review candidate is intentionally unset.

No storage migration is needed. A separately authorized direct fallback would restore only the exact 1.0.23 entry and worker from the live predecessor and retain all six immutable footprints. An already-open 1.0.24 document is not guaranteed missing 1.0.24 assets by an older worker while offline. The archived 1.0.22 recovery rehearsal is not the direct fallback and is not authority to deploy 1.0.22. In that archive the old preference may temporarily appear; re-upgrade restores the independent saved choice unless a confirmed native restore superseded it. Do not clear caches or profile storage.

## One-time overlap retirement for 1.0.24

The active 1.0.24 shell and worker and all 18 immutable About-generation assets remain at their original URLs. A one-time cutoff removes the 18 immutable assets of each of 1.0.19, 1.0.20, 1.0.21, 1.0.22, 1.0.23 and 1.0.24 R5. These 108 paths no longer return a public 200 even though the unchanged worker still recognizes their URLs. An installed older copy that already has a needed asset can continue to use its cached copy. An older copy with a cache miss cannot fetch a retired asset from this site. This is not a recurring retention timer.

The release ledger and historical public pin and test documentation URLs remain. The frozen overlap record in Git binds each retired path to its exact historical commit and SHA-256. Historical network-200 and 1.0.22 rollback checks use isolated Git-backed fixtures; they no longer describe online support for those URLs. Supported runtime rollback is one generation, to the retained About footprint, with no storage reset. If separately authorized, forward recovery restores the 108 exact bytes at the same URLs in a new commit, without restoring the 162 earlier retired worker fallbacks or changing current/About. A successful deploy is not proof that any cached 404 has cleared.

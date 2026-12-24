# Browser QA for the 1.0.21 runtime

Use a full Git checkout: the tests read published historical fixtures by exact SHA. From this directory:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npx --no-install playwright install chromium firefox
export HABITS_REPO="$(git rev-parse --show-toplevel)"
export HABITS_QA_OUTPUT="$(mktemp -d)"
npm test
```

The workflow installs dependencies first, then runs `npm test` with only a loopback network interface. For the same isolation locally, on Linux with user namespaces and `ip` available, replace the final command with `unshare -Urn sh -c 'ip link set lo up && exec npm test'`. The maintained item-history test and the compatibility test serve the pinned R2 or v41 fixture only when simulating that historical deployment. Once the simulated server switches to the candidate, it serves only the candidate's files. The device-linking and push tests intercept the public origins and use synthetic data. No test sends a notification, subscribes a device, or writes to a real account. Firefox and Playwright Chromium coverage is not a real iPhone/Home Screen or Apple delivery test.

- Item history: 26 maintained cases per browser. Its historical R2 rehearsal is an isolated fixture, **not** a production recovery option.
- Device linking and push: 11 focused cases per browser.
- Installed clients: v41 offline boot and explicit local import; fresh 1.0.21 precache; an already-open 1.0.20 tab, missing retained cache entry and exact network fallback; offline 1.0.21 after upgrade. CI checks the 1.0.21 entry and immutable asset hashes, keeps both earlier asset sets byte-exact, and checks the same 404 retired paths and 162 exact retired fallback URLs.
- Recovery: tests exact 1.0.21 → published 1.0.20 → exact 1.0.21 with preserved fixture data. For a specific unpublished recovery commit, set `HABITS_RECOVERY_REF` to its exact commit SHA. The script compares both entry bytes with the published 1.0.20 blobs before running.
- Stats decision panel: synthetic counts and exclusions, age and schedule epochs, local day/window transitions, historical quantity goals, unknown-window closure, explicit slip precedence, item-log parity independent of schedule, separate Home review, byte-exact read-only navigation, morning freeze, undo, offline cold reopen, import and mock-transport sync. Real screenshots at 390 and 1920 CSS px; 4× CPU-throttled cold projection + render/layout in Chromium. User data and accounts are not used.

These tests are anchored to the 1.0.21 candidate and the published 1.0.20 recovery entry point. In a new release, update the checkpoints and fixtures explicitly. Do not disable hash checks merely to pass CI. This workflow does not deploy.

Phase 2 editor checks in `habits-editor-phase2-tests.cjs` use a local HTTP origin and a legacy JSON file. They inspect actual storage mutations, network calls, exact whole-core sparse diffs, keyboard focus, ARIA snapshots, 44 px targets and true worker-backed offline saves. Keep those separate from production account and push behavior. Run the installed-client and exact-recovery tests against published 1.0.21 as the predecessor.

Phase 3 adds `habits-garden-phase3-tests.cjs`: synthetic raw checks, aggregate-only and orphan evidence, stable item IDs, item and habit read-only history, documented neutral days, undo, bilingual search, keyboard/focus and ARIA checks, 320/390/1920 layouts, text reflow, cold offline reads and a direct storage/API-write witness. Its timing samples distinguish cold projection/render/layout from automated search/select/focus. The latter uses a scripted query, not human reading or typing. Chromium uses 4× CPU emulation; Firefox timings are native. Accessibility assertions inspect browser trees and keyboard behavior, not a physical screen reader. The no-write witness covers garden entry and interaction, not the inherited visibility/page-hide save or independent lifecycle work. A two-tab fixture verifies that the open garden follows another tab’s committed editor edits from the saved snapshot, keeps stable focus across reorder, and does not change the first tab’s app state. The active predecessor and rollback checkpoints for the current candidate are now exact published 1.0.22; the 1.0.21 core and historical pinned assets remain available in Git.

1.0.24 adds isolated `habits-garden-growth-tests.cjs` synthetic-browser fixtures. The candidate's exact runtime keeps live activation unset; an explicit loopback-only fixture supplies a prospective test date. The provisional closure rule excludes yesterday during the existing morning protection/recovery period (until noon local time); the actual release date, timezone convention and closure policy require a separate lock and review. No test fixture activates a public hosted build. The dedicated test checks 45 retained days, an ended cycle, and the first return at 46 lifetime / 1 visual cycle, and keeps both recovered and uncertain history honest. The tests inspect the snapshot that survives, not actual task performance or continuous historical proof. Where a complete trustworthy daily/weekly epoch or protection snapshot cannot be reconstructed, replay suppresses loss; a truncated or uncertain cycle can be re-anchored only at a newly provable boundary. Production-off and active 100-tree performance are measured separately. Real-iPhone comprehension is a separate gate.

### One-time overlap availability checks

The currently supported previous runtime is the About footprint. The pinned 1.0.22 and 1.0.23 test fixtures remain for historical positive coverage on a separate loopback origin; they must not fill an absent URL in the production-shaped negative run. The overlap check tests the exact current/previous footprints, the intentionally absent older URLs, full vs partial old caches, and supported About rollback/re-upgrade without a storage reset. An older evicted asset's isolated historical 200 is not a production 200. Neither loopback test proves GitHub edge behavior or the physical iPhone gate.

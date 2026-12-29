# Recovery build 1.0.32 — review notes

Deployable as the rollback if 1.0.31 has to come off the phone. Based on 1.0.30
(`be14c8c0b709fa05ddfe39028dc19381a27ae561`). Schema stays 6. Version is 1.0.32
and About reads `1.0.32 · إصدار استرجاع`, so it is never mistaken for the
current release.

## Build

```
python3 _build/build.py --out /tmp/recovery
cp /tmp/recovery/* .
python3 _build/build.py --check
```

Result: `release-b761f1f96af1636bf257 20/20 active paths assembled`.

**Correction, 2026-12-29.** On the published head (`a4d6127`) `--check` did **not**
pass: `Generated manifest differs: release-b761f1f96af1636bf257 !=
release-ca4bcf3c03250900e23b`, because the pin still named the 1.0.30 build. The
earlier claim that `--check` passed at 20/20 was measured on the stage-4 branch,
not here. This change adds `tests/_pins/runtime-1.0.32-recovery.json` (the build's
own manifest) and points `_build/build.py` at it; `--check` now reports
`release-b761f1f96af1636bf257 20/20 active paths match pins and checkout`. No
served file changed: the published 20 files were verified live against the
manifest's sha256 values, all matching.

The `Habits Pro browser QA` workflow on `main` is red at this head because the
1.0.30-era browser suites in this branch still pin 1.0.30; that is the suite set
stage 4 replaces.

## What it changes, and only when the stored data is from a newer version

1. The newer payload is copied to `habitsProductionV2.v3.newer` as one envelope:
   the whole core plus all four journals (`rescue`, `flex`, `connected`,
   `achievementEvents`), taken before any write and never touched by ordinary
   saves.
2. A recovery panel says the data is from a newer version and what is held,
   offers a read-only export of the payload in the app's own backup format, and
   offers to restore an older backup.
3. A restore needs an explicit confirmation that names habits and recorded days
   in the file against what is on the phone, and says the whole newer payload is
   kept.
4. Put-back stays reachable in Settings for as long as the copy exists, across
   reloads, and removal is a separate action with its own warning.
5. A readable live core always wins: the copy is only ever offered, never
   applied silently.

## Tests

- `tests/browser/habits-recovery-1032-tests.cjs` — 52 assertions, Chromium and
  Firefox: lock, no live byte changes, retained core and journals byte-identical,
  export matches, newer-file refusal, restore against the pinned 1.0.30 artefact,
  put-back returns the exact payload, reload does not resurrect the copy, removal
  clears the copy and its entry, writes work again, no page errors.
- `tests/browser/recovery-pages-rehearsal.cjs` — 18 assertions, Chromium and
  Firefox: an installed 1.0.30 worker holding a v7 profile, then the site is
  swapped to this build on a throwaway local target (never production); the new
  worker takes over, the panel appears, the v7 core is byte-identical, the
  payload is retained, and the installed 1.0.30 assets still resolve.

## Coverage limits

- `_build/build.py --check` proves the assembled paths match the pins and the
  checkout; it says nothing about behaviour.
- `check-runtime.cjs` proves baseline paths, bridge lists and retired-URL
  behaviour for the builds it knows; it does not exercise the recovery flow.
- The 1.0.30-era suites in this branch still carry their 1.0.30 pins, so they do
  not run against this build as-is. The two suites above are the evidence for
  this build.
- The rehearsal runs against a local server that reproduces the Pages update
  sequence (installed shell, then swapped bytes, worker takeover). It is not a
  deployment and does not test a real CDN's cache headers.

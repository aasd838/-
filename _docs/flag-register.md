# Habits Pro rollout flag register

Scope: [live source bc79c3b9e](https://github.com/aasd838/-/commit/bc79c3b9ecb6d3f129300b25ec77bbcccd711905), 24 December 2026. Documentary only. Values, source, fixtures, stored data, credentials and served history are unchanged. “Dormant” describes a branch at this pin, not a recommendation to remove it. Do not use this register to infer any real population, account or device coverage.

## First audit: `BRIDGE_OPT_IN` (false)

- [Declaration and gates](https://github.com/aasd838/-/blob/bc79c3b9ecb6d3f129300b25ec77bbcccd711905/src/_runtime/app.js#L11-L20): `QuantitySlice.enabled()` requires at least one of the bridge, Gate 1 and activation-link flags **and** `window.APP_BUILD === 'phase1-isolated'`. Current production does not enable this. `shared()` additionally requires Gate 1 or activation-link and the synthetic fixture IDs; it is not enabled by the bridge flag alone. Bridge-only `pair()` names the synthetic quantity fixture and quant-to-normal route.
- [QuantitySlice](https://github.com/aasd838/-/blob/bc79c3b9ecb6d3f129300b25ec77bbcccd711905/src/_runtime/app.js#L218-L320) and [normalization and bridge save](https://github.com/aasd838/-/blob/bc79c3b9ecb6d3f129300b25ec77bbcccd711905/src/_runtime/app.js#L930-L1065): the marker can carry original and target definitions, the cutover, old/new epochs, and late/undo/review history in isolated variants. The same object has live callers even with the flag false, including ungated strict-date validation, default view/provenance fallbacks, and record/date reads. `Storage.saveBridge` has an explicit enabled/lock/identity check. Do not delete the object or change short-circuit and fallback order as a substitute for tracing one flag.
- [Editor decision path](https://github.com/aasd838/-/blob/bc79c3b9ecb6d3f129300b25ec77bbcccd711905/src/_runtime/app.js#L5558-L5610) still uses date validation and ordinary type-change risk checks, and a gated linked path has separate proof/confirmation checks. The [facade getter](https://github.com/aasd838/-/blob/bc79c3b9ecb6d3f129300b25ec77bbcccd711905/src/_runtime/app.js#L7124-L7130) exposes `isolatedQuantitySlice` only when enabled. A lack of direct flag references outside the canonical declaration and gate in the current tracked sources/tests does not prove historic, separately kept or externally generated isolated fixtures are unused. Trace fixture producers and supported rollback snapshots before any retirement proposal. No first-deletion recommendation.

## Current values and linked behavior

The declarations are at [app.js:11–20](https://github.com/aasd838/-/blob/bc79c3b9ecb6d3f129300b25ec77bbcccd711905/src/_runtime/app.js#L11-L20). Descriptions are representative callers rather than a proof that all references can be removed.

| Flag | Value | Behavior and scope to preserve |
|---|---|---|
| `BRIDGE_OPT_IN` | false | Isolated synthetic quant-to-normal bridge. Audit above; shared marker logic and ordinary editor/record utilities are separate. |
| `GATE1_OPT_IN` | false | Isolated synthetic shared quantity/type pathways, via the gate and `shared()`; includes schedule, cancel, marker and saved state handling. |
| `ACTIVATION_LINK_OPT_IN` | false | Isolated shared link variation, special pair constraints and `HabitsActivationProof` checks; not the current sync client and not Garden activation. |
| `COMPAT_OPT_IN` | false | Gated compatibility commits and secondary import routing. Active `STABILIZE_OPT_IN` import branch takes precedence. The false default also **enables** the ordinary backup nudge at startup (`!COMPAT_OPT_IN`). Preserve both facts when characterizing behavior. |
| `RELEASE_STAGE` | true | ReleaseData preview chooses stage counts and labels, including habit notes. It is active release UI, not a dormant bridge flag. |
| `STABILIZE_OPT_IN` | true | Active ReleaseData import/export, apply/recovery and related restore, sync, startup and window/target behavior; preserve ordering and fallbacks. |
| `TRACKS_OPT_IN` | true | Trusted badge evaluation and lifecycle, dated journal events and active achievements views; some fallback view code is separate from tracked saved state. |
| `CONNECT_OPT_IN` | true | Connected target/reminder and identity/review behavior; event filtering, including deleted entries, influences projections and writes. |
| `FLEX_OPT_IN` | true | Freeze/vacation, retries/recovery, frequency/risk projection and write ordering around a recovery. |
| `RESCUE_OPT_IN` | true | Negative-habit/urge and mini paths, taper/journal behavior and date/streak calculations. |
| `GARDEN_ACTIVATION` | null | Separate policy in app.js, not a rollout flag in this audit. Leave unset; a testing policy hook is not production activation. |

## Live compatibility is not a stale flag

- [App startup](https://github.com/aasd838/-/blob/bc79c3b9ecb6d3f129300b25ec77bbcccd711905/src/_runtime/app.js#L7134-L7158), [restore and import UI](https://github.com/aasd838/-/blob/bc79c3b9ecb6d3f129300b25ec77bbcccd711905/src/_runtime/app.js#L6461-L6490) and [V2 local fallback](https://github.com/aasd838/-/blob/bc79c3b9ecb6d3f129300b25ec77bbcccd711905/src/_runtime/app.js#L828-L860) still process real boot, restore and local recovery paths. Keep draft/mirror journals, startup recovery, lock, backup nudge and fallback ordering intact.
- [Sync legacy inputs and marker](https://github.com/aasd838/-/blob/bc79c3b9ecb6d3f129300b25ec77bbcccd711905/src/_runtime/sync-client.js#L1-L39), [push save hook](https://github.com/aasd838/-/blob/bc79c3b9ecb6d3f129300b25ec77bbcccd711905/src/_runtime/push.js#L120-L136), and [worker lifecycle](https://github.com/aasd838/-/blob/bc79c3b9ecb6d3f129300b25ec77bbcccd711905/src/_runtime/sw.js) are distinct active boundaries. Do not delete, reinitialize, rotate or migrate storage keys, credentials, old-format readers or historical files as flag housekeeping.

## Evidence required before proposing any retirement

1. Trace the exact flag, every reachable caller, guards/global facade, alternate builds or harnesses, imported shapes and all current/rollback paths on a fresh live-parent pin. Include honest coverage gaps; do not infer absence of out-of-tree or historical variants from a repo grep.
2. In isolated synthetic profiles compare ordinary boot, editor/no-op and draft/exit, marker and date fallback, supported legacy import/restore/backup/recovery, journals and sync/push boundaries as applicable. Check exact raw saved bytes, write and operation counts, and real close/lifecycle receipts independently. Keep current true switches, Garden policy, existing credentials and immutable assets unchanged. Earlier synthetic tests do not establish real account or installed OS behavior.
3. One proven dead branch (or inseparable family) per candidate. Any shipped-byte change requires, at minimum, exact independent and hosted review plus a fresh direct-live-parent Chromium/Firefox installed upgrade and supplemental WebKit, with offline/retention and rollback as applicable. The existing [historic adjacent upgrade](https://github.com/aasd838/-/blob/bc79c3b9ecb6d3f129300b25ec77bbcccd711905/tests/_characterization/garden-adjacent-upgrade.cjs#L9-L13) is not new candidate evidence. If the cleanup could affect data, sync/restore, boot, offline, worker lifecycle, permission, push or operating-system behavior, or the effect is uncertain, use the co-signed actual installed iPhone gate from the direct live predecessor. No physical device test was part of this register.

This document is kept under a Pages-excluded path. It does not approve runtime changes or publication, and must not be copied into the served artifact.

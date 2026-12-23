# Browser QA for the 1.0.20 runtime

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
- Installed clients: v41 offline boot and explicit local import; fresh 1.0.20 precache; an already-open 1.0.19 tab, missing retained cache entry and exact network fallback; offline 1.0.20 after upgrade. Default CI protects all 40 post-pruning paths (including the editable README), the byte identity of the other 39 paths, and the 18 retained bridge URLs. It checks the complete exact list of 162 intentionally retired fallback URLs and uses a listed URL as a browser 404 probe. An unlisted fallback loss, a missing protected path, or bytes changed at any protected non-README path is a failure.
- Recovery: tests exact 1.0.20 → published 1.0.19 → exact 1.0.20 with preserved fixture data. For a specific unpublished recovery commit, set `HABITS_RECOVERY_REF` to its exact commit SHA. The script compares both entry bytes with the published 1.0.19 blobs before running.

These tests are anchored to the 1.0.20 runtime and published 1.0.19 recovery entry point. In a new app release, update the runtime checkpoint and fixtures explicitly and review the change with that release. Do not disable hash checks merely to pass CI. No deployment is run by this workflow.

# Habits Pro editable frontend

Edit `src/_runtime/`, not the built files in the repository root. This is a new editable baseline reconstructed from the verified historical replay through R5 and the later About-label edit. It is not a recovered original unified R5 tree. This checkpoint changes no shipped runtime files and does not activate the Garden cycle.

From the repository root with Python 3.10+:

```sh
python3 -I _build/build.py --check
python3 -I _build/build.py --out /tmp/habits-pro-active
node --test tests/characterization/garden-stage.test.cjs
```

`--check` compares the assembled output with both the committed 20-path digest manifest and the committed runtime bytes. `--out` requires a new directory and writes only the 20 active files plus `runtime.json`; it does not deploy, edit the checkout or copy retained assets. Keep retained assets in the production tree. Use the locked browser QA suite in `tests/browser/` from the full checkout to test startup, rollback, offline behavior and data preservation with synthetic data.

The source shell generates both `index.html` and the versioned offline shell. `@@HABITS_BUILD@@` marks the current namespace; existing rollback namespaces are literal. The packager follows the verified R5/About convention: versioned filenames are sorted in original path order, names and current IDs normalize to `RELEASE` for hashing, and each path and body is NUL-delimited. It changes no HTML loader, service-worker logic or text encodings. Source paths live under `src/_runtime/` and the packager sits under `_build/` so the default Pages/Jekyll build does not serve them as app routes.

No dependency bundle or transpiler is used. CI checks the candidate; it does not merge or publish it. Before publishing a candidate, both reviewers and hosted browser QA must clear its exact commit. Do not use this command to prune release paths or deploy a partial tree.

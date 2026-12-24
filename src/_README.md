# Habits Pro editable frontend

Edit the type folders inside `src/_runtime/`, not the generated files on the Pages publication branch. JavaScript lives in `scripts/`; HTML fragments and shell in `templates/`; style, images, fonts (including their license), and the manifest are grouped separately. Output filenames and URLs do not inherit these source folders. This is a new editable baseline reconstructed from the verified historical replay through R5 and the later About-label edit. It is not a recovered original unified R5 tree. This checkpoint changes no shipped runtime files and does not activate the Garden cycle.

From the repository root with Python 3.10+:

```sh
python3 -I _build/build.py --check
preview=$(mktemp -d)
python3 -I _build/_release_preview.py --out "$preview/input"
python3 -I _build/build.py --check --site "$preview/input"
HABITS_SITE="$preview/input" node --test tests/_characterization/garden-stage.test.cjs
```

`--check` compares the assembled output with both the committed 20-path digest manifest and the reviewed publication bytes. `--out` requires a new directory and writes only the 20 active files plus `runtime.json`; it does not deploy, edit the checkout or copy retained assets. Keep retained assets on the publication branch. `HABITS_REPO` points to the canonical checkout for history and defines where the tests start. `HABITS_SITE` points to the separately materialized preview input for browser fixtures; do not serve the editable checkout as Pages. Use the locked browser QA suite in `tests/browser/` from the full checkout to test startup, rollback, offline behavior and data preservation with synthetic data.

The source shell generates both `index.html` and the versioned offline shell. `@@HABITS_BUILD@@` marks the current namespace; existing rollback namespaces are literal. The packager follows the verified R5/About convention: versioned filenames are sorted in original path order, names and current IDs normalize to `RELEASE` for hashing, and each path and body is NUL-delimited. It changes no HTML loader, service-worker logic or text encodings. Source, documentation, the packager and the focused test live in underscore paths excluded by the default Pages/Jekyll build.

No dependency bundle or transpiler is used. CI checks the candidate; it does not merge or publish it. Before publishing a candidate, both reviewers and hosted browser QA must clear its exact commit. Do not use this command to prune release paths or deploy a partial tree.

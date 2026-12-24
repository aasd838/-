"""Create a local Pages preview input; no upload, settings or branch writes."""
import argparse
from hashlib import sha256
import json
from io import BytesIO
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys

SOURCE = Path(__file__).resolve().parents[1]
BASELINE = json.loads((SOURCE / 'tests' / '_pins' / 'pages-layout-baseline.json').read_text())
PUBLICATION = BASELINE['publication']
CURRENT = SOURCE / 'tests' / '_pins' / 'runtime-1.0.24-garden-stage.json'
GENERATED = re.compile(r'release-[0-9a-f]+-[A-Za-z0-9_.-]+\Z')


def git(*args):
    return subprocess.check_output(['git', '-C', str(SOURCE), *args])


def tracked(ref):
    result = {}
    for row in git('ls-tree', '-rz', '--full-tree', ref).split(b'\0'):
        if not row:
            continue
        tag, path = row.decode().split('\t', 1)
        mode, kind, blob = tag.split()
        location = PurePosixPath(path)
        if (kind != 'blob' or mode not in {'100644', '100755'} or
                location.is_absolute() or '..' in location.parts or
                '.git' in location.parts or path in result):
            raise ValueError(f'Not a reviewed regular artifact path: {path}')
        result[path] = (int(mode, 8) & 0o777, blob)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True, help='new directory outside the source checkout')
    args = parser.parse_args()
    out = args.out.resolve()
    if out == SOURCE or SOURCE in out.parents or out.exists():
        parser.error('preview output must be a new directory outside the source checkout')
    if git('status', '--porcelain', '--untracked-files=normal'):
        raise SystemExit('Use a clean pinned source checkout')
    source_commit = git('rev-parse', 'HEAD').decode().strip()
    paths = tracked(PUBLICATION)
    if git('rev-parse', PUBLICATION + '^{tree}').decode().strip() != BASELINE['tree'] or len(paths) != BASELINE['gitFiles']:
        raise SystemExit('Publication tree does not match the reviewed baseline')
    pins = json.loads(CURRENT.read_text())['sha256']
    generated_paths = {f for f in paths if GENERATED.fullmatch(f)} | {'index.html', 'sw.js'}
    if len(generated_paths) != BASELINE['runtimeFiles'] or len(pins) != 20 or not pins.keys() <= generated_paths:
        raise SystemExit('Publication inventory changed; review release/retention mapping first')
    if any((SOURCE / f).exists() for f in generated_paths):
        raise SystemExit('Generated files must not be present in the editable root')
    allowed_support = set(BASELINE['supportRawPaths'])
    generated_support = set(BASELINE['supportRenderedOnlyPaths'])
    if (not allowed_support <= paths.keys() or generated_paths & allowed_support or
            generated_support & paths.keys() or
            len(generated_paths | allowed_support | generated_support) != BASELINE['renderedFiles']):
        raise SystemExit('Invalid reviewed support allowlist')
    paths = {name: entry for name, entry in paths.items() if name in generated_paths | allowed_support}
    # The public support input stays on the reviewed publish tree in this cut.
    # The layout-only preview does not publish editable QA or repository internals.
    import tempfile
    with tempfile.TemporaryDirectory(prefix='habits-active-') as tmp:
        active = Path(tmp) / 'assembled'
        subprocess.run([sys.executable, '-I', str(SOURCE / '_build' / 'build.py'), '--out', str(active)], check=True)
        changed = [f for f, expected in pins.items() if sha256((active / f).read_bytes()).hexdigest() != expected]
        if changed:
            raise SystemExit('Active output changed; review it as a separate release: ' + ', '.join(changed))
        request = ''.join(blob + '\n' for _, blob in paths.values()).encode('ascii')
        blobs = BytesIO(subprocess.check_output(['git', '-C', str(SOURCE), 'cat-file', '--batch'], input=request))
        out.mkdir(parents=True, exist_ok=False)
        for f, (mode, blob) in paths.items():
            got, kind, size = blobs.readline().decode('ascii').split()
            if got != blob or kind != 'blob':
                raise ValueError(f'Git returned a different object for {f}')
            exact = blobs.read(int(size))
            if len(exact) != int(size) or blobs.read(1) != b'\n':
                raise ValueError(f'Truncated Git object for {f}')
            data = (active / f).read_bytes() if f in pins else exact
            if data != exact:
                raise SystemExit(f'Layout preview differs from exact publication blob: {f}')
            dest = out / f
            dest.parent.mkdir(parents=True, exist_ok=True)
            with dest.open('xb') as handle:
                handle.write(data)
            dest.chmod(mode)
        if blobs.read(1):
            raise ValueError('Unexpected trailing Git objects')
    print(f'LOCAL PREVIEW source {source_commit}; publisher {PUBLICATION}: {len(paths)} reviewed inputs, 20 assembled active, 126 retained immutable, 26 support inputs')


if __name__ == '__main__':
    main()

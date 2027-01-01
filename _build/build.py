"""Assemble the active Habits Pro Pages release from canonical editable bytes."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'src' / '_runtime'
TOKEN = b'@@HABITS_BUILD@@'
HTML = 'shell.html'
WORKER = 'sw.js'
ASSETS = (
    'phase1.js', 'styles.css', 'qr.js', 'icon.svg', 'icon-180.png',
    'icon-192.png', 'icon-512.png', HTML, 'manifest.webmanifest',
    'sync-client.js', 'push.js', 'app.js', 'version.js', 'boot.js',
    'plex-arabic-400.woff2', 'plex-arabic-600.woff2',
    'plex-arabic-700.woff2', 'plex-OFL.txt',
    'naskh-arabic-400.woff2', 'naskh-arabic-700.woff2', 'naskh-OFL.txt',
)
PINS = ROOT / 'tests' / '_pins' / 'runtime-1.0.36-paper.json'
# Editable modules inlined into a served file at their marker line. The release
# keeps one app.js; only src/ holds the module boundary.
MODULES = ('garden-stage.js', 'display-counts.js', 'date-labels.js', 'habit-presets.js', 'garden-art.js', 'stats-decision.js', 'stats-board-view.js', 'stats-patterns.js', 'stats-fields.js', 'stats-daily.js', 'item-history-view.js', 'recovery.js',
           'home-habit-card.js', 'achievements-legacy-view.js', 'achievement-tracks-view.js')
HTML_FRAGMENTS = ('home-shell.html', 'habit-editor-shell.html', 'habit-detail-shell.html')
JS_MARKER = re.compile(rb'^// @@INLINE:([A-Za-z0-9][A-Za-z0-9_.-]*)@@$', re.M)
HTML_MARKER = re.compile(rb'^<!-- @@INLINE:([A-Za-z0-9][A-Za-z0-9_.-]*)@@ -->$', re.M)


def load(name):
    file = SOURCE / name
    if file.is_symlink() or not file.is_file():
        raise ValueError(f'Not a regular source file: {name}')
    return file.read_bytes()


def inline(name, data, marker, allowed):
    """Replace each marker line with that module's source bytes, exactly once."""
    used = set()

    def replace(match):
        module = match.group(1).decode('ascii')
        if module not in allowed:
            raise ValueError(f'Unknown inline fragment {module} in {name}')
        if module in used:
            raise ValueError(f'Repeated inline marker for {module} in {name}')
        used.add(module)
        return load(module).rstrip(b'\n')

    rendered = marker.sub(replace, data)
    if set(allowed) - used:
        raise ValueError(f'Unused inline fragments in {name}: ' + ', '.join(sorted(set(allowed) - used)))
    return rendered


def assemble():
    active = {name: load(name) for name in (*ASSETS, WORKER)}
    active['app.js'] = inline('app.js', active['app.js'], JS_MARKER, MODULES)
    active[HTML] = inline(HTML, active[HTML], HTML_MARKER, HTML_FRAGMENTS)
    precache = re.search(rb'^const PRECACHE = (\[.*?\]);$', active[WORKER], re.M)
    if not precache or tuple(json.loads(precache.group(1))) != ASSETS:
        raise ValueError('Worker precache and output assets disagree')
    version = re.search(rb'^self\.APP_VERSION = "([0-9]+\.[0-9]+\.[0-9]+)";', active['version.js'], re.M)
    if not version:
        raise ValueError('Source is missing APP_VERSION')
    # The manifest states the same version the app reports; the build writes it
    # so the two cannot drift apart again.
    active = {name: data.replace(b'@@HABITS_VERSION@@', version.group(1)) for name, data in active.items()}
    staged = {'index.html': active[HTML], WORKER: active[WORKER]}
    staged.update({f'RELEASE-{name}': active[name] for name in ASSETS})
    digest = sha256()
    # Sort as original release-prefixed filenames before normalizing the prefix.
    for name in sorted(staged, key=lambda name: name.replace('RELEASE-', 'release-', 1)):
        data = staged[name]
        digest.update(name.encode('ascii') + b'\0')
        digest.update(data.replace(TOKEN, b'RELEASE') + b'\0')
    build = 'release-' + digest.hexdigest()[:20]
    # Only replace the explicit token; literal RELEASE and prior IDs stay intact.
    rendered = {(build + name[len('RELEASE'):] if name.startswith('RELEASE-') else name):
                data.replace(TOKEN, build.encode('ascii')) for name, data in staged.items()}
    pins = {'version': version.group(1).decode('ascii'), 'build': build,
            'sha256': {name: sha256(data).hexdigest() for name, data in sorted(rendered.items())}}
    return rendered, pins


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    args = parser.add_mutually_exclusive_group(required=True)
    args.add_argument('--out', type=Path, help='new, separate directory for 21 active files and runtime.json')
    args.add_argument('--check', action='store_true', help='verify active checkout bytes and pinned manifest')
    options = parser.parse_args()
    rendered, pins = assemble()
    if options.check:
        expected = json.loads(PINS.read_bytes())
        if pins != expected:
            raise SystemExit(f'Generated manifest differs: {pins["build"]} != {expected["build"]} or file hashes differ')
        different = [name for name, data in rendered.items() if (ROOT / name).read_bytes() != data]
        recovery = ROOT / 'recovery'
        missing = [name for name, data in rendered.items() if not (recovery / name).is_file() or (recovery / name).read_bytes() != data]
        if missing:
            raise SystemExit('Recovery entry differs or is missing: ' + ', '.join(sorted(missing)))
        # The directory holds this build and nothing else: an older release left
        # beside it would be dead weight in the published tree.
        # Build output carried from earlier rebuilds waits for the tidy workstream's
        # device checks; the frozen list in tests/browser names it exactly.
        carried = set()
        carried_file = ROOT / 'tests' / 'browser' / 'carried-release-footprint.txt'
        if carried_file.is_file():
            for line in carried_file.read_text(encoding='utf-8').splitlines():
                if line.startswith('recovery/'):
                    carried.add(line[len('recovery/'):])
        stale = sorted(p.name for p in recovery.iterdir() if p.is_file() and p.name not in rendered and p.name not in carried)
        if stale:
            raise SystemExit('Recovery entry holds files from another build: ' + ', '.join(stale))
        if different:
            raise SystemExit('Generated bytes differ: ' + ', '.join(different))
    else:
        out = options.out.resolve()
        out.mkdir(parents=True, exist_ok=False)
        for name, data in rendered.items():
            (out / name).write_bytes(data)
        (out / 'runtime.json').write_text(json.dumps(pins, indent=2) + '\n', encoding='utf-8')
        # The recovery entry: the same build under /recovery/, with its own index.html,
        # so a phone locked by a newer profile has a same-origin way in. It touches
        # neither the root index.html nor the root worker, and its own worker is
        # scoped to this directory.
        rec = out / 'recovery'
        rec.mkdir()
        for name, data in rendered.items():
            (rec / name).write_bytes(data)
    print(f'{pins["build"]} {len(rendered)}/{len(rendered)} active paths {"match pins and checkout" if options.check else "assembled"}')


if __name__ == '__main__':
    main()

# pinned manifest lives in tests/_pins

# pin file renamed with stage 5 (1.0.34)

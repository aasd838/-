#!/usr/bin/env python3
"""Compare one exact candidate's staged Pages tree to independently observed live evidence.

This command does not fetch, deploy, set credentials, or edit the checkout.
"""
import argparse
from contextlib import contextmanager
import fcntl
from hashlib import sha256
import json
from pathlib import Path, PurePosixPath
import platform
import re
import subprocess
import sys
from urllib.parse import quote

REV = re.compile(r'[a-f0-9]{40}\Z')
DIGEST = re.compile(r'[a-f0-9]{64}\Z')
PREVIEW_SITE = b"https://github.com/pages/aasd838/-/"
PREVIEW_PATH = b"/pages/aasd838/-/"
SITE = 'https://aasd838.github.io/-/'
PINS = 'tests/_pins/runtime-1.0.24-garden-stage.json'
RETIRE = 'b88b934acc938f15a178aa1092dbed713ffeb570'
REV_PAGES = {'docs/release-retention.html', 'tests/browser/garden-rollback-notes.html', 'tests/browser/index.html'}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(data):
    return sha256(data).hexdigest()


def canonical(value):
    return (json.dumps(value, sort_keys=True, separators=(',', ':'), ensure_ascii=True) + '\n').encode('ascii')


def git(repository, *args):
    return subprocess.check_output(['git', '-C', str(repository), *args])


def file_set(repository, revision):
    return set(git(repository, 'ls-tree', '-rz', '--name-only', revision).decode().rstrip('\0').split('\0'))


def paths(root):
    result = {}
    for path in root.rglob('*'):
        require(not path.is_symlink(), f'symlink forbidden: {path}')
        if path.is_dir():
            continue
        require(path.is_file(), f'bad file type: {path}')
        result[path.relative_to(root).as_posix()] = digest(path.read_bytes())
    return result


@contextmanager
def single_lane(path):
    with path.open('a+b') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as exc:
            raise ValueError('another local rehearsal holds the lane') from exc
        yield


def observations(reference, parent):
    require(reference.get('commit') == parent and reference.get('site') == SITE, 'wrong live receipt commit or site')
    good, absent = {}, set()
    rows = reference.get('results', [])
    require(reference.get('checked') == reference.get('passed') == len(rows), 'incomplete live observations')
    for row in rows:
        p = row['path']
        require(isinstance(p, str), 'reference path is not text')
        q = PurePosixPath(p)
        require(not q.is_absolute() and '..' not in q.parts and
                (not p or q.as_posix() == p.rstrip('/')), f'invalid reference path: {p}')
        require(p not in good and p not in absent, f'duplicate reference path: {p}')
        require(row.get('pass') is True and row['status'] == row['expected'], f'failed live observation: {p}')
        require(row.get('url') == SITE + quote(p, safe='/'), f'wrong/redirected live URL: {p}')
        if row['status'] == 404:
            absent.add(p)
        else:
            require(row['status'] == 200 and isinstance(row['sha256'], str) and DIGEST.fullmatch(row['sha256']) and
                    row['sha256'] == row['expected_sha256'], f'invalid live body proof: {p}')
            good[p] = row['sha256']
    require('' in good and good.pop('') == good.get('index.html'), 'root alias mismatch')
    require(len(good) == 176, f'expected 176 served files, found {len(good)}')
    return good, absent


def headers(reference, parent, build):
    require(reference.get('commit') == parent and reference.get('site') == SITE, 'wrong header snapshot pin')
    rows = reference['routes']
    expected = {'': (200, 'text/html'), 'sw.js': (200, 'application/javascript'),
                build+'-app.js': (200, 'application/javascript'),
                build+'-manifest.webmanifest': (200, 'application/manifest+json'),
                build+'-plex-arabic-400.woff2': (200, 'font/woff2'), 'runtime.json': (404, 'text/html')}
    require(rows.keys() == expected.keys(), 'wrong header witness paths')
    fields = {'content-type', 'cache-control', 'content-security-policy', 'service-worker-allowed',
              'x-content-type-options', 'cross-origin-resource-policy', 'location'}
    for path, (status, mime) in expected.items():
        item = rows[path]
        require(item['url'] == SITE + path and item['status'] == status and fields == item['headers'].keys(),
                f'incomplete or redirected header witness: {path}')
        require((item['headers']['content-type'] or '').split(';')[0].strip() == mime and
                item['headers']['location'] is None, f'wrong live MIME or redirect: {path}')
    return rows


def evidence_paths(args, repo, stage):
    items = (args.output, args.lock, args.reference, args.run_receipt, args.header_reference)
    for path in items:
        resolved = path.resolve()
        require(not path.is_symlink() and not resolved.is_relative_to(stage) and not resolved.is_relative_to(repo),
                'evidence and lock must be real paths outside checkout and stage')
    require(len({p.resolve() for p in items}) == len(items), 'evidence paths must be distinct')


def verify(args):
    require(all(REV.fullmatch(v) for v in (args.candidate, args.parent, args.verified_main)), 'use full Git SHA values')
    require(args.verified_main == args.parent, 'stale live parent')
    repo = args.repo.resolve(strict=True)
    stage = args.stage.resolve(strict=True)
    require(args.stage.is_dir() and not args.stage.is_symlink(), 'stage must be a real directory')
    require(not stage.is_relative_to(repo) and not repo.is_relative_to(stage), 'stage must be outside the checkout')
    require(git(repo, 'rev-parse', 'HEAD').decode().strip() == args.candidate, 'wrong candidate checkout SHA')
    require(not git(repo, 'status', '--porcelain=v1', '--untracked-files=all'), 'dirty candidate checkout')
    require(git(repo, 'rev-list', '--parents', '-n1', args.candidate).decode().split() == [args.candidate, args.parent],
            'candidate is not a direct one-parent tip')
    run_raw = args.run_receipt.read_bytes()
    run = json.loads(run_raw)
    require(run.get('head_sha') == args.candidate and isinstance(run.get('id'), int) and run['id'] > 0 and
            type(run.get('run_attempt')) is int and run['run_attempt'] > 0 and run.get('event') == 'workflow_dispatch' and
            run.get('status') == 'completed' and run.get('conclusion') == 'success' and
            run.get('html_url') == f'https://github.com/aasd838/-/actions/runs/{run["id"]}', 'wrong/incomplete exact hosted run receipt')
    raw = args.reference.read_bytes()
    require(DIGEST.fullmatch(args.reference_sha256) and digest(raw) == args.reference_sha256, 'wrong independently supplied live receipt digest')
    good, absent = observations(json.loads(raw), args.parent)
    pins = json.loads(git(repo, 'show', f'{args.parent}:{PINS}'))
    require(git(repo, 'show', f'{args.candidate}:{PINS}') == git(repo, 'show', f'{args.parent}:{PINS}'), 'changed runtime pins')
    header_raw = args.header_reference.read_bytes()
    require(DIGEST.fullmatch(args.header_reference_sha256) and digest(header_raw) == args.header_reference_sha256,
            'wrong independently supplied live header digest')
    observed_headers = headers(json.loads(header_raw), args.parent, pins['build'])
    require(len(pins['sha256']) == 20 and all(good.get(p) == h for p, h in pins['sha256'].items()), 'live runtime pin mismatch')
    retained = {p for p in good if p.startswith('release-')} - pins['sha256'].keys()
    require(len(retained) == 126, 'wrong retained count')
    retired = file_set(repo, RETIRE + '^') - file_set(repo, RETIRE)
    require(len(retired) == 404 and retired <= absent, 'missing retired path evidence')
    actual = paths(stage)
    require(actual.keys() == good.keys(), f'wrong stage paths; missing {sorted(good.keys()-actual.keys())}; extra {sorted(actual.keys()-good.keys())}')
    require(not actual.keys() & (absent | {'runtime.json'}), 'unexpected excluded path in stage')
    mapped_docs = []
    production = actual.copy()
    for name, expected in good.items():
        if name in REV_PAGES:
            data = (stage / name).read_bytes()
            if PREVIEW_PATH in data:
                data = data.replace(PREVIEW_SITE, SITE.encode('ascii')).replace(PREVIEW_PATH, b'/-/')
                mapped_docs.append(name)
                production[name] = digest(data)
            old = f'/assets/css/style.css?v={args.parent}'.encode()
            new = f'/assets/css/style.css?v={args.candidate}'.encode()
            require(data.count(new) == 1 and old not in data and digest(data.replace(new, old)) == expected,
                    f'unexpected generated doc change: {name}')
        else:
            require(actual[name] == expected, f'staged byte mismatch: {name}')
    return dict(candidate=args.candidate, parent=args.parent, independently_verified_main=args.verified_main,
                build=pins['build'], pin_sha256=digest(git(repo, 'show', f'{args.parent}:{PINS}')),
                reference_sha256=digest(raw), live_header_reference_sha256=digest(header_raw),
                live_header_witnesses=observed_headers, exact_run_url=run['html_url'], run_attempt=run['run_attempt'],
                run_receipt_sha256=digest(run_raw), tools={'python': platform.python_version(),
                'git': git(repo, '--version').decode().strip(), 'pages_builder': args.pages_builder},
                path_count=len(actual), active=len(pins['sha256']), retained=len(retained),
                absent_observations=len(absent), retired=len(retired), expected_doc_marker_deltas=sorted(REV_PAGES),
                stage_file_manifest_sha256=digest(canonical(actual)), staged_sha256=actual,
                preview_to_production_doc_routes=sorted(mapped_docs),
                mapped_production_manifest_sha256=digest(canonical(production)),
                limits=['stage-file and live receipt parity only', 'headers observe current live parent only; no future-host claim',
                        'same evidence does not authorize deployment', 'local lane is not deployment concurrency protection'])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('repo', 'stage', 'reference', 'run-receipt', 'header-reference', 'lock', 'output'):
        parser.add_argument('--' + name, type=Path, required=True)
    for name in ('candidate', 'parent', 'verified-main', 'reference-sha256', 'header-reference-sha256', 'pages-builder'):
        parser.add_argument('--' + name, required=True)
    args = parser.parse_args()
    try:
        require(bool(args.pages_builder.strip()), 'record exact Pages builder toolchain')
        evidence_paths(args, args.repo.resolve(strict=True), args.stage.resolve(strict=True))
        with single_lane(args.lock):
            result = verify(args)
            with args.output.open('xb') as fp:
                fp.write(canonical(result))
        print(f"PASS: {result['path_count']} staged paths; receipt {args.output}; no deployment")
    except (OSError, ValueError, KeyError, TypeError, subprocess.CalledProcessError) as exc:
        print(f'STOP: {exc}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())

"""Local synthetic safety checks. Real exact-SHA Pages rehearsal is separate."""
from argparse import Namespace
from contextlib import contextmanager
import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('pages_rehearsal_check', Path(__file__).with_name('check.py'))
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)


@contextmanager
def temporary():
    with tempfile.TemporaryDirectory() as path:
        yield Path(path)


class Safeguards(unittest.TestCase):
    def test_stale_main_fails_before_io(self):
        with self.assertRaisesRegex(ValueError, 'stale live parent'):
            check.verify(Namespace(candidate='c'*40, parent='a'*40, verified_main='b'*40))

    def test_overlapping_local_lane_refused_and_reusable(self):
        with temporary() as tmp:
            lock = tmp/'lane'
            with check.single_lane(lock):
                with self.assertRaisesRegex(ValueError, 'another local rehearsal'):
                    with check.single_lane(lock):
                        self.fail('acquired the same local lane twice')
            with check.single_lane(lock):
                self.assertTrue(lock.exists())

    def test_symlink_not_a_publishable_file(self):
        with temporary() as tmp:
            real = tmp/'file'
            real.write_bytes(b'original')
            (tmp/'alias').symlink_to(real)
            with self.assertRaisesRegex(ValueError, 'symlink forbidden'):
                check.paths(tmp)

    def test_paths_and_manifest_canonical(self):
        with temporary() as tmp:
            (tmp/'assets').mkdir()
            for path in (tmp/'z', tmp/'assets'/'a'):
                path.write_bytes(b'data')
            expected={'z':check.digest(b'data'), 'assets/a':check.digest(b'data')}
            self.assertEqual(check.paths(tmp), expected)
            self.assertEqual(check.canonical(expected), check.canonical(dict(reversed(list(expected.items())))))

    def test_lock_inside_checkout_rejected_before_open(self):
        with temporary() as tmp:
            repo, stage = tmp/'repo', tmp/'stage'
            repo.mkdir(); stage.mkdir()
            args = Namespace(output=tmp/'out', lock=repo/'no', reference=tmp/'ref', run_receipt=tmp/'run',
                             header_reference=tmp/'headers')
            with self.assertRaisesRegex(ValueError, 'outside checkout and stage'):
                check.evidence_paths(args, repo, stage)
            self.assertFalse(args.lock.exists())

    def test_mismatched_live_commit_rejected(self):
        with self.assertRaisesRegex(ValueError, 'wrong live receipt commit'):
            check.observations({'commit':'a'*40, 'site':check.SITE}, 'b'*40)


if __name__ == '__main__':
    unittest.main()

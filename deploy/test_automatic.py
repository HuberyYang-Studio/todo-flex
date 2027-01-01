"""仅使用临时目录和合成网页，覆盖发布协议及双版本留存。"""
import fcntl
import io
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import publish
from test_publish import packet, pack

A, B, C, D = (c * 40 for c in 'abcd')
HEAD = b'    <meta charset="UTF-8" />\n'
TAG = b'    <meta name="studio-deploy" content="v1" />\n'


def sample(rev, marker=False, extra=b''):
    name = 'assets/app-bbbbbbbb.js'
    entry = HEAD + (TAG if marker else b'') + f'<script type="module" src="/{name}"></script>'.encode()
    return pack(rev, {'index.html': entry + extra, name: b'B'})


class Automatic(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.site = Path(temp.name).resolve()
        self.active = self.site / 'current'
        self.receipt = self.site / 'studio-run'
        self.check = Mock()
        for p in (packet('a'), sample('b')):
            publish.deploy(self.site, p, check=self.check)
        self.check.reset_mock()
        files = publish.read_release(self.active.resolve())
        tree = publish.fingerprint(files)
        self.receipt.write_text(f"50 apply {B} {A} {tree}")
        self.baseline_receipt = self.receipt.read_bytes()
        baseline = patch.object(publish, 'INITIAL_TREE', tree)
        baseline.start()
        self.addCleanup(baseline.stop)

    def send(self, rev='c', run=51, mode='apply', base=B, parent=A, payload=None):
        cmd = f'studio-v1 flex {mode} {run} {base} {parent} {rev*40}'
        return publish.deploy(self.site, payload or packet(rev), check=self.check, command=cmd)

    def pair(self, curr=B, prev=A):
        self.assertEqual(self.active.resolve().name, curr)
        self.assertEqual((self.active / 'previous').resolve().name, prev)
        self.assertEqual({v.name for v in (self.site / 'releases').iterdir()}, {curr, prev})
        self.assertFalse(os.path.lexists(self.active / 'previous/previous'))
        self.assertFalse({v.name for v in self.site.iterdir()} - {'current', 'releases', '.lock', 'studio-run'})

    def test_command_line_rejects_legacy_before_input(self):
        for command in ('publish', '', 'studio-v1 music status', 'studio-v1 flex status extra'):
            p = subprocess.Popen([sys.executable, '-IBS', str(Path(publish.__file__)), 'publish'],
                                 stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                 env={'SSH_ORIGINAL_COMMAND': command})
            try:
                self.assertEqual(p.wait(timeout=2), 1)
                self.assertEqual(p.communicate(), (b'', b'legacy publish frozen\n'))
            finally:
                if p.poll() is None:
                    p.kill()
                    p.communicate()

    def test_status_is_read_only(self):
        self.assertEqual(publish.deploy(self.site, None, command='studio-v1 flex status'), 'CURRENT ' + B)
        self.pair()
        self.assertEqual(self.receipt.read_bytes(), self.baseline_receipt)

    @patch.object(publish, 'INITIAL', B, create=True)
    def test_first_verification_exact_marker_and_rollback(self):
        self.receipt.unlink()
        with self.assertRaises(ValueError):
            self.send(mode='verify')
        with self.assertRaises(ValueError):
            self.send(payload=sample('c', True))
        self.assertFalse(self.receipt.exists())
        self.assertEqual(self.send(mode='verify', payload=sample('c')), 'VERIFIED ' + B)
        self.pair()
        first = self.receipt.read_bytes()
        for overrides in (dict(parent=A), dict(run=51), dict(payload=sample('d')),
                          dict(payload=sample('d', True, b' ')), dict(payload=packet('d'))):
            args = dict(rev='d', run=52, parent=C, payload=sample('d', True))
            with self.assertRaises(ValueError):
                self.send(**{**args, **overrides})
            self.pair()
            self.assertEqual(self.receipt.read_bytes(), first)
        self.assertEqual(self.send('d', 52, parent=C, payload=sample('d', True)), 'DEPLOYED ' + D)
        self.pair(D, B)
        self.assertEqual(self.send('e', 53, base=D, payload=sample('e', True)), 'UNCHANGED ' + D)
        publish.deploy(self.site, None, rollback=D, check=self.check)
        self.pair(B, D)

    def test_stale_baseline_wrong_site_and_wrong_packet(self):
        for args in [dict(base=A), dict(rev='a'), dict(rev='b'), dict(payload=packet('e')), dict(mode='unknown')]:
            with self.assertRaises(ValueError):
                self.send(**args)
        self.pair()
        self.assertEqual(self.receipt.read_bytes(), self.baseline_receipt)

    def test_failed_switch_restores_and_rejects_replay(self):
        self.check.side_effect = [None, RuntimeError('unhealthy'), None]
        with self.assertRaises(RuntimeError):
            self.send()
        self.check.side_effect = None
        self.pair()
        with self.assertRaises(ValueError):
            self.send()
        self.assertEqual(self.send(run=52), 'DEPLOYED ' + C)
        self.pair(C, B)

    def test_capacity_and_residual_hold(self):
        for space, nodes in [(1, 10000), (1000000, 1)]:
            with patch.object(os, 'statvfs', return_value=Mock(f_frsize=4096, f_bavail=space, f_favail=nodes)):
                with self.assertRaises(ValueError):
                    self.send()
        self.pair()
        for directory in (self.site, self.site / 'releases'):
            extra = directory / 'pending'
            extra.mkdir()
            with self.assertRaises(ValueError):
                self.send()
            extra.rmdir()
        self.assertEqual(self.receipt.read_bytes(), self.baseline_receipt)

    def test_bounded_rotation(self):
        base = B
        for run, rev in enumerate('cdef0123456789', 60):
            self.assertEqual(self.send(rev, run, base=base), 'DEPLOYED ' + rev * 40)
            self.pair(rev*40, base)
            self.assertLessEqual(self.receipt.stat().st_size, 192)
            base = rev * 40

    def test_busy_lock_and_links(self):
        lock = self.site / '.lock'
        with lock.open('rb') as f:
            fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
            with self.assertRaises(BlockingIOError):
                self.send()
        lock.unlink()
        for fake in (False, True):
            if fake:
                lock.symlink_to(self.active / 'index.html')
            with self.assertRaises((OSError, ValueError)):
                self.send()
        self.pair()

    def test_tampered_record_or_previous(self):
        for bad in (b'broken', b'0', b'x'*193):
            self.receipt.write_bytes(bad)
            with self.assertRaises(ValueError):
                self.send()
        self.receipt.unlink()
        self.receipt.symlink_to(self.active / 'index.html')
        with self.assertRaises(ValueError):
            self.send()
        self.receipt.unlink()
        prev = self.active / 'previous'
        prev.unlink()
        prev.symlink_to(self.active.resolve())
        with self.assertRaises(ValueError):
            self.send()

    def test_unchanged_checks_and_advances_record(self):
        self.assertEqual(self.send(payload=sample('c')), 'UNCHANGED ' + B)
        self.pair()
        self.assertEqual(self.receipt.read_text().split()[:2], ['51', 'unchanged'])
        for run in (50, 51):
            with self.assertRaises(ValueError):
                self.send(run=run, payload=sample('c'))
        self.receipt.write_bytes(b'damaged')
        with self.assertRaises(ValueError):
            self.send(run=52, payload=sample('c'))
        self.pair()

    @patch.object(publish, 'INITIAL', B)
    def test_pre_format_receipt_cannot_authorize_first_release(self):
        for number in (33, 34):
            tree = publish.fingerprint(publish.read_release(self.active.resolve()))
            old = f'{number} verify {C} {B} {tree}'
            self.receipt.write_text(old)
            with self.assertRaises(ValueError):
                self.send('d', 52, parent=C, payload=sample('d', True))
            self.pair()
            self.assertEqual(self.receipt.read_text(), old)

    @patch.object(publish, 'INITIAL', B)
    def test_refreshed_verification_rejects_obsolete_parent_and_marker(self):
        self.receipt.unlink()
        self.assertEqual(self.send(mode='verify', payload=sample('c')), 'VERIFIED ' + B)
        self.assertEqual(self.send('d', 52, mode='verify', parent=C, payload=sample('d')), 'VERIFIED ' + B)
        with self.assertRaises(ValueError):
            self.send('e', 53, parent=C, payload=sample('e', True))
        with patch(__name__ + '.TAG', TAG.replace(b' />', b'>')):
            with self.assertRaises(ValueError):
                self.send('e', 53, parent=D, payload=sample('e', True))
        self.pair()
        self.assertEqual(self.receipt.read_text().split()[:3], ['52', 'verify', D])
        self.assertEqual(self.send('e', 53, parent=D, payload=sample('e', True)), 'DEPLOYED ' + 'e' * 40)
        self.pair('e' * 40, B)

    def test_regular_runs_need_matching_receipt(self):
        self.receipt.unlink(missing_ok=True)
        with self.assertRaises(ValueError):
            self.send()
        self.pair()
        self.receipt.write_text(f'50 apply {B} {A} ' + '0' * 64)
        with self.assertRaises(ValueError):
            self.send()
        self.pair()

    @patch.object(publish, 'INITIAL', B)
    def test_rollback_before_or_after_verify_cannot_skip_first_release(self):
        self.receipt.unlink(missing_ok=True)
        publish.deploy(self.site, None, rollback=B, check=self.check)
        with self.assertRaises(ValueError):
            self.send(base=A)
        self.pair(A, B)
        publish.deploy(self.site, None, rollback=A, check=self.check)
        self.assertEqual(self.send(mode='verify', payload=sample('c')), 'VERIFIED ' + B)
        publish.deploy(self.site, None, rollback=B, check=self.check)
        with self.assertRaises(ValueError):
            self.send('d', 52, base=A, parent=C)
        self.pair(A, B)

    def test_same_sha_drift_does_not_mutate(self):
        (self.active / 'index.html').write_bytes((self.active / 'index.html').read_bytes()+b' ')
        with self.assertRaises(ValueError):
            self.send()
        self.pair()

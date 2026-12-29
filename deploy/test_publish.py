import hashlib
import io
import tempfile
import unittest
import zipfile
from pathlib import Path

from publish import deploy

DIST = Path(__file__).resolve().parents[1] / "dist"


def packet(version, **extra):
    name = f"assets/app-{version * 8}.js"
    files = {"index.html": f'<script type="module" src="/{name}"></script>', name: version, **extra}
    return pack(version, files)


def pack(version, files):
    data = io.BytesIO()
    with zipfile.ZipFile(data, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for key, value in files.items():
            archive.writestr(key, value)
    body = data.getvalue()
    return io.BytesIO(f"{version * 40} {hashlib.sha256(body).hexdigest()}\n".encode() + body)


class PublishTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.site = Path(tmp.name)
        self.link = self.site / "current"

    def release(self, stream, rollback=None, check=lambda path: None):
        deploy(self.site, stream, rollback, check)

    @unittest.skipUnless(DIST.is_dir(), "先运行 pnpm build 生成发布包")
    def test_production_bundle(self):
        files = {"index.html": (DIST / "index.html").read_bytes()}
        for asset in (DIST / "assets").rglob("*"):
            if asset.is_file():
                files[asset.relative_to(DIST).as_posix()] = asset.read_bytes()
        self.release(pack("a", files))
        self.assertEqual((self.link / "index.html").read_bytes(), files["index.html"])

    def test_rotation_and_rollback(self):
        for version in "aabc":
            self.release(packet(version))
        self.assertEqual(self.link.resolve().name, "c" * 40)
        self.assertEqual((self.link / "previous/assets/app-bbbbbbbb.js").read_text(), "b")
        self.assertEqual(len(list((self.site / "releases").iterdir())), 2)
        with self.assertRaises(ValueError):
            self.release(None, "a" * 40)
        self.release(None, "c" * 40)
        self.assertEqual(self.link.resolve().name, "b" * 40)

    def test_reject_invalid_release(self):
        self.release(packet("a"))
        for bad in [io.BytesIO(packet("b").read()[:-1]), packet("b", **{"../bad": "x"}),
                    packet("b", **{"assets/app-bbbbbbbb.js": ""}),
                    packet("b", **{"index.html": '<script type="module" src="/assets/lost.js"></script>'})]:
            with self.assertRaises(ValueError):
                self.release(bad)
            self.assertEqual(self.link.resolve().name, "a" * 40)

    def test_failed_health_restores_live_version(self):
        def fail(path):
            raise RuntimeError("健康检查失败")

        for version in "ab":
            self.release(packet(version))
        with self.assertRaises(RuntimeError):
            self.release(packet("c"), check=fail)
        self.assertEqual(self.link.resolve().name, "b" * 40)
        self.release(None, "b" * 40)
        self.assertEqual(self.link.resolve().name, "a" * 40)

    def test_termination_restores_previous(self):
        import subprocess
        import sys
        self.release(packet("a"))
        worker = """
import os, signal, sys
from pathlib import Path
import publish
from test_publish import packet
publish.handle_interrupts()
publish.deploy(Path(sys.argv[1]), packet("b"), check=lambda _: os.kill(os.getpid(), signal.SIGTERM))
"""
        child = subprocess.run([sys.executable, "-B", "-c", worker, str(self.site)],
                               cwd=Path(__file__).parent, capture_output=True)
        self.assertIn(b"InterruptedError", child.stderr)
        self.assertEqual(self.link.resolve().name, "a" * 40)

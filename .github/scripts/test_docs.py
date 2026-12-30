"""只核对仓内链接，不访问外部站点。"""
import re
import unittest
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[2]


class TestDocs(unittest.TestCase):
    def test_guides(self):
        for file, other in (("README.md", "README.zh-CN.md"), ("README.zh-CN.md", "README.md")):
            text = (ROOT / file).read_text(encoding="utf-8")
            self.assertIn(f'href="./{other}"', text)
            for image in ("cover.png", "cover-small.png"):
                self.assertIn(f'="./.github/media/{image}"', text)
            for url in re.findall(r'(?:href="|src="|srcset="|\]\()([^")]+)', text):
                with self.subTest(file=file, url=url):
                    parsed = urlsplit(url)
                    if parsed.scheme in ("https", "http"):
                        continue
                    self.assertFalse(parsed.scheme or parsed.netloc)
                    path = (ROOT / (unquote(parsed.path) or file)).resolve()
                    self.assertTrue(path.is_relative_to(ROOT))
                    if parsed.path.endswith("/"):
                        self.assertTrue(path.is_dir())
                    else:
                        self.assertTrue(path.is_file())
                    if parsed.fragment:
                        headings = re.findall(r"^#+ (.+)$", path.read_text(encoding="utf-8"), re.M)
                        self.assertIn(unquote(parsed.fragment), {h.lower().replace(" ", "-") for h in headings})

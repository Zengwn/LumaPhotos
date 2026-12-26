import os
import sys
import unittest
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from standalone import LocalScripts


class BundleTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.addCleanup(os.chdir, Path.cwd())
        os.chdir(tmp.name)
        Path("a.js").write_text('let a = "</ScRiPt >";', encoding="utf-8")

    def test_script_order_and_hashes(self):
        page = """<meta content="script-src 'self'"><SCRIPT src='a.js'></SCRIPT >
<script src="a.js"></script>"""
        result = LocalScripts(page).bundle()
        source = 'let a = "<\\/ScRiPt >";\n'
        digest = b64encode(sha256(source.encode()).digest()).decode()
        self.assertEqual(result.count('<script>' + source + '</script>'), 2)
        self.assertIn("'sha256-" + digest + "'", result)
        self.assertNotIn("unsafe-inline", result)

    def test_reject_invalid_sources(self):
        for tag in ['<script src="a.js">', '<script>foo()</script>',
                    '<script src="bad.txt"></script>']:
            Path("bad.txt").touch()
            with self.subTest(tag=tag), self.assertRaises(ValueError):
                LocalScripts(tag).bundle()

    def test_reject_outside_project(self):
        Path('nested').mkdir()
        os.chdir('nested')
        with self.assertRaises(ValueError):
            LocalScripts('<script src="../a.js"></script>').bundle()


if __name__ == "__main__":
    unittest.main()

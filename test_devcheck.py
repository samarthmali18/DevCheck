import tempfile
import unittest
from pathlib import Path
from devcheck import audit, report


class Checks(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.good = (Path(__file__).parent / 'example/games/index.html').read_text()

    def scan(self, extra):
        (self.root / 'index.html').write_text(self.good + extra)
        return [r['message'] for r in audit(self.root)['issues']]

    def test_external_and_decorative(self):
        self.assertEqual(self.scan('<img src="https://example.org/x" alt="">'), [])

    def test_cross_page(self):
        (self.root / 'a b.html').write_text(self.good)
        self.assertEqual(self.scan('<a href="/a%20b.html?v=2#schedule">OK</a>'), [])
        self.assertEqual(self.scan('<a href="a%20b.html#lost">'), ['Missing anchor a%20b.html#lost'])

    def test_duplicate(self):
        self.assertEqual(len(self.scan('<p id="schedule">')), 1)

    def test_image(self):
        self.assertEqual(len(self.scan('<img src="lost.png">')), 2)

    def test_large_image(self):
        (self.root / 'large.png').write_bytes(bytes(512001))
        self.assertIn('compressing', self.scan('<img src="large.png" alt="">')[0])

    def test_empty(self):
        with self.assertRaises(ValueError):
            audit(self.root)

    def test_escape(self):
        self.scan('<a href="&lt;script&gt;">')
        self.assertNotIn('<script>', report(audit(self.root)))

    def test_metadata(self):
        (self.root / 'index.html').write_text('<html></html>')
        self.assertEqual(len(audit(self.root)['issues']), 5)

    def test_example(self):
        self.assertEqual(len(audit(Path(__file__).parent / 'example')['issues']), 3)

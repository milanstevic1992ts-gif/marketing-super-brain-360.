import hashlib
import tempfile
import unittest
from pathlib import Path
from PIL import Image
from extract import extract


class RasterTests(unittest.TestCase):
    def test_formats_and_original_unchanged(self):
        with tempfile.TemporaryDirectory() as d:
            for ext in ['jpg', 'png', 'webp']:
                p = Path(d) / ('fixture.' + ext)
                Image.new('RGB', (160, 90), '#808080').save(p)
                before = p.read_bytes()
                r = extract(p)
                self.assertEqual((r['width'], r['height']), (160, 90))
                self.assertEqual(len(r['dhash_pixels']), 72)
                self.assertEqual(len(r['quality_pixels']), 16384)
                self.assertEqual(r['sha256'], hashlib.sha256(before).hexdigest())
                self.assertEqual(p.read_bytes(), before)

    def test_exif_orientation(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / 'fixture.jpg'
            im = Image.new('RGB', (160, 90), 'white')
            exif = im.getexif()
            exif[274] = 6
            im.save(p, exif=exif)
            r = extract(p)
            self.assertEqual((r['width'], r['height']), (90, 160))

    def test_transparency_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / 'fixture.png'
            Image.new('RGBA', (32, 32)).save(p)
            with self.assertRaises(ValueError):
                extract(p)

    def test_unsupported_format(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / 'fixture.bmp'
            Image.new('RGB', (32, 32)).save(p)
            with self.assertRaises(ValueError):
                extract(p)

    def test_corrupt_file(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / 'fixture.jpg'
            p.write_bytes(b'not an image')
            with self.assertRaises(OSError):
                extract(p)


if __name__ == '__main__':
    unittest.main()

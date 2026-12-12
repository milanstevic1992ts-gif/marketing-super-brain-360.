"""Read-only raster adapter. Requires Pillow; output is private processing data."""
import argparse
import hashlib
import json
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageOps

MAX_BYTES = 50 * 1024 * 1024
MAX_PIXELS = 40_000_000


def extract(path):
    with Path(path).open('rb') as stream:
        data = stream.read(MAX_BYTES + 1)
    if not data or len(data) > MAX_BYTES:
        raise ValueError('empty or oversized file')
    with Image.open(BytesIO(data)) as original:
        if original.format not in {'JPEG', 'PNG', 'WEBP'}:
            raise ValueError('unsupported format')
        if original.width * original.height > MAX_PIXELS or getattr(original, 'n_frames', 1) != 1:
            raise ValueError('oversized raster or animated file')
        if 'A' in original.getbands() or 'transparency' in original.info:
            raise ValueError('transparent image requires explicit background')
        fmt = original.format
        im = ImageOps.exif_transpose(original).convert('L')
        return {
            'sha256': hashlib.sha256(data).hexdigest(),
            'format': fmt,
            'width': im.width,
            'height': im.height,
            'dhash_pixels': list(im.resize((9, 8), Image.Resampling.LANCZOS).getdata()),
            'quality_pixels': list(im.resize((128, 128), Image.Resampling.LANCZOS).getdata()),
            'quality_width': 128,
            'quality_height': 128,
            'preprocessing': 'EXIF orientation, Pillow grayscale, LANCZOS resize, aspect distorted',
        }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('path')
    args = parser.parse_args()
    print(json.dumps(extract(args.path), ensure_ascii=False))

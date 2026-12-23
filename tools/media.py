"""Copies the portfolio's pictures into src/media at the size the cards draw them (two device pixels per point).

Usage: python tools/media.py C:/webportfolio     needs Pillow
"""
import sys
from pathlib import Path

from PIL import Image

SITE = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / 'src' / 'media'
OUT.mkdir(parents=True, exist_ok=True)

for source, name, width, quality in [
    ('assets/img/kinsync-v2/home.webp', 'kinsync-home.webp', 360, 72),
    ('assets/img/kinsync-v2/vault.webp', 'kinsync-vault.webp', 360, 72),
    ('assets/img/flood/model-720.webp', 'flood-model.webp', 480, 64),
]:
    image = Image.open(SITE / source).convert('RGB')
    height = round(image.height * width / image.width)
    image.resize((width, height), Image.LANCZOS).save(OUT / name, 'WEBP', quality=quality, method=6)
    print(name, width, height, (OUT / name).stat().st_size)

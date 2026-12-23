"""Reads the PDF that tools/typeset.mjs prints and dumps, page by page, where Chrome put each glyph and each glyph's outline.

Usage: python tools/trace.py in.pdf out.json   (needs PyMuPDF)
One page holds one text block in one font, so a glyph id names one outline on its page.
"""
import json
import re
import sys

import pymupdf

USE = re.compile(r'<use data-text="[^"]*" xlink:href="#font_\d+_(\d+)" transform="matrix\(([^)]*)\)"')
PATH = re.compile(r'<path id="font_\d+_(\d+)"(?: transform="matrix\(([^)]*)\)")? d="([^"]*)"')
GROUP = re.compile(r'<g id="font_\d+_(\d+)">\s*<path transform="matrix\(([^)]*)\)" d="([^"]*)"')


def nums(text):
    return [float(v) for v in re.split(r'[ ,]+', text.strip())]


pages = []
for page in pymupdf.open(sys.argv[1]):
    chars = []
    for span in page.get_texttrace():
        for unicode, gid, origin, bbox in span['chars']:
            chars.append([unicode, gid, origin[0], origin[1], bbox[2]])
    svg = page.get_svg_image(text_as_path=True)
    outlines = {}
    for gid, matrix, d in PATH.findall(svg) + GROUP.findall(svg):
        outlines[gid] = {'m': nums(matrix) if matrix else [1, 0, 0, 1, 0, 0], 'd': d}
    uses = [[gid, nums(m)] for gid, m in USE.findall(svg)]
    pages.append({'chars': chars, 'outlines': outlines, 'uses': uses})

with open(sys.argv[2], 'w', encoding='utf-8') as out:
    json.dump(pages, out)

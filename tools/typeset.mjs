// Typesets every text block the cards need, in the portfolio's own fonts, and saves the glyph outlines.
// Chrome lays the text out (wrapping, kerning, letter-spacing), prints it to a PDF, and tools/trace.py reads the
// glyphs back out of that PDF. The SVGs then draw text as outlines, so it looks the same on every device and
// needs no font download, which an SVG inside a GitHub README is not allowed to make.
//
// Usage: node tools/typeset.mjs     needs Chrome and Python with PyMuPDF; reads src/type-requests.json,
//                                   writes src/type.json. src/build.mjs writes the requests.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PYTHON = process.env.PYTHON || 'C:/Users/tianu/AppData/Local/Python/pythoncore-3.14-64/python.exe';
const FACES = {
  serif: ['Young Serif', 'young-serif-latin.woff2', 'woff2', '400'],
  sans: ['Inter', 'inter-latin.woff2', 'woff2', '100 900'],
  mono: ['Space Mono', 'SpaceMono-Regular.ttf', 'truetype', '400'],
};
const PX = 4 / 3;  // the PDF counts points; the cards count CSS pixels

const requests = JSON.parse(readFileSync(join(root, 'src/type-requests.json'), 'utf8'));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const faces = Object.values(FACES).map(([family, file, format, weight]) =>
  `@font-face{font-family:'${family}';src:url('${pathToFileURL(join(root, 'fonts', file)).href}') format('${format}');font-weight:${weight}}`).join('');
const blocks = requests.map((r) => `<div style="font-family:'${FACES[r.font][0]}';font-weight:${r.weight};font-size:${r.size}px;`
  + `line-height:${r.lh}px;letter-spacing:${r.ls || 0}em;`
  + `${r.width ? `width:${r.width}px;white-space:normal;text-wrap:${r.wrap || 'pretty'}` : 'white-space:pre'}">`
  + `${esc(r.text)}</div>`).join('');
const html = `<!doctype html><meta charset="utf-8"><style>${faces}@page{size:1600px 1600px;margin:0}`
  + `body{margin:0;font-kerning:normal;font-feature-settings:"kern"}div{break-after:page;overflow-wrap:normal}</style>${blocks}`;

const work = mkdtempSync(join(tmpdir(), 'typeset-'));
writeFileSync(join(work, 'type.html'), html);
execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${join(work, 'type.pdf')}`,
  pathToFileURL(join(work, 'type.html')).href], { stdio: 'ignore' });
execFileSync(PYTHON, [join(root, 'tools/trace.py'), join(work, 'type.pdf'), join(work, 'type.json')]);
const pages = JSON.parse(readFileSync(join(work, 'type.json'), 'utf8'));
if (pages.length !== requests.length) throw new Error(`${requests.length} blocks but ${pages.length} pages: a block overflowed its page`);

// MuPDF writes absolute M L C Q H V Z only. Rescale each point into thousandths of an em with y pointing down, then
// write the path in relative steps, which is about a third shorter. Points are whole numbers, so nothing drifts.
const TOKEN = /[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g;
const ARITY = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, Z: 0 };
function rescale(d, sx, sy) {
  const segs = [];
  let cmd = null;
  for (const t of d.match(TOKEN)) {
    if (/[A-Za-z]/.test(t)) {
      if (!(t in ARITY)) throw new Error(`unexpected path command ${t}`);
      cmd = t; segs.push([t]); continue;
    }
    let seg = segs[segs.length - 1];
    if (seg.length - 1 === ARITY[seg[0]]) { seg = [seg[0] === 'M' ? 'L' : seg[0]]; segs.push(seg); }  // an implicit repeat
    const isX = seg[0] === 'H' || (seg[0] !== 'V' && (seg.length - 1) % 2 === 0);
    seg.push(Math.round(Number(t) * (isX ? sx : sy)));
  }
  let x = 0; let y = 0; let sx0 = 0; let sy0 = 0;
  let out = '';
  const num = (n) => (out && !/[a-zA-Z]$/.test(out) && n >= 0 ? ` ${n}` : String(n));
  for (const [c, ...v] of segs) {
    if (c === 'Z') { out += 'z'; x = sx0; y = sy0; continue; }
    if (c === 'H') { out += 'h'; out += num(v[0] - x); x = v[0]; continue; }
    if (c === 'V') { out += 'v'; out += num(v[0] - y); y = v[0]; continue; }
    const first = !out && c === 'M';
    out += first ? 'M' : c.toLowerCase();
    for (let i = 0; i < v.length; i += 2) { out += num(first ? v[i] : v[i] - x); out += num(first ? v[i + 1] : v[i + 1] - y); }
    x = v[v.length - 2]; y = v[v.length - 1];
    if (c === 'M') { sx0 = x; sy0 = y; }
  }
  return out;
}

const glyphs = {};
const result = {};
requests.forEach((r, i) => {
  const page = pages[i];
  const scale = {};
  for (const [gid, m] of page.uses) if (!(gid in scale)) scale[gid] = m[3] / m[0];  // -1 here: the PDF's y points up
  const lines = [];
  for (const [unicode, gid, ox, oy, x1] of page.chars) {
    const y = Math.round(oy * PX * 100) / 100;
    let line = lines[lines.length - 1];
    if (!line || Math.abs(line.y - y) > 0.5) { line = { y, x0: ox * PX, x1: 0, g: [] }; lines.push(line); }
    line.x1 = Math.max(line.x1, x1 * PX);
    const outline = page.outlines[String(gid)];
    if (unicode === 32 || !outline || !outline.d) continue;
    // A glyph id names an outline only within its own PDF font, so the outline itself is the key.
    const d = rescale(outline.d, 1000 * outline.m[0], 1000 * scale[String(gid)] * outline.m[3]);
    const key = `g${createHash('sha1').update(d).digest('hex').slice(0, 10)}`;
    glyphs[key] = d;
    line.g.push([key, Math.round(ox * PX * 100) / 100]);
  }
  result[r.key] = {
    lines: lines.map((l) => ({ y: l.y, w: Math.round((l.x1 - l.x0) * 100) / 100, g: l.g })),
    w: Math.round(Math.max(0, ...lines.map((l) => l.x1 - l.x0)) * 100) / 100,
    h: lines.length * r.lh,
  };
});
writeFileSync(join(root, 'src/type.json'), JSON.stringify({ glyphs, blocks: result }));
console.log(`typeset ${requests.length} blocks, ${Object.keys(glyphs).length} glyphs`);

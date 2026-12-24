// Draws every card on the profile, in three widths with both themes in each file, and writes README.md.
//   node src/build.mjs --collect   lists the text blocks to typeset (src/type-requests.json)
//   node tools/typeset.mjs         typesets them in the portfolio's fonts (src/type.json)
//   node src/build.mjs             writes img/*.svg and README.md
// Text is drawn as glyph outlines (see tools/typeset.mjs). Every card is fully drawn without its animation, which
// only reveals it, so a viewer with motion turned off, or one that runs no CSS animation, sees the finished card.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import * as F from './facts.mjs';
import { LED, TERM, THEMES } from './theme.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const COLLECT = process.argv.includes('--collect');
// Collecting reads the last typesetting too: a block's width can depend on another block's measured width.
const TYPE = existsSync(join(root, 'src/type.json')) ? JSON.parse(readFileSync(join(root, 'src/type.json'), 'utf8')) : { glyphs: {}, blocks: {} };
const requests = new Map();
const missing = new Set();

// GitHub draws the README 238 to 846 px wide (measured on github.com/tian7k at 320 to 1920 px windows). Each card
// comes in three widths; `low` is the narrowest the card is drawn at in its range, for src/check.mjs.
export const VARIANTS = {
  phone: { W: 400, pad: 24, stacked: true, query: '(max-width: 480px)', low: 278 },
  medium: { W: 640, pad: 36, stacked: true, query: '(max-width: 1119px)', low: 398 },
  wide: { W: 1000, pad: 48, stacked: false, query: null, low: 686 },
};
const style = (font, weight, size, lh, ls = 0) => ({ font, weight, size, lh, ls });
const TYPE_SCALE = {
  phone: { kicker: style('mono', 400, 18, 24, 0.02), name: style('serif', 400, 44, 50), title: style('serif', 400, 34, 40),
    lede: style('sans', 400, 20, 29), body: style('sans', 400, 18, 26), strong: style('sans', 600, 19, 26),
    term: style('mono', 400, 18, 27), chip: style('sans', 500, 18, 22), tag: style('mono', 400, 18, 22) },
  medium: { kicker: style('mono', 400, 20, 26, 0.02), name: style('serif', 400, 58, 64), title: style('serif', 400, 42, 48),
    lede: style('sans', 400, 22, 32), body: style('sans', 400, 20, 29), strong: style('sans', 600, 21, 29),
    term: style('mono', 400, 20, 30), chip: style('sans', 500, 20, 24), tag: style('mono', 400, 20, 24) },
  wide: { kicker: style('mono', 400, 19, 24, 0.02), name: style('serif', 400, 54, 60), title: style('serif', 400, 44, 50),
    lede: style('sans', 400, 22, 32), body: style('sans', 400, 19, 28), strong: style('sans', 600, 20, 28),
    term: style('mono', 400, 18, 28), chip: style('sans', 500, 19, 23), tag: style('mono', 400, 19, 23) },
};


const r1 = (n) => Math.round(n * 10) / 10;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

// ---------- text ----------
// A block of text, typeset by Chrome. With a width it wraps there ('pretty' keeps a lone word off the last line,
// 'balance' evens the lines); without one it stays on one line.
function T(text, st, width = null, wrap = 'pretty') {
  const req = { font: st.font, weight: st.weight, size: st.size, lh: st.lh, ls: st.ls, width: width ? Math.floor(width) : null, wrap: width ? wrap : null, text };
  const key = `b${createHash('sha1').update(JSON.stringify(req)).digest('hex').slice(0, 12)}`;
  requests.set(key, { key, ...req });
  const got = TYPE.blocks[key];
  if (got) return { ...got, st, text };
  missing.add(text);
  const each = { mono: 0.612, sans: 0.56, serif: 0.62 }[st.font] * st.size;
  const w = text.length * each;
  return { lines: [], w: width ? Math.min(w, width) : w, h: (width ? Math.max(1, Math.ceil(w / width)) : 1) * st.lh, st, text };
}

// Draws a typeset block with its top-left at (x, y). `type` reveals it glyph by glyph from t0, dt apart.
function draw(ctx, b, x, y, cls, type = null) {
  const s = b.st.size / 1000;
  let i = 0;
  let out = '';
  for (const line of b.lines) {
    let row = '';
    for (const [k, gx] of line.g) {
      ctx.glyphs.add(k);
      const t = type ? ` class="k" style="animation-delay:${(type.t0 + i * type.dt).toFixed(2)}s"` : '';
      row += `<use href="#${k}" x="${r1(gx / s)}"${t}/>`;
      i += 1;
    }
    out += `<g transform="translate(0 ${r1(line.y / s)})">${row}</g>`;
  }
  ctx.sizes.push(b.st.size);
  // Nothing may run past the box it sits in: the card, or the panel set in ctx.bound.
  const right = ctx.bound ?? ctx.V.W - ctx.V.pad / 2;
  if (x + b.w > right + 0.5) ctx.overflow.push(`"${b.lines.length ? '' : '?'}${b.text || ''}" ends at ${r1(x + b.w)}, past ${r1(right)}`);
  return `<g class="${cls}" transform="translate(${r1(x)} ${r1(y)}) scale(${s})">${out}</g>`;
}
const anim = (cls, delay, inner) => `<g class="${cls}" style="animation-delay:${delay.toFixed(2)}s">${inner}</g>`;

// ---------- icons (24-unit grid, drawn for this profile) ----------
const ICON = {
  shield: 'M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z M9 12l2 2 4-4',
  people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6 M16 5.3a3 3 0 0 1 0 5.4 M18 14.4c1.8.8 3 2.7 3 5.6',
  check: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M8 12.2l2.8 2.8L16 9.5',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 12h.01',
  list: 'M9 6h11 M9 12h11 M9 18h11 M4.5 6h.01 M4.5 12h.01 M4.5 18h.01',
  chip: 'M7 7h10v10H7z M10 3v4 M14 3v4 M10 17v4 M14 17v4 M3 10h4 M3 14h4 M17 10h4 M17 14h4',
  bell: 'M6 16v-5a6 6 0 1 1 12 0v5l2 2H4z M10 21h4',
  phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M11 18h2',
  key: 'M8 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M11.5 12H21 M18 12v3 M15 12v2',
  folder: 'M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z M10 13.5h4v3.5h-4z M11 13.5v-1a1 1 0 0 1 2 0v1',
  exit: 'M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5 M10 8l-4 4 4 4 M6 12h10',
  lock: 'M6 11h12v10H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  mail: 'M3 6h18v12H3z M3 7l9 6 9-6',
  hash: 'M10 4L8 20 M16 4l-2 16 M4.5 9h15 M4 15h15',
  arrow: 'M12 4v16 M6 14l6 6 6-6',
};
const icon = (name, x, y, size, color, width = 2) =>
  `<path transform="translate(${r1(x)} ${r1(y)}) scale(${r1(size / 24 * 100) / 100})" d="${ICON[name]}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const LINKEDIN = 'M4 9h3.2v11H4z M5.6 3.6a1.85 1.85 0 1 1 0 3.7 1.85 1.85 0 0 1 0-3.7z M9.6 9h3.06v1.5h.04c.43-.8 1.47-1.65 3.02-1.65 3.23 0 3.83 2.13 3.83 4.9V20h-3.19v-5.5c0-1.31-.02-3-1.83-3-1.83 0-2.11 1.43-2.11 2.9V20H9.6z';

// ---------- the card frame ----------
const CSS = '.u{animation:u .7s cubic-bezier(.2,.7,.2,1) both}.f{animation:f .5s ease-out both}.k{animation:f .01s linear both}'
  + '.g{animation:g .6s cubic-bezier(.2,.7,.2,1) both;transform-box:fill-box;transform-origin:0 50%}'
  + '.p{animation:p .5s cubic-bezier(.2,.9,.3,1.25) both;transform-box:fill-box;transform-origin:50% 50%}'
  + '.b{animation:b .6s linear 2 both}'
  + '@keyframes u{from{opacity:0;transform:translateY(12px)}}@keyframes f{from{opacity:0}}@keyframes g{from{transform:scaleX(0)}}'
  + '@keyframes p{from{opacity:0;transform:scale(1.6)}}@keyframes b{0%,50%{opacity:1}50.1%,99.9%{opacity:0}}'
  + '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';

// Both themes live in one picture. Cards draw with tokens (fill="@card"); paint() turns each into a class, and the
// classes take the light colours, or the dark ones inside @media (prefers-color-scheme: dark). In a README picture that
// query follows GitHub's own theme setting, not the computer's (measured on github.com in Chrome; Firefox agrees).
// GitHub's <picture> handling cannot do this: it rewrites any source that names a theme and drops its width.
const TOKENS = Object.fromEntries(Object.keys(THEMES.light).map((k) => [k, `@${k}`]));
function context(v) {
  return { v, V: VARIANTS[v], S: TYPE_SCALE[v], P: TOKENS, glyphs: new Set(), defs: [], sizes: [], overflow: [], bound: null, extraCss: '' };
}
function rules(P) {
  const text = Object.entries({ tx: P.tx, so: P.so, di: P.di, ac: P.ac, rd: P.rd, am: P.am }).map(([k, c]) => `.${k}{fill:${c}}`).join('');
  return text + Object.entries(P).map(([k, c]) => `.F-${k}{fill:${c}}.S-${k}{stroke:${c}}`).join('');
}
const STATIC = Object.entries({ tp: TERM.p, tc: TERM.c, to: TERM.o, tl: TERM.l, tv: TERM.v, tm: TERM.m, wh: '#ffffff' }).map(([k, c]) => `.${k}{fill:${c}}`).join('');
const classes = () => `${rules(THEMES.light)}${STATIC}@media (prefers-color-scheme:dark){${rules(THEMES.dark)}}`;
function paint(text) {
  return text.replace(/<([a-zA-Z]+)\b([^>]*?)(\/?)>/g, (m, tag, attrs, close) => {
    const cls = [];
    let a = attrs.replace(/\s(fill|stroke)="@(\w+)"/g, (x, prop, key) => { cls.push(`${prop === 'fill' ? 'F' : 'S'}-${key}`); return ''; });
    if (!cls.length) return m;
    a = /\sclass="/.test(a) ? a.replace(/\sclass="([^"]*)"/, (x, c) => ` class="${c} ${cls.join(' ')}"`) : `${a} class="${cls.join(' ')}"`;
    return `<${tag}${a}${close}>`;
  });
}
// Each picture numbers its own glyphs, so a glyph is named in two or three letters, not eleven.
function shorten(ctx, text) {
  const ids = new Map([...ctx.glyphs].sort().map((k, i) => [k, `g${i.toString(36)}`]));
  const defs = [...ids].map(([k, id]) => `<path id="${id}" d="${TYPE.glyphs[k] || ''}"/>`).join('');
  return { defs, body: text.replace(/#(g[0-9a-f]{10})"/g, (m, k) => `#${ids.get(k)}"`) };
}
function svg(ctx, H, rawBody, label) {
  const { W } = ctx.V;
  const { defs: glyphs, body } = shorten(ctx, rawBody);
  return paint(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(label)}">`
    + `<title>${esc(label)}</title><style>${classes()}${CSS}${ctx.extraCss}</style>`
    + `<defs>${glyphs}<pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="1.1" fill="${ctx.P.dot}"/></pattern>${ctx.defs.join('')}</defs>`
    + `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="18" fill="${ctx.P.card}" stroke="${ctx.P.line}" stroke-width="2"/>`
    + `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="18" fill="url(#dots)"/>${body}</svg>`);
}
function media(file) {
  return `data:image/webp;base64,${readFileSync(join(root, 'src/media', file)).toString('base64')}`;
}
function photo(ctx, file, x, y, w, h, rx, id, align = 'xMidYMin') {
  ctx.defs.push(`<clipPath id="${id}"><rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${rx}"/></clipPath>`);
  return `<image href="${media(file)}" x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" preserveAspectRatio="${align} slice" clip-path="url(#${id})"/>`
    + `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${rx}" fill="none" stroke="${ctx.P.line}" stroke-width="2"/>`;
}

// The kicker, title and lede that open every project card. Returns the SVG and the height used.
function heading(ctx, x, y, width, kicker, title, lede, t0 = 0.1) {
  const { S } = ctx;
  const ks = kickerLines(kicker, S.kicker, width);
  const ti = T(title, S.title, width, 'balance');
  // A non-breaking hyphen keeps "on-device" whole at the end of a line.
  const le = lede ? T(lede.replace(/(\w)-(\w)/g, '$1\u2011$2'), S.lede, width) : null;
  let out = anim('f', t0, ks.map((b, i) => draw(ctx, b, x, y + i * S.kicker.lh, 'ac')).join(''));
  let h = ks.length * S.kicker.lh + 8;
  out += anim('u', t0 + 0.1, draw(ctx, ti, x, y + h, 'tx'));
  h += ti.h + 10;
  if (le) { out += anim('f', t0 + 0.25, draw(ctx, le, x, y + h, 'tx')); h += le.h; }
  return { out, h };
}
// A list of points, each with an icon. Returns the SVG and the height used.
function points(ctx, x, y, width, items, t0) {
  const { S, P } = ctx;
  const size = S.body.size * 1.15;
  let out = '';
  let h = 0;
  items.forEach((p, i) => {
    const b = T(p.text, S.body, width - size - 12, ctx.V.stacked ? 'pretty' : 'balance');
    const iy = y + h + (S.body.lh - size) / 2;
    out += anim('f', t0 + i * 0.12, icon(p.icon, x, iy, size, P.ac) + draw(ctx, b, x + size + 12, y + h, 'so'));
    h += b.h + 10;
  });
  return { out, h: h - 10 };
}
// The kicker's items take the fewest lines, split as evenly as they go; a dot stands only between two items on the
// same line, never at an end.
function kickerLines(kicker, st, width) {
  const adv = monoAdvance(st);
  const len = (items) => items.join(' · ').length * adv;
  let best = null;
  const split = (rest, lines) => {
    if (!rest.length) {
      const worse = best && (lines.length > best.length || (lines.length === best.length && Math.max(...lines.map(len)) >= Math.max(...best.map(len))));
      if (!worse) best = lines;
      return;
    }
    for (let i = 1; i <= rest.length; i += 1) {
      if (i > 1 && len(rest.slice(0, i)) > width) break;
      split(rest.slice(i), [...lines, rest.slice(0, i)]);
    }
  };
  split(kicker.split(' · '), []);
  return best.map((items) => T(items.join(' · '), st));
}
const monoAdvance = (st) => T('0000000000', st).w / 10 || st.size * 0.612;

// ---------- the header ----------
function hero(ctx) {
  const { V, S, P } = ctx;
  const { W, pad } = V;
  // Terminal lines, as segments of [text, class, typed]. Wide cards set label and value side by side; narrow ones
  // print each project as a comment line with its values under it.
  const lines = [[['$ ', 'tp'], ['whoami', 'tc', true]], [['john christian umadhay', 'to']], [['$ ', 'tp'], ['cat proof.txt', 'tc', true]]];
  for (const p of F.proof) {
    if (V.stacked) {
      lines.push([[`# ${p.label}`, 'tm']]);
      for (const value of p.values) lines.push([[value, 'tv']]);
    } else {
      p.values.forEach((value, i) => lines.push([[(i ? '' : p.short).padEnd(9), 'tl'], [value, 'tv']]));  // the longest label and two spaces
    }
  }
  lines.push([['$ ', 'tp'], ['', 'cursor']]);

  const adv = monoAdvance(S.term);
  const termPad = Math.round(S.term.size * 1.1);
  const longest = Math.max(...lines.map((l) => l.reduce((n, [t, c]) => n + (c === 'cursor' ? 1 : t.length), 0)));
  const barH = Math.round(S.term.size * 2.1);
  const termW = V.stacked ? W - 2 * pad : Math.ceil(longest * adv + 2 * termPad);
  const termH = barH + termPad * 1.6 + lines.length * S.term.lh;
  if (longest * adv > termW - 2 * termPad + 0.5) ctx.overflow.push(`a terminal line of ${longest} characters is wider than the terminal`);

  // Left column (or top, when stacked): kicker, name, the two lines, a short green rule.
  const colW = V.stacked ? W - 2 * pad : W - 2 * pad - termW - 40;
  const subStyle = V.stacked ? S.lede : S.body;
  // A line that would wrap splits at its dot instead, so no line starts with one.
  const subLines = F.person.lines.flatMap((l) => (V.stacked || T(l, subStyle).w > colW ? l.split(' · ') : [l]));
  const k = T(F.person.kicker, S.kicker, colW, 'balance');
  const names = F.person.name.map((n) => T(n, S.name));
  const subs = subLines.map((l) => T(l, subStyle, colW, 'balance'));
  const colH = k.h + 14 + names.reduce((n, b) => n + b.h, 0) + 16 + subs.reduce((n, b) => n + b.h, 0) + 22 + 4;
  const H = Math.ceil(V.stacked ? pad + colH + 28 + termH + pad : Math.max(colH, termH) + 2 * pad + 8);
  const x = pad;
  let y = V.stacked ? pad : (H - colH) / 2;
  ctx.bound = x + colW;
  let out = anim('f', 0.05, draw(ctx, k, x, y, 'ac'));
  y += k.h + 14;
  names.forEach((b, i) => { out += anim('u', 0.15 + i * 0.12, draw(ctx, b, x - b.st.size * 0.02, y, 'tx')); y += b.h; });
  y += 16;
  subs.forEach((b, i) => { out += anim('f', 0.5 + i * 0.1, draw(ctx, b, x, y, 'so')); y += b.h; });
  y += 22;
  out += anim('g', 0.75, `<rect x="${x}" y="${r1(y)}" width="56" height="4" rx="2" fill="${P.ac}"/>`);

  // The terminal: it types two commands and prints the proof; its cursor blinks twice, then stays.
  const tx = V.stacked ? pad : W - pad - termW;
  const ty = V.stacked ? pad + colH + 28 : (H - termH) / 2;
  ctx.bound = tx + termW - termPad / 2;
  let term = `<rect x="${tx}" y="${r1(ty)}" width="${termW}" height="${r1(termH)}" rx="12" fill="${TERM.bg}" stroke="${TERM.line}" stroke-width="2"/>`
    + `<path d="M${tx + 1} ${r1(ty + barH)}h${termW - 2}" stroke="${TERM.line}" stroke-width="2"/>`;
  for (let i = 0; i < 3; i += 1) term += `<circle cx="${r1(tx + termPad + i * 18)}" cy="${r1(ty + barH / 2)}" r="5" fill="${TERM.dot}"/>`;
  const label = T('~/tian7k', S.term);
  term += draw(ctx, label, tx + termW - termPad - label.w, ty + (barH - S.term.lh) / 2, 'tm');
  let t = 0.55;
  let ly = ty + barH + termPad * 0.8;
  for (const segs of lines) {
    const start = t;
    let end = null;
    let lx = tx + termPad;
    let line = '';
    for (const [text, cls, isTyped] of segs) {
      if (cls === 'cursor') {
        line += anim('b', start + 0.25, `<rect x="${r1(lx)}" y="${r1(ly + S.term.lh * 0.18)}" width="${r1(adv * 0.9)}" height="${r1(S.term.lh * 0.66)}" rx="1.5" fill="${TERM.p}"/>`);
        continue;
      }
      if (!text.trim()) { lx += text.length * adv; continue; }
      const b = T(text, S.term);
      line += draw(ctx, b, lx, ly, cls, isTyped ? { t0: start + 0.12, dt: 0.045 } : null);
      if (isTyped) end = start + 0.12 + text.replace(/ /g, '').length * 0.045;
      lx += text.length * adv;
    }
    term += anim('k', start, line);
    t = end === null ? start + 0.1 : end + 0.3;  // printed lines come 0.1 s apart, so the longer proof ends within 5 s
    ly += S.term.lh;
  }
  ctx.bound = null;
  out += anim('f', 0.2, term);
  const alt = `John Christian Umadhay. Cybersecurity and Data Privacy. ${F.person.lines.join('. ')}. `
    + `Proof: ${F.proof.map((p) => `${p.label}, ${p.values.join(', ')}`).join('; ')}.`;
  return { H, body: out, alt };
}

// ---------- KinSync ----------
const CIPHER = createHash('sha256').update('KinSync sample').digest('base64').replace(/[+/=]/g, '').slice(0, 30);
function kinsync(ctx) {
  const { V, S, P } = ctx;
  const { W, pad } = V;
  const k = F.kinsync;
  const colW = V.stacked ? W - 2 * pad : 472;
  const phoneW = V.stacked ? Math.min(Math.floor((W - 2 * pad - 16) / 2), 200) : 176;
  const phoneH = Math.round(phoneW * 737 / 360);
  // The title comes first; the two screens sit on the right, or under the title when stacked.
  const head = heading(ctx, pad, pad, colW, k.kicker, k.title, k.lede);
  let out = head.out;
  const vTop = V.stacked ? pad + head.h + 24 : pad;
  const px = V.stacked ? (W - (2 * phoneW + 16)) / 2 : W - pad - (2 * phoneW + 16);
  k.shots.forEach((shot, i) => {
    out += anim('u', 0.2 + i * 0.15, photo(ctx, shot.file, px + i * (phoneW + 16), vTop + (i ? 18 : 0), phoneW, phoneH, 16, `shot${i}`));
  });
  const visualH = phoneH + 18;
  let y = V.stacked ? vTop + visualH + 24 : pad + head.h + 18;
  const pts = points(ctx, pad, y, colW, k.points, 0.6);
  out += pts.out;
  y += pts.h + 22;

  // The vault's promise, drawn: the title as the phone shows it, then what Firebase stores. Wide cards set each
  // label beside its value; narrow ones put the value under the label.
  const boxPad = 16;
  const iconS = S.body.size * 1.1;
  const bx = pad + boxPad;
  const textX = bx + iconS + 10;
  const right = pad + colW - boxPad;
  const lab = [T(k.vault.plainLabel, S.body), T(k.vault.cipherLabel, S.body)];
  const valueX = V.stacked ? textX : textX + Math.max(...lab.map((b) => b.w)) + 18;
  const plain = T(k.vault.plain, S.strong);
  const adv = monoAdvance(S.term);
  const fits = Math.max(8, Math.floor((right - valueX) / adv) - 1);
  const cipher = T(`${CIPHER.slice(0, Math.min(CIPHER.length, fits))}…`, S.term);
  const algo = T(k.vault.algo, S.tag);
  const row = (value) => (V.stacked ? S.body.lh + value.lh : Math.max(S.body.lh, value.lh));
  const boxH = boxPad * 2 + row(S.strong) + 8 + algo.h + 8 + row(S.term);
  ctx.bound = right;
  let box = `<rect x="${pad}" y="${r1(y)}" width="${colW}" height="${r1(boxH)}" rx="12" fill="${P.chip}" stroke="${P.chipLine}" stroke-width="2"/>`;
  let by = y + boxPad;
  const pair = (ico, labB, valB, valCls, typed) => {
    const h = row(valB.st);
    let s = icon(ico, bx, by + (S.body.lh - iconS) / 2, iconS, P.ac) + draw(ctx, labB, textX, by, 'di');
    const vy = V.stacked ? by + S.body.lh : by + (S.body.lh - valB.st.lh) / 2;
    s += draw(ctx, valB, valueX, vy, valCls, typed);
    by += h;
    return s;
  };
  box += pair('phone', lab[0], plain, 'tx');
  by += 8;
  const ax = V.stacked ? bx : valueX;
  box += icon('arrow', ax, by, algo.h, P.ac) + draw(ctx, algo, V.stacked ? textX : valueX + algo.h + 10, by, 'ac');
  by += algo.h + 8;
  box += pair('lock', lab[1], cipher, 'ac', { t0: 1.3, dt: 0.035 });
  ctx.bound = null;
  out += anim('f', 1.0, box);
  y += boxH;
  const H = Math.ceil(Math.max(y, V.stacked ? 0 : pad + visualH) + pad);
  const alt = `${k.title}: ${k.lede}. ${k.points.map((p) => p.text).join('. ')}. Screenshots of its Home and Vault screens, and an illustration: `
    + `a vaccination card's title as the phone shows it, and the kind of ciphertext Firebase stores.`;
  return { H, body: out, alt };
}

// ---------- Reflex Cipher ----------
function reflex(ctx) {
  const { V, S, P } = ctx;
  const { W, pad } = V;
  const r = F.reflex;
  const colW = V.stacked ? W - 2 * pad : 472;
  const ladW = V.stacked ? W - 2 * pad : W - 2 * pad - colW - 48;
  const lx = V.stacked ? pad : W - pad - ladW;
  const rowH = Math.round(S.term.lh * 1.45);
  const head = heading(ctx, pad, pad, colW, r.kicker, r.title, r.lede);
  const vTop = V.stacked ? pad + head.h + 24 : pad;
  const top = vTop + 6;
  // The worked example, one layer per row, each lighting up in turn; then the stamp.
  let lad = `<path d="M${lx + 8} ${top + rowH / 2}V${top + rowH * (r.layers.length - 0.5)}" stroke="${P.line}" stroke-width="2"/>`;
  r.layers.forEach(([name, value], i) => {
    const yy = top + i * rowH;
    const nb = T(name, S.body);
    const vb = T(value, S.term);
    lad += anim('f', 0.3 + i * 0.22, `<circle cx="${lx + 8}" cy="${r1(yy + rowH / 2)}" r="6" fill="${i ? P.ac : P.di}"/>`
      + draw(ctx, nb, lx + 28, yy + (rowH - S.body.lh) / 2, 'so') + draw(ctx, vb, lx + ladW - vb.w, yy + (rowH - S.term.lh) / 2, i ? 'ac' : 'tx'));
  });
  let ly = top + rowH * r.layers.length + 14;
  // The caption, then the stamp under it, so the stamp covers none of the example.
  const st = T(r.stamp, S.tag);
  const sw = st.w + 28;
  const sh = st.h + 16;
  const ex = T(r.example, S.body, ladW, 'balance');
  lad += anim('f', 1.7, draw(ctx, ex, lx, ly, 'di'));
  const rowEnd = ly + ex.h + 14 + sh + 8;
  const sx = V.stacked ? lx + 4 : lx + ladW - sw - 4;
  const sy = ly + ex.h + 14;
  lad += `<g transform="translate(${r1(sx + sw / 2)} ${r1(sy + sh / 2)}) rotate(-5)">${anim('p', 1.95,
    `<rect x="${r1(-sw / 2)}" y="${r1(-sh / 2)}" width="${r1(sw)}" height="${r1(sh)}" rx="8" fill="${P.card}" stroke="${P.rd}" stroke-width="3"/>`
    + draw(ctx, st, -st.w / 2, -st.h / 2, 'rd'))}</g>`;
  let out = head.out + lad;
  const visualH = rowEnd - vTop;
  let y = V.stacked ? vTop + visualH + 24 : pad + head.h + 18;
  const pts = points(ctx, pad, y, colW, r.points, 0.6);
  out += pts.out;
  y += pts.h;
  const H = Math.ceil(Math.max(y, V.stacked ? 0 : pad + visualH) + pad);
  const alt = `${r.title}: ${r.lede} ${r.points.map((p) => p.text).join(' ')} The worked example, layer by layer: `
    + `${r.layers.map(([n, v]) => `${n.replace(/\s+/g, ' ')}, ${v}`).join('; ')}. Stamped: broken, 240 of 240.`;
  return { H, body: out, alt };
}

// ---------- Smart Flood Monitor ----------
function flood(ctx) {
  const { V, S, P } = ctx;
  const { W, pad } = V;
  const f = F.flood;
  const colW = V.stacked ? W - 2 * pad : 440;  // narrower than the others, so the photo and its warning post have room
  const visW = V.stacked ? W - 2 * pad : W - 2 * pad - colW - 40;
  const vx = V.stacked ? pad : W - pad - visW;
  const head = heading(ctx, pad, pad, colW, f.kicker, f.title, f.lede);
  const vy = V.stacked ? pad + head.h + 24 : pad;
  // One warning light: a lamp, its name, its threshold. The lamps light as the code lights them: the level rises to
  // HIGH and falls back once, and LOW stays lit.
  const dot = Math.round(S.tag.size * 1.25);
  const unitH = dot + 6 + S.tag.lh + S.body.lh;
  const lamp = (lvl, cx, top) => {
    const name = T(lvl, S.tag);
    const thr = T(f.levels.find(([l]) => l === lvl)[1], S.body);
    const cy = top + dot / 2;
    return `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${dot / 2}" fill="${P.card}" stroke="${P.chipLine}" stroke-width="2"/>`
      + `<circle class="led-${lvl}" cx="${r1(cx)}" cy="${r1(cy)}" r="${dot / 2}" fill="${LED[lvl]}"/>`
      + draw(ctx, name, cx - name.w / 2, top + dot + 6, 'tx') + draw(ctx, thr, cx - thr.w / 2, top + dot + 6 + S.tag.lh, 'di');
  };
  let out = head.out;
  let post;
  let visualH;
  if (V.stacked) {
    // The photo across, the three lights in a row under it.
    // Cropped to 16:10 so the model does not fill a tall phone screen; the bridge and the water stay in the middle.
    const photoH = Math.round(visW * 0.625);
    out += anim('u', 0.2, photo(ctx, f.photo.file, vx, vy, visW, photoH, 14, 'model', 'xMidYMid'));
    const sy = vy + photoH + 12;
    const stripH = unitH + 28;
    post = `<rect x="${vx}" y="${sy}" width="${visW}" height="${stripH}" rx="14" fill="${P.chip}" stroke="${P.chipLine}" stroke-width="2"/>`;
    ['LOW', 'MED', 'HIGH'].forEach((lvl, i) => { post += lamp(lvl, vx + visW * (i * 2 + 1) / 6, sy + 14); });
    visualH = photoH + 12 + stripH;
  } else {
    // The photo, and a warning post beside it: HIGH on top, LOW at the bottom.
    const postW = Math.round(S.tag.size * 5.6);
    const photoW = visW - postW - 14;
    const photoH = Math.round(photoW * 450 / 480);
    out += anim('u', 0.2, photo(ctx, f.photo.file, vx, vy, photoW, photoH, 14, 'model'));
    const qx = vx + photoW + 14;
    const slot = photoH / 3;
    if (unitH > slot) ctx.overflow.push(`a warning light needs ${unitH}, its slot is ${r1(slot)}`);
    post = `<rect x="${r1(qx)}" y="${vy}" width="${postW}" height="${photoH}" rx="14" fill="${P.chip}" stroke="${P.chipLine}" stroke-width="2"/>`;
    ['HIGH', 'MED', 'LOW'].forEach((lvl, i) => { post += lamp(lvl, qx + postW / 2, vy + slot * i + (slot - unitH) / 2); });
    visualH = photoH;
  }
  ctx.extraCss = '.led-LOW{animation:lo 3.4s .6s both}.led-MED{opacity:0;animation:me 3.4s .6s both}.led-HIGH{opacity:0;animation:hi 3.4s .6s both}'
    + '@keyframes lo{0%,30%{opacity:1}30.1%,88%{opacity:0}88.1%,100%{opacity:1}}'
    + '@keyframes me{0%,30%{opacity:0}30.1%,46%{opacity:1}46.1%,78%{opacity:0}78.1%,88%{opacity:1}88.1%,100%{opacity:0}}'
    + '@keyframes hi{0%,46%{opacity:0}46.1%,78%{opacity:1}78.1%,100%{opacity:0}}';
  out += anim('f', 0.35, post);
  let y = V.stacked ? vy + visualH + 24 : pad + head.h + 18;
  const pts = points(ctx, pad, y, colW, f.points, 0.6);
  out += pts.out;
  y += pts.h;
  const H = Math.ceil(Math.max(y, V.stacked ? 0 : pad + visualH) + pad);
  const alt = `${f.title}: ${f.lede} ${f.points.map((p) => p.text).join('. ')}. A photo of the working model: ${f.photo.alt.replace(/^The working model: /, '')}, `
    + `beside its warning lights: ${f.levels.map(([l, t]) => `${l} ${t}`).join(', ')}.`;
  return { H, body: out, alt };
}


// ---------- Who can do what ----------
function access(ctx) {
  const { V, S, P } = ctx;
  const { W, pad } = V;
  const a = F.access;
  const inner = W - 2 * pad;
  const head = heading(ctx, pad, pad, inner, a.kicker, a.title, null);
  let out = head.out;
  let y = pad + head.h + 6;
  const intro = T(a.intro, S.body, inner);
  out += anim('f', 0.3, draw(ctx, intro, pad, y, 'so'));
  y += intro.h + 22;
  const iconS = S.strong.size * 1.3;
  const titleW = V.stacked ? inner : 196;
  const tagW = Math.max(...Object.values(a.tags).map((t) => T(t, S.tag).w)) + 24;
  const textX = V.stacked ? pad + iconS + 14 : pad + iconS + 14 + titleW + 18;
  const textW = V.stacked ? inner - iconS - 14 : W - pad - textX - tagW - 24;
  a.rows.forEach((row, i) => {
    out += `<path d="M${pad} ${r1(y)}H${W - pad}" stroke="${P.line}" stroke-width="2"/>`;
    y += 16;
    const ti = T(row.title, S.strong);
    const tx = T(row.text, S.body, textW, 'balance');
    const tag = T(a.tags[row.by], S.tag);
    const color = row.by === 'server' ? P.ac : P.am;
    const tagX = W - pad - tagW;
    let r = icon(row.icon, pad, y + (S.strong.lh - iconS) / 2, iconS, P.ac) + draw(ctx, ti, pad + iconS + 14, y, 'tx');
    const tagY = y + (S.strong.lh - (tag.h + 8)) / 2;
    r += anim('p', 0.75 + i * 0.16, `<rect x="${r1(tagX)}" y="${r1(tagY)}" width="${r1(tagW)}" height="${r1(tag.h + 8)}" rx="7" fill="none" stroke="${color}" stroke-width="2"/>`
      + draw(ctx, tag, tagX + (tagW - tag.w) / 2, tagY + 4, row.by === 'server' ? 'ac' : 'am'));
    const textY = V.stacked ? y + S.strong.lh + 4 : y + (S.strong.lh - S.body.lh) / 2;
    r += draw(ctx, tx, textX, textY, 'so');
    out += anim('f', 0.45 + i * 0.16, r);
    y = Math.max(y + S.strong.lh, textY + tx.h) + 16;
  });
  out += `<path d="M${pad} ${r1(y)}H${W - pad}" stroke="${P.line}" stroke-width="2"/>`;
  y += 18;
  const foot = T(a.footer, S.strong, inner - iconS - 14);
  out += anim('f', 1.4, icon('shield', pad, y + (S.strong.lh - iconS) / 2, iconS, P.ac) + draw(ctx, foot, pad + iconS + 14, y, 'ac'));
  y += foot.h;
  const H = Math.ceil(y + pad);
  const alt = `${a.title}, in KinSync. ${a.intro} ${a.rows.map((r) => `${r.title} (${a.tags[r.by].toLowerCase()}): ${r.text}`).join(' ')} ${a.footer}`;
  return { H, body: out, alt };
}

// ---------- Tech stack ----------
const SPRITE = readFileSync(join(root, 'src/stack-icons.svg'), 'utf8');
const SYMBOLS = Object.fromEntries([...SPRITE.matchAll(/<symbol id="([^"]+)" viewBox="0 0 24 24">([\s\S]*?)<\/symbol>/g)].map((m) => [m[1], m[2]]));
function stack(ctx) {
  const { V, S, P } = ctx;
  const { W, pad } = V;
  const labelW = V.stacked ? 0 : 200;
  const chipH = Math.round(S.chip.size * 2.1);
  const tile = Math.round(chipH * 0.66);
  let y = pad;
  let out = '';
  const used = new Set();
  F.stack.forEach(([group, items], gi) => {
    const lab = T(group.toUpperCase(), S.kicker);
    out += anim('f', 0.1 + gi * 0.12, draw(ctx, lab, pad, V.stacked ? y : y + (chipH - lab.h) / 2, 'ac'));
    if (V.stacked) y += lab.h + 10;
    let x = pad + labelW;
    let row = '';
    items.forEach(([name, ico]) => {
      const b = T(name, S.chip);
      const w = 8 + tile + 10 + b.w + 16;
      if (x + w > W - pad) { x = pad + labelW; y += chipH + 10; }
      used.add(ico);
      const top = y + (chipH - tile) / 2;
      row += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${chipH}" rx="${r1(chipH / 2)}" fill="${P.chip}" stroke="${P.chipLine}" stroke-width="2"/>`
        + `<rect x="${r1(x + 8)}" y="${r1(top)}" width="${tile}" height="${tile}" rx="${r1(tile / 2)}" fill="#ffffff"/>`
        + `<use href="#i-${ico}" x="${r1(x + 8 + tile * 0.13)}" y="${r1(top + tile * 0.13)}" width="${r1(tile * 0.74)}" height="${r1(tile * 0.74)}"/>`
        + draw(ctx, b, x + 8 + tile + 10, y + (chipH - S.chip.lh) / 2, 'tx');
      x += w + 10;
    });
    out += anim('f', 0.15 + gi * 0.12, row);
    y += chipH + (gi < F.stack.length - 1 ? 22 : 0);
  });
  const drawn = (id) => `<path d="${ICON[id]}" fill="none" stroke="#17201b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  for (const id of used) ctx.defs.push(`<symbol id="i-${id}" viewBox="0 0 24 24">${SYMBOLS[id] ?? drawn(id)}</symbol>`);
  const H = Math.ceil(y + pad);
  const alt = `Tech stack. ${F.stack.map(([g, items]) => `${g}: ${items.map(([n]) => n).join(', ')}`).join('. ')}.`;
  return { H, body: out, alt };
}

// ---------- buttons ----------
function button(kind, text) {
  const ctx = context('wide');
  const P = ctx.P;
  const st = style('sans', 600, 20, 26);
  const b = T(text, st);
  const h = 52;
  const w = Math.ceil(20 + 24 + 12 + b.w + 24);
  const fill = kind === 'linkedin' ? '#000000' : '#0a793f';  // ADR-061: LinkedIn stays black; ADR-060: green means "click this"
  const stroke = kind === 'linkedin' ? P.btnLine : fill;  // the black pill gets an edge on a dark page
  const mark = kind === 'linkedin'
    ? `<path transform="translate(20 ${(h - 24) / 2})" d="${LINKEDIN}" fill="#ffffff"/>`
    : icon('mail', 20, (h - 24) / 2, 24, '#ffffff', 2);
  const body = `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${h / 2 - 1}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`
    + mark + draw(ctx, b, 20 + 24 + 12, (h - st.lh) / 2, 'wh');
  const { defs: glyphs, body: short } = shorten(ctx, body);
  return paint(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(text)}">`
    + `<title>${esc(text)}</title><style>.wh{fill:#ffffff}.S-btnLine{stroke:${THEMES.light.btnLine}}@media (prefers-color-scheme:dark){.S-btnLine{stroke:${THEMES.dark.btnLine}}}</style><defs>${glyphs}</defs>${short}</svg>`);
}

// ---------- write ----------
const CARDS = { hero, kinsync, reflex, flood, access, stack };
const out = {};
const report = [];
for (const [name, fn] of Object.entries(CARDS)) {
  for (const v of Object.keys(VARIANTS)) {
    const ctx = context(v);
    const card = fn(ctx);
    out[`${name}-${v}`] = { svg: svg(ctx, card.H, card.body, card.alt), alt: card.alt };
    report.push({ file: `${name}-${v}.svg`, W: VARIANTS[v].W, H: card.H, low: VARIANTS[v].low, sizes: [...new Set(ctx.sizes)], overflow: ctx.overflow });
  }
}
out.linkedin = { svg: button('linkedin', 'LinkedIn') };
out.email = { svg: button('email', 'Email') };

if (COLLECT) {
  writeFileSync(join(root, 'src/type-requests.json'), `${JSON.stringify([...requests.values()], null, 1)}\n`);
  console.log(`${requests.size} text blocks, ${missing.size} not typeset yet`);
  process.exit(0);
}
if (missing.size) {
  console.error(`Not typeset yet (${missing.size}): ${[...missing].slice(0, 5).join(' | ')} ... run node tools/make.mjs`);
  process.exit(1);
}

mkdirSync(join(root, 'img'), { recursive: true });
for (const f of readdirSync(join(root, 'img'))) rmSync(join(root, 'img', f));
for (const [name, { svg: s }] of Object.entries(out)) writeFileSync(join(root, 'img', `${name}.svg`), s);
writeFileSync(join(root, 'src/layout.json'), `${JSON.stringify(report, null, 1)}\n`);

// The picture picks the width; the theme is inside each file (see paint()).
function picture(name) {
  const sources = ['phone', 'medium'].map((v) => `  <source media="${VARIANTS[v].query}" srcset="img/${name}-${v}.svg">`);
  return `<picture>\n${sources.join('\n')}\n  <img src="img/${name}-wide.svg" alt="${esc(out[`${name}-wide`].alt)}" width="100%">\n</picture>`;
}
const smallPicture = (name, alt, href) => `<a href="${href}"><img src="img/${name}.svg" alt="${alt}" height="44"></a>`;
const keywords = (k) => `<p align="center"><sub>${k}</sub></p>`;

const readme = `<!-- Generated by src/build.mjs. Edit src/facts.mjs, then run: node tools/make.mjs and node src/check.mjs -->

${picture('hero')}

<p align="center">
  ${smallPicture('linkedin', 'LinkedIn', F.links.linkedin)}&nbsp;&nbsp;${smallPicture('email', `Email ${F.links.email}`, `mailto:${F.links.email}`)}
</p>

${F.about.join(' ')}

### Featured work

${picture('kinsync')}

${keywords(F.kinsync.keywords)}

${picture('access')}

<details>
<summary>Text version</summary>

${F.access.intro}

${F.access.rows.map((r) => `- **${r.title}** (${F.access.tags[r.by].toLowerCase()}): ${r.text}`).join('\n')}

${F.access.footer}

</details>

${picture('reflex')}

${keywords(F.reflex.keywords)}

${picture('flood')}

${keywords(F.flood.keywords)}

### Tech stack

${picture('stack')}

<details>
<summary>Text version</summary>

| | |
|---|---|
${F.stack.map(([g, items]) => `| **${g}** | ${items.map(([n]) => n).join(' · ')} |`).join('\n')}

</details>

---

<sub>Every picture here is drawn by <a href="src/build.mjs">src/build.mjs</a> from one file of facts, in the fonts of my portfolio, and checked by <a href="src/check.mjs">src/check.mjs</a>. No outside image services. · [LinkedIn](${F.links.linkedin}) · [${F.links.email}](mailto:${F.links.email})</sub>
`;
writeFileSync(join(root, 'README.md'), readme);
console.log(`wrote ${Object.keys(out).length} images and README.md`);

// Checks the built profile. Prints PASS or FAIL per check and exits 1 on any failure.
// Usage: node src/check.mjs [--site C:/webportfolio]   --site also checks every fact against the portfolio's pages
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { TERM, THEMES } from './theme.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = process.argv.includes('--site') ? process.argv[process.argv.indexOf('--site') + 1] : null;
let failed = 0;
let passed = 0;
const check = (name, problems) => {
  if (problems.length) { failed += 1; console.log(`FAIL  ${name}\n      ${problems.slice(0, 8).join('\n      ')}${problems.length > 8 ? `\n      ... ${problems.length - 8} more` : ''}`); } else { passed += 1; console.log(`PASS  ${name}`); }
};

const files = readdirSync(join(root, 'img')).filter((f) => f.endsWith('.svg'));
const svgs = Object.fromEntries(files.map((f) => [f, readFileSync(join(root, 'img', f), 'utf8')]));
const layout = JSON.parse(readFileSync(join(root, 'src/layout.json'), 'utf8'));

// 1. Well-formed: every tag closes in order, every attribute is quoted, and only the five XML entities appear.
check('every picture is well-formed XML', files.flatMap((f) => {
  const s = svgs[f];
  const stack = [];
  const bad = [];
  for (const m of s.matchAll(/<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g)) {
    if (m[1]) { if (stack.pop() !== m[2]) bad.push(`${f}: </${m[2]}> closes the wrong tag`); } else if (!m[4]) stack.push(m[2]);
  }
  const tags = (s.match(/</g) || []).length;
  const parsed = [...s.matchAll(/<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g)].length;
  if (tags !== parsed) bad.push(`${f}: ${tags - parsed} tags do not parse`);
  if (stack.length) bad.push(`${f}: <${stack.pop()}> never closes`);
  for (const e of s.match(/&[^;\s]*;?/g) || []) if (!/^&(amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);$/i.test(e)) bad.push(`${f}: entity ${e}`);
  return bad;
}));

// 2. Nothing outside the file: GitHub shows a README picture with no network access, so every reference is internal.
check('no picture loads anything from outside itself', files.flatMap((f) => {
  const s = svgs[f].replace('xmlns="http://www.w3.org/2000/svg"', '');
  const bad = [];
  for (const [, ref] of s.matchAll(/href="([^"]{0,40})/g)) if (!ref.startsWith('#') && !/^data:image\/(webp|avif);base64,/.test(ref)) bad.push(`${f}: href ${ref}`);
  for (const [, ref] of s.matchAll(/url\(([^)]{0,20})/g)) if (!ref.startsWith('#')) bad.push(`${f}: url(${ref}`);
  if (/https?:|<script|<foreignObject|@import|@font-face/i.test(s)) bad.push(`${f}: a link, script, foreign object or font load`);
  return bad;
}));

// 3. Every internal reference has its target.
check('every glyph, clip and icon a picture uses is defined in it', files.flatMap((f) => {
  const ids = new Set([...svgs[f].matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  return [...new Set([...svgs[f].matchAll(/(?:href="#|url\(#)([^")]+)/g)].map((m) => m[1]))].filter((id) => !ids.has(id)).map((id) => `${f}: #${id}`);
}));

// 3b. Both themes in every picture: GitHub's theme setting picks one through this query.
check('every picture carries a light and a dark theme', files.filter((f) => !svgs[f].includes('@media (prefers-color-scheme:dark){')).map((f) => `${f}: no dark theme`));

// 4. Small: a phone on a slow line loads each card on its own.
// Smart Flood carries a 4.8 s clip and its last frame, so it gets more room.
const limit = (f) => (f.startsWith('flood-') ? 170 : 100) * 1024;
check('every picture is under 100 KB, Smart Flood under 170', files.filter((f) => statSync(join(root, 'img', f)).size > limit(f))
  .map((f) => `${f}: ${Math.round(statSync(join(root, 'img', f)).size / 1024)} KB`));

// 5. Contrast, WCAG 2.2 AA: 4.5:1 for text, in both themes, on the card and on its panels.
const lum = (hex) => {
  const c = hex.replace('#', '').match(/../g).map((h) => parseInt(h, 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const pairs = [];
for (const [name, P] of Object.entries(THEMES)) {
  for (const k of ['tx', 'so', 'di', 'ac', 'rd', 'am']) for (const bg of ['card', 'chip']) pairs.push([`${name} ${k} on ${bg}`, P[k], P[bg]]);
}
for (const k of ['p', 'c', 'o', 'l', 'v', 'm']) pairs.push([`terminal ${k}`, TERM[k], TERM.bg]);
pairs.push(['white on the green button', '#ffffff', '#0a793f'], ['white on the black button', '#ffffff', '#000000']);
check('text contrast is at least 4.5:1', pairs.filter(([, a, b]) => ratio(a, b) < 4.5).map(([n, a, b]) => `${n}: ${ratio(a, b).toFixed(2)}:1`));

// 6. Readable: the smallest text, at the narrowest width GitHub draws that card, is at least 12 px.
check('text is at least 12 px wherever GitHub draws it', layout.flatMap((c) => {
  const px = Math.min(...c.sizes) * c.low / c.W;
  return px < 12 ? [`${c.file}: ${px.toFixed(1)} px at ${c.low} px wide`] : [];
}));

// 7. Nothing runs past its box (measured by src/build.mjs while it draws).
check('no text runs past its card or panel', layout.flatMap((c) => c.overflow.map((o) => `${c.file}: ${o}`)));

// 8. Motion ends within 5 s (WCAG 2.2.2), and only reveals: nothing is hidden by default.
const DURATION = { u: 0.7, f: 0.5, k: 0.01, g: 0.6, p: 0.5, b: 1.2 };
// How long an AVIF clip lasts: its movie header holds the time scale and the length of one pass, and the low bit of its edit
// list says it repeats. A looping one never ends.
function seconds(file) {
  const bytes = readFileSync(join(root, 'src/media', file));
  const edits = bytes.indexOf('elst');
  if (!bytes.includes('mvhd') || (edits > 0 && bytes[edits + 7] & 1)) return Infinity;
  const at = bytes.indexOf('mvhd') + 4;
  const wide = bytes[at] === 1;
  const scale = bytes.readUInt32BE(at + (wide ? 20 : 12));
  const length = wide ? Number(bytes.readBigUInt64BE(at + 24)) : bytes.readUInt32BE(at + 16);
  return length / scale;
}
check('every animation ends within 5 s', files.flatMap((f) => {
  let end = 0;
  for (const m of svgs[f].matchAll(/class="(\w+)" style="animation-delay:([\d.]+)s"/g)) end = Math.max(end, Number(m[2]) + (DURATION[m[1]] ?? 99));
  if (svgs[f].includes('class="clip"')) end = Math.max(end, seconds('flood-clip.avif'));
  return end > 5 ? [`${f}: ends at ${end.toFixed(2)} s`] : [];
}));
check('the finished card is the still card', files.flatMap((f) => {
  const css = (svgs[f].match(/<style>([\s\S]*?)<\/style>/) || ['', ''])[1].replace(/@keyframes[^{]+\{(?:[^{}]*\{[^}]*\})*[^}]*\}/g, '');
  const calm = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';
  const bad = [];
  if (svgs[f].includes('animation') && !css.includes(calm)) bad.push(`${f}: no reduced-motion rule`);
  for (const m of css.replace(calm, '').matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    if (/opacity:0/.test(m[2])) bad.push(`${f}: ${m[1].trim()} starts hidden`);
    if (/animation:/.test(m[2]) && !/both/.test(m[2])) bad.push(`${f}: ${m[1].trim()} does not hold its end`);
  }
  return bad;
}));

// 9. The README: every picture exists, has its six sources, and every image says what it shows.
const readme = readFileSync(join(root, 'README.md'), 'utf8');
check('the README names only pictures that exist, each with alt text', [
  ...[...readme.matchAll(/(?:src|srcset)="(img\/[^"]+)"/g)].map((m) => m[1]).filter((p) => !existsSync(join(root, p))).map((p) => `missing ${p}`),
  ...[...readme.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).filter((t) => !/alt="[^"]{3,}"/.test(t)).map((t) => `no alt: ${t.slice(0, 60)}`),
  ...[...readme.matchAll(/<picture>([\s\S]*?)<\/picture>/g)].filter((m) => (m[1].match(/<source media="\(max-width: \d+px\)"/g) || []).length !== 2)
    .map((m) => `a card picture without its phone and medium sources: ${m[1].slice(0, 60)}`),
  ...(/prefers-color-scheme/.test(readme) ? ['the README names a theme: GitHub rewrites such a source and drops its width'] : []),
]);
check('every image file is used by the README', files.filter((f) => !readme.includes(`img/${f}`)).map((f) => `unused ${f}`));

// 10. The facts, word for word, against the portfolio's pages.
if (site) {
  const text = (page) => readFileSync(join(site, page), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&middot;/g, '·').replace(/&nbsp;/g, ' ').replace(/&rsquo;|&#8217;|’/g, "'")
    .replace(/&lt;/g, '<').replace(/\s+/g, ' ');
  const pages = { home: text('index.html'), kinsync: text('work/kinsync.html'), reflex: text('work/reflex-cipher.html'), flood: text('work/smart-flood.html') };
  const F = await import('./facts.mjs');
  const quotes = [
    ['home', 'BSIT Cybersecurity student at Mapúa MCL'], ['home', 'Graduating January 2027 · Laguna, Philippines'],
    ['home', F.about[0]], ['home', '726 security-rules tests. Used at home by 34 adults, who rated it 3.65 out of 4'],
    ['home', 'the keyword found in 240 of 240 tests'], ['home', 'a MobSF scan and an OWASP Mobile Top 10 review'],
    ['home', F.kinsync.lede], ['kinsync', 'its title and the fields read from it before upload'], ['kinsync', 'Firebase stores them only as ciphertext'],
    ['reflex', F.reflex.lede], ...F.reflex.points.map((p) => ['reflex', p.text.replace(/^The attack found/, 'The attack found')]),
    ['reflex', 'HELLO, keyword CAT, IV 10110010'], ...F.reflex.layers.map(([, v]) => ['reflex', v]),
    ['flood', F.flood.lede], ['flood', 'reads the water sensor every 0.1 s'], ['flood', 'The Arduino Uno runs FreeRTOS'],
    ['flood', 'the bridge warns people even with the network down'], ['flood', '0 to 1023 scale'], ['flood', 'Wemos D1 R1 (ESP8266)'], ['flood', 'Kotlin with Jetpack Compose'],
    ['flood', 'LOW below 200, MED from 200 and HIGH from 330'],
    ['kinsync', F.access.intro], ...F.access.rows.map((r) => ['kinsync', r.text]), ['kinsync', F.access.footer],
    ...F.stack.flatMap(([, items]) => items.map(([n]) => ['home', n])),
  ];
  check(`${quotes.length} facts match the portfolio word for word`, quotes.filter(([p, q]) => !pages[p].includes(q.replace(/’/g, "'"))).map(([p, q]) => `${p}: "${q.slice(0, 70)}"`));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

// The colours of the profile, shared by src/build.mjs and src/check.mjs.
// The portfolio's colours (assets/css/site.css): its dark business card, its paper, ink and greens.
export const THEMES = {
  dark: { card: '#111a15', dot: 'rgba(255,255,255,0.055)', line: '#26332b', tx: '#f5f6f2', so: '#b9c3bd', di: '#97a39c',
    ac: '#7fc69b', rd: '#ff8b7b', am: '#f2c25b', chip: '#18241d', chipLine: '#2c3b32', btnLine: '#3b4a41' },
  light: { card: '#f5f6f2', dot: 'rgba(23,32,27,0.07)', line: '#d5dbd6', tx: '#17201b', so: '#4b5650', di: '#5b6660',
    ac: '#1e6a47', rd: '#b3261e', am: '#8a5300', chip: '#e4eee7', chipLine: '#c9d6cd', btnLine: '#000000' },
};
// The terminal stays dark in both themes, as a terminal is.
export const TERM = { bg: '#0a100c', line: '#26332b', p: '#7fc69b', c: '#f5f6f2', o: '#b9c3bd', l: '#7fc69b', v: '#f5f6f2', m: '#93a199', dot: '#33453a' };
export const LED = { LOW: '#3fb96f', MED: '#f2c230', HIGH: '#ff5a4a' };

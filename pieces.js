// Every piece is drawn here as SVG on a 64x64 canvas.
// CSS variables colour it: --b body, --o outline, --d fine detail, --a accent.

const BASE = '<path class="b" d="M15 58h34v-3c0-4-3-5-6-6H21c-3 1-6 2-6 6z"/>';
const SKIRT = '<path class="b" d="M21 42h22l2 7H19z"/>';

const staunton = {
  p: `<path class="b" d="M28 32h8c0 8 3 13 7 17H21c4-4 7-9 7-17z"/><rect class="a" x="23" y="29" width="18" height="5" rx="2.5"/><circle class="b" cx="32" cy="21" r="9"/>${BASE}`,
  r: `<path class="b" d="M17 11h7v5h5v-5h6v5h5v-5h7v12l-6 5 3 21H20l3-21-6-5z"/><path class="a" d="M23 28h18l.6 4H22.4z"/>${BASE}`,
  n: `<path class="b" d="M21 49c0-10 9-13 10-20-4 3-7 3-9 6-3 3-8 0-8-4 0-3 6-7 9-13 1-3 4-6 8-7l2-6 5 6c10 3 13 14 10 38z"/><path class="al" d="M37 14c7 5 9 16 7 31"/><circle class="df" cx="29" cy="20" r="2"/><path class="d" d="M18 31l2-1"/>${BASE}`,
  b: `<path class="b" d="M28 40h8c0 4 2 6 5 9H23c3-3 5-5 5-9z"/><path class="b" d="M32 12c7 5 11 11 11 17 0 5-3 8-6 9H27c-3-1-6-4-6-9 0-6 4-12 11-17z"/><path class="d" d="M36 19l-6 9"/><rect class="a" x="22" y="37" width="20" height="5" rx="2.5"/><circle class="a" cx="32" cy="9" r="3.5"/>${BASE}`,
  q: `<path class="b" d="M12 18l9 10 3-16 8 14 8-14 3 16 9-10-7 24H19z"/><circle class="a" cx="12" cy="16" r="3"/><circle class="a" cx="24" cy="10" r="3"/><circle class="a" cx="40" cy="10" r="3"/><circle class="a" cx="52" cy="16" r="3"/>${SKIRT}${BASE}`,
  k: `<path class="a" d="M29.500 4h5v4h4v5h-4v6h-5v-6h-4V8h4z"/><path class="b" d="M32 18c3 0 5 3 5 6 4-5 14-3 14 5 0 6-6 9-7 13H20c-1-4-7-7-7-13 0-8 10-10 14-5 0-3 2-6 5-6z"/><path class="d" d="M32 25v13"/>${SKIRT}${BASE}`,
};

const bauhaus = {
  p: '<path class="b" d="M18 58a14 14 0 0 1 28 0z"/><circle class="a" cx="32" cy="34" r="9"/>',
  r: '<rect class="b" x="16" y="24" width="32" height="34"/><path class="a" d="M16 12h8v12h-8zM28 12h8v12h-8zM40 12h8v12h-8z"/><path class="d" d="M16 41h32"/>',
  n: '<path class="b" d="M16 58V32L38 8v14a22 22 0 0 1 12 20v16z"/><path class="a" d="M38 22a22 22 0 0 1 12 20v16H38z"/><circle class="df" cx="30" cy="27" r="3"/>',
  b: '<path class="b" d="M32 6l18 52H14z"/><path class="a" d="M32 6l7 20H25z"/><path class="d" d="M39 34L26 50"/>',
  q: '<path class="b" d="M12 20l10 10 10-13 10 13 10-10v18a20 20 0 0 1-40 0z"/><circle class="a" cx="32" cy="41" r="8"/><circle class="a" cx="12" cy="15" r="4"/><circle class="a" cx="32" cy="11" r="4"/><circle class="a" cx="52" cy="15" r="4"/>',
  k: '<path class="b" d="M14 58V42a18 18 0 0 1 36 0v16z"/><path class="a" d="M28 4h8v7h7v8h-7v7h-8v-7h-7v-8h7z"/><path class="d" d="M14 46h36"/>',
};

const face = '<ellipse class="df" cx="24" cy="36" rx="2.6" ry="3.6"/><ellipse class="df" cx="40" cy="36" rx="2.6" ry="3.6"/><path class="a thin" d="M29 41h6l-3 3.500z"/><path class="d" d="M32 45c-1 3-5 3-6 1M32 45c1 3 5 3 6 1M10 38l7 1M10 45l7-1M54 38l-7 1M54 45l-7-1"/>';
const head = '<path class="b" d="M16 26l1-15 11 8h8l11-8 1 15c2 4 3 8 3 11 0 11-8 18-19 18S13 48 13 37c0-3 1-7 3-11z"/>';
const cat = (hat, s = 0.84) => `<g transform="translate(${32 - 32 * s} ${59 - 55 * s}) scale(${s})">${head}${face}</g>${hat}`;
const cats = {
  p: cat('', 0.68),
  r: cat('<path class="a" d="M17 25V8h8v5h4V8h6v5h4V8h8v17z"/><path class="d" d="M17 19h30"/>'),
  n: cat('<path class="b" d="M14 37C14 23 21 15 32 15s18 8 18 22c-6-4-12-5-18-5s-12 1-18 5z"/><path class="a" d="M31 16C25 9 32 2 44 5c-3 1-4 3-3 5 3 0 5 1 6 4-6-1-10 0-11 3z"/><path class="d" d="M32 17v14"/>'),
  b: cat('<path class="a" d="M32 2c8 6 11 13 10 22H22C21 15 24 8 32 2z"/><path class="d" d="M32 9v11M27.500 13h9"/>'),
  q: cat('<path class="a" d="M17 24c1-6 4-9 7-9 2-5 5-8 8-8s6 3 8 8c3 0 6 3 7 9-9-4-21-4-30 0z"/><circle class="b" cx="32" cy="6" r="3.5"/><circle class="b" cx="22" cy="14" r="2.5"/><circle class="b" cx="42" cy="14" r="2.5"/><path class="d" d="M20 37l-3-3M44 37l3-3"/><path class="a" d="M32 57l-9-4v9zM32 57l9-4v9z"/>'),
  k: cat('<path class="a" d="M17 25V5l8 8 7-11 7 11 8-8v20z"/><circle class="b" cx="32" cy="18" r="2.5"/>'),
};

const space = {
  p: '<path class="al" d="M32 32v-9"/><circle class="a" cx="32" cy="21" r="3.500"/><path class="b" d="M22 58c-1-4 0-7 3-9h14c3 2 4 5 3 9z"/><path class="b" d="M32 29c9 0 14 5 14 11 0 7-7 12-14 12s-14-5-14-12c0-6 5-11 14-11z"/><ellipse class="df" cx="26" cy="41" rx="3" ry="4.500" transform="rotate(-20 26 41)"/><ellipse class="df" cx="38" cy="41" rx="3" ry="4.500" transform="rotate(20 38 41)"/>',
  r: '<path class="b" d="M22 28h20l3 21 6 9H13l6-9z"/><path class="b" d="M15 10h8v6h5v-6h8v6h5v-6h8v18H15z"/><path class="a" d="M15 22h34v6H15z"/><circle class="a" cx="32" cy="38" r="4"/><path class="d" d="M19 49h26"/>',
  n: '<g transform="rotate(32 32 32)"><path class="a" d="M22 34l-9 9v10l10-6zM42 34l9 9v10l-10-6z"/><path class="a" d="M28 50h8l-4 12z"/><path class="b" d="M32 2c9 8 12 18 11 30l-3 18H24l-3-18C20 20 23 10 32 2z"/><circle class="a" cx="32" cy="24" r="5"/><path class="d" d="M23 42h18"/></g>',
  b: '<path class="a" d="M23 42h18l8 16H15z" opacity=".75"/><path class="b" d="M20 31c0-12 5-19 12-19s12 7 12 19z"/><path class="d" d="M36 18c2 2 3 5 3 8"/><path class="b" d="M6 36c0-5 11-9 26-9s26 4 26 9-11 9-26 9S6 41 6 36z"/><circle class="a" cx="17" cy="36" r="2.500"/><circle class="a" cx="32" cy="38" r="2.500"/><circle class="a" cx="47" cy="36" r="2.500"/><path class="d" d="M32 12V6"/>',
  q: '<path class="a" d="M20 19V6l6 5 6-8 6 8 6-5v13z"/><circle class="b" cx="32" cy="38" r="20"/><path class="d" d="M20 28c6 3 13 3 18 1M23 51c6-2 12-2 18 0"/><path class="al wide" d="M13 33C5 37 2 42 4 45c4 5 21 2 36-6s23-17 20-21c-1-2-5-2-10-1"/>',
  k: '<path class="b" d="M12 59c0-8 6-12 20-12s20 4 20 12z"/><path class="b" d="M32 16c13 0 20 8 20 18s-7 18-20 18-20-8-20-18 7-18 20-18z"/><path class="visor" d="M32 23c10 0 14 5 14 11s-4 11-14 11-14-5-14-11 4-11 14-11z"/><path class="glint" d="M24 30c2-2 4-3 7-3"/><path class="a" d="M19 18V3l7 6 6-8 6 8 7-6v15c-8-3-18-3-26 0z"/>',
};

const ocean = {
  p: '<path class="a" d="M42 42l13-10v21z"/><path class="a" d="M24 32c3-6 9-7 14-5l-2 9z"/><path class="b" d="M8 43c5-10 14-14 22-14 8 0 13 6 17 14-4 8-9 14-17 14-8 0-17-4-22-14z"/><circle class="df" cx="20" cy="40" r="2.500"/><path class="d" d="M30 35c4 5 4 11 0 16"/>',
  r: '<path class="al" d="M32 14V4"/><path class="a" d="M32 3l12 4-12 4z"/><path class="b" d="M22 14h5v4h3v-4h4v4h3v-4h5v18H22z"/><path class="b" d="M12 30h6v5h5v-5h6v5h6v-5h6v5h5v-5h6v28H12z"/><path class="a" d="M26 58V48a6 6 0 0 1 12 0v10z"/><path class="d" d="M32 23v4M19 42v4M45 42v4"/>',
  n: '<path class="a" d="M42 24c7 0 11 5 10 12-3-2-6-2-10 0z"/><path class="b" d="M27 9l4-6 3 5 6-3v6c7 5 6 13 4 20-2 7-1 10-1 15 0 8-5 13-12 13-6 0-10-4-10-9 0-4 3-7 7-7 3 0 5 2 5 5-3-2-6 0-5 3 1 2 6 2 7-2 1-5-5-8-6-15-1-5 2-8 3-11-5 2-9 4-15 5-3 0-4-4-2-6 6-3 8-8 12-13z"/><circle class="df" cx="31" cy="15" r="2.300"/><path class="d" d="M36 28h6M35 34h7M38 40h5"/>',
  b: '<path class="a" d="M22 40c-2 8-5 11-10 13 4 5 12 2 15-6-1 6-2 9-4 12 5 1 8-4 9-10 1 6 4 11 9 10-2-3-3-6-4-12 3 8 11 11 15 6-5-2-8-5-10-13z"/><path class="b" d="M32 2c4 5 9 10 15 13l-4 6c2 9 2 15 0 23H21c-2-8-2-14 0-23l-4-6C23 12 28 7 32 2z"/><circle class="df" cx="26" cy="36" r="3"/><circle class="df" cx="38" cy="36" r="3"/><path class="d" d="M29 41c2 2 4 2 6 0"/>',
  q: '<path class="b" d="M22 50C10 44 4 34 6 24c4-1 7 0 9 2 0-7 3-12 8-14 3 2 4 4 5 6 1-5 2-7 4-9 2 2 3 4 4 9 1-2 2-4 5-6 5 2 8 7 8 14 2-2 5-3 9-2 2 10-4 20-16 26z"/><path class="d" d="M28 46L15 28M30 45l-4-24M34 45l4-24M36 46l13-18"/><path class="b" d="M18 58l5-9h18l5 9z"/><circle class="a" cx="32" cy="46" r="8"/><path class="glint" d="M28 44c1-2 2-3 4-3"/>',
  k: '<path class="b" d="M47 40c5-2 7-6 6-11-4 0-6-2-8-5 5-2 9-1 11 2 2-3 4-4 7-3-1 5-3 7-5 8 1 13-7 27-24 27C16 58 4 51 4 38c0-10 8-16 19-16 13 0 18 9 24 18z"/><path class="a" d="M6 46c6 3 16 3 24 0-1 5-3 9-6 11C14 56 8 52 6 46z"/><circle class="df" cx="15" cy="38" r="2.600"/><path class="a" d="M12 23V7l6 6 6-9 6 9 6-6v18c-7-4-17-5-24-2z"/>',
};

// '#' body, 'o' accent, 'd' detail. The outline is generated.
const bitmaps = {
  p: ['', '', '', '......##......', '.....####.....', '.....####.....', '......##......', '.....oooo.....', '......##......', '......##......', '.....####.....', '....######....', '...oooooooo...', '...########...'],
  r: ['', '..##..##..##..', '..##..##..##..', '..##########..', '..oooooooooo..', '...########...', '....######....', '....##dd##....', '....##dd##....', '....######....', '....######....', '...########...', '..oooooooooo..', '..##########..'],
  n: ['.....#..#.....', '.....####oo...', '....######oo..', '...##d####oo..', '..#########oo.', '.##########oo.', '.####.#####oo.', '..##.######oo.', '....######oo..', '...#######oo..', '...########...', '...########...', '..oooooooooo..', '..##########..'],
  b: ['......oo......', '......##......', '.....###d.....', '....###d##....', '....##d###....', '....######....', '....######....', '.....####.....', '....oooooo....', '......##......', '.....####.....', '....######....', '...oooooooo...', '...########...'],
  q: ['.o....oo....o.', '.#....##....#.', '.##..####..##.', '.##..####..##.', '.############.', '..##########..', '..##########..', '...########...', '...oooooooo...', '....######....', '....######....', '...########...', '..oooooooooo..', '..##########..'],
  k: ['......oo......', '....oooooo....', '......oo......', '..###.##.###..', '.############.', '.#####dd#####.', '.#####dd#####.', '..####dd####..', '...########...', '...oooooooo...', '....######....', '...########...', '..oooooooooo..', '..##########..'],
};
function pixelate(rows) {
  const at = (x, y) => (rows[y] || '')[x] || '.';
  let out = '';
  for (let y = -1; y < 15; y++) for (let x = -1; x < 15; x++) {
    const c = at(x, y);
    let cls = { '#': 'pb', o: 'pa', d: 'pd' }[c];
    if (!cls && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => at(x + i, y + j) !== '.')) cls = 'po';
    if (cls) out += `<path class="${cls}" d="M${(x + 1) * 4} ${(y + 1) * 4}h4v4h-4z"/>`;
  }
  return out;
}
const pixel = Object.fromEntries(Object.entries(bitmaps).map(([k, v]) => [k, pixelate(v)]));

export const SETS = {
  staunton: { name: 'Staunton', art: staunton, accent: '#c8372d', w: ['#fbf6e9', '#26211c'], b: ['#38322e', '#12100e'] },
  cats: { name: 'Cats', art: cats, accent: '#f0a21c', w: ['#fff8ec', '#2b2230'], b: ['#3b3342', '#15111a'] },
  ocean: { name: 'Ocean', art: ocean, accent: '#f2765a', w: ['#effaf8', '#12323d'], b: ['#17495a', '#07191f'] },
  space: { name: 'Space', art: space, accent: '#6f7cf5', w: ['#f1f3fc', '#1d2142'], b: ['#2a2f5c', '#0d1026'] },
  pixel: { name: 'Pixel', art: pixel, accent: '#1fae6b', w: ['#ffffff', '#1a1a1a'], b: ['#3a3a42', '#0b0b0d'] },
  bauhaus: { name: 'Bauhaus', art: bauhaus, accent: '#e3b30b', w: ['#fdfbf5', '#1a1a1a'], b: ['#2b2b2b', '#0a0a0a'] },
};
export const ACCENTS = ['#c8372d', '#f2765a', '#f0a21c', '#e3b30b', '#1fae6b', '#19a3b8', '#6f7cf5', '#c25bc4'];
export const NAMES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

/** Looks can arrive from the other player, so anything unexpected falls back to a default. */
export function cleanLook(l, fallback = 'staunton') {
  const set = l && Object.prototype.hasOwnProperty.call(SETS, l.set) ? l.set : fallback;
  const accent = l && /^#[0-9a-f]{6}$/i.test(l.accent) ? l.accent : SETS[set].accent;
  return { set, accent };
}

export function pieceSVG(look, color, type) {
  const s = SETS[look.set];
  const [body, outline] = s[color];
  const detail = color === 'w' ? outline : '#f6f0e4';
  return `<svg class="piece ${look.set}" viewBox="-1 -1 66 66" aria-hidden="true" style="--b:${body};--o:${outline};--d:${detail};--a:${look.accent}">${s.art[type]}</svg>`;
}

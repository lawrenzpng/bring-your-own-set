import { Chess } from './chess.js';
import { SETS, ACCENTS, NAMES, cleanLook, pieceSVG } from './pieces.js';
import { openRoom, newCode, cleanCode } from './net.js';

const $ = id => document.getElementById(id);
const BOARDS = {
  meadow: ['Meadow', '#e9edd8', '#7f9f74'], walnut: ['Walnut', '#efdcbc', '#b58458'], slate: ['Slate', '#dfe5eb', '#8396aa'],
  plum: ['Plum', '#ece1f0', '#a088b5'], coral: ['Coral', '#fbe5d8', '#d9937b'],
};
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const START = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const other = c => (c === 'w' ? 'b' : 'w');
const colour = c => (c === 'w' ? 'White' : 'Black');

// ---------- saved preferences and state ----------
const store = {
  get(area, k) { try { return JSON.parse(area.getItem('byos:' + k)); } catch (e) { return null; } },
  set(area, k, v) { try { area.setItem('byos:' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
};
const cleanName = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 24);
const saved = store.get(localStorage, 'prefs') || {};
const prefs = {
  name: cleanName(saved.name),
  look: cleanLook(saved.look, 'cats'),
  look2: cleanLook(saved.look2, 'ocean'),
  board: BOARDS[saved.board] ? saved.board : 'meadow',
  labels: !!saved.labels,
  token: typeof saved.token === 'string' ? saved.token : Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(36)).join(''),
};
const savePrefs = () => store.set(localStorage, 'prefs', prefs);
savePrefs();

let mode = 'idle';          // idle | local | online
let chess = new Chess();
let game = null;            // { id, hostColor, result: { winner: 'w'|'b'|null, why } | null }
let room = null, roomKey = null, role = null, code = null, link = null; // link = last network status
let rival = null;           // { name, look }
let drawOffer = null;       // 'mine' | 'theirs'
let rematch = null;         // 'mine' | 'theirs'
let hostPick = 'random', notice = '', editing = 'mine';
let selected = null, focusSq = 'e2', confirmResign = false;

const myColor = () => (mode === 'online' && game ? (role === 'host' ? game.hostColor : other(game.hostColor)) : 'w');
const lookFor = c => (mode === 'online' && game ? (c === myColor() ? prefs.look : (rival && rival.look) || prefs.look2) : c === 'w' ? prefs.look : prefs.look2);
const uci = m => m.from + m.to + (m.promotion || '');
const moveList = () => chess.history({ verbose: true }).map(uci);
const live = () => mode !== 'idle' && game && !game.result;
const canMove = () => live() && (mode === 'local' || (chess.turn() === myColor() && !!rival));

function replay(list) {
  const c = new Chess();
  if (!Array.isArray(list) || list.length > 1000) return null;
  try { for (const m of list) c.move({ from: String(m).slice(0, 2), to: String(m).slice(2, 4), promotion: String(m)[4] }); } catch (e) { return null; }
  return c;
}
function boardResult() {
  if (chess.isCheckmate()) return { winner: other(chess.turn()), why: 'checkmate' };
  if (chess.isStalemate()) return { winner: null, why: 'stalemate' };
  if (chess.isInsufficientMaterial()) return { winner: null, why: 'not enough pieces to checkmate' };
  if (chess.isThreefoldRepetition()) return { winner: null, why: 'the same position three times' };
  if (chess.isDraw()) return { winner: null, why: 'fifty moves without a capture or pawn move' };
  return null;
}
function cleanResult(r) {
  if (!r || typeof r !== 'object') return null;
  const why = ['resignation', 'agreement'].find(w => w === r.why);
  if (!why) return null;
  return { winner: r.winner === 'w' || r.winner === 'b' ? r.winner : null, why };
}
function persist() {
  store.set(sessionStorage, 'session', mode === 'idle' ? null
    : { mode, role, code, game, rival, moves: moveList(), guestToken: room && room.guestToken });
}

// ---------- playing ----------
function play(m, { remote = false, slide = true } = {}) {
  let done;
  try { done = chess.move(m); } catch (e) { return false; }
  selected = null; drawOffer = null; confirmResign = false; notice = '';
  game.result = boardResult();
  if (!remote && mode === 'online') room.send({ t: 'move', id: game.id, ply: chess.history().length, m: uci(done) });
  persist(); render();
  if (slide) animate(done);
  say(`${colour(done.color)}: ${NAMES[done.piece]} to ${done.to}${done.captured ? ', takes ' + NAMES[done.captured] : ''}. ${statusText()}`);
  return true;
}
function newGame(hostColor) {
  chess = new Chess();
  game = { id: newCode() + Date.now().toString(36), hostColor, result: null };
  selected = drawOffer = rematch = null; confirmResign = false; notice = '';
}
function finish(result) { game.result = result; notice = ''; drawOffer = null; selected = null; confirmResign = false; persist(); render(); say(statusText()); }

async function tryMove(from, to) {
  const options = chess.moves({ square: from, verbose: true }).filter(m => m.to === to);
  if (!options.length) return false;
  let promotion;
  const id = game.id;
  if (options[0].promotion) {
    promotion = await askPromotion(options[0].color);
    if (!promotion || !canMove() || game.id !== id) { selected = null; render(); return true; }
  }
  return play({ from, to, promotion }, { slide: !dragged });
}
function askPromotion(c) {
  return new Promise(resolve => {
    const d = $('promo'); let pick = null;
    $('promo-row').innerHTML = ['q', 'r', 'b', 'n'].map(t => `<button data-t="${t}" aria-label="${NAMES[t]}" title="${NAMES[t]}">${pieceSVG(lookFor(c), c, t)}</button>`).join('');
    $('promo-row').onclick = e => { const b = e.target.closest('button'); if (b) { pick = b.dataset.t; d.close(); } };
    d.onclose = () => resolve(pick);
    d.showModal();
  });
}

// ---------- online ----------
const me = () => ({ name: prefs.name, look: prefs.look });
const readRival = m => ({ name: cleanName(m.name), look: cleanLook(m.look, 'staunton') });
const snapshot = () => ({ ...game, moves: moveList() });
const sync = () => room.send({ t: 'sync', ...me(), game: snapshot() });
const hello = () => room.send({ t: 'hello', ...me(), game: game ? snapshot() : null });

function connect(r, c, guestToken) {
  if (room) room.close();
  role = r; code = c; mode = 'online'; link = 'connecting'; notice = '';
  history.replaceState(null, '', '#' + c);
  room = null;
  const mine = {}; roomKey = mine;
  room = openRoom({ role, code, token: prefs.token, guestToken, handlers: {
    status(s) {
      if (mine !== roomKey) return;
      link = s;
      if (s === 'open' && role === 'guest') queueMicrotask(hello);
      if (s === 'lost') { drawOffer = null; confirmResign = false; }
      persist(); render();
    },
    message(m) { if (mine === roomKey) receive(m); },
  } });
  persist(); render();
}
function host() {
  chess = new Chess(); rival = null;
  newGame(hostPick === 'random' ? (crypto.getRandomValues(new Uint8Array(1))[0] & 1 ? 'w' : 'b') : hostPick);
  connect('host', newCode());
}
function join(c) { chess = new Chess(); game = null; rival = null; connect('guest', c); }

function receive(m) {
  const same = game && m.id === game.id;
  switch (m.t) {
    case 'hello': { // guest arrives or returns: take the one move they may have made while cut off, then send ours
      if (role !== 'host') return;
      const first = !rival;
      rival = readRival(m);
      const g = m.game;
      if (g && g.id === game.id && !game.result) {
        const mine = moveList(), theirs = Array.isArray(g.moves) ? g.moves : [];
        if (chess.turn() !== myColor() && theirs.length === mine.length + 1 && mine.every((x, i) => x === theirs[i])) {
          const c = replay(theirs);
          if (c) { chess = c; game.result = boardResult(); }
        }
      }
      sync(); if (first) notice = '';
      break;
    }
    case 'sync': {
      if (role !== 'guest' || !m.game) return;
      const c = replay(m.game.moves);
      if (!c || typeof m.game.id !== 'string') return;
      if (!game || game.id !== m.game.id) { rematch = null; selected = null; }
      chess = c; rival = readRival(m);
      game = { id: m.game.id, hostColor: m.game.hostColor === 'b' ? 'b' : 'w', result: null };
      game.result = boardResult() || cleanResult(m.game.result);
      drawOffer = null; notice = '';
      break;
    }
    case 'check': // two mismatches in a row, so a move already on its way does not trigger a resend
      differs = role === 'host' && m.d !== digest() ? differs + 1 : 0;
      if (differs > 1) { differs = 0; room.send({ t: 'resend' }); }
      return;
    case 'resend': if (role === 'guest') hello(); return;
    case 'look': if (rival) rival = readRival(m); break;
    case 'move': {
      if (!same || game.result) return;
      const s = String(m.m);
      const ok = m.ply === chess.history().length + 1 && chess.turn() !== myColor()
        && play({ from: s.slice(0, 2), to: s.slice(2, 4), promotion: s[4] }, { remote: true });
      if (!ok) role === 'host' ? sync() : hello();
      return;
    }
    case 'resign': if (same && !game.result) finish({ winner: myColor(), why: 'resignation' }); return;
    case 'draw':
      if (!same || game.result) return;
      if (m.a === 'offer') { if (drawOffer === 'mine') { room.send({ t: 'draw', id: game.id, a: 'accept' }); return finish({ winner: null, why: 'agreement' }); } drawOffer = 'theirs'; notice = ''; say('Your opponent offers a draw.'); }
      else if (m.a === 'accept' && drawOffer === 'mine') return finish({ winner: null, why: 'agreement' });
      else if (m.a === 'decline') { drawOffer = null; notice = 'Draw offer declined.'; }
      break;
    case 'rematch':
      if (!same || !game.result) return;
      if (rematch === 'mine') { if (role === 'host') startRematch(); return; }
      rematch = 'theirs'; say('Your opponent wants a rematch.');
      break;
    default: return;
  }
  persist(); render();
}
// Messages can be lost, so the guest regularly compares notes and asks for the full game if they differ.
const digest = () => (game ? [game.id, chess.history().length, game.result ? 1 : 0].join() : '');
let differs = 0;
setInterval(() => { if (role === 'guest' && link === 'open') game ? room.send({ t: 'check', d: digest() }) : hello(); }, 5000);
function startRematch() { newGame(other(game.hostColor)); sync(); persist(); render(); }
function askRematch() {
  room.send({ t: 'rematch', id: game.id });
  if (rematch === 'theirs' && role === 'host') return startRematch();
  rematch = 'mine'; render();
}
function leave() {
  if (room) room.close();
  room = roomKey = null; role = code = link = rival = game = null; mode = 'idle'; chess = new Chess();
  selected = drawOffer = rematch = null; confirmResign = false; notice = '';
  history.replaceState(null, '', location.pathname + location.search);
  persist(); render();
}

// ---------- drawing ----------
const say = t => { $('live').textContent = t; };
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const btn = (text, onclick, cls = '', disabled = false) => el('button', { type: 'button', className: 'btn ' + cls, textContent: text, onclick, disabled });
const rivalName = () => (rival && rival.name) || 'Your opponent';
const nameOf = c => mode === 'online' ? (c === myColor() ? prefs.name || 'You' : rival ? rivalName() : 'Waiting for player 2') : colour(c);

function statusText() {
  if (!game) return '';
  if (game.result) {
    const { winner, why } = game.result;
    if (!winner) return `Draw by ${why}`;
    if (mode === 'online') return winner === myColor() ? `You win by ${why}` : `${rivalName()} wins by ${why}`;
    return `${colour(winner)} wins by ${why}`;
  }
  const check = chess.inCheck() ? ', in check' : '';
  if (mode === 'online') return (chess.turn() === myColor() ? 'Your move' : `${rivalName()} to move`) + check;
  return `${colour(chess.turn())} to move${check}`;
}

const squares = [];
function buildBoard() {
  for (let i = 0; i < 64; i++) {
    const b = el('button', { type: 'button', className: 'sq' });
    b.dataset.i = i; squares.push(b); $('board').append(b);
  }
}
const squareAt = i => { const flip = myColor() === 'b'; const r = flip ? 7 - (i >> 3) : i >> 3, f = flip ? 7 - (i & 7) : i & 7; return 'abcdefgh'[f] + (8 - r); };
const buttonFor = sq => squares.find(b => b.dataset.sq === sq);

function renderBoard() {
  const last = chess.history({ verbose: true }).pop();
  const hints = selected ? chess.moves({ square: selected, verbose: true }) : [];
  const usable = canMove();
  squares.forEach((b, i) => {
    const sq = squareAt(i), p = chess.get(sq);
    const hint = hints.find(m => m.to === sq);
    const mine = usable && p && p.color === chess.turn();
    b.dataset.sq = sq;
    b.className = 'sq' + (((i >> 3) + i) % 2 ? ' dark' : '')
      + (last && (last.from === sq || last.to === sq) ? ' last' : '')
      + (p && p.type === 'k' && p.color === chess.turn() && mode !== 'idle' && chess.inCheck() ? ' check' : '')
      + (selected === sq ? ' sel' : '') + (hint ? ' hint' + (hint.captured ? ' full' : '') : '') + (mine ? ' mine' : '');
    b.tabIndex = sq === focusSq ? 0 : -1;
    b.setAttribute('aria-label', `${sq}, ${p ? colour(p.color).toLowerCase() + ' ' + NAMES[p.type] : 'empty'}${hint ? ', can move here' : ''}`);
    b.setAttribute('aria-pressed', selected === sq);
    const html = (i % 8 === 0 ? `<span class="coord r">${sq[1]}</span>` : '') + (i > 55 ? `<span class="coord f">${sq[0]}</span>` : '')
      + (p ? pieceSVG(lookFor(p.color), p.color, p.type) + (prefs.labels && p.type !== 'p' ? `<span class="letter">${p.type.toUpperCase()}</span>` : '') : '');
    if (b.html !== html) { b.innerHTML = html; b.html = html; }
  });
}
function animate(m) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const slide = (from, to) => {
    const a = buttonFor(from).getBoundingClientRect(), t = buttonFor(to), b = t.getBoundingClientRect(), p = t.querySelector('.piece');
    if (!p) return;
    t.style.zIndex = 3;
    p.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' }).onfinish = () => { t.style.zIndex = ''; };
  };
  slide(m.from, m.to);
  if (m.flags.includes('k')) slide('h' + m.to[1], 'f' + m.to[1]);
  if (m.flags.includes('q')) slide('a' + m.to[1], 'd' + m.to[1]);
}
function renderStrip(node, c) {
  const lost = { ...START }, own = { ...START };
  chess.board().flat().forEach(p => { if (p && p.type !== 'k') (p.color === c ? own : lost)[p.type]--; });
  const sum = set => chess.board().flat().reduce((n, p) => n + (p && p.color === set ? VALUE[p.type] : 0), 0);
  const lead = sum(c) - sum(other(c));
  node.replaceChildren(el('span', { className: 'who', textContent: nameOf(c) }));
  if (live() && chess.turn() === c && (mode === 'local' || rival)) node.append(el('span', { className: 'turn', textContent: 'To move' }));
  const taken = el('span', { className: 'taken' });
  taken.innerHTML = ['q', 'r', 'b', 'n', 'p'].map(t => pieceSVG(lookFor(other(c)), other(c), t).repeat(Math.max(0, lost[t]))).join('');
  if (taken.childElementCount) { taken.setAttribute('role', 'img'); taken.setAttribute('aria-label', 'Captured pieces'); }
  node.append(taken);
  if (lead > 0) node.append(el('span', { className: 'lead', textContent: '+' + lead }));
}

function nameField() {
  const i = el('input', { type: 'text', id: 'name', value: prefs.name, maxLength: 24, placeholder: 'Shown to your opponent', autocomplete: 'nickname' });
  i.oninput = () => { prefs.name = cleanName(i.value); savePrefs(); if (room) room.send({ t: 'look', ...me() }); renderStrips(); };
  return el('label', { className: 'field' }, 'Your name', i);
}
let codeDraft = '';
function renderPlay() {
  // Keep focus and caret when the panel redraws under someone who is typing.
  const active = document.activeElement, keep = active && active.closest('#play') && active.id ? [active.id, active.selectionStart] : null;
  const out = [];
  const title = t => out.push(el('h2', { textContent: t }));
  const note = t => out.push(el('p', { className: 'note', textContent: t }));
  const row = (...b) => out.push(el('div', { className: 'row' }, ...b));

  if (mode === 'idle') {
    title('Play a friend online');
    if (notice) note(notice);
    out.push(nameField());
    const pick = el('div', { className: 'tabs', role: 'group' }); pick.style.marginTop = '14px'; pick.setAttribute('aria-label', 'Your colour');
    for (const [v, t] of [['w', 'White'], ['random', 'Random'], ['b', 'Black']]) {
      const b = el('button', { type: 'button', textContent: t, onclick: () => { hostPick = v; renderPlay(); } }); b.setAttribute('aria-pressed', hostPick === v); pick.append(b);
    }
    out.push(pick);
    const make = btn('Create a game', host, 'main grow'); row(make);
    const input = el('input', { type: 'text', id: 'code', className: 'grow', value: codeDraft, placeholder: 'Game code', maxLength: 9, autocomplete: 'off', spellcheck: false });
    input.setAttribute('aria-label', 'Game code'); input.oninput = () => { codeDraft = input.value; };
    const form = el('form', { className: 'row' }, input, el('button', { className: 'btn', textContent: 'Join' }));
    form.onsubmit = e => { e.preventDefault(); const c = cleanCode(codeDraft); if (c) { codeDraft = ''; join(c); } else { notice = 'Game codes are 6 letters and numbers, like K7PQ2M.'; renderPlay(); } };
    out.push(form);
    row(btn('Play on this device', () => { mode = 'local'; newGame('w'); persist(); render(); }, 'grow'));
  } else if (mode === 'local') {
    title(statusText());
    row(btn('Take back', () => { chess.undo(); game.result = null; selected = null; persist(); render(); }, '', !chess.history().length),
      btn('New game', () => { newGame('w'); persist(); render(); }), btn('Exit', leave));
  } else if (link === 'full') {
    title('This game already has two players'); note('Ask your friend to create a new game and send you its link.'); row(btn('Back', leave, 'main'));
  } else if (!rival) {
    if (role === 'host') {
      title('Send this link to your friend');
      out.push(el('p', { className: 'code', textContent: code }));
      note(link === 'waiting' ? 'The game starts when they open it. Keep this tab open.' : link === 'offline' ? 'Can’t reach the connection service. Trying again…' : 'Setting up your game…');
      const url = location.href;
      const copy = btn('Copy link', async () => { try { await navigator.clipboard.writeText(url); copy.textContent = 'Link copied'; } catch (e) { prompt('Copy this link', url); } }, 'main');
      const share = navigator.share ? [btn('Share', () => navigator.share({ title: 'Chess?', text: 'Play me at chess. Bring your own set.', url }).catch(() => {}))] : [];
      row(copy, ...share, btn('Cancel', leave));
      out.push(nameField());
    } else {
      title(`Joining game ${code}`);
      note(link === 'missing' ? 'Can’t find this game yet. Check the code, and that your friend still has their tab open. Still trying…' : link === 'offline' ? 'Can’t reach the connection service. Trying again…' : 'Connecting to your friend…');
      row(btn('Cancel', leave)); out.push(nameField());
    }
  } else {
    title(statusText());
    const on = link === 'open';
    if (!on) note(`Connection to ${rivalName()} lost. Reconnecting… The game is saved while this tab is open.`);
    else if (notice) note(notice);
    if (!game.result) {
      if (drawOffer === 'theirs') {
        note(`${rivalName()} offers a draw.`);
        row(btn('Accept draw', () => { room.send({ t: 'draw', id: game.id, a: 'accept' }); finish({ winner: null, why: 'agreement' }); }, 'main'),
          btn('Decline', () => { room.send({ t: 'draw', id: game.id, a: 'decline' }); drawOffer = null; render(); }));
      } else if (confirmResign) {
        row(btn('Yes, resign', () => { room.send({ t: 'resign', id: game.id }); finish({ winner: other(myColor()), why: 'resignation' }); }, 'main', !on), btn('Keep playing', () => { confirmResign = false; render(); }));
      } else {
        row(btn(drawOffer === 'mine' ? 'Draw offered' : 'Offer draw', () => { drawOffer = 'mine'; notice = ''; room.send({ t: 'draw', id: game.id, a: 'offer' }); render(); }, '', !on || drawOffer === 'mine'),
          btn('Resign', () => { confirmResign = true; render(); }, '', !on));
      }
    } else {
      if (rematch === 'theirs') note(`${rivalName()} wants a rematch.`);
      row(btn(rematch === 'mine' ? 'Rematch requested' : 'Rematch', askRematch, 'main', !on || rematch === 'mine'), btn('Leave', leave));
    }
  }
  $('play').replaceChildren(...out);
  if (keep && $(keep[0])) { const n = $(keep[0]); n.focus(); try { n.setSelectionRange(keep[1], keep[1]); } catch (e) { /* not a text field */ } }
}
function renderMoves() {
  const h = chess.history(); $('moves-section').hidden = !h.length;
  const rows = [];
  for (let i = 0; i < h.length; i += 2) rows.push(el('li', {}, el('span', { className: 'n', textContent: i / 2 + 1 + '.' }),
    ...[i, i + 1].map(j => el('span', { textContent: h[j] || '', className: j === h.length - 1 ? 'now' : '' }))));
  $('moves').replaceChildren(...rows); $('moves').scrollTop = 1e6;
}
function renderSet() {
  const online = mode === 'online';
  if (online) editing = 'mine';
  const key = editing === 'mine' ? 'look' : 'look2', look = prefs[key], side = online ? myColor() : editing === 'mine' ? 'w' : 'b';
  $('set-title').textContent = online ? 'Your set' : 'Choose your sets';
  $('set-tabs').hidden = online;
  const keepId = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.key;
  const pressed = (b, on, k) => { b.type = 'button'; b.dataset.key = k; b.setAttribute('aria-pressed', on); return b; };
  $('set-tabs').replaceChildren(...[['mine', mode === 'idle' ? 'Mine' : 'White'], ['theirs', mode === 'idle' ? 'Player 2' : 'Black']].map(([v, t]) =>
    pressed(el('button', { textContent: t, onclick: () => { editing = v; renderSet(); } }), editing === v, 'tab' + v)));
  const change = l => { prefs[key] = l; savePrefs(); if (room) room.send({ t: 'look', ...me() }); render(); };
  $('sets').replaceChildren(...Object.entries(SETS).map(([id, s]) => {
    const l = { set: id, accent: id === look.set ? look.accent : s.accent };
    const b = el('button', { onclick: () => change(l) });
    b.innerHTML = `<span class="pair">${pieceSVG(l, side, 'k')}${pieceSVG(l, side, 'n')}</span>${s.name}`;
    return pressed(b, id === look.set, 'set' + id);
  }));
  const swatch = (label, on, k, style, onclick) => { const b = el('button', { title: label, onclick }); b.setAttribute('aria-label', label); b.style.cssText = style; return pressed(b, on, k); };
  const names = ['Red', 'Coral', 'Amber', 'Yellow', 'Green', 'Teal', 'Blue', 'Pink'];
  $('accents').replaceChildren(...ACCENTS.map((a, i) => swatch(names[i], a === look.accent, 'acc' + a, `--c:${a}`, () => change({ ...look, accent: a }))));
  $('boards').replaceChildren(...Object.entries(BOARDS).map(([id, [n, l, d]]) => swatch(n, id === prefs.board, 'board' + id, `--l:${l};--c:${d}`, () => { prefs.board = id; savePrefs(); render(); })));
  document.documentElement.style.setProperty('--light', BOARDS[prefs.board][1]);
  document.documentElement.style.setProperty('--dark', BOARDS[prefs.board][2]);
  $('labels').checked = prefs.labels;
  if (keepId) { const n = document.querySelector(`[data-key="${keepId}"]`); if (n) n.focus(); }
}
const renderStrips = () => { renderStrip($('strip-top'), other(myColor())); renderStrip($('strip-bottom'), myColor()); };
function render() {
  if (!canMove()) selected = null;
  renderBoard(); renderStrips(); renderPlay(); renderMoves(); renderSet();
  document.title = (mode === 'online' && rival && live() && chess.turn() === myColor() ? 'Your move. ' : '') + 'Bring Your Own Set: two-player chess';
}

// ---------- input: click, drag and keyboard ----------
let press = null, dragged = false;
async function activate(sq) {
  if (!canMove()) return;
  const p = chess.get(sq);
  if (selected && selected !== sq && await tryMove(selected, sq)) return;
  selected = p && p.color === chess.turn() && selected !== sq ? sq : null;
  renderBoard();
}
$('board').addEventListener('click', e => {
  const b = e.target.closest('.sq'); if (!b) return;
  if (dragged) { dragged = false; return; }
  focusSq = b.dataset.sq; activate(b.dataset.sq);
});
$('board').addEventListener('pointerdown', e => {
  dragged = false;
  const b = e.target.closest('.sq.mine'); if (!b || e.button || !e.isPrimary) return;
  press = { sq: b.dataset.sq, x: e.clientX, y: e.clientY, id: e.pointerId, b };
});
const endDrag = () => { if (press && press.ghost) { press.ghost.remove(); } document.querySelectorAll('.sq.over').forEach(n => n.classList.remove('over')); squares.forEach(b => { const p = b.querySelector('.piece'); if (p) p.style.opacity = ''; }); press = null; };
addEventListener('pointermove', e => {
  if (!press || e.pointerId !== press.id) return;
  if (!press.ghost) {
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) return;
    if (!canMove()) { press = null; return; }
    dragged = true; selected = press.sq; renderBoard();
    const p = press.b.querySelector('.piece'), size = press.b.offsetWidth;
    press.ghost = p.cloneNode(true); press.ghost.classList.add('drag');
    Object.assign(press.ghost.style, { width: size + 'px', height: size + 'px', left: -size / 2 + 'px', top: -size / 2 + 'px' });
    p.style.opacity = .25; document.body.append(press.ghost);
  }
  press.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  const over = document.elementFromPoint(e.clientX, e.clientY), t = over && over.closest('.sq');
  squares.forEach(b => b.classList.toggle('over', b === t));
});
addEventListener('pointerup', async e => {
  if (!press || e.pointerId !== press.id) return;
  const { ghost, sq } = press;
  const hit = document.elementFromPoint(e.clientX, e.clientY), t = hit && hit.closest('.sq');
  endDrag(); if (!ghost) return;
  setTimeout(() => { dragged = false; }, 0); // swallow only the click this drag produces
  if (t && t.dataset.sq !== sq && canMove() && await tryMove(sq, t.dataset.sq)) return;
  selected = null; renderBoard();
});
addEventListener('pointercancel', () => { endDrag(); dragged = false; });
$('board').addEventListener('keydown', e => {
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key];
  if (e.key === 'Escape') { selected = null; renderBoard(); }
  if (!step) return;
  e.preventDefault();
  const i = +e.target.dataset.i, n = i + step;
  if (n < 0 || n > 63 || (Math.abs(step) === 1 && n >> 3 !== i >> 3)) return;
  focusSq = squares[n].dataset.sq; squares.forEach(b => { b.tabIndex = b === squares[n] ? 0 : -1; }); squares[n].focus();
});
$('labels').onchange = e => { prefs.labels = e.target.checked; savePrefs(); renderBoard(); };
addEventListener('hashchange', () => { const c = cleanCode(location.hash.slice(1)); if (c && c !== code) join(c); });

// ---------- start up: resume this tab's game, or open an invite link ----------
buildBoard();
const session = store.get(sessionStorage, 'session'), invited = cleanCode(location.hash.slice(1));
const restored = session && session.game && replay(session.moves);
if (session && session.mode === 'online' && session.code === invited) {
  if (restored) { chess = restored; game = session.game; rival = session.rival; }
  if (session.role === 'host' && !restored) render(); else connect(session.role, session.code, session.guestToken);
} else if (invited) join(invited);
else if (session && session.mode === 'local' && restored) { mode = 'local'; chess = restored; game = session.game; render(); }
else render();

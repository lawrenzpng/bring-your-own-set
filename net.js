// Link between the two players.
// Moves travel as small encrypted messages through public MQTT brokers over secure WebSockets.
// Every message goes out on all brokers and duplicates are dropped, so one broker failing is harmless.
// The room code derives both the topic and the encryption key, so brokers only ever see ciphertext.

const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
export const newCode = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(CODE_LENGTH)), n => LETTERS[n % LETTERS.length]).join('');
export const cleanCode = s => {
  const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === CODE_LENGTH && [...c].every(x => LETTERS.includes(x)) ? c : null;
};

const enc = new TextEncoder(), dec = new TextDecoder();
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(16).padStart(2, '0')).join('');

// ---------- a minimal MQTT 3.1.1 client (QoS 0 only) ----------
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(type, body = []) {
  const len = []; let n = body.length;
  do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; len.push(b); } while (n);
  return new Uint8Array([type, ...len, ...body]);
}
function mqtt(url, topic, { up, down, data }) {
  let ws, buf = new Uint8Array(0), ready = false, stopped = false, wait = 1000, timer, heard = 0, pinged = 0;
  const raw = p => { if (ws && ws.readyState === 1) ws.send(p); };
  function handle(type, body) {
    if (type >> 4 === 2) { if (body[1] === 0) raw(packet(0x82, [0, 1, ...str(topic), 0])); else ws.close(); }
    else if (type >> 4 === 9) { if (body[2] === 128) return ws.close(); ready = true; wait = 1000; up(); }
    else if (type >> 4 === 3) { const t = (body[0] << 8) | body[1]; data(body.slice(2 + t + (type & 6 ? 2 : 0))); }
  }
  function open() {
    if (stopped) return;
    buf = new Uint8Array(0); pinged = 0; heard = Date.now();
    let sock;
    try { sock = ws = new WebSocket(url, 'mqtt'); } catch (e) { return retry(); }
    sock.binaryType = 'arraybuffer';
    sock.onopen = () => raw(packet(0x10, [...str('MQTT'), 4, 2, 0, 180, ...str('byos' + randomId())]));
    sock.onmessage = e => {
      if (sock !== ws) return;
      heard = Date.now(); pinged = 0;
      const add = new Uint8Array(e.data), all = new Uint8Array(buf.length + add.length); all.set(buf); all.set(add, buf.length); buf = all;
      for (;;) {
        let len = 0, mul = 1, i = 1, b;
        do { if (i >= buf.length || i > 4) return; b = buf[i++]; len += (b & 127) * mul; mul *= 128; } while (b & 128);
        if (buf.length < i + len) return;
        const type = buf[0], body = buf.slice(i, i + len); buf = buf.slice(i + len);
        handle(type, body);
      }
    };
    sock.onclose = () => { if (sock === ws) retry(); };
  }
  function retry() {
    const was = ready; ready = false; ws = null;
    if (was) down();
    if (!stopped) { clearTimeout(timer); timer = setTimeout(open, wait); wait = Math.min(wait * 2, 15000); }
  }
  open();
  return {
    get ready() { return ready; },
    publish(to, bytes) { if (ready) raw(packet(0x30, [...str(to), ...bytes])); },
    // Sockets can die silently (sleep, wifi to mobile), so ask for a sign of life when it goes quiet.
    check() {
      if (!ws) return;
      const now = Date.now();
      if (pinged ? now - pinged > 10000 : !ready && now - heard > 12000) { const s = ws; retry(); s.onclose = null; s.close(); }
      else if (ready && !pinged && now - heard > 12000) { pinged = now; raw(packet(0xc0)); }
    },
    wake() { if (!stopped && !ws) { clearTimeout(timer); wait = 1000; open(); } },
    stop() { stopped = true; clearTimeout(timer); raw(packet(0xe0)); if (ws) { ws.onclose = null; ws.close(); } ws = null; ready = false; },
  };
}

async function deriveRoom(code) {
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('bring-your-own-set/v1'), iterations: 200000 }, base, 384));
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { key, topic: 'byos/' + Array.from(bits.slice(32), b => b.toString(16).padStart(2, '0')).join('') };
}

/**
 * handlers: status(state) with 'connecting' | 'waiting' | 'missing' | 'open' | 'lost' | 'full' | 'offline',
 *           message(object)
 */
export function openRoom({ role, code, token, guestToken = null, handlers }) {
  const me = randomId();                       // changes on every page load, so a reload is noticed
  let key, topic, lines = [], closed = false, status = null, farewell = null;
  let them = null, seen = 0, seq = 0, lastHeard = 0, wasOpen = false, began = Date.now(), beat = null;
  let sending = Promise.resolve(), reading = Promise.resolve();

  const online = () => lines.some(l => l.ready);
  const set = s => { if (!closed && s !== status) { status = s; handlers.status(s); } };
  const seal = async o => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify({ r: role, k: token, s: me, ...o }))));
    const out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return out;
  };
  const publish = bytes => lines.forEach(l => l.publish(topic + (role === 'host' ? '/g' : '/h'), bytes));
  function post(m, to) {
    if (closed || !key) return false;
    const n = ++seq;
    sending = sending.then(() => seal({ n, m, to: to || guestToken || undefined })).then(b => { if (!closed) publish(b); }).catch(e => console.warn(e));
    return online();
  }
  function idle() { // what to show while the other player is not there
    if (status === 'open') { them = null; return set('lost'); }
    if (!online()) { if (Date.now() - began > 9000) set('offline'); return; }
    if (wasOpen || (role === 'host' && guestToken)) return set('lost');
    if (role === 'host') return set('waiting');
    if (Date.now() - began > 12000) set('missing'); else set('connecting');
  }

  async function receive(bytes) {
    let e;
    try { e = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12)))); } catch (x) { return; }
    if (closed || !e || !e.m || e.r === role || typeof e.s !== 'string') return;
    if (role === 'host') {
      if (typeof e.k !== 'string') return;
      if (guestToken && guestToken !== e.k) { if (e.m.t === 'ping') post({ t: 'full' }, e.k); return; }
      guestToken = e.k;                        // the first browser to arrive keeps the seat
    } else if (e.to !== token) return;          // the host names the seated guest on every message
    if (e.m.t === 'full') { set('full'); stop(); return; }
    if (e.m.t === 'bye') { if (e.s === them) idle(); return; }
    if (e.s !== them) { them = e.s; seen = 0; if (status === 'open') status = null; }
    if (e.n <= seen) return;                   // the same message via another broker
    seen = e.n; lastHeard = Date.now(); wasOpen = true;
    set('open');
    if (e.m.t === 'ping') post({ t: 'pong' }); // answered on arrival because background tabs throttle timers
    else if (e.m.t !== 'pong') handlers.message(e.m);
  }

  function tick() {
    lines.forEach(l => l.check());
    if (status === 'open' && Date.now() - lastHeard > 16000) idle(); else if (status !== 'open') idle();
    if (role === 'guest' || status === 'open') post({ t: 'ping' });
  }
  function stop() {
    closed = true; clearInterval(beat);
    removeEventListener('pagehide', leave); removeEventListener('online', wake); document.removeEventListener('visibilitychange', wake);
    lines.forEach(l => l.stop());
  }
  function leave() { if (closed) return; if (farewell) publish(farewell); stop(); }
  function wake() { if (document.visibilityState === 'visible') { lines.forEach(l => l.wake()); if (key) tick(); } }

  set('connecting');
  deriveRoom(code).then(async r => {
    if (closed) return;
    ({ key, topic } = r);
    farewell = await seal({ n: 1e12, m: { t: 'bye' } });
    if (closed) return;
    lines = BROKERS.map(url => mqtt(url, topic + (role === 'host' ? '/h' : '/g'), {
      up() { if (status !== 'open') idle(); post({ t: 'ping' }); },
      down() { if (!online() && status !== 'open') { began = Date.now(); } },
      data(b) { reading = reading.then(() => receive(b)); },
    }));
    beat = setInterval(tick, 4000);
  }).catch(e => { console.error(e); set('offline'); });

  addEventListener('pagehide', leave);
  addEventListener('online', wake);
  document.addEventListener('visibilitychange', wake);
  return { send: post, close: leave, get guestToken() { return guestToken; } };
}
// Returning through the back/forward cache leaves a closed link behind, so start clean.
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

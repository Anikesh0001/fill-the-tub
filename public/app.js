import { water, steps, level, norm, G } from './water.js';
import { glass } from './glass.js';
import { sound } from './sound.js';
const $ = id => document.getElementById(id), body = document.body, GOAL = 20, LEVELS = [0, 3, 6, ...Array.from({ length: 19 }, (_, i) => 10 + i * 5)];
const nf = new Intl.NumberFormat('en'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const place = (() => { const d = new Intl.DisplayNames(['en'], { type: 'region' }); return c => { if (c === 'XX' || c === 'T1') return 'Somewhere'; try { return d.of(c); } catch { return 'Somewhere'; } }; })();
const litres = ml => ml < 1000 ? nf.format(ml) + ' ml' : nf.format(+(ml / 1000).toFixed(ml < 1e5 ? 1 : 0)) + ' litres';
const store = { get: k => { try { return localStorage[k]; } catch { } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage[k] = v; } catch { } } };

// ---- the tub
let tub = null, shown = '';
const wide = matchMedia('(min-aspect-ratio:1/1)'), img = l => `img/w-${wide.matches ? 'wide' : 'tall'}-${String(l).padStart(3, '0')}.webp`;
function area(k) { const e = Math.min(1, k / .22), r = Math.sqrt(1 - (1 - e) ** 2), a = .44 + .17 * r + .15 * k, b = .17 + .085 * r + .055 * k; return 4 * a * b * .9021 * 1e4; } // cm², same shape as render/tub.py
function rise(ml, total) { let v = 0, k = 0; const t = total % tub.cap; while (v < t && k < .9) { v += area(k) * 47.5 / 400; k += 1 / 400; } return ml / area(Math.max(.002, k)) * 10; } // mm
function paint() {
  if (!tub) return;
  const p = Math.min(100, tub.all.ml % tub.cap / tub.cap * 100), i = Math.max(0, LEVELS.findLastIndex(l => l <= p)), a = LEVELS[i], b = LEVELS[Math.min(i + 1, LEVELS.length - 1)], f = b > a ? (p - a) / (b - a) : 0, key = [wide.matches, a, b].join();
  if (key !== shown) { shown = key; $('la').style.backgroundImage = a ? `url(${img(a)})` : ''; $('lb').style.backgroundImage = b && p > 0 ? `url(${img(b)})` : ''; }
  // the first litres always show as a little water, so nobody's glass vanishes
  $('lb').style.opacity = p > 0 ? Math.max(a ? 0 : .35, f) : 0;
}
wide.addEventListener('change', paint);
function text() {
  if (!tub) { $('tally').textContent = ''; return; }
  const { all, cap, lands, feed, full } = tub, no = Math.floor(all.ml / cap) + 1, p = all.ml % cap / cap * 100, need = Math.ceil((cap - all.ml % cap) / full);
  $('tally').textContent = all.glasses ? `${p < 10 ? p.toFixed(1) : Math.floor(p)}% full. ${nf.format(need)} glasses to go.` : 'It’s empty. Somebody has to be first.';
  $('bookh').textContent = no > 1 ? `Tub number ${no} so far` : 'The tub so far';
  const fact = [['Water in the tub', litres(all.ml % cap)], ['Glasses carried', nf.format(all.glasses)], ['Steps really walked', nf.format(all.walked * GOAL)], ['Spilled on floors', litres(all.spilled)]];
  $('facts').replaceChildren(...fact.map(([t, d]) => { const x = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = t; b.textContent = d; x.append(a, b); return x; }));
  const li = (a, b) => { const x = document.createElement('li'), s = document.createElement('span'), e = document.createElement('span'); s.textContent = a; e.textContent = b; x.append(s, e); return x; };
  const ago = t => { const s = Math.max(0, (tub.now - t) / 1e3); return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' d ago'; };
  $('lands').replaceChildren(...(lands.length ? lands.map(l => li(place(l.c), `${litres(l.ml)}, spilled ${Math.round(l.spilled / (l.spilled + l.ml) * 100)}%`)) : [li('Nobody yet', '')]));
  $('feed').replaceChildren(...(feed.length ? feed.map(f => li(`${f.ml} ml from ${place(f.c)}`, `${f.foot ? 'on foot' : 'by hand'}, ${ago(f.t)}`)) : [li('Nobody yet', '')]));
}
const set = d => { if (d && d.all) { tub = d; text(); paint(); } };
const api = async b => { const r = await fetch('api/tub', b ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) } : undefined), d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(d.error || 'down'), { code: r.status }); return d; };
let seen = Date.now(); addEventListener('pointerdown', () => seen = Date.now(), { passive: true });
const look = () => { if (!document.hidden && body.dataset.at !== 'walk' && Date.now() - seen < 6e5) api().then(set).catch(() => { if (!tub) $('tally').textContent = 'The tub isn’t answering right now.'; }); };
setInterval(look, 20000); look();
// a glass that could not be delivered is kept and poured in later
const owed = store.get('glass'); if (owed) { try { api(JSON.parse(owed)).then(d => { store.set('glass'); set(d); }).catch(e => { if (e.code && e.code < 429 || e.code === 410) store.set('glass'); }); } catch { store.set('glass'); } }

// ---- carrying
const w = water(), snd = sound(); let g, mode = 'idle', raf = 0, t0 = 0, last = 0, rest = [0, 1, 0], up = [0, 1, 0], soft = [0, 1, 0], turn = null, n = 0, foot = false, ticket = null, carried = 0, tip = 0, got = false, sign = 0, avg = null, lock = null, tipAt = 0;
const P = { x: 0, on: false, key: 0 }, drops = [], pen = $('wet').getContext('2d');
const say = (a, b = '') => { $('say').textContent = a; $('sub').textContent = b; };
const go = at => { body.dataset.at = at; scrollTo(0, 0); };
const ang = () => (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180;
const count = steps(() => { if (mode === 'walk' && foot) step(); });
function step() { n++; $('num').textContent = Math.max(0, GOAL - n); navigator.vibrate?.(8); if (n >= GOAL) arrive(); }
function onTilt(e) { if (e.beta == null) return; const b = e.beta * Math.PI / 180, c = e.gamma * Math.PI / 180; rest.tilt = [-Math.cos(b) * Math.sin(c), Math.sin(b), Math.cos(b) * Math.cos(c)]; }
let mt = 0;
function onMove(e) {
  const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
  let v = [a.x, a.y, a.z]; const m = Math.hypot(...v); if (m < .5) return;
  // iPhones report this with the opposite sign to Android. The tilt sensor says which way is really up.
  if (!sign) { const t = rest.tilt; if (t) { const c = (v[0] * t[0] + v[1] * t[1] + v[2] * t[2]) / m; if (Math.abs(c) > .6) sign = c > 0 ? 1 : -1; } else if (performance.now() - t0 > 700) sign = /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) ? -1 : 1; if (!sign) return; }
  const r = ang(), c = Math.cos(r), s = Math.sin(r); v = [(v[0] * c + v[1] * s) * sign, (v[1] * c - v[0] * s) * sign, v[2] * sign];
  const now = e.timeStamp / 1e3, dt = mt ? Math.min(.1, Math.max(.001, now - mt)) : .016; mt = now; got = true;
  avg = avg ? avg.map((q, i) => q + (v[i] - q) * Math.min(1, dt / .25)) : v; if (turn) up = norm(turn(v)); count(m, now, dt);
}
async function begin(byHand) {
  foot = !byHand; mode = 'ask'; n = 0; tip = 0; got = false; sign = 0; avg = turn = null; mt = 0; rest = [0, 1, 0]; up = [0, 1, 0]; soft = [0, 1, 0]; w.ml = 0; w.n = [0, 1, 0]; w.v = [0, 0, 0]; drops.length = 0; P.x = P.key = 0; P.on = false; $('pour').hidden = $('num').hidden = $('hand').hidden = true; $('stop').hidden = false; $('late').textContent = '';
  snd.on(); t0 = performance.now();
  if (foot) try {
    const ask = [window.DeviceMotionEvent, window.DeviceOrientationEvent].filter(x => x?.requestPermission).map(x => x.requestPermission()); const r = await Promise.all(ask); if (r.some(x => x !== 'granted')) foot = false;
  } catch { foot = false; }
  ticket = api({ do: 'fill' }).catch(() => null); navigator.wakeLock?.request('screen').then(l => lock = l).catch(() => { });
  g ||= glass($('gl')); go('walk'); if (!g) $('gl').style.background = 'radial-gradient(#c9b9a4,#6d5a4c)';
  if (foot) { addEventListener('devicemotion', onMove); addEventListener('deviceorientation', onTilt); }
  t0 = last = performance.now(); mode = 'fill'; say('Filling your glass'); snd.pour(1.5, true); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
function hold() {
  if (foot && !got) { foot = false; say('No motion sensor here', 'So carry it by hand.'); mode = 'note'; t0 = performance.now(); return; }
  mode = 'hold'; t0 = performance.now(); say(foot ? 'Hold it like a real glass' : 'Carry it by hand', foot ? 'Comfortable? Keep it there.' : '');
}
function walk() {
  mode = 'walk'; $('num').hidden = false; $('num').textContent = GOAL; $('hand').hidden = !foot;
  if (foot) { turn = level(avg); say('Now walk', 'Steps to go. Eyes up, glance down.'); }
  else say('Hold to walk', matchMedia('(hover:hover)').matches ? 'Keep the mouse button down. Slide to level the water.' : 'Keep your finger down. Slide to level the water.');
}
function arrive() {
  mode = 'there'; carried = Math.round(w.ml); $('num').hidden = $('hand').hidden = true; navigator.vibrate?.([30, 60, 30]);
  if (carried < 1) { mode = 'dry'; say('You arrived with an empty glass', 'The floor thanks you.'); $('stop').hidden = true; $('pour').textContent = 'Start again'; $('pour').hidden = false; return; }
  say('You made it', foot ? 'Tip your phone to pour it in.' : 'Now pour it in.'); $('pour').textContent = 'Pour it in'; $('pour').hidden = false; $('stop').hidden = true; tipAt = performance.now();
}
function end() { cancelAnimationFrame(raf); mode = 'idle'; removeEventListener('devicemotion', onMove); removeEventListener('deviceorientation', onTilt); lock?.release().catch(() => { }); lock = null; snd.off(); }
async function done() {
  mode = 'sent'; snd.pour(.9); const b = { do: 'pour', ml: carried, foot }; setTimeout(end, 500);
  const lost = G.full - carried; $('got').textContent = `${carried} ml made it.`; $('gotp').textContent = lost ? `You spilled ${lost} ml on the way.` : 'You didn’t spill a drop.'; go('done'); paint(); setTimeout(() => $('again').focus({ preventScroll: true }), 50);
  try {
    const t = await ticket; if (!t) throw Error('down'); Object.assign(b, t); const d = await api(b); set(d);
    const r = rise(carried, d.all.ml); $('gotp').textContent += ` The tub rose ${r < .1 ? r.toFixed(2) : r.toFixed(1)} mm. That was glass number ${nf.format(d.me.no)}.`;
  } catch (e) {
    if (b.s && !(e.code && e.code < 429)) { store.set('glass', JSON.stringify(b)); $('late').textContent = 'The tub didn’t answer. Your glass is saved on this device and goes in next time you visit.'; }
    else $('late').textContent = 'The tub couldn’t take this glass. Try another.';
  }
}
function frame(now) {
  raf = requestAnimationFrame(frame); const real = Math.min(.5, (now - last) / 1e3 || .016), dt = Math.min(.05, real), T = (now - t0) / 1e3; last = now;
  if (mode === 'fill') { w.ml = Math.min(G.full, T / 1.5 * G.full); if (T > 1.7) hold(); }
  else if (mode === 'note') { if (T > 1.8) hold(); }
  else if (mode === 'hold') { if (T > (foot ? 1.5 : .5)) walk(); }
  let u = up;
  if (!foot) { // by hand: the walk shakes the glass, your finger keeps it level
    const t = now / 1e3, k = mode === 'walk' && P.on ? 1 : 0; tip += (k - tip) * Math.min(1, dt * 4);
    if (k) { P.walk = (P.walk || 0) + real; if (P.walk > .55) { P.walk -= .55; step(); } }
    P.v = (P.v ?? 0) + ((P.key ? P.key * .8 : P.x) - (P.v ?? 0)) * Math.min(1, dt * 9);
    const wob = .26 * Math.sin(t * 1.7) + .1 * Math.sin(t * 3.1 + 1), bob = .035 * Math.sin(t * 11.4);
    u = mode === 'walk' ? norm([(wob + bob) * tip - P.v * .5 * Math.max(tip, .25), 1, .05 * Math.sin(t * 5.7) * tip]) : [0, 1, 0];
  }
  if (mode === 'pouring') { const a = Math.min(2.1, (now - tipAt) / 1e3 * 1.5); u = [Math.sin(a), Math.cos(a), 0]; }
  for (let i = 0; i < 3; i++) soft[i] += (u[i] - soft[i]) * Math.min(1, dt * 7);
  w.step(u, dt);
  if (mode !== 'fill') snd.slosh(Math.min(1, w.speed / 3) * (w.ml > 0 ? 1 : 0));
  if (w.out > .02 && mode !== 'fill') { snd.drip(w.out); if (mode === 'walk') navigator.vibrate?.(5); spill(w.out); }
  g?.draw(w, norm(soft), now / 1e3, real); rain(dt, soft);
  $('ml').textContent = Math.round(w.ml); $('ml').parentNode.classList.toggle('drop', mode === 'walk' && w.out > .05);
  if (mode === 'walk' && w.ml <= 0) { carried = 0; arrive(); }
  if ((mode === 'there' || mode === 'pouring') && w.ml <= 0) done();
}
// spilled water leaves drops that run down the front
function spill(ml) { const c = $('wet'), r = Math.min(c.clientWidth * .8 / 7.4, c.clientHeight * .52 / 11), q = Math.min(4, ml * 1.2 + Math.random()); for (let i = 1; i < q && drops.length < 90; i++) { const s = w.dir[0]; drops.push({ x: c.clientWidth / 2 + (s * 3.5 + (Math.random() - .5) * 2.2) * r, y: c.clientHeight / 2 - r * 3.9, vx: s * 60 * Math.random(), vy: -40 * Math.random(), s: 2.5 + Math.random() ** 2 * 8, stick: Math.random() < .3 ? .5 + Math.random() * 2 : 0 }); } }
function rain(dt, u) {
  const c = $('wet'), d = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
  pen.setTransform(d, 0, 0, d, 0, 0); pen.clearRect(0, 0, W, H);
  for (let i = drops.length; i--;) { const p = drops[i], k = p.stick && p.y > H * .25 ? .12 : 1; p.vx += -u[0] * 900 * dt * k; p.vy += 1500 * dt * k; if (k < 1) { p.vy = Math.min(p.vy, 60); p.vx *= .9; } p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > H + 20) { drops.splice(i, 1); continue; }
    const l = Math.min(3, 1 + Math.abs(p.vy) / 700), a = Math.atan2(p.vy, p.vx) - Math.PI / 2; pen.save(); pen.translate(p.x, p.y); pen.rotate(a); pen.scale(1, l); const o = pen.createRadialGradient(0, p.s * .3, 0, 0, 0, p.s); o.addColorStop(0, '#ffffffb0'); o.addColorStop(.55, '#d9e6e440'); o.addColorStop(.9, '#3b2f2a66'); o.addColorStop(1, '#3b2f2a00'); pen.fillStyle = o; pen.beginPath(); pen.arc(0, 0, p.s, 0, 7); pen.fill(); pen.fillStyle = '#fffffff0'; pen.beginPath(); pen.arc(-p.s * .3, -p.s * .35, p.s * .17, 0, 7); pen.fill(); pen.restore(); }
}
// ---- controls
const phone = matchMedia('(pointer:coarse)').matches;
$('fill').onclick = () => begin(!phone); $('mouse').onclick = () => begin(true); $('again').onclick = () => begin(!foot);
$('hand').onclick = () => { foot = false; turn = null; n = 0; removeEventListener('devicemotion', onMove); up = [0, 1, 0]; walk(); };
$('stop').onclick = () => { end(); go('home'); };
$('pour').onclick = () => { if (mode === 'dry') return begin(!foot); if (mode === 'there') { mode = 'pouring'; tipAt = performance.now(); $('pour').hidden = true; } };
const at = e => P.x = Math.max(-1, Math.min(1, (e.clientX / innerWidth - .5) * 2.6));
$('gl').addEventListener('pointerdown', e => { P.on = true; at(e); $('gl').setPointerCapture?.(e.pointerId); }); $('gl').addEventListener('pointermove', at); for (const k of ['pointerup', 'pointercancel']) $('gl').addEventListener(k, () => P.on = false); $('gl').addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (body.dataset.at !== 'walk') return; if (e.key === 'ArrowLeft') P.key = -1; else if (e.key === 'ArrowRight') P.key = 1; else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { P.on = true; e.preventDefault(); } else if (e.key === 'Escape') $('stop').click(); });
addEventListener('keyup', e => { if (e.key.startsWith('Arrow')) P.key = 0; if (e.key === ' ') P.on = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) P.on = false; else look(); });
$('share').onclick = async () => {
  const t = `I carried ${carried} ml of water ${foot ? '20 steps across my room' : 'by hand'} to help strangers fill a bathtub.`, url = 'https://fillthetub.pages.dev';
  try { const b = await picture(), f = b && new File([b], 'my-glass.jpg', { type: 'image/jpeg' }); if (navigator.share) return await navigator.share(f && navigator.canShare?.({ files: [f] }) ? { files: [f], text: `${t} ${url}` } : { text: t, url }); await navigator.clipboard.writeText(`${t} ${url}`); $('share').textContent = 'Copied'; setTimeout(() => $('share').textContent = 'Share', 1800); } catch (e) { if (e.name !== 'AbortError') $('late').textContent = `Copy this: ${url}`; }
};
async function picture() {
  const load = s => new Promise((y, x) => { const i = new Image(); i.onload = () => y(i); i.onerror = x; i.src = s; }), c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d'); await document.fonts.ready;
  x.drawImage(await load('img/room-tall.webp'), 0, 270, 1080, 1350, 0, 0, 1080, 1350);
  const s = getComputedStyle(document.documentElement), k = ['l', 't', 'w', 'h'].map(q => parseFloat(s.getPropertyValue('--tall-' + q)) / 100), p = tub ? tub.all.ml % tub.cap / tub.cap * 100 : 0, l = LEVELS.reduce((a, b) => Math.abs(b - p) < Math.abs(a - p) ? b : a) || (p > 0 ? 3 : 0);
  if (l) x.drawImage(await load(`img/w-tall-${String(l).padStart(3, '0')}.webp`), k[0] * 1080, k[1] * 1920 - 270, k[2] * 1080, k[3] * 1920);
  x.fillStyle = '#f7efe1'; x.shadowColor = '#3b1d14a0'; x.shadowBlur = 22; x.font = '400 92px YS'; x.fillText(`I carried ${carried} ml`, 60, 130); x.font = '400 62px YS'; x.fillText(foot ? 'of water, on foot,' : 'of water, by hand,', 60, 212); x.fillText('to fill this bathtub.', 60, 284); x.font = '700 40px HG'; x.fillText('fillthetub.pages.dev', 60, 1290);
  return new Promise(r => c.toBlob(r, 'image/jpeg', .9));
}
window.__tub = { w, get mode() { return mode; }, get n() { return n; }, get foot() { return foot; } };

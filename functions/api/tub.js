// The one shared bathtub. Stores totals, litres per country and the last 24 pours. No names, no addresses, no ids.
const FULL = 250, CAP = 267900, FEED = 24, LIMIT = 40; // ml
let memo = { t: 0, body: null };
const json = (o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store' } });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const enc = new TextEncoder();
async function sign(env, s) {
  const k = await crypto.subtle.importKey('raw', enc.encode(env.KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(s))).slice(0, 32);
}
// A short-lived note in the edge cache: pours per hashed address (ten minutes), and glasses already poured.
async function count(request, name, max, age) {
  const d = hex(await crypto.subtle.digest('SHA-256', enc.encode(name))).slice(0, 24), key = new URL('/rl/' + d, request.url).href;
  const hit = await caches.default.match(key), n = hit ? Number(await hit.text()) : 0;
  if (n < max) await caches.default.put(key, new Response(String(n + 1), { headers: { 'cache-control': 'max-age=' + age } }));
  return n >= max;
}
async function read(db, now) {
  if (memo.body && now - memo.t < 5000) return memo.body;
  const [a, c, f] = await db.batch([
    db.prepare('SELECT ml,spilled,glasses,walked FROM total WHERE k=1'),
    db.prepare('SELECT c,ml,spilled,glasses FROM land ORDER BY ml DESC LIMIT 12'),
    db.prepare('SELECT c,ml,t,foot FROM feed ORDER BY t DESC LIMIT 12'),
  ]);
  memo = { t: now, body: { cap: CAP, full: FULL, all: a.results[0], lands: c.results, feed: f.results } };
  return memo.body;
}
export async function onRequest({ request, env }) {
  const db = env.DB, now = Date.now();
  if (request.method === 'GET') return json({ now, ...await read(db, now) });
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return json({ error: 'origin' }, 403);
  const b = await request.json().catch(() => null) || {};
  if (b.do === 'fill') { const id = crypto.randomUUID().slice(0, 13); return json({ t: now, id, s: await sign(env, now + id) }); }
  if (b.do !== 'pour' || !Number.isInteger(b.ml) || b.ml < 1 || b.ml > FULL || !Number.isInteger(b.t) || typeof b.id !== 'string' || typeof b.s !== 'string') return json({ error: 'bad' }, 400);
  if (b.s !== await sign(env, b.t + b.id)) return json({ error: 'sign' }, 403);
  if (now - b.t < 6000) return json({ error: 'fast' }, 409); // nobody walks 20 steps quicker than this
  if (now - b.t > 864e5) return json({ error: 'old' }, 410);
  if (await count(request, 'g' + b.id, 1, 86400)) return json({ error: 'twice' }, 409);
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  if (await count(request, ip + Math.floor(now / 6e5), LIMIT, 600)) return json({ error: 'busy' }, 429);
  const cc = String(request.cf?.country || request.headers.get('cf-ipcountry') || 'XX'), c = /^[A-Z]{2}$/.test(cc) ? cc : 'XX', foot = b.foot ? 1 : 0, sp = FULL - b.ml;
  const r = await db.batch([
    db.prepare('UPDATE total SET ml=ml+?1,spilled=spilled+?2,glasses=glasses+1,walked=walked+?3 WHERE k=1 RETURNING ml,glasses').bind(b.ml, sp, foot),
    db.prepare('INSERT INTO land (c,ml,spilled,glasses) VALUES (?1,?2,?3,1) ON CONFLICT(c) DO UPDATE SET ml=ml+?2,spilled=spilled+?3,glasses=glasses+1').bind(c, b.ml, sp),
    db.prepare('INSERT OR REPLACE INTO feed (slot,c,ml,t,foot) VALUES ((SELECT glasses%?5 FROM total WHERE k=1),?1,?2,?3,?4)').bind(c, b.ml, now, foot, FEED),
  ]);
  memo.t = 0;
  return json({ now, me: { c, ml: b.ml, no: r[0].results[0].glasses }, ...await read(db, now) });
}

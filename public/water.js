// The water in the glass. Units: cm, ml, seconds. The glass stands along +y; n is the water surface's up direction.
export const G = { r0: 2.85, r1: 3.35, h: 8.58, base: 1.1, wall: .24, full: 250 };
const N = 2400, P = new Float32Array(N * 3), D = new Float32Array(N);
export const CAP = Math.PI * G.h / 3 * (G.r0 ** 2 + G.r0 * G.r1 + G.r1 ** 2);
{ // evenly spread points through the inside of the glass: sorting them along n gives the level for any tilt
  const cum = [0]; for (let i = 1; i <= 200; i++) { const r = G.r0 + (G.r1 - G.r0) * (i - .5) / 200; cum.push(cum[i - 1] + r * r); }
  let k = 1;
  for (let i = 0; i < N; i++) {
    const q = (i + .5) / N * cum[200]; while (cum[k] < q) k++;
    const f = (k - 1 + (q - cum[k - 1]) / (cum[k] - cum[k - 1])) / 200, r = (G.r0 + (G.r1 - G.r0) * f) * Math.sqrt((i * .754877666 + .5) % 1), a = 2 * Math.PI * ((i * .569840291) % 1);
    P.set([r * Math.cos(a), f * G.h, r * Math.sin(a)], i * 3);
  }
}
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export function water() {
  const s = { ml: 0, n: [0, 1, 0], v: [0, 0, 0], d: 0, out: 0, speed: 0, dir: [0, 0] };
  const W = 21, Z = .08; // a glass this wide sloshes about 3.4 times a second, and settles in about half a second
  s.step = (up, dt) => {
    const k = Math.max(1, Math.ceil(dt / .005)), h = dt / k;
    for (let j = 0; j < k; j++) {
      for (let i = 0; i < 3; i++) { s.v[i] += (W * W * (up[i] - s.n[i]) - 2 * Z * W * s.v[i]) * h; s.n[i] += s.v[i] * h; }
      s.n = norm(s.n);
    }
    const [x, y, z] = s.n; s.speed = Math.hypot(...s.v);
    for (let i = 0; i < N; i++) D[i] = x * P[i * 3] + y * P[i * 3 + 1] + z * P[i * 3 + 2];
    D.sort();
    const side = Math.hypot(x, z), brim = y * G.h - G.r1 * side, q = Math.min(N - 1, s.ml / CAP * N), a = Math.floor(q);
    s.d = D[a] + (D[Math.min(N - 1, a + 1)] - D[a]) * (q - a); s.out = 0;
    if (s.ml <= 0) { s.ml = 0; s.d = D[0] - .01; return s; }
    if (s.d > brim) { // over the edge: what is above the lowest point of the rim runs out
      let lo = 0, hi = N; while (lo < hi) { const m = lo + hi >> 1; if (D[m] < brim) lo = m + 1; else hi = m; }
      const excess = s.ml - lo / N * CAP; s.out = Math.min(excess, excess * 8 * dt + .05); s.ml = Math.max(0, s.ml - s.out); s.d = brim;
      s.dir = side ? [-x / side, -z / side] : [0, 0];
      if (s.ml < 2.5) { s.out += s.ml; s.ml = 0; }
    }
    return s;
  };
  return s;
}
// Counts footsteps from the strength of the phone's acceleration. Gravity's own 9.8 is averaged away.
export function steps(onStep) {
  let slow = 9.8, fast = 9.8, armed = true, last = -1e9;
  return (mag, t, dt) => {
    slow += (mag - slow) * Math.min(1, dt / .9); fast += (mag - fast) * Math.min(1, dt / .05);
    const a = fast - slow;
    if (armed && a > .55 && t - last > .3) { armed = false; if (t - last < 2.5 || last < 0) { last = t; onStep(); } else last = t; }
    else if (!armed && a < .05) armed = true;
  };
}
// Smallest rotation that carries direction a onto straight up, as a function on vectors.
export function level(a) {
  const [x, y, z] = norm(a); if (y < -.999) return v => [v[0], -v[1], -v[2]];
  const ax = -z, az = x, k = 1 / (1 + y); // axis = a × up
  return v => { const c = ax * v[0] + az * v[2], cx = -az * v[1], cy = az * v[0] - ax * v[2], cz = ax * v[1]; return [v[0] * y + cx + ax * c * k, v[1] * y + cy, v[2] * y + cz + az * c * k]; };
}
export { norm };

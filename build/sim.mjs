// How much does a walker spill? Runs the real physics against made-up walks.
import { water, steps, level, norm, G, CAP } from '../public/water.js';
console.log('glass holds', CAP.toFixed(0), 'ml to the brim');
const f = level([.2, .7, .6]); console.log('level ok', f(norm([.2, .7, .6])).map(x => x.toFixed(3)).join());
function walk(care, seed = 1, n = 20) {
  const w = water(); w.ml = G.full; let c = 0, t = 0; const st = steps(() => c++); const dt = 1 / 60, hz = 1.8;
  while (c < n && t < 40) {
    t += dt; const p = 2 * Math.PI * hz * t, tilt = care * .05 * (Math.sin(t * 2.1 + seed) + Math.sin(t * 3.7 + seed * 2)), tz = care * .05 * Math.sin(t * 2.9 + seed * 3);
    const a = [care * .5 * Math.sin(p / 2 + seed) + 9.8 * Math.sin(tilt), 9.8 + 1.6 * Math.sin(p) + .5 * Math.sin(2 * p), care * .8 * Math.sin(p + 1) + 9.8 * Math.sin(tz)];
    st(Math.hypot(...a), t, dt); w.step(norm(a), dt);
  }
  return [c, t.toFixed(1) + 's', Math.round(w.ml) + 'ml'];
}
for (const care of [0, .5, 1, 1.5, 2.5]) console.log('care', care, [1, 2, 3].map(s => walk(care, s).join(' ')).join(' | '));
const still = water(); still.ml = 250; let n = 0; const st = steps(() => n++); for (let i = 0; i < 1200; i++) { const a = [.05 * Math.sin(i), 9.8 + .15 * Math.sin(i / 3), .05]; st(Math.hypot(...a), i / 60, 1 / 60); still.step(norm(a), 1 / 60); } console.log('standing still', n, 'steps', still.ml.toFixed(1), 'ml');
const po = water(); po.ml = 200; let i = 0; for (; i < 600 && po.ml > 0; i++) { const a = Math.min(2, i / 60 * 1.6); po.step([Math.sin(a), Math.cos(a), 0], 1 / 60); } console.log('poured out in', (i / 60).toFixed(1), 's');
const t0 = performance.now(); for (let k = 0; k < 1000; k++) still.step([.1 * Math.sin(k), 1, 0], 1 / 60); console.log('ms per frame', ((performance.now() - t0) / 1000).toFixed(3));

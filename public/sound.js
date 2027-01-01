// Water made from its own physics: each bubble rings once, and small bubbles ring higher.
export function sound() {
  let c, out, noise, hiss; const s = {};
  s.on = () => { try { c ||= new (window.AudioContext || window.webkitAudioContext)(); c.resume(); if (out) { out.gain.setTargetAtTime(.5, c.currentTime, .05); return; }
    out = c.createGain(); out.gain.value = .5; out.connect(c.destination); const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .86 + (Math.random() * 2 - 1) * .14; d[i] = l * 2; }
    noise = c.createBufferSource(); noise.buffer = b; noise.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = .8; hiss = c.createGain(); hiss.gain.value = 0; noise.connect(f).connect(hiss).connect(out); noise.start(); } catch { c = null; } };
  s.off = () => { if (out) { hiss.gain.setTargetAtTime(0, c.currentTime, .1); out.gain.setTargetAtTime(0, c.currentTime + .9, .2); } };
  const blip = (t, f, v) => { const o = c.createOscillator(), g = c.createGain(), d = .03 + 14 / f; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.35, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .01); };
  s.pour = (len, rising) => { if (!out) return; const t = c.currentTime; for (let x = 0; x < len; x += .008 + Math.random() * .014) blip(t + x, (rising ? 420 + 700 * x / len : 380) * (1 + Math.random() * 1.8), .04 + Math.random() * .09); hiss.gain.setTargetAtTime(.5, t, .05); hiss.gain.setTargetAtTime(0, t + len, .08); };
  let wait = 0; s.slosh = v => { if (!out) return; hiss.gain.setTargetAtTime(v * v * .5, c.currentTime, .04); if (v > .25 && Math.random() < v * .16) blip(c.currentTime, 350 + Math.random() * 700, .05 * v); };
  s.drip = ml => { if (!out || c.currentTime < wait) return; wait = c.currentTime + .035; blip(c.currentTime + Math.random() * .03, 700 + Math.random() * 1500, Math.min(.16, .05 + ml * .03)); };
  return s;
}

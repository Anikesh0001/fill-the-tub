# Fill the Tub

[fillthetub.pages.dev](https://fillthetub.pages.dev): the whole world fills one bathtub, one glass at a time. Your phone becomes a full glass of water. Get up, walk 20 real steps, don't spill, tip the phone to pour it in.

- `public/water.js`: the water. A spring that sloshes 3.3 times a second, 2,400 points inside the glass that give the level (and what runs over the rim) at any tilt, and a step counter. `node build/sim.mjs` runs it without a browser.
- `public/glass.js`: one WebGL shader that follows light through air, glass and water. No 3D library.
- `functions/api/tub.js`: one shared total on Cloudflare D1. Stores the amount, time and country of a pour, nothing else. Needs a `KEY` secret, used to sign each glass so it can't be poured twice or too soon.
- `render/tub.py`: the bathroom, built and rendered in Blender at 22 water levels (`render/all.sh`, then `build/pack.py`). Levels are by volume: the tub really holds 267.9 litres.
- `node build/test.mjs <url> [chromium|webkit] [live]`: every path. `live` skips the checks that pour.

Scans and room light: [Poly Haven](https://polyhaven.com), CC0. Fonts: Young Serif, Hanken Grotesk, Stardos Stencil (SIL OFL). Code: MIT.

// node build/look.mjs <url> <care> : walks with a made-up phone and saves pictures of each moment
import { createRequire } from 'module'; import fs from 'fs';
const { chromium } = createRequire('/Users/anikesh/doeverything/daily-launch/08-eight-doors/package.json')('playwright');
const [url = 'http://localhost:8812', care = '1.5'] = process.argv.slice(2), root = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1248/', exe = root + fs.readdirSync(root).find(d => d.startsWith('chrome-mac')) + '/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const b = await chromium.launch({ executablePath: exe, args: ['--headless=new'] }), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage();
p.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 400))); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto(url); await p.waitForTimeout(1200); await p.screenshot({ path: 'media/a-home.png' });
await p.evaluate(care => { const s = performance.now(); window.__care = care; window.__pour = 0; setInterval(() => { const t = (performance.now() - s) / 1e3, k = window.__tub.mode === 'walk' ? window.__care : 0, q = 2 * Math.PI * 1.8 * t; let l = k * .05 * (Math.sin(t * 2.1) + Math.sin(t * 3.7)), z = .7; if (window.__pour) l = Math.min(2, (window.__pour += .03)); const g = 9.8, a = { x: Math.sin(l) * g + k * .5 * Math.sin(q / 2), y: Math.cos(l) * Math.cos(z) * g + (k ? 1.6 * Math.sin(q) * Math.cos(z) : 0), z: Math.cos(l) * Math.sin(z) * g + (k ? 1.6 * Math.sin(q) * Math.sin(z) : 0) }; dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: a, interval: 16 })); }, 16); }, +care);
await p.click('#fill'); await p.waitForTimeout(900); await p.screenshot({ path: 'media/b-fill.png' });
await p.waitForFunction(() => window.__tub.mode === 'walk', null, { timeout: 15000 }); const t = Date.now();
for (const i of [6, 13]) { await p.waitForFunction(i => window.__tub.n >= i || window.__tub.mode !== 'walk', i, { timeout: 30000 }); await p.screenshot({ path: `media/c-walk${i}.png` }); }
await p.waitForFunction(() => window.__tub.mode === 'there', null, { timeout: 30000 }); console.log('walked in', ((Date.now() - t) / 1e3).toFixed(1), 's, left', await p.evaluate(() => Math.round(window.__tub.w.ml))); await p.screenshot({ path: 'media/d-there.png' });
await p.evaluate(() => window.__pour = .01); await p.waitForTimeout(450); await p.screenshot({ path: 'media/e-tip.png' });
await p.waitForFunction(() => document.body.dataset.at === 'done', null, { timeout: 8000 }); await p.waitForTimeout(1200); await p.screenshot({ path: 'media/f-done.png' }); console.log(await p.textContent('.card'));
await p.screenshot({ path: 'media/g-full.png', fullPage: true }); await b.close();

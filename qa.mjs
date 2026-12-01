// Browser QA: draws shapes with a simulated pointer. Serve dist/ on :8768. Run: node qa.mjs
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require(process.env.PW || 'playwright');
const URL = process.env.URL || 'http://localhost:8768/'; mkdirSync('qa-shots', { recursive: true });
const errors = []; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const b = await chromium.launch();

// India from the real outline, fitted to the board; keep(lonProjected) filters points; wobble in px
const outline = (p, w, h, every, wobble, maxX) => p.evaluate(([w, h, every, wobble, maxX]) => {
  const [x0, y0, x1, y1] = bbox(REF), s = Math.min(w, h) * 0.8 / Math.max(x1 - x0, y1 - y0);
  return REF.filter((q, k) => k % every === 0 && q[0] < maxX).map(([x, y]) => [(x - x0) * s + w * 0.1 + (Math.random() - .5) * wobble, (y - y0) * s + h * 0.1 + (Math.random() - .5) * wobble]);
}, [w, h, every, wobble, maxX]);

async function stroke(p, _box, P) {
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(100);
  const box = await (await p.$('#cv')).boundingBox();
  await p.mouse.move(box.x + P[0][0], box.y + P[0][1]); await p.mouse.down();
  for (const q of P) await p.mouse.move(box.x + q[0], box.y + q[1], { steps: 2 });
  await p.mouse.up(); await p.waitForTimeout(900);
}

async function run(opts, tag) {
  const ctx = await b.newContext(opts); const p = await ctx.newPage();
  p.on('console', m => m.type() === 'error' && errors.push(tag + ': ' + m.text())); p.on('pageerror', e => errors.push(tag + ': ' + e.message));
  p.on('request', r => { if (r.url().includes('abacus')) errors.push(tag + ': bot hit the counter ' + r.url()); });
  await p.goto(URL + '?vs=58.2'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  ok((await p.textContent('#challenge')).includes('58.2'), tag + ': challenge banner');
  ok(await p.isHidden('#count'), tag + ': counter hidden at start / for bots');
  ok(await p.evaluate(() => { showCount(0); const h = document.querySelector('#count').hidden; showCount(3); const h3 = !document.querySelector('#count').hidden; showCount(8214); const t = document.querySelector('#count').textContent; showCount(0); return h && h3 && t.includes('8,214'); }), tag + ': counter shows from 1, formats 8,214');
  await p.screenshot({ path: `qa-shots/${tag}-1-start.png` });
  const box = await (await p.$('#cv')).boundingBox();
  await stroke(p, box, await outline(p, box.width, box.height, 6, 8, 1e9));
  const s1 = parseFloat(await p.textContent('#live'));
  ok(await p.isVisible('#result') && s1 > 70, `${tag}: hand-ish India scores high (${s1}%)`);
  await p.screenshot({ path: `qa-shots/${tag}-2-india.png`, fullPage: true });
  const fit = await p.evaluate(() => { const r = e => document.querySelector(e).getBoundingClientRect(); return { scroll: document.documentElement.scrollHeight - innerHeight, h1: r('h1').top, row: r('.row').bottom, vh: innerHeight, board: r('#cv').height, right: Math.max(r('#img').right, r('#jokes').right, r('#cv').right), vw: innerWidth }; });
  ok(fit.scroll <= 1 && fit.h1 >= 0 && fit.row <= fit.vh && fit.board > 200 && fit.right <= fit.vw, `${tag}: one screen, nothing cut (${JSON.stringify(fit)})`);
  await p.click('#again'); await p.waitForTimeout(200);
  const c = Array.from({ length: 50 }, (_, k) => [box.width / 2 + box.width * .35 * Math.cos(k / 50 * 6.283), box.height / 2 + box.height * .35 * Math.sin(k / 50 * 6.283)]);
  await stroke(p, box, c);
  const s2 = parseFloat(await p.textContent('#live'));
  ok(s2 < 45 && s2 < s1, `${tag}: circle scores low (${s2}%)`);
  ok((await p.$$('#jokes li')).length >= 1, `${tag}: jokes shown`);
  await p.screenshot({ path: `qa-shots/${tag}-3-circle.png`, fullPage: true });
  await stroke(p, box, Array.from({ length: 20 }, (_, k) => [20 + k * 10, 40 + k * 10]));
  ok((await p.textContent('#live')).includes('line'), `${tag}: line rejected`);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: no horizontal overflow`);
  ok((await p.textContent('#best')).includes(String(s1)), `${tag}: best score kept`);
  await p.reload(); await p.waitForTimeout(300);
  ok((await p.textContent('#best')).includes(String(s1)), `${tag}: best survives refresh`);
  await ctx.close();
}
await run({ ...devices['Pixel 7'] }, 'mobile');
await run({ viewport: { width: 1280, height: 900 } }, 'desktop');
await run({ ...devices['iPhone SE'] }, 'iphone-se');
await run({ viewport: { width: 1280, height: 680 } }, 'laptop-short');

// a drawing without the Northeast, then the share card
{
  const ctx = await b.newContext({ ...devices['iPhone 13'] }); const p = await ctx.newPage(); p.on('pageerror', e => errors.push('card: ' + e.message));
  await p.goto(URL); await p.waitForTimeout(300); const box = await (await p.$('#cv')).boundingBox();
  await stroke(p, box, await outline(p, box.width, box.height, 10, 0, 88 * Math.cos(22 * Math.PI / 180)));
  console.log('no-Northeast drawing:', await p.textContent('#live'), '|', await p.textContent('#jokes'));
  const png = await p.evaluate(async () => (await card()).toDataURL());
  writeFileSync('qa-shots/4-card.png', Buffer.from(png.split(',')[1], 'base64'));
  ok(png.length > 20000, 'share card renders'); await ctx.close();
}
{ const ctx = await b.newContext({ viewport: { width: 1200, height: 630 } }); const p = await ctx.newPage(); await p.goto(URL); await p.waitForTimeout(600); await p.screenshot({ path: 'og.png' }); await ctx.close(); }
await b.close();
ok(errors.length === 0, 'no console errors' + (errors.length ? ': ' + errors.join(' | ') : ''));

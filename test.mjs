// Run: node test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const src = readFileSync(new URL('./game.html', import.meta.url), 'utf8').match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
const G = {}; vm.runInNewContext(src + '\nObject.assign(G,{scoreOf,titleFor,jokesFor,INDIA,REF,proj,fitToRef});', { G, Math });
const { scoreOf, titleFor, jokesFor, INDIA, REF } = G;
// sanity on data: official-view extents
const lat = INDIA.main.map(p => p[1]), lon = INDIA.main.map(p => p[0]);
assert.ok(Math.max(...lat) > 36.9 && Math.min(...lat) < 8.2 && Math.min(...lon) < 68.3 && Math.max(...lon) > 97.2, 'outline extents');
// draw India in "screen" pixels (any size/position) — must score ~100
const toScreen = (P, s, dx, dy) => P.map(([x, y]) => [x * s + dx, y * s + dy]);
const exact = scoreOf(toScreen(REF, 9, -500, 600), 120);
const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(7);
const rough = scoreOf(toScreen(REF.filter((_, k) => k % 20 === 0).map(([x, y]) => [x + (rnd() - .5) * 2.5, y + (rnd() - .5) * 2.5]), 9, 0, 0), 120);
const circle = scoreOf(Array.from({ length: 80 }, (_, k) => [200 + 150 * Math.cos(k / 80 * 6.283), 200 + 150 * Math.sin(k / 80 * 6.283)]), 120);
const line = scoreOf(Array.from({ length: 40 }, (_, k) => [k * 5, k * 5]), 120);
const tiny = scoreOf([[1, 1], [2, 2]], 120);
console.log('exact', exact.score, '| rough', rough.score, '| circle', circle.score, '| line', line, '| tiny', tiny);
assert.ok(exact.score >= 97, 'exact India ~100');
assert.ok(rough.score > circle.score + 15, 'real-ish drawing beats a circle clearly');
assert.ok(circle.score < 45, 'lazy circle stays low');
assert.equal(line, null); assert.equal(tiny, null);
// works drawn clockwise or anticlockwise
assert.ok(Math.abs(scoreOf(toScreen([...REF].reverse(), 9, 0, 0), 120).score - exact.score) < 1, 'direction does not matter');
assert.equal(JSON.stringify(jokesFor(exact.fit.A)), JSON.stringify(['Every region accounted for. The Delimitation Commission is shaking.']));
console.log('circle jokes:', jokesFor(circle.fit.A));
assert.ok(jokesFor(circle.fit.A).length >= 1);
assert.equal(titleFor(0), 'Abstract Artist of the Republic'); assert.equal(titleFor(99), 'Did You Trace This? 👀');
console.log('all tests passed');

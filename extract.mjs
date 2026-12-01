import { readFileSync, writeFileSync } from 'node:fs';
const gj = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const f = gj.features.find(x => x.properties.ADM0_A3 === 'IND' || x.properties.ISO_A3 === 'IND');
console.log('found', f.properties.NAME, f.properties.ADMIN, f.geometry.type);
const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
const area = r => { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(a / 2); };
const rings = polys.map(p => p[0]).sort((a, b) => area(b) - area(a));
const main = rings[0];
const lons = main.map(p => p[0]), lats = main.map(p => p[1]);
console.log('rings', rings.length, 'main pts', main.length, 'lon', Math.min(...lons).toFixed(2), Math.max(...lons).toFixed(2), 'lat', Math.min(...lats).toFixed(2), Math.max(...lats).toFixed(2));
// Douglas-Peucker
function dp(pts, eps) { if (pts.length < 3) return pts; let dmax = 0, idx = 0; const [a, b] = [pts[0], pts.at(-1)];
  for (let i = 1; i < pts.length - 1; i++) { const p = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-9; const d = Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / L; if (d > dmax) { dmax = d; idx = i; } }
  if (dmax > eps) return dp(pts.slice(0, idx + 1), eps).slice(0, -1).concat(dp(pts.slice(idx), eps)); return [a, b]; }
const ring = (r, e) => { const h = r.length >> 1; return dp(r.slice(0, h + 1), e).slice(0, -1).concat(dp(r.slice(h), e)); };
const r2 = a => a.map(p => [+p[0].toFixed(2), +p[1].toFixed(2)]);
const mainS = r2(ring(main, 0.06));
const islands = rings.slice(1).filter(r => area(r) > 0.004).map(r => r2(ring(r, 0.04))).filter(r => r.length >= 4);
console.log('simplified main', mainS.length, 'islands kept', islands.length, islands.map(r => r[0]).join(' '));
writeFileSync('india.json', JSON.stringify({ main: mainS, islands }));

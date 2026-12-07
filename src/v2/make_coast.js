const topo = require('world-atlas/land-10m.json'), tc = require('topojson-client');
const land = tc.feature(topo, topo.objects.land);
const B = [96.0, 4.5, 106.5, 21.0];
function dp(pts, eps) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let mx = 0, k = -1;
    const [x1, y1] = pts[a], [x2, y2] = pts[b], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L; if (d > mx) { mx = d; k = i; } }
    if (mx > eps) { keep[k] = 1; st.push([a, k], [k, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const rings = [];
const geoms = land.features ? land.features.map(f => f.geometry) : [land.geometry];
for (const g of geoms) for (const poly of (g.type === "Polygon" ? [g.coordinates] : g.coordinates)) for (const ring of poly) {
  if (!ring.some(([x, y]) => x >= B[0] && x <= B[2] && y >= B[1] && y <= B[3])) continue;
  // clip-ish: keep only points inside an expanded bbox, split runs
  let run = [];
  const flush = () => { if (run.length > 1) rings.push(run); run = []; };
  for (const p of ring) { if (p[0] >= B[0]-1 && p[0] <= B[2]+1 && p[1] >= B[1]-1 && p[1] <= B[3]+1) run.push(p); else flush(); }
  flush();
}
const eps = +process.argv[2] || 0.004;
let out = [], n = 0;
for (const r of rings) {
  const s = dp(r, eps); if (s.length < 3) continue;
  let px = 0, py = 0;
  out.push(s.map(([x, y]) => { const X = Math.round(x * 1000), Y = Math.round(y * 1000), d = (X - px) + ',' + (Y - py); px = X; py = Y; return d; }).join(' '));
  n += s.length;
}
const str = out.join('|');
require('fs').writeFileSync('coast.txt', str);
console.log('rings', out.length, 'pts', n, 'bytes', str.length);

/* 웰컴드론 시뮬레이션 센터 — 부딪히는 것들의 자리
   화면에 그려지는 구조물 삼각형을 그대로 읽어 0.5m 칸마다 "아래~위" 구간을 여러 개 적어 둠. 그래서 배관·철골·난간 같은 얇은 것도 막히고, 크레인이나 배관 다리 밑으로는 지나갈 수 있음 */
export class Solid {
  constructor(x0, z0, w, h, c = .5) { this.x0 = x0; this.z0 = z0; this.c = c; this.nx = Math.ceil(w / c); this.nz = Math.ceil(h / c); this.first = new Int32Array(this.nx * this.nz).fill(-1); this.cap = 1 << 18; this.n = 0; this.lo = new Float32Array(this.cap); this.hi = new Float32Array(this.cap); this.nx_ = new Int32Array(this.cap); }
  id(x, z) { const i = Math.floor((x - this.x0) / this.c), j = Math.floor((z - this.z0) / this.c); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }
  // 점 하나(또는 위아래로 긴 토막)를 칸에 넣음. 가까운 구간과는 이어 붙임
  put(k, a, b, gap = .55) { let q = this.first[k], p = -1; const { lo, hi } = this; while (q >= 0) { if (a <= hi[q] + gap && b >= lo[q] - gap) { if (a < lo[q]) lo[q] = a; if (b > hi[q]) hi[q] = b; return; } p = q; q = this.nx_[q]; }
    if (this.n === this.cap) { this.cap *= 2; for (const f of ['lo', 'hi', 'nx_']) { const o = this[f], m = new o.constructor(this.cap); m.set(o); this[f] = m; } } const i = this.n++; this.lo[i] = a; this.hi[i] = b; this.nx_[i] = -1; if (p < 0) this.first[k] = i; else this.nx_[p] = i; }
  tri(ax, ay, az, bx, by, bz, cx, cy, cz) { const X1 = this.x0 + this.nx * this.c, Z1 = this.z0 + this.nz * this.c; if (Math.max(ax, bx, cx) < this.x0 || Math.min(ax, bx, cx) > X1 || Math.max(az, bz, cz) < this.z0 || Math.min(az, bz, cz) > Z1) return;
    const l = (x, y, z) => x * x + y * y + z * z, d1 = l(bx - ax, by - ay, bz - az), d2 = l(cx - bx, cy - by, cz - bz), d3 = l(ax - cx, ay - cy, az - cz); if (d2 > d1 && d2 >= d3) return this.tri_(bx, by, bz, cx, cy, cz, ax, ay, az, d2); if (d3 > d1) return this.tri_(cx, cy, cz, ax, ay, az, bx, by, bz, d3); this.tri_(ax, ay, az, bx, by, bz, cx, cy, cz, d1); }
  // 가장 긴 변과 나란한 줄로 촘촘히 훑음
  tri_(ax, ay, az, bx, by, bz, cx, cy, cz, L2) { const L = Math.sqrt(L2) || 1e-6, ux = (bx - ax) / L, uy = (by - ay) / L, uz = (bz - az) / L, t = (cx - ax) * ux + (cy - ay) * uy + (cz - az) * uz, H = Math.sqrt(Math.max(0, (cx - ax) ** 2 + (cy - ay) ** 2 + (cz - az) ** 2 - t * t)), s = .24, m = Math.ceil(H / s);
    for (let i = 0; i <= m; i++) { const v = m ? i / m : 0, x = ax + (cx - ax) * v, y = ay + (cy - ay) * v, z = az + (cz - az) * v, X = bx + (cx - bx) * v, Y = by + (cy - by) * v, Z = bz + (cz - bz) * v, n = Math.max(1, Math.ceil(L * (1 - v) / s)); let a = 0, b = 1;
      for (const [p, q, lo, hi] of [[x, X, this.x0, this.x0 + this.nx * this.c], [z, Z, this.z0, this.z0 + this.nz * this.c]]) { const d = q - p; if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) b = -1; } else { const e = (lo - p) / d, f = (hi - p) / d; a = Math.max(a, Math.min(e, f)); b = Math.min(b, Math.max(e, f)); } }      // 구역 밖은 건너뜀
      for (let j = Math.floor(a * n); j <= Math.ceil(b * n); j++) { const w = j / n, k = this.id(x + (X - x) * w, z + (Z - z) * w); if (k >= 0) { const q = y + (Y - y) * w; this.put(k, q - .06, q + .06); } } } }
  async mesh(g, skip) { const P = g.attributes.position.array, S = g.attributes.position.itemSize, I = g.index?.array, n = I ? I.length : P.length / S; let t = performance.now(); for (let i = 0; i < n; i += 3) { const a = (I ? I[i] : i) * S, b = (I ? I[i + 1] : i + 1) * S, c = (I ? I[i + 2] : i + 2) * S; this.tri(P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2]); if ((i & 1023) === 0 && performance.now() - t > 14) { await new Promise(r => setTimeout(r)); t = performance.now(); } } }
  cone(x, z, y, R, f) { for (let u = x - R; u <= x + R; u += this.c) for (let v = z - R; v <= z + R; v += this.c) { const d = Math.hypot(u - x, v - z) / R, k = this.id(u, v); if (d < 1 && k >= 0) this.put(k, y, f(d)); } }
  top(x, z) { const k = this.id(x, z); let h = -99; if (k >= 0) for (let q = this.first[k]; q >= 0; q = this.nx_[q]) h = Math.max(h, this.hi[q]); return h < -90 ? 0 : h; }
  // y 바로 아래의 바닥
  floor(x, z, y) { const k = this.id(x, z); let h = 0; if (k >= 0) for (let q = this.first[k]; q >= 0; q = this.nx_[q]) if (this.hi[q] <= y && this.hi[q] > h) h = this.hi[q]; return h; }
  // 높이 a~b 사이에 걸리는 것이 있는지
  hit(x, z, a, b) { const k = this.id(x, z); if (k >= 0) for (let q = this.first[k]; q >= 0; q = this.nx_[q]) if (this.hi[q] > a && this.lo[q] < b) return true; return false; }
  ceil(x, z, y) { const k = this.id(x, z); let h = 1e9; if (k >= 0) for (let q = this.first[k]; q >= 0; q = this.nx_[q]) if (this.lo[q] >= y) h = Math.min(h, this.lo[q]); return h; }
}
// 땅 높이 식만 있는 맵(논, 지형 측량, 태양광)
export const plain = f => ({ top:f, floor:f, hit:(x, z, a) => f(x, z) > a, ceil:() => 1e9 });

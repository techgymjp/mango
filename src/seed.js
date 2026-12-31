// 種のまわり。切り残した実の厚みのまま種に付け、なぞった所からかじり取る。
import { seedX, clamp, smooth } from './shape.js';
const R = 30, Q = 52, S = 11;
export class Core {
  constructor(right, left, th, tw, V) {
    const n = (R + 1) * (Q + 1); this.V = V; this.b = new Float32Array(n * 3); this.n = new Float32Array(n * 3); this.t = new Float32Array(n); this.v = new Float32Array(n * S); const ix = [];
    for (let i = 0; i <= R; i++) for (let j = 0; j <= Q; j++) {
      const o = i * (Q + 1) + j, c = Math.cos(i / R * Math.PI), a = j / Q * 2 * Math.PI, r = Math.sqrt(Math.max(0, 1 - Math.abs(c) ** 2.4)), y = c * V.seedH, ca = Math.cos(a), sa = Math.sin(a), s = y / 1.25, k = s < 0 ? V.low * s * s : -V.top * s * s;
      this.b.set([ca * r * th, y, sa * r * V.seedW + k], o * 3); const N = [ca * r / th * .3, c * .8, sa * r / V.seedW], l = Math.hypot(...N) || 1; this.n.set(N.map(x => x / l), o * 3);
      const gap = ca > 0 ? right(y) - seedX(y, tw, 1, th, 0) : -left(y) - seedX(y, tw, -1, th, 0), w = .5 + .28 * Math.sin(a * 3 + y * 5) + .22 * Math.sin(a * 7 - y * 9);
      this.t[o] = clamp(gap, .02, .22) * Math.abs(ca) * .9 + (.05 + .09 * w) * Math.min(1, Math.abs(sa) + .35);
      if (i < R && j < Q) { const d = o + Q + 1; ix.push(o, d, o + 1, o + 1, d, d + 1); }
    }
    for (let i = 0; i <= R; i++) this.t[i * (Q + 1) + Q] = this.t[i * (Q + 1)];
    this.ix = new Uint16Array(ix); this.all = this.sum(); this.build();
  }
  sum() { let a = 0; for (const x of this.t) a += x; return a; }
  left() { return this.sum() / this.all; }
  // 上から見た位置（右, 奥）をかじる。裏側も一緒に減る
  bite(x, y, r) { let hit = 0; for (let i = 0; i < this.t.length; i++) { const d = Math.hypot(-this.b[i * 3 + 2] - x, this.b[i * 3 + 1] - y) / r; if (d < 1) { const q = this.t[i] * smooth(.62, 1, d); hit += this.t[i] - q; this.t[i] = q; } } if (hit > .02) this.build(); return hit > .02; }
  clear() { this.t.fill(0); this.build(); }
  build() {
    const { b, n, t, v } = this, W = Q + 1, p = i => [0, 1, 2].map(k => b[i * 3 + k] + n[i * 3 + k] * (t[i] - .012));
    for (let i = 0; i <= R; i++) for (let j = 0; j <= Q; j++) {
      const o = i * W + j, P = p(o), A = p(i * W + (j + 1) % Q), B = p(i * W + (j + Q - 1) % Q), C = p(Math.min(R, i + 1) * W + j), D = p(Math.max(0, i - 1) * W + j), u = A.map((x, k) => x - B[k]), w = C.map((x, k) => x - D[k]);
      let N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...N); N = l < 1e-6 ? [0, Math.cos(i / R * Math.PI), 0] : N.map(x => x / l); if (N[0] * n[o * 3] + N[1] * n[o * 3 + 1] + N[2] * n[o * 3 + 2] < 0) N = N.map(x => -x);
      v.set([...P, ...N, .22, .2, 0, P[2] * 1.4, P[1] * 1.4], o * S);
    }
  }
}

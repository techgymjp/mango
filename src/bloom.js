// 切り身。自分で引いた線で分け、裏返すと線のとおりに開く。
import { C } from './config.js';
import { skinX, sample, clamp, mix, smooth } from './shape.js';
const ROWS = [0, .02, .065, .3, .6, .85, 1], LAST = ROWS.length - 1, S = 11, B = C.bloom;

export function makeLine(pts, d) {
  const a = pts[0], z = pts[pts.length - 1], L = Math.hypot(z[0] - a[0], z[1] - a[1]);
  const tx = (z[0] - a[0]) / L, ty = (z[1] - a[1]) / L;
  // 指の線の曲がりを、ゆるい2次の曲線で写し取る
  let num = 0, den = 1e-6;
  for (const p of pts) {
    const s = clamp(((p[0] - a[0]) * tx + (p[1] - a[1]) * ty) / L, 0, 1), n = -(p[0] - a[0]) * ty + (p[1] - a[1]) * tx, g = s * (1 - s);
    num += n * g; den += g * g;
  }
  return { ax: a[0], ay: a[1], tx, ty, L, q: clamp(num / den, -.5 * L, .5 * L), d };
}
const bend = (l, s) => { s /= l.L; return s < 0 ? l.q * s : s > 1 ? l.q * (1 - s) : l.q * s * (1 - s); };
export const side = (l, x, y) => { const X = x - l.ax, Y = y - l.ay; return -X * l.ty + Y * l.tx - bend(l, X * l.tx + Y * l.ty); };
const along = (l, x, y) => (x - l.ax) * l.tx + (y - l.ay) * l.ty;
export const onLine = (l, s) => { const n = bend(l, s); return [l.ax + l.tx * s - l.ty * n, l.ay + l.ty * s + l.tx * n]; };

function split(poly, l) {
  const f = poly.map(p => side(l, p.x, p.y)), n = poly.length, cross = [];
  for (let i = 0; i < n; i++) if (f[i] > 0 !== f[(i + 1) % n] > 0) cross.push(i);
  if (cross.length !== 2) return [poly];
  const pt = i => { const a = poly[i], b = poly[(i + 1) % n], t = f[i] / (f[i] - f[(i + 1) % n]); return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), d: Math.max(l.d, Math.min(a.d, b.d)) }; };
  const [i, j] = cross, P = pt(i), Q = pt(j), s0 = along(l, P.x, P.y), s1 = along(l, Q.x, Q.y), mid = [];
  const m = Math.max(1, Math.ceil(Math.abs(s1 - s0) / .16));
  for (let k = 1; k < m; k++) { const [x, y] = onLine(l, mix(s0, s1, k / m)); mid.push({ x, y, d: l.d }); }
  const one = poly.slice(i + 1, j + 1), two = [...poly.slice(j + 1), ...poly.slice(0, i + 1)];
  return [[P, ...one, Q, ...mid.slice().reverse()], [Q, ...two, P, ...mid]];
}
// 刃の跡の鋭い角を、熟した果肉らしく少し丸める
function soften(p) {
  const n = p.length, o = [];
  p.forEach((q, i) => {
    const a = p[(i + n - 1) % n], b = p[(i + 1) % n], ax = a.x - q.x, ay = a.y - q.y, bx = b.x - q.x, by = b.y - q.y, la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    if (!q.d || la < .02 || lb < .02 || (ax * bx + ay * by) / (la * lb) < -.8) { if (la > .006) o.push(q); return; }
    const r = Math.min(.034, la * .4, lb * .4), A = { x: q.x + ax / la * r, y: q.y + ay / la * r, d: q.d }, D = { x: q.x + bx / lb * r, y: q.y + by / lb * r, d: q.d };
    o.push(A, { x: (A.x + D.x) * .29 + q.x * .42, y: (A.y + D.y) * .29 + q.y * .42, d: q.d }, D);
  });
  return o.length > 2 ? o : p;
}
const area = p => { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q.x * r.y - r.x * q.y; }); return a / 2; };

export class Cheek {
  constructor(cut, yaw, sd) {
    this.cut = cut; this.yaw = yaw; this.sd = sd; this.lines = []; this.b = 0; this.bv = 0; this.dice = 0; this.stiff = 1;
    let m = 0, w = 0;
    for (let y = -.9; y <= .9; y += .1) { m += Math.abs(sample(cut, y)); w++; }
    this.mean = m / w;
    this.out = []; this.H0 = 0; this.Ru = 0; this.Rv = 0;
    for (let i = 0; i < 80; i++) {
      const a = i / 80 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); let lo = 0, hi = 1.5;
      for (let k = 0; k < 18; k++) { const r = (lo + hi) / 2; this.depth(c * r, s * r) > .012 ? lo = r : hi = r; }
      this.out.push({ x: c * lo, y: s * lo, d: 0 });
      this.Ru = Math.max(this.Ru, Math.abs(c * lo)); this.Rv = Math.max(this.Rv, Math.abs(s * lo));
    }
    for (let y = -.8; y < .8; y += .1) this.H0 = Math.max(this.H0, this.depth(0, y));
    this.dome = B.dome * clamp(this.Ru / .92, .6, 1);   // 細い実は、ふくらみも低い
    this.build();
  }
  face(v) { return clamp(this.mean - Math.abs(sample(this.cut, v)), -.3, .3); }  // 切り口の波（上が正）
  depth(u, v) { const x = skinX(v, this.sd * u, this.yaw, this.sd); return x === x ? Math.max(0, this.sd * x - Math.abs(sample(this.cut, v))) : 0; }
  inside(u, v) { return this.depth(u, v) > .012; }
  meanDepth() { return this.lines.length ? this.lines.reduce((a, l) => a + l.d, 0) / this.lines.length : 0; }
  build() {
    let polys = [this.out];
    for (const l of this.lines) polys = polys.flatMap(p => split(p, l));
    polys = polys.filter(p => Math.abs(area(p)) > .0004);
    const v = [], ix = [], ex = [], cells = [];
    // ex: 元の u,v,z と n(3), 剛さ k, 角の番号
    polys.forEach((p, ci) => {
      if (area(p) < 0) p.reverse();
      p = soften(p);
      const A = area(p), n = p.length; let cx = 0, cy = 0, D = 0;
      p.forEach((q, i) => { const r = p[(i + 1) % n], k = q.x * r.y - r.x * q.y; cx += (q.x + r.x) * k; cy += (q.y + r.y) * k; D = Math.max(D, q.d); });
      cx /= 6 * A; cy /= 6 * A;
      const seed = Math.abs(Math.sin(cx * 91.7 + cy * 57.3 + 1.3)), r = Math.hypot(cx / this.Ru, cy / this.Rv);
      cells.push({ cx, cy, D, r, A, seed, h: this.depth(cx, cy), b: 0, v: 0, tx: 0, ty: 0, vx: 0, vy: 0, i0: ex.length / 8, p });
      const put = (x, y, h, d, nx, ny, nz, e) => {
        const dp = this.depth(x, y), z = this.face(y) - dp * h, dd = d || D;
        const k = dd ? 1 - smooth(dd * .72, dd + .02, h) : 0;
        ex.push(x, y, z, nx, ny, nz, k, ci); v.push(0, 0, 0, 0, 0, 0, h, e, 0, x, y); return ex.length / 8 - 1;
      };
      const nor = p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], x = b.y - a.y, y = a.x - b.x, l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
      const row = [];
      for (const h of ROWS) row.push(p.map((q, i) => { const k_ = Math.min(2, ROWS.indexOf(h));
        // 切れ目の幅。深い線ほど口が広い。深さの底で閉じる
        const w = q.d ? [.030, .016, .010][k_] * (.4 + q.d) * (1 - smooth(0, q.d, h)) : [.014, .005, 0][k_], t = [1.3, .55, 0][k_];
        const l = Math.hypot(nor[i][0], nor[i][1], t);
        return put(q.x - nor[i][0] * w, q.y - nor[i][1] * w, h, q.d, nor[i][0] / l, nor[i][1] / l, t / l, 1);
      }));
      const ring = p.map((q, i) => put(mix(q.x, cx, .16) , mix(q.y, cy, .16), 0, q.d, nor[i][0] * .04, nor[i][1] * .04, .999, .7));
      const top = put(cx, cy, 0, D, 0, 0, 1, 0), bot = put(cx, cy, 1, D, 0, 0, -1, 0);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        for (let k = 0; k < ROWS.length - 1; k++) ix.push(row[k][i], row[k + 1][i], row[k][j], row[k][j], row[k + 1][i], row[k + 1][j]);
        ix.push(ring[i], row[0][i], ring[j], ring[j], row[0][i], row[0][j], top, ring[i], ring[j], bot, row[LAST][j], row[LAST][i]);
      }
    });
    this.cells = cells; this.ex = new Float32Array(ex); this.fleshIx = ix.length;
    // 皮
    const base = v.length / S, rings = 9, m = this.out.length; this.sk = [];
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= m; j++) {
      const o = this.out[j % m], t = Math.sin(i / rings * Math.PI / 2) * 1.012; this.sk.push([o.x * t, o.y * t]);
      v.push(0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0);
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < m; j++) { const a = base + i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    this.skd = this.sk.map(([x, y]) => this.depth(x, y));
    this.v = new Float32Array(v); this.ix = new Uint16Array(ix); this.fresh = true;
    this.pose();
  }
  kick(p) { for (const c of this.cells) { c.v += p * (.6 + c.seed); c.vx += (c.seed - .5) * p * .5; c.vy += (.5 - c.seed * 7 % 1) * p * .5; } }
  // 急に押した時、外側の角を欠く
  chip() {
    const c = this.cells.filter(c => !c.chip && c.D && c.A > .02).sort((a, b) => b.r - a.r)[0]; if (!c) return;
    c.chip = 1; const q = c.p.reduce((a, p) => p.d && Math.hypot(p.x, p.y) > Math.hypot(a.x, a.y) ? p : a, c.p.find(p => p.d)), e = this.ex;
    for (let i = c.i0; i < e.length / 8 && e[i * 8 + 7] === this.cells.indexOf(c); i++) {
      const o = i * 8, f = 1 - smooth(.05, .17, Math.hypot(e[o] - q.x, e[o + 1] - q.y));
      if (this.v[i * S + 6] < .5) { e[o] = mix(e[o], c.cx, f * .5); e[o + 1] = mix(e[o + 1], c.cy, f * .5); e[o + 2] -= f * .13; }
    }
  }
  // 角ごとに、少し遅れてばねで付いてくる。まだ動いていれば true
  step(dt) {
    let move = 0; const n = Math.ceil(dt / .009), h = dt / n;
    for (const c of this.cells) {
      const k = B.stiff * this.stiff * (1 - B.vary * c.seed) / (1 + c.h), d = B.damp * (.8 + .5 * c.seed);
      for (let i = 0; i < n; i++) {
        c.v += ((this.b - c.b) * k - c.v * d) * h; c.b += c.v * h;
        c.vx += (-c.tx * k - c.vx * d * .8) * h; c.tx += c.vx * h;
        c.vy += (-c.ty * k - c.vy * d * .8) * h; c.ty += c.vy * h;
      }
      move = Math.max(move, Math.abs(c.v), Math.abs(c.vx), Math.abs(c.vy), Math.abs(c.b - this.b));
    }
    return move > .004;
  }
  skin(u, v, dp, b, o) {
    const r = (u / this.Ru) ** 2 + (v / this.Rv) ** 2, s = 1 - .1 * b * r;
    o[0] = u * s; o[1] = v * s; o[2] = mix(-dp, this.dome * (1 - r), b) + (1 - b) * 0;
    const g = 2 * this.dome * b * B.splay * (.45 + .55 * clamp(this.meanDepth() / .8, 0, 1)); let x = g * u / this.Ru ** 2, y = g * v / this.Rv ** 2; const l = Math.hypot(x, y, 1);
    o[3] = x / l; o[4] = y / l; o[5] = 1 / l;
  }
  pose() {
    const { ex, v, cells, b } = this, a = [0, 0, 0, 0, 0, 0], M = [];
    for (const c of cells) {
      this.skin(c.cx, c.cy, c.h, b, a);
      const gb = Math.max(.02, b), t = c.b / gb; let x = a[3] * t + c.tx, y = a[4] * t + c.ty, z = a[5]; const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
      const f = 1 / (1 + z), up = (c.b - b) * .25;
      const m = [a[0] + x * up, a[1] + y * up, a[2] + z * up, 1 - x * x * f, -x * y * f, x, 1 - y * y * f, y, z, -c.h];
      if (this.dice) {                           // 角切り：器の中へ
        const q = clamp(this.dice * 1.7 - c.seed * .7, 0, 1), e = q * q * (3 - 2 * q), P = c.pile;
        m[0] = mix(m[0], P[0], e); m[1] = mix(m[1], P[1], e); m[2] = mix(m[2], P[2], e) + Math.sin(q * Math.PI) * .9; m.e = e; m.w = P[3]; m.w2 = P[4]; m.mid = -c.h * .5;
      }
      M.push(m);
    }
    for (let i = 0, n = ex.length / 8; i < n; i++) {
      const o = i * 8, p = i * S, ci = ex[o + 7], c = cells[ci], m = M[ci], k = m.e ? 1 : ex[o + 6];
      let x = ex[o] - c.cx, y = ex[o + 1] - c.cy, z = ex[o + 2] - m[9], nx = ex[o + 3], ny = ex[o + 4], nz = ex[o + 5];
      if (m.e) {
        z = mix(z, (ex[o + 2] - m.mid) * .55, m.e);
        const r1 = m.w * m.e, r2 = m.w2 * m.e, c1 = Math.cos(r1), s1 = Math.sin(r1), c2 = Math.cos(r2), s2 = Math.sin(r2);
        let q = y * c1 - z * s1; z = y * s1 + z * c1; y = q; q = x * c2 - y * s2; y = x * s2 + y * c2; x = q;
        q = ny * c1 - nz * s1; nz = ny * s1 + nz * c1; ny = q; q = nx * c2 - ny * s2; ny = nx * s2 + ny * c2; nx = q;
      }
      let X = m[0] + m[3] * x + m[4] * y + m[5] * z, Y = m[1] + m[4] * x + m[6] * y + m[7] * z, Z = m[2] - m[5] * x - m[7] * y + m[8] * z;
      if (k < 1) {
        const dp = v[p + 6] < 1 ? (this.face(ex[o + 1]) - ex[o + 2]) / (v[p + 6] || 1e9) : this.face(ex[o + 1]) - ex[o + 2];
        this.skin(ex[o], ex[o + 1], dp, b, a);
        const w = ex[o + 2] + dp;
        X = mix(a[0] + a[3] * w, X, k); Y = mix(a[1] + a[4] * w, Y, k); Z = mix(a[2] + a[5] * w, Z, k);
      }
      v[p] = X; v[p + 1] = Y; v[p + 2] = Z;
      v[p + 3] = m[3] * nx + m[4] * ny + m[5] * nz; v[p + 4] = m[4] * nx + m[6] * ny + m[7] * nz; v[p + 5] = -m[5] * nx - m[7] * ny + m[8] * nz;
    }
    const o0 = ex.length / 8 * S;
    this.sk.forEach(([x, y], i) => {
      const p = o0 + i * S, dp = this.skd[i]; this.skin(x, y, dp, b, a);
      v[p] = a[0]; v[p + 1] = a[1]; v[p + 2] = a[2] - .012;
      let nx = mix(x * 1.6, -a[3], b), ny = mix(y * 1.1, -a[4], b), nz = mix(-.25 - dp, -a[5], b); const l = Math.hypot(nx, ny, nz);
      v[p + 3] = nx / l; v[p + 4] = ny / l; v[p + 5] = nz / l; v[p + 6] = x; v[p + 7] = y;
    });
  }
  // 破れた玉は角切りにする。大きすぎる塊が残らないよう、足りない線を補う
  prepareDice() {
    const has = (x, y, up) => this.lines.some(l => Math.abs(l.ty) > .7 === up && Math.abs(side(l, x, y)) < .13);
    for (let i = -3; i <= 3; i++) { const u = i * .27; if (!has(u, 0, true)) this.lines.push(makeLine([[u, -1.3], [u, 1.3]], .97)); }
    for (let i = -4; i <= 4; i++) { const v = i * .27; if (!has(0, v, false)) this.lines.push(makeLine([[-1.1, v], [1.1, v]], .97)); }
    this.lines.forEach(l => l.d = .97);
    this.build();
    const cs = this.cells.slice().sort((a, b) => b.A * b.h - a.A * a.h), L = [[0, 17], [.26, 13], [.5, 8], [.72, 4], [.9, 1]]; let k = 0;
    // 大きい角を上に、小さい角は底に隠す
    const big = cs.slice(0, 43), rest = cs.slice(43), order = big.reverse(); let li = 0;
    for (const c of order) {
      while (li < L.length - 1 && k >= L[li][1]) { k = 0; li++; }
      const cnt = L[li][1], R = [.82, .66, .48, .28, 0][li] * Math.sqrt((k + .6) / cnt), an = k * 2.4 + li;
      c.pile = [Math.cos(an) * R, Math.sin(an) * R, .3 + L[li][0] * .85, (c.seed - .5) * 2.4, c.seed * 40 % 6]; k++;
    }
    for (const c of rest) c.pile = [(c.seed - .5) * .8, (c.seed * 13 % 1 - .5) * .8, .2, c.seed * 3, c.seed * 9];
  }
}

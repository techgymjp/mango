import { C } from './config.js';
const H = C.tall; let K = C.kinds.apple, T = K.thin, W = K.wide;
// これから扱う品種を決める。以下の計算は、すべてこの品種の形になる
export function setKind(k) { K = C.kinds[k]; T = K.thin; W = K.wide; }
export const N = 24, Y0 = 1.3;                 // 切り口の記録点（上から下へ）
export const yAt = i => Y0 - i / (N - 1) * 2 * Y0;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

const R2 = y => { const t = y / H; return Math.max(0, 1 - t * t) * ((1 + .1 * t) * (t < 0 ? 1 - K.tip * t * t : 1)) ** 2; };
const shift = y => { const t = y / H; return t < 0 ? K.low * t * t : -K.top * t * t; };

export function sample(c, y) {
  const f = clamp((Y0 - y) / (2 * Y0) * (N - 1), 0, N - 1.001), i = f | 0;
  return mix(c[i], c[i + 1], f - i);
}
// 高さ y、奥行き z での皮の位置。side は +1 が右、-1 が左
export function skinX(y, z, yaw, side) {
  const c = Math.cos(yaw), s = Math.sin(yaw), k = shift(y);
  z -= k * c;
  const A = c * c / T / T + s * s / W / W, B = c * s * (1 / W / W - 1 / T / T), D = s * s / T / T + c * c / W / W;
  const q = B * B * z * z - A * (D * z * z - R2(y));
  return q < 0 ? NaN : (-B * z + side * Math.sqrt(q)) / A + k * s;
}
// 種の表面までの横の距離（side 側）
export function seedX(y, yaw, side, thick, tw = 0) {
  const t = Math.abs(y / K.seedH);
  if (t >= 1) return -1;
  const r = Math.sqrt(1 - t ** 2.4);
  return r * Math.hypot(thick * Math.cos(yaw + tw), K.seedW * Math.sin(yaw + tw)) + side * shift(y) * Math.sin(yaw);
}
export function volume(c, yaw, side) {
  let v = 0; const n = 44;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const y = -H + (i + .5) / n * 2 * H, z = -1.2 + (j + .5) / n * 2.4, x = skinX(y, z, yaw, side);
    if (x === x) v += Math.max(0, side * x - c(y));
  }
  return v * 2 * H * 2.4 / n / n;
}
// いちばん上手に切った時の量。種がねじれている時は、よい向きを探す
export function ideal(thick, tw = 0) {
  let m = 0; const n = tw ? 5 : 1;
  for (let i = 0; i < n; i++) { const a = -tw * i / 4; m = Math.max(m, [1, -1].reduce((v, s) => v + volume(y => Math.max(seedX(y, a, s, thick, tw), thick * .7), a, s), 0)); }
  return m;
}

function grid(rows, cols, f) {
  const v = [], ix = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) v.push(...f(i / rows, j / cols));
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const a = i * (cols + 1) + j, b = a + cols + 1; ix.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return { v: new Float32Array(v), ix: new Uint16Array(ix) };
}
export const fruitMesh = () => grid(56, 92, (p, q) => {
  const y = H * Math.cos(p * Math.PI), a = q * 2 * Math.PI, r = Math.sqrt(R2(y)), k = shift(y);
  const x = Math.cos(a) * r * T, z = Math.sin(a) * r * W, e = .002;
  const dR = (R2(y + e) - R2(y - e)) / (2 * e), dk = (shift(y + e) - shift(y - e)) / (2 * e);
  const n = [2 * x / T / T, -2 * z * dk / W / W - dR, 2 * z / W / W], l = Math.hypot(...n) || 1;
  return [x, y, z + k, n[0] / l, n[1] / l, n[2] / l];
});
// 以下は共通の頂点形式：位置3 向き3 補助2 種別1
export const seedMesh = (kind = 3) => grid(20, 32, (p, q) => {
  const t = Math.cos(p * Math.PI), a = q * 2 * Math.PI, r = Math.sqrt(1 - Math.abs(t) ** 2.4), y = t * K.seedH;
  return [Math.cos(a) * r, y, Math.sin(a) * r * K.seedW + shift(y), Math.cos(a) * r, t * .3, Math.sin(a) * r * .4, 0, 0, kind];
});
export const lathe = prof => grid(prof.length - 1, 80, (p, q) => {
  const i = Math.round(p * (prof.length - 1)), a = q * 2 * Math.PI, P = prof[Math.max(0, i - 1)], Q = prof[Math.min(prof.length - 1, i + 1)];
  let nr = -(Q[1] - P[1]), ny = Q[0] - P[0]; const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
  return [Math.cos(a) * prof[i][0], prof[i][1], Math.sin(a) * prof[i][0], Math.cos(a) * nr, ny, Math.sin(a) * nr, prof[i][0], 0, 2];
});
// 角の丸い、厚みのあるまな板（種別7）
export function boardMesh(X, Z, y, th) {
  const v = [], ix = [], n = 64, R = .26, rim = [];
  for (let i = 0; i < n; i++) { const a = (i + .5) / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); rim.push([Math.sign(c) * (X - R) + c * R, Math.sign(s) * (Z - R) + s * R, c, s]); }
  const ring = (d, Y, k, ny) => { const b = v.length / 9; for (const [x, z, c, s] of rim) v.push(x - c * d, Y, z - s * d, c * k, ny, s * k, 0, 0, 7); return b; };
  const a = ring(.035, y, 0, 1), b = ring(.012, y - .010, .6, .8), c = ring(0, y - .035, 1, 0), d = ring(0, y - th, 1, 0), m = v.length / 9; v.push(0, y, 0, 0, 1, 0, 0, 0, 7);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(m, a + j, a + i); for (const [p, q] of [[a, b], [b, c], [c, d]]) ix.push(p + i, p + j, q + i, q + i, p + j, q + j); }
  return { v: new Float32Array(v), ix: new Uint16Array(ix) };
}
// 刃（種別5）と柄（種別6）。原点は刃先
export function knifeMesh() {
  const v = [], ix = [];
  const slab = (pts, w0, w1, kind) => {
    for (const s of [1, -1]) {
      const b = v.length / 9;
      pts.forEach(([z, y, e]) => v.push(s * (e ? w0 : w1), y, z, s, .15, 0, e, y, kind));
      for (let i = 1; i < pts.length - 1; i++) ix.push(b, b + i, b + i + 1);
    }
    const b = v.length / 9, n = pts.length;
    pts.forEach(([z, y, e]) => { for (const s of [1, -1]) v.push(s * (e ? w0 : w1), y, z, 0, 1, .3, e, y, kind); });
    for (let i = 0; i < n; i++) { const a = b + i * 2, c = b + (i + 1) % n * 2; ix.push(a, a + 1, c, c, a + 1, c + 1); }
  };
  slab([[1.5, .16, 1], [1.2, .03, 1], [.6, 0, 1], [-1.35, 0, 1], [-1.4, .95, 0], [.7, .95, 0], [1.25, .62, 0]], .002, .03, 5);
  slab([[-1.3, .7, 0], [-1.3, .98, 0], [-2.3, 1.75, 0], [-2.5, 1.45, 0]], .1, .1, 6);
  return { v: new Float32Array(v), ix: new Uint16Array(ix) };
}

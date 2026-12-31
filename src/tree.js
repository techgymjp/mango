// 自分の木。もぐことはできない。ネットをかけて、落ちるのを待つ。
import { C } from './config.js';
import { clamp, mix, smooth } from './shape.js';
import { mul, move, rotY, rotZ, scale } from './gl.js';
const HOUR = 3600e3, T = C.tree, R = T.size;
// 確認用：?fast を付けると、1日が1分で過ぎる
const FAST = /[?&]fast/.test(location.search) ? 1440 : 1;
// [枝の付け根 x,y,z, 軸の長さ, 揺れの速さ]
const SPOT = [[-.70, 1.52, .10, .62, 1.9], [.66, 1.36, .25, 1.42, 1.5], [-.50, -.62, .15, .50, 2.1]];
const rand = (a, b) => a + Math.random() * (b - a);

export const tree = {
  f: [], t: 0,
  load(get, set) {
    this.save = () => set('tree', JSON.stringify(this.f.map(({ net, fall, seen, id }) => ({ net, fall, seen, id }))));
    let d; try { d = JSON.parse(get('tree')); } catch { }
    if (!Array.isArray(d) || d.length !== 3) {
      const n = Date.now(); d = [this.young(), this.young(), this.young()];
      // 初めての木では、1つがもう熟れていて、見ているうちに落ちる
      d[0].net = n - 30 * HOUR; d[0].fall = 9e15;
    }
    this.f = d.map(o => ({ ...o, a: 0, v: 0, y: 0, vy: 0, up: o.net ? 1 : 0, near: 0 })); this.save();
  },
  young: () => ({ net: 0, fall: 0, seen: 0, id: Math.random() }),
  fallen(o) { return !!o.net && Date.now() >= o.fall; },
  waiting() { return this.f.filter(o => this.fallen(o)).length; },
  ripe(o) { return !o.net ? 0 : clamp((Date.now() - o.net) / Math.max(1, o.fall - o.net), 0, 1); },
  // 開いた時。留守の間に落ちた実は、ネットの中でまだ揺れている
  open() { for (const o of this.f) { if (o.fall > 8e15) o.fall = Date.now() + T.first * 1000; o.y = this.fallen(o) ? 1 : 0; o.vy = 0; o.v = this.fallen(o) ? rand(.4, .6) * (Math.random() < .5 ? -1 : 1) : rand(-.15, .15); if (this.fallen(o)) o.seen = 1; } this.save(); },
  cover(i) { const o = this.f[i]; o.net = Date.now(); o.fall = o.net + rand(...T.hours) * HOUR / FAST; o.up = 1; o.v += .5; this.save(); },
  take(i) { this.f[i] = { ...this.young(), a: 0, v: 0, y: 0, vy: 0, up: 0, near: 0 }; this.save(); },
  step(dt, onFall) {
    this.t += dt;
    this.f.forEach((o, i) => {
      const s = SPOT[i], fl = this.fallen(o);
      if (fl && !o.seen) { o.seen = 1; this.save(); onFall(i); }
      if (fl && o.y < 1) { o.vy += dt * 9; o.y += o.vy * dt; if (o.y >= 1) { o.y = 1; o.v += (i % 2 ? -1 : 1) * .5; if (o.vy > 1) { o.vy *= -.28; o.y = .995; } else o.vy = 0; } }
      else if (fl && o.vy < 0) { o.vy += dt * 9; o.y = Math.min(1, o.y + o.vy * dt); }
      const wind = Math.sin(this.t * .7 + i * 2) * .5 + Math.sin(this.t * 1.9 + i) * .25;
      o.v += (-(o.a - wind * .022) * s[4] * s[4] * 2.6 - o.v * .55) * dt; o.a += o.v * dt;
    });
  },
  frame(i) { const s = SPOT[i], o = this.f[i]; return mul(move(s[0], s[1], s[2]), rotZ(o.a)); },
  center(i) { const s = SPOT[i], o = this.f[i], d = s[3] + R * 1.25 + o.y * T.drop * R; return [s[0] + Math.sin(o.a) * d, s[1] - Math.cos(o.a) * d, s[2]]; },
  // 触った所にいちばん近い実
  hit(px, x, y) { let b = -1, bd = 1e9; this.f.forEach((o, i) => { const c = this.center(i), p = px(...c), q = px(c[0] + R * 1.35, c[1], c[2]), d = Math.hypot(p[0] - x, (p[1] - y) * .8) / Math.abs(q[0] - p[0]); if (d < 1.15 && d < bd) { bd = d; b = i; } }); return b; },

  // ---- 形
  init(G) {
    const L = [3, 3, 3], v = [], ix = []; let sd = 3; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    const tube = (pts, r0, r1) => {
      const n = 10, m = pts.length, b = v.length / 9;
      pts.forEach((p, i) => { const q = pts[Math.min(m - 1, i + 1)], o = pts[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, w = mix(r0, r1, i / (m - 1)) * (1 + .12 * Math.sin(i * 2.3)); for (let k = 0; k <= n; k++) { const a = k / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); v.push(p[0] + nx * c * w, p[1] + ny * c * w, p[2] + s * w, nx * c, ny * c, s, k / n, i / m, 11); } });
      for (let i = 0; i < m - 1; i++) for (let k = 0; k < n; k++) { const a = b + i * (n + 1) + k, c = a + n + 1; ix.push(a, c, a + 1, a + 1, c, c + 1); }
    };
    const curve = (A, B, sag, n = 16) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [mix(A[0], B[0], t), mix(A[1], B[1], t) + Math.sin(t * Math.PI) * sag + Math.sin(t * 9) * .02, mix(A[2], B[2], t)]; });
    const b1 = curve([-3.6, 2.35, -.35], [2.9, 1.15, .15], -.12, 24), b2 = curve([3.4, .15, -.75], [-.95, -.62, .12], .10, 18); tube(b1, .17, .022); tube(b2, .10, .032); tube(curve([9.5, 1.5, -1.2], b2[0], .1, 14), .19, .10); tube(curve([-9.5, 2.7, -.8], b1[0], .1, 14), .24, .17);
    // 細長く垂れる葉。付け根から房になって出る
    const leaf = (x, y, z, dir, len, droop, face, young) => {
      const n = 7, b = v.length / 9, w = len * .125; let px = x, py = y, pz = z, a = dir;
      for (let i = 0; i <= n; i++) { const t = i / n, W = w * Math.sin(Math.PI * Math.min(1, t * .92 + .05)) ** .75, cx = Math.cos(a), cy = Math.sin(a), sx = -cy * Math.cos(face), sy = cx * Math.cos(face), sz = Math.sin(face), nx = cy * sz, ny = -cx * sz, nz = Math.cos(face); for (const k of [-1, 0, 1]) v.push(px + sx * W * k, py + sy * W * k, pz + sz * W * k + (k ? .018 : 0), nx + sx * k * .28, ny + sy * k * .28, nz + sz * k * .28, k, t + (young ? 10 : 0), 8); px += cx * len / n; py += cy * len / n; pz += .02; a += (-Math.PI / 2 - a) * droop / n; }
      for (let i = 0; i < n; i++) for (const k of [0, 1]) { const q = b + i * 3 + k; ix.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); }
    };
    const cluster = (x, y, z, n, s, yg) => { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + ((i + .5) / n - .5) * 5.4 + (r() - .5) * .5, d = a < -Math.PI ? a + 2 * Math.PI : a; leaf(x, y, z + (r() - .5) * .35, d > Math.PI / 2 ? d - 2 * Math.PI : d, s * (.75 + r() * .5), .9 + r() * .7, (r() - .5) * 1.9, yg && r() < .4); } };
    [[2, 9, 1.15], [6, 8, 1.0], [10, 9, 1.0], [13, 7, .85], [16, 9, 1.0], [20, 9, 1.0], [23, 9, .9]].forEach(([i, n, s], k) => cluster(...b1[i].map((q, j) => j === 2 ? q - .30 : q), n, s, k === 3));
    [[2, 8, .95], [6, 7, .8], [10, 6, .7], [17, 8, .72]].forEach(([i, n, s], k) => cluster(...b2[i].map((q, j) => j === 2 ? q - .34 : q), n, s, k === 3));
    this.mWood = G.mesh({ v: new Float32Array(v), ix: new Uint16Array(ix) }, L);
    // 軸やひもに使う細い棒（長さ1、下向き）と、ネット
    const lat = (prof, seg, kind) => { const V = [], I = [], m = prof.length; prof.forEach(([rad, y], i) => { const o = prof[Math.max(0, i - 1)], q = prof[Math.min(m - 1, i + 1)], dr = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dr, dy) || 1; for (let k = 0; k <= seg; k++) { const a = k / seg * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); V.push(c * rad, y, s * rad, -dy / l * c, dr / l, -dy / l * s, k / seg, i / (m - 1), kind); } }); for (let i = 0; i < m - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, c = a + seg + 1; I.push(a, c, a + 1, a + 1, c, c + 1); } return { v: new Float32Array(V), ix: new Uint16Array(I) }; };
    this.mRod = G.mesh(lat([[1, 0], [1, -.5], [1, -1]], 8, 10), L);
    const D = T.drop, prof = []; for (let i = 0; i <= 22; i++) { const t = i / 22, y = mix(1.75, -1.32 - D, t); let w; if (y > .5) w = mix(1.05, .05, smooth(.5, 1.75, y)); else if (y > -.3 - D) w = 1.05; else w = 1.05 * Math.sqrt(Math.max(0, 1 - ((y + .3 + D) / 1.03) ** 2)); prof.push([Math.max(.02, w), y]); }
    this.mNet = G.mesh(lat(prof, 40, 9), L);
  },
  draw(use, pass, gl, mFruit) {
    let u = use('fruit'); gl.uniform2f(u.uYaw, 1, 0); gl.uniform1f(u.uMode, 0); gl.uniform2f(u.uSeam, 0, 0); gl.uniform1f(u.uKy, 9); gl.uniform1f(u.uTh, .15); gl.uniform2f(u.uSd, C.kinds.apple.seedW, C.kinds.apple.seedH);
    const at = this.f.map((o, i) => this.frame(i));
    this.f.forEach((o, i) => {
      const len = SPOT[i][3] + R * 1.25, s = R * (o.net ? 1 : .93), yw = .8 + o.id * 5; gl.uniform1f(u.uRipe, o.net ? .12 + .88 * smooth(0, 1, this.ripe(o)) : .05);
      gl.uniform2f(u.uYaw, Math.cos(yw), Math.sin(yw)); gl.uniformMatrix4fv(u.uM, false, mul(at[i], mul(move(0, -len - o.y * T.drop * R, 0), mul(rotZ(o.y * (.32 + .2 * o.id)), scale(s))))); mFruit.draw();
    });
    u = use('lit');
    this.f.forEach((o, i) => {
      gl.uniformMatrix4fv(u.uM, false, at[i]); gl.uniform4f(u.uC, .30, .36, .13, 1); gl.uniform3f(u.uS, .017, SPOT[i][3] + .05, .017); this.mRod.draw();
      if (o.up > .98) { gl.uniform4f(u.uC, .86, .84, .76, 1); const l = SPOT[i][3] + R * 1.25 - R * 1.7; for (const x of [-.05, .06]) { gl.uniformMatrix4fv(u.uM, false, mul(at[i], move(x, .02, .05))); gl.uniform3f(u.uS, .0075, Math.max(.05, l + .06), .0075); this.mRod.draw(); } }
    });
    gl.uniform3f(u.uS, 1, 1, 1); gl.uniformMatrix4fv(u.uM, false, move(0, 0, 0)); this.mWood.draw();
  },
  // ネットは透けるので、背景の後に重ねる
  drawNets(use, gl) {
    const u = use('lit'); gl.enable(gl.BLEND); gl.depthMask(false);
    this.f.forEach((o, i) => { if (o.up < .02) return; const k = o.up, s = R * mix(.9, 1, k); gl.uniform4f(u.uC, 1, 1, 1, Math.min(1, k * 3)); gl.uniform3f(u.uS, s, s * mix(.45, 1, k), s); gl.uniformMatrix4fv(u.uM, false, mul(this.frame(i), move(0, -SPOT[i][3] - R * 1.25 - (1 - k) * R * 1.9, 0))); this.mNet.draw(); });
    gl.depthMask(true); gl.disable(gl.BLEND); gl.uniform3f(u.uS, 1, 1, 1);
  },
  // 今の時刻の光。[太陽, 空の明かり, 背景の色]
  light() {
    const h = /[?&]hour=([\d.]+)/.exec(location.search), d = new Date(), t = h ? +h[1] : d.getHours() + d.getMinutes() / 60;
    const K = [[0, [.10, .14, .26], [.24, .33, .55], [.10, .16, .30]], [4.5, [.10, .14, .26], [.26, .34, .55], [.14, .20, .34]], [6, [1.0, .72, .52], [.72, .70, .72], [.98, .80, .66]], [9, [1, 1, 1], [1, 1, 1], [1, 1, 1]], [15.5, [1, .97, .90], [1, 1, .98], [1, 1, .97]], [17.8, [1.0, .56, .26], [.78, .66, .62], [1.0, .68, .42]], [19.3, [.24, .19, .28], [.38, .42, .62], [.30, .28, .44]], [21, [.10, .14, .26], [.24, .33, .55], [.10, .16, .30]], [24, [.10, .14, .26], [.24, .33, .55], [.10, .16, .30]]];
    let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++; const a = K[i], b = K[i + 1], k = clamp((t - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2, 3].map(j => a[j].map((x, q) => mix(x, b[j][q], k)));
  }
};

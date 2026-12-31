import { C } from './config.js';
import { N, Y0, yAt, sample, clamp, mix, smooth, seedX, skinX, volume, ideal, setKind, fruitMesh, seedMesh, lathe, knifeMesh, boardMesh } from './shape.js';
import { Cheek, makeLine, side, onLine } from './bloom.js';
import { setup, sunView, mul, move, rotY, rotZ, scale, LAY } from './gl.js';
import { tree } from './tree.js';
import { album } from './album.js';
import { Core } from './seed.js';
import { daily, today } from './daily.js';
import { NATIVE, plugin, APP, shareSheet } from './native.js';
import { ads } from './ads.js';
import { tell } from './tell.js';
import * as au from './audio.js';
import { names, text, pick, RTL, LANGS } from './i18n.js';

const $ = id => document.getElementById(id), root = document.documentElement, cv = $('cv');
const store = { get: k => { try { return localStorage.getItem('mango.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('mango.' + k, v); } catch { } } };
const PHONE = matchMedia('(pointer:coarse)').matches, SHOT = /[?&]shot/.test(location.search);
const buzz = p => { try { navigator.vibrate?.(p); } catch { } };
const rand = (a, b) => a + Math.random() * (b - a);

// ---- 言語
let lang, t;
const page = document.body.dataset.page;
const pathOf = l => (page === 'ja' ? './' : '../') + (l === 'ja' ? '' : l.toLowerCase() + '/');
function setLang(l) {
  lang = l; t = text(l); root.lang = l; root.dir = RTL.includes(l) ? 'rtl' : 'ltr'; if (l !== page) document.title = l === 'ja' ? 'マンゴー：花咲きカットの果物切りゲーム' : t.name;
  document.querySelectorAll('[data-t]').forEach(e => e.textContent = t[e.dataset.t]);
  document.querySelectorAll('[data-l]').forEach(e => e.setAttribute('aria-label', t[e.dataset.l]));
  $('start').textContent = ready ? t.start : t.load; $('lang').value = l; $('policy').href = l === 'ja' ? 'https://techgym.jp/privacy-policy/' : 'https://techgym.jp/privacy-policy-en/';
}
const shareUrl = () => NATIVE ? 'https://techgymjp.github.io/mango/' + pathOf(lang).slice(2) : new URL(pathOf(lang), location.href.split(/[?#]/)[0]).href;   // アプリからは、Web 版の場所を知らせる

// ---- 描画の準備
const G = setup(cv, PHONE); let ready = false;
if (!G) { document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;inset:45% 20px auto;text-align:center">WebGL</p>'); throw new Error('WebGL が使えません'); }
const { gl, P } = G, LIT = [3, 3, 3];
// 今あつかう品種。形と色の部品は、初めて使う時に作る
const KINDS = Object.keys(C.kinds), parts = {}; let kindOf = '', V, mFruit, mSeed, mStone;
function kind(k) {
  setKind(k); if (k === kindOf) return; kindOf = k; V = C.kinds[k];
  const p = parts[k] ||= { f: G.mesh(fruitMesh(), [3, 3]), s: G.mesh(seedMesh(), LIT), o: G.mesh(seedMesh(12), LIT), c: new Float32Array([...V.skin, ...V.flesh].flat().map(x => x ** 2.2)), max: C.cut.max * V.thin / .8 };
  mFruit = p.f; mSeed = p.s; mStone = p.o; V.col = p.c; V.max = p.max;
}
kind('apple');
const mKnife = G.mesh(knifeMesh(), LIT);
const mPlate = G.mesh(lathe([[0, 0], [1.05, 0], [1.2, .02], [1.5, .1], [1.72, .15], [1.76, .14], [1.72, .1], [1.2, -.05], [0, -.05]]), LIT);
const mBowl = G.mesh(lathe([[0, .04], [.5, .05], [.85, .2], [1.12, .5], [1.24, .82], [1.29, .83], [1.28, .78], [1.15, .42], [.8, .06], [.55, -.02], [0, -.02]]), LIT);
tree.init(G); tree.load(store.get, store.set); album.load(store.get, store.set);
const mBoard = G.mesh(boardMesh(1.82, 2.02, -1.256, .17), LIT), LP = sunView(-.7);
const mCheek = G.mesh(null, [3, 3, 3, 2], true), mCheek2 = G.mesh(null, [3, 3, 3, 2], true), mFlesh = G.mesh(null, [3, 3, 3, 2], true), mLine = G.mesh(null, LIT, true), mRoom = G.mesh({ v: new Float32Array([-1, -1, 3, -1, -1, 3]), ix: new Uint16Array([0, 1, 2]) }, [2]);
cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => location.reload());

const TB = -1.256;                                  // まな板の高さ
let ratio = +(/[?&]r=([\d.]+)/.exec(location.search) || [])[1] || Math.min(devicePixelRatio || 1, PHONE ? C.render.phoneRatio : C.render.pcRatio), vw = 0, vh = 0;
function size() { vw = innerWidth; vh = innerHeight; cv.width = vw * ratio | 0; cv.height = vh * ratio | 0; gl.viewport(0, 0, cv.width, cv.height); G.back.size(); dirty = 3; }

// ---- カメラ
const VIEW = {
  view: { p: .72, y: TB + .5, w: 1.5, h: 2.2, up: -.05 },
  gnaw: { p: 1.05, y: TB + .3, w: 1.36, h: 2.1, up: 0 },
  tree: { p: .02, y: -.62, w: 1.42, h: 2.62, up: 0 },
  title: { p: .62, y: TB + .55, w: 1.95, h: 2.9, up: -.24 },
  cut: { p: .2, y: 0, w: 1.62, h: 2.35, up: .1 },
  score: { p: 1.42, y: TB, w: 1.32, h: 2.05, up: 0 },
  push: { p: .78, y: TB + .5, w: 1.75, h: 2.5, up: 0 },
  result: { p: .72, y: TB + .55, w: 1.62, h: 2.45, up: -.3 }
};
// 屋台では、上に注文の札が並ぶので、少し下げて写す
let shop = null;
const fit = v => ({ ...v, w: v.w * V.zoom, h: v.h * V.zoom * (shop ? 1.12 : 1), up: shop ? v === VIEW.cut ? .3 : .2 : v.up });
// 横長の画面では、花を左、文字とボタンを右に置く
const wide = v => vw > vh && !SHOT ? { ...v, w: v.w * 1.9, h: 2.3, up: 0, sx: .5 } : v;
const TAN = Math.tan(.29); let view = VIEW.title, cam = { ...view }, eye = [0, 0, 5], rt, up, fw, VP, asp = 1;
function camera(dt) {
  const k = 1 - Math.exp(-dt * 5.5); let m = 0;
  for (const q of ['p', 'y', 'w', 'h', 'up', 'sx']) { cam[q] ||= 0; const d = (view[q] || 0) - cam[q]; m = Math.max(m, Math.abs(d)); cam[q] += d * k; }
  asp = vw / vh; const dist = Math.max(cam.w / (TAN * asp), cam.h / TAN), s = Math.sin(cam.p), c = Math.cos(cam.p);
  fw = [0, -s, -c]; up = [0, c, -s]; rt = [1, 0, 0];
  const sh = cam.up * dist * TAN;
  eye = [cam.sx * dist * TAN * asp, cam.y + s * dist + up[1] * sh, c * dist + up[2] * sh];
  const n = 1, f = 60, pr = new Float32Array([1 / (TAN * asp), 0, 0, 0, 0, 1 / TAN, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  const V = new Float32Array([1, up[0], -fw[0], 0, 0, up[1], -fw[1], 0, 0, up[2], -fw[2], 0, -eye[0], -(up[1] * eye[1] + up[2] * eye[2]), fw[1] * eye[1] + fw[2] * eye[2], 1]);
  VP = mul(pr, V); return m > .002;
}
const ray = (x, y) => { const a = (x / vw * 2 - 1) * TAN * asp, b = (1 - y / vh * 2) * TAN; return [a, fw[1] + up[1] * b, fw[2] + up[2] * b]; };
const onFront = (x, y) => { const d = ray(x, y), k = -eye[2] / d[2]; return [eye[0] + d[0] * k, eye[1] + d[1] * k]; };
const onFace = (x, y) => { const d = ray(x, y), k = (faceY() - eye[1]) / d[1]; return [eye[0] + d[0] * k, -(eye[2] + d[2] * k)]; };

// ---- 遊びの状態
let st = 'title', fruit, yaw = 0, cR, cL, cutNo = 0, cut = null, falls = [], cheek = null, lines = [], stroke = null, torn = false, push = null, popped = 0, spin = 0, spinV = 0, dish = 0, glow = 0, shake = 0, time = 0, core = 0, cy = 0, res = null, dirty = 3, turned = false, seedA = 0, knife = { x: .3, y: 1.8, a: 0 };
let count = +store.get('count') || 0; const bestKey = k => k === 'apple' ? 'best' : 'best.' + k;
const faceY = () => TB + cheek.H0 + .02;
const none = () => new Float32Array(N).fill(9), noneL = () => new Float32Array(N).fill(-9);

let from = -1;                                     // 切っている実が、木の何番目か。市場の実は -1
let redo = 0, before = null, tornAt = -99;           // 破れる前に戻した回数と、最後の線を引く前の様子
let day = null, fil = null, core2 = null, gnawed = false;
function newFruit(i = -1, k = 'apple', d = null) {
  day = d; fil = null; core2 = null; gnawed = false; redo = 0; before = null; tornAt = -99;
  kind(k); from = i; au.level('bugs', 0); au.duck(1);
  const s = i >= 0, q = n => V[n] * (s ? C.soft[n] : 1);
  fruit = { soft: s, k, cut: q('cut'), follow: q('follow'), stiff: q('stiff'), tooFast: V.tooFast * (s ? C.soft.tooFast : C.bloom.tooFast), th: count < C.seed.visibleFruits ? .15 : rand(...V.thick), seen: count < C.seed.visibleFruits, g: rand(...V.gram), tw: 0 };
  if (d) Object.assign(fruit, { th: d.th, tw: d.tw, g: d.g, seen: false }); if (shop) { fruit.cut *= C.stall.cut; fruit.follow *= C.stall.follow; }
  fruit.ideal = ideal(fruit.th, fruit.tw); fruit.vol = 0;
  yaw = d ? d.yaw : shop ? rand(-.1, .1) : rand(.95, 1.9) * (Math.random() < .5 ? -1 : 1); cR = none(); cL = noneL(); cutNo = 0; cut = null; falls = []; cheek = null; lines = []; stroke = null; torn = false; push = null; popped = 0; spin = 0; spinV = 0; dish = 0; core = 0; cy = 0; turned = !!shop; res = null; knife.a = 0; seedA = fruit.seen ? 1 : 0;
  st = 'turn'; view = fit(VIEW.cut); ui();
}
const stage = () => ({ turn: cutNo || turned ? 1 : 0, fall: 1, lay: 2, score: 2, push: 3, bloom: 3, result: 4, gnaw: 4 })[st];
function hint(s) { if (lang === 'ja') s = s.replace(/。(?=.)/g, '。\n'); if ($('hint').textContent !== s) $('hint').textContent = s; $('hint').hidden = !s; }
let ghostAt = 0;
function ui() { draft(); clear(); }
function draft() {
  dirty = 3; root.dataset.st = st; banner(); $('mend').hidden = true; $('tell').hidden = !tell.can || st !== 'tree'; $('tell').textContent = tell.on ? t.tellon : t.tell; $('tell').setAttribute('aria-pressed', tell.on); $('title').hidden = st !== 'title'; $('dots').hidden = !!shop; $('clock').hidden = $('orders').hidden = !shop || st === 'result'; $('dots').style.visibility = st === 'tree' || st === 'view' || st === 'gnaw' ? 'hidden' : ''; $('toTree').classList.toggle('has', tree.waiting() > 0); $('hud').hidden = st === 'title'; $('result').hidden = st !== 'result'; ghostAt = time + (count < 2 ? .5 : 6);
  const k = stage(); [...$('dots').children].forEach((d, i) => d.className = i < k ? 'ok' : i === k ? 'on' : '');
  const asis = !shop && !lines.length;
  $('open').hidden = !(st === 'score' && (lines.length >= C.score.minLines || asis)); $('open').className = asis ? 'soft' : 'big'; $('open').textContent = asis ? t.asis : shop && shop.q[0] === 'dice' ? t.dice : t.open;
  if (st === 'gnaw') { hint(t.gnawh); return; } if (shop && +store.get('best.stall')) { hint(''); return; }
  if (st === 'tree') { hint(tree.waiting() ? t.take : tree.f.some(o => !o.net) ? t.net : t.wait); return; }
  if (st === 'turn') hint(cutNo ? t.h5 : turned ? t.h2 : t.h1); else if (st === 'score') hint(torn ? t.tear : t.h3); else if (st === 'push') hint(t.h4); else if (st !== 'title') hint('');
}
// 案内文や注文の札が実に重なる小さい画面では、実を下げ、入りきらなければ小さく写す
function clear() {
  if (cut || st !== 'turn' && st !== 'score') return; const v = view = { ...fit(st === 'turn' ? VIEW.cut : VIEW.score) }, c0 = cam;
  const low = Math.max(...['hint', 'orders'].map(i => $(i).hidden ? 0 : $(i).getBoundingClientRect().bottom)) + (st === 'turn' ? 22 : 10), end = vh - (st === 'turn' ? 14 : 100);
  const ends = st === 'turn' ? [[0, Y0, 0], [0, -1.27, 0]] : [[0, faceY(), -1.2], [0, faceY(), 1.2]];
  for (let i = 0; i < 6; i++) { cam = { ...v }; camera(0); const [a, b] = ends.map(p => toPx(...p)[1]); if (a >= low - 1) break; const k = Math.max(1, (b - a) / (end - low)); v.w *= k; v.h *= k; if (k < 1.01) v.up += (low - a) / (vh / 2); }
  cam = c0; camera(0);
}
function pop(s) { const e = $('pop'); e.textContent = s; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }

// ---- おろす
function startCut(sd, x) { cut = { sd, y: Y0, c: cutNo ? null : null, i: 0, kx: clamp(sd * x, .02, V.max), hit: false, stuck: false, off: 0, arr: new Float32Array(N).fill(.6) }; knife.a = 1; au.duck(.35, .12); au.play('su', .35, .9); ui(); }
function doCut(dt) {
  const K = C.cut, s0 = seedX(cut.y, yaw, cut.sd, fruit.th, fruit.tw); let ax = clamp((cut.auto ? cut.ax : cut.sd * ptr.wx) + cut.off, -.3, V.max), pen = s0 - ax; const wy = cut.auto ? -9 : ptr.wy;
  let left = Math.min(Math.max(0, cut.y - wy), (cut.hit ? K.slideSpeed : K.speed) * fruit.cut * dt), moved = 0; const was = cut.hit; cut.stuck = false; cut.hit = pen > -.004 && s0 > 0;
  while (left > 0) {
    const h = Math.min(.02, left), y = cut.y - h, s = seedX(y, yaw, cut.sd, fruit.th, fruit.tw); pen = s - ax;
    if (s > 0 && pen > -.004) cut.hit = true;
    if (s > 0 && pen > K.slide) { cut.stuck = true; break; }
    const goal = Math.max(ax, s, .01), nx = Math.max(clamp(goal, cut.kx - .035, cut.kx + .035), Math.min(s, V.max - .02));
    cut.kx = nx; cut.y = y; left -= h; moved += h;
    while (cut.i < N && yAt(cut.i) >= y) cut.arr[cut.i++] = nx;
    if (y <= -1.27) return endCut();
  }
  if (cut.stuck && cut.auto) cut.off += Math.max(0, pen) + K.miss;      // 指がない時は、種から余分に離れて先へ進む
  if (cut.stuck) { const s = seedX(cut.y - .02, yaw, cut.sd, fruit.th, fruit.tw); if (ax > cut.kx) cut.kx = Math.min(ax, cut.kx + dt * 2); cut.kx = Math.max(cut.kx, Math.min(s0, V.max - .02)); if (s > V.max - .02) cut.kx = Math.min(cut.kx, V.max); }
  if (cut.hit && !was && time - (cut.t || -9) > .16) { cut.t = time; cut.hits = (cut.hits || 0) + 1; au.play('tok', 1, rand(.94, 1.06)); buzz(18); shake = 1; if (cut.hits < 3) pop(t.tok); }
  const v = moved / dt; au.level('cut', Math.min(.5, v * .22), .8 + v * .1);
  const nearS = s0 > 0 ? clamp(1 - (cut.kx - s0) / .1, 0, 1) : 0; au.level('scrape', v > .02 ? nearS * .55 : 0, .8 + v * .2);
  if (cut.hit && v > .02 && time - (cut.b || 0) > .09) { cut.b = time; buzz(5); shake = Math.max(shake, .25); }
}
function endCut() {
  const { sd, arr } = cut; while (cut.i < N) arr[cut.i++] = cut.kx;
  const s = arr.slice(); for (let i = 1; i < N - 1; i++) arr[i] = Math.max((s[i - 1] + 2 * s[i] + s[i + 1]) / 4, seedX(yAt(i), yaw, sd, fruit.th, fruit.tw));
  const vol = volume(y => sample(arr, y), yaw, sd); fruit.vol += vol;
  let gap = 0, n = 0; for (let y = -.8; y <= .8; y += .1) { gap += sample(arr, y) - seedX(y, yaw, sd, fruit.th, fruit.tw); n++; }
  const c = arr.map(x => x * sd); if (sd > 0) cR = c; else cL = c;
  if (shop) shake = 0; falls.push({ sd, c, t: 0, vol, m: arr.reduce((a, b) => a + b) / N }); if (!shop) pop(gap / n < C.cut.near && vol > fruit.ideal * .4 ? t.near : vol < fruit.ideal * .38 ? t.far : '');
  au.quiet(); au.play('su', .8); buzz(10); cut = null; au.duck(1, .6); cutNo++; knife.a = 0; ptr.mode = ''; st = 'fall'; ui();
}
function lay() {
  const f = falls.reduce((a, b) => b.vol > a.vol ? b : a); fruit.main = f; f.used = true;
  cheek = new Cheek(f.c, yaw, f.sd); cheek.stiff = fruit.stiff; cheek.from = f; cheek.k = 0; st = 'lay'; view = fit(VIEW.score); upload(true);
  if (shop && shop.q[0] === 'fillet') { fillet(); return; } ui();
}

// ---- 格子
const live = () => stroke && stroke.pts.length > 1;
function doScore(dt) {
  const s = stroke, S = C.score; if (!s) return;
  const p = s.pts[s.pts.length - 1], d = Math.hypot(ptr.wx - p[0], ptr.wy - p[1]), n = Math.max(1, Math.ceil(d / .08)), way = Array.from({ length: n }, (_, i) => { const k = (i + 1) / n, x = mix(p[0], ptr.wx, k), y = mix(p[1], ptr.wy, k); return [x, y, cheek.inside(x, y)]; }), inn = way.some(q => q[2]);   // 指が速くても、通った所を飛ばさない
  s.v = mix(s.v, (d + s.rest) / dt * .999, 1 - Math.exp(-dt * 14)); s.rest = 0;
  if (inn) s.on = true;
  if (s.on && inn) {
    const slow = clamp((Math.log(S.fast) - Math.log(Math.max(.02, s.v))) / (Math.log(S.fast) - Math.log(S.slow)), 0, 2.2), goal = Math.min(1.12, S.shallow + (S.deep - S.shallow) * (slow + (shop ? C.stall.depth : 0)));
    s.d += (goal - s.d) * (1 - Math.exp(-dt / (S.follow * fruit.follow * (goal > .9 ? 2.6 : 1)))); s.max = Math.max(s.max, s.d);
    if (s.d >= S.tear) { torn = true; tornAt = time; au.play('tear', 1); buzz([20, 30, 40]); if (shop) pop(t.tear); s.pts.push([ptr.wx, ptr.wy, .97]); endStroke(); ptr.mode = ''; ui(); if (shop) dice(); return; }
  }
  if (d > .02) for (const [x, y, i] of way) s.pts.push([x, y, i ? s.d : 0]); else p[2] = inn ? s.d : p[2];
  au.level('cut', inn ? Math.min(.45, s.v * .14) : 0, .7 + s.v * .08); au.level('glow', inn && s.d > S.glow ? (s.d - S.glow) * .9 : 0, 1 + Math.max(0, s.d - S.glow) * 1.4);
}
function endStroke() {
  au.quiet(); const s = stroke; stroke = null; if (!s) return;
  const p = s.pts.filter(q => q[2] > 0); if (p.length < 2) return;
  const a = p[0], b = p[p.length - 1]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < .45) { p.length && torn && ui(); return; }
  const d = Math.min(.97, p.reduce((x, q) => x + q[2], 0) / p.length), l = makeLine(p, d);
  // ほぼ同じ所をなぞったら、線を増やさずに深くする
  const o = lines.find(o => [0, .5, 1].every(k => Math.abs(side(o, ...onLine(l, l.L * k))) < .075));
  if (o) o.d = Math.min(.95, 1 - (1 - o.d) * (1 - d * .5)); else if (lines.length < C.score.maxLines) lines.push(l); else return;
  au.play('su', .5, 1.3 - d * .5); buzz(6); cheek.lines = lines; cheek.build(); upload(true); ui();
}
// 線の光り方を、細い帯で重ねる
function lineMesh() {
  const v = [], ix = [], add = (p, q, w0, w1, g0, g1, a, z) => { let x = q[0] - p[0], y = q[1] - p[1]; const l = Math.hypot(x, y) || 1; x /= l; y /= l; const b = v.length / 9; for (const [r, w, g] of [[p, w0, g0], [q, w1, g1]]) for (const s of [1, -1]) v.push(r[0] - y * s * w, r[1] + x * s * w, z, 0, 0, 1, a, g, 4); ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); };
  const gl_ = d => smooth(C.score.glow - .1, C.score.glow + .08, d);
  for (const l of lines) { const g = gl_(l.d); if (g < .05) continue; const n = 12; for (let i = 0; i < n; i++) { const p = onLine(l, mix(-.6, l.L + .6, i / n)), q = onLine(l, mix(-.6, l.L + .6, (i + 1) / n)); if (cheek.inside(...p) && cheek.inside(...q)) add(p, q, .012, .012, g, g, .55 * g, .014 + cheek.face(p[1])); } }
  if (live()) for (let i = 1; i < stroke.pts.length; i++) { const p = stroke.pts[i - 1], q = stroke.pts[i]; if (!p[2] || !q[2]) continue; const hot = stroke.d > .9 ? 1 : .92; add(p, q, .008 + .02 * p[2], .008 + .02 * q[2], gl_(p[2]), gl_(q[2]), hot, .02 + cheek.face(p[1])); }
  if (!ix.length) return false; mLine.set(new Float32Array(v), new Uint16Array(ix)); return true;
}
function upload(all) { mCheek.set(cheek.v, all ? cheek.ix : null); }

// ---- 咲かせる
// 三枚おろし：切れ目を入れず、2枚とも皿に並べる
function fillet() {
  const f = falls.find(f => f !== cheek.from), k = new Cheek(f.c, yaw, f.sd); mCheek2.set(k.v, k.ix); fil = k; cheek.to = 0; stroke = null; ptr.mode = ''; st = 'bloom'; popped = time; au.play('poto', .7); setTimeout(() => au.play('poto', .6, 1.15), 160); view = wide(fit(VIEW.result)); ui();
}
function dice() { stroke = null; torn = true; cheek.prepareDice(); upload(true); bloom(); }
function openUp() {
  if (st === 'score' && !shop && !lines.length) { au.play('tap', 1); return fillet(); }
  if (st !== 'score' || lines.length < C.score.minLines) return; if (shop && shop.q[0] === 'dice') { au.play('tap', 1); return dice(); } au.play('tap', 1); st = 'push'; view = fit(VIEW.push);
  if (torn) { cheek.prepareDice(); upload(true); } ui();
}
function doPush(dt) {
  if (push) {
    const y = clamp(push.b + (push.y - ptr.y) / (vh * .3), 0, 1), v = (y - push.last) / dt; push.v = mix(push.v, v, 1 - Math.exp(-dt * 25)); push.last = y; push.to = y;
    if (push.v > fruit.tooFast && !torn && time - (push.c || -9) > (fruit.soft ? .05 : .12) && (push.n = push.n || 0) < (fruit.soft ? C.soft.chips : 3)) { push.c = time; push.n++; cheek.chip(); cheek.chips = push.n; }
    cheek.b += (y * .82 - cheek.b) * (1 - Math.exp(-dt * 16));
    if (y >= C.bloom.popAt && cheek.b > .5) bloom();
  } else cheek.b += (0 - cheek.b) * (1 - Math.exp(-dt * 5));
}
function bloom() {
  push = null; ptr.mode = ''; st = 'bloom'; popped = time; const d = clamp(cheek.meanDepth() / .85, 0, 1); cheek.to = .5 + .5 * d;
  if (torn) { au.play('su', .6); for (let i = 0; i < 6; i++) setTimeout(() => au.play('poto', .5, rand(1.1, 1.7)), 350 + i * 90); }
  else { cheek.kick(5.5 * (.4 + .6 * d)); glow = 1; au.duck(.25, .03); setTimeout(() => au.duck(1, .7), 900); au.play('purun', 1, 1.12 - .2 * d); setTimeout(() => au.play('chime', .55), 220); buzz([12, 40, 18, 50, 8]); }
  view = wide(fit(VIEW.result)); ui();
}
function finish() {
  const r = clamp(fruit.vol / fruit.ideal, 0, 1), p = Math.round(r * 100), g = Math.round((1 - r) * fruit.g); res = { p, g }; count++; store.set('count', count); const best = Math.max(p, +store.get(bestKey(fruit.k)) || 0); store.set(bestKey(fruit.k), best); let dayBest = 0;
  if (day) { const o = (store.get('day') || '').split(':'); dayBest = Math.max(p, +o[0] === day.d ? +o[1] : 0); store.set('day', day.d + ':' + dayBest); }
  $('sweet').textContent = fruit.soft ? t.sweet : ''; $('next').textContent = from >= 0 ? t.back : day ? t.again : t.next; if (from >= 0) tree.take(from);
  if (!torn && !fil) album.add(cheek, from >= 0, fruit.k);
  res.say = day ? t.sayd.replace('{d}', utcDay()).replace('{p}', p) : t.say.replace('{p}', p); res.big = p + '%'; $('gnaw').hidden = g < 1;
  st = 'result'; $('got').textContent = t.got.replace('{p}', p); $('left').textContent = g > 0 ? t.left.replace('{g}', g) : t.near; $('laugh').textContent = p < 70 ? t.laugh : ''; if (redo) { const s = t.redone.replace('{n}', redo); res.say += ' (' + s + ')'; $('laugh').textContent += ($('laugh').textContent ? '\n' : '') + s; } $('best').textContent = day ? t.dayb.replace('{p}', dayBest) + ' · ' + t['v_' + fruit.k] : t['v_' + fruit.k] + ' ' + t.best.replace('{p}', best); shownAt = time; ui();
}
let shownAt = 0;
const utcDay = () => new Date((day ? day.d : today()) * 864e5).toLocaleDateString(lang, { timeZone: 'UTC', month: 'long', day: 'numeric' });

// ---- 今日の1玉
function startDay() { shop = null; const d = daily(); newFruit(-1, d.k, d); cam = { ...view }; pop(utcDay() + '\n' + t.dayn); }

// ---- 種のまわりをかじる
function toGnaw() {
  st = 'gnaw'; core2 = new Core(y => sample(cR, y), y => sample(cL, y), fruit.th, fruit.tw + yaw, V); mFlesh.set(core2.v, core2.ix); view = VIEW.gnaw; cam = { ...view }; ui(); ghostAt = time + 1;
}
function doBite(first) {
  if (!first && Math.hypot(ptr.x - ptr.bx, ptr.y - ptr.by) < 15) return; ptr.bx = ptr.x; ptr.by = ptr.y;
  const d = ray(ptr.x, ptr.y), k = (TB + .36 - eye[1]) / d[1];
  if (core2.bite(eye[0] + d[0] * k, -(eye[2] + d[2] * k), C.gnaw.bite)) { mFlesh.set(core2.v); au.play('su', .4, rand(1.5, 1.9)); au.play('tap', .35, rand(.7, .9)); buzz(9); shake = .8; dirty = 3; }
  if (core2.left() < C.gnaw.done) { core2.clear(); mFlesh.set(core2.v); ptr.mode = ''; gnawed = true; au.play('chime', .6); buzz([10, 30, 10]); pop(t.clean); setTimeout(() => { if (st === 'gnaw') endGnaw(); }, 1100); }
}
function endGnaw() { st = 'result'; core2 = null; view = wide(fit(VIEW.result)); cam = { ...view }; $('gnaw').hidden = true; if (gnawed) $('left').textContent = t.clean; shownAt = time; ui(); }

// ---- 屋台：60秒で、注文の皿を出す
const DISH = ['flower', 'fillet', 'dice'], plates = {};
const order = q => { let d; do d = DISH[Math.random() * 3 | 0]; while (q.length > 1 && q[q.length - 1] === d && q[q.length - 2] === d); return d; };
function sampleDish(d) {
  toTitle(); view = { p: .85, y: TB + .4, w: 1.5, h: 1.5, up: 0 }; spin = .3;
  if (d === 'fillet') { const c = cheek.cut; cheek = new Cheek(c, 0, 1); cheek.to = 0; upload(true); mCheek2.set(cheek.v, cheek.ix); fil = cheek; }
  if (d === 'dice') { torn = true; cheek.prepareDice(); cheek.dice = 1; cheek.b = .15; cheek.pose(); upload(true); }
}
function shoot(c) { cam = { ...view }; camera(0); draw(); const m = Math.min(cv.width, cv.height); c.getContext('2d').drawImage(cv, (cv.width - m) / 2, (cv.height - m) / 2, m, m, 0, 0, c.width, c.height); }
function startShop() {
  shop = null; for (const d of DISH) if (!plates[d]) { sampleDish(d); const c = plates[d] = document.createElement('canvas'); c.width = c.height = 220; shoot(c); }
  shop = { t: C.stall.time, n: 0, q: [], sec: -1 }; while (shop.q.length < 3) shop.q.push(order(shop.q)); nextShop(); cam = { ...view };
}
function nextShop() {
  $('orders').textContent = ''; for (const d of shop.q) { const b = document.createElement('div'), c = document.createElement('canvas'); c.width = c.height = 220; c.getContext('2d').drawImage(plates[d], 0, 0); b.append(c, t[d]); $('orders').append(b); }
  newFruit(-1, KINDS[Math.random() * KINDS.length | 0]);
}
// 皮が破れたら角切りに。待っている人の注文にあれば、その人へ先に出す
function serve() {
  const made = torn ? 'dice' : fil ? 'fillet' : 'flower', i = shop.q.indexOf(made);
  if (i >= 0) { shop.n++; shop.q.splice(i, 1); shop.q.push(order(shop.q)); pop(t.plates.replace('{n}', shop.n)); au.play('chime', .5); buzz(12); } else pop(t.extra);
  nextShop();
}
function endShop() {
  const n = shop.n, b = Math.max(n, +store.get('best.stall') || 0); store.set('best.stall', b); au.quiet(); au.play('chime', .7); buzz([12, 40, 18]);
  const s = shop; toTitle(); shop = s; ptr.mode = ''; view = wide(VIEW.result); cam = { ...view }; st = 'result'; res = { n, say: t.says.replace('{n}', n), big: t.plates.replace('{n}', n) };
  $('got').textContent = t.shopend.replace('{n}', n); $('left').textContent = $('laugh').textContent = $('sweet').textContent = ''; $('best').textContent = t.shopbest.replace('{n}', b); $('next').textContent = t.again; $('gnaw').hidden = true; shownAt = time; ui();
}
function tickShop(s) {
  if (!shop || st === 'result') return; shop.t -= s; const c = Math.max(0, Math.ceil(shop.t)); if (c !== shop.sec) { shop.sec = c; $('clock').textContent = c; $('clock').classList.toggle('hot', c <= 10); if (c <= 5 && c) au.play('tap', .5, 1.3); } if (shop.t <= 0) endShop();
}
const pace = () => shop ? C.stall.speed : 1;

// ---- 指
const ptr = { id: null, x: 0, y: 0, x0: 0, y0: 0, wx: 0, wy: 0, mode: '' };
const lift = () => PHONE && (st === 'turn') ? 26 : 0;
function track(e) { ptr.x = e.clientX; ptr.y = e.clientY; const w = st === 'score' ? onFace(ptr.x, ptr.y) : onFront(ptr.x, ptr.y - lift()); ptr.wx = w[0]; ptr.wy = w[1]; }
cv.addEventListener('pointerdown', e => {
  if (ptr.id !== null || e.button) return; au.unlock(); ptr.id = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch { }
  track(e); ptr.x0 = ptr.x; ptr.y0 = ptr.y; ptr.wy0 = ptr.wy; ptr.wx0 = ptr.wx; ptr.mode = ''; ghostAt = time + 7;
  if (st === 'tree') { ptr.fi = tree.hit(toPx, ptr.x, ptr.y); ptr.mode = ptr.fi >= 0 ? 'fruit' : ''; }
  if (st === 'turn') { if (cut) { cut.auto = false; cut.off = cut.kx - cut.sd * ptr.wx; cut.offy = 0; ptr.mode = 'cut'; } else ptr.mode = 'wait'; }
  else if (st === 'score' && cam.p > 1.3) { if (!torn) before = lines.map(l => ({ ...l })); stroke = { pts: [[ptr.wx, ptr.wy, cheek.inside(ptr.wx, ptr.wy) ? .2 : 0]], v: 3, d: .3, max: 0, rest: 0, on: false }; ptr.mode = 'score'; }
  else if (st === 'push') { push = { y: ptr.y, b: cheek.b / .82, last: cheek.b / .82, v: 0 }; ptr.mode = 'push'; }
  else if (st === 'result' || st === 'view') ptr.mode = 'look';
  else if (st === 'gnaw' && !gnawed) { ptr.mode = 'gnaw'; doBite(true); }
});
cv.addEventListener('pointermove', e => {
  if (e.pointerId !== ptr.id) return; const px = ptr.x; track(e); const dx = ptr.x - ptr.x0, dy = ptr.y - ptr.y0;
  if (ptr.mode === 'wait' && Math.hypot(dx, dy) > 9) {
    if (Math.abs(dx) > Math.abs(dy)) ptr.mode = cutNo ? '' : 'turn';
    else if (dy > 0) {
      const sd = cutNo ? -falls[0].sd : ptr.wx0 < 0 ? -1 : 1;
      if (sd * ptr.wx0 > -.12 && Math.abs(ptr.wx0) < .95 && ptr.wy0 > .1) { ptr.mode = 'cut'; startCut(sd, ptr.wx0); } else ptr.mode = '';
    }
  }
  if (ptr.mode === 'turn') { yaw += (ptr.x - px) / Math.min(vw, 520) * 3.4; dirty = 2; if (!turned && Math.abs(Math.sin(yaw)) < .3) { turned = true; ui(); } }
  if (ptr.mode === 'fruit') { const o = tree.f[ptr.fi]; if (o && !o.net) o.up = clamp((ptr.y0 - ptr.y) / (vh * .16), 0, .97); if (o) o.v += (ptr.x - px) * .004; }
  if (ptr.mode === 'gnaw') doBite();
  if (ptr.mode === 'look') { spin += (ptr.x - px) * .009; }
});
const lose = e => {
  if (e.pointerId !== ptr.id) return; ptr.id = null; const m = ptr.mode; ptr.mode = ''; au.quiet(); if (m === 'cut' && cut && e.type === 'pointerup') { cut.ax = cut.sd * ptr.wx; cut.auto = true; }   // 指を離しても、刃は最後まで下りる
  if (m === 'fruit') treeUp(e); if (m === 'score') { if (e.type === 'pointerup' && stroke) { track(e); doScore(clamp((performance.now() - last) / 1000, .004, .05)); } endStroke(); } if (m === 'push') push = null;
  if (m === 'turn' && !turned) { turned = true; ui(); }
  if (m === 'look' && st === 'result' && e.type === 'pointerup' && Math.hypot(ptr.x - ptr.x0, ptr.y - ptr.y0) < 10 && time - shownAt > .5) next();
};
cv.addEventListener('pointerup', lose); cv.addEventListener('pointercancel', lose);
document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());

// ---- 自分の木
const toPx = (x, y, z) => { const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; return [((VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w + 1) / 2 * vw, (1 - (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w) / 2 * vh]; };
function treeUp(e) {
  const i = ptr.fi, o = tree.f[i], tap = Math.hypot(ptr.x - ptr.x0, ptr.y - ptr.y0) < 12; if (!o || st !== 'tree') return;
  if (!o.net) { if (o.up > .6 && e.type === 'pointerup') { tree.cover(i); au.play('su', .6, .8); buzz(10); ui(); } else o.up = 0; return; }
  if (!tap) return;
  if (tree.fallen(o)) { au.play('tap', 1); gate(() => fade(() => { newFruit(i); cam = { ...view }; })); }
  // まだ付いている実に触れると、香りだけ分かる
  else { o.v += .5; const r = tree.ripe(o); pop(r < .4 ? t.smell1 : r < .8 ? t.smell2 : t.smell3); }
}
let fading = false;
function fade(f) { if (fading) return; fading = true; $('fade').classList.add('on'); setTimeout(() => { f(); $('fade').classList.remove('on'); fading = false; }, 230); }
function toTree() { shop = day = fil = null; kind('apple'); st = 'tree'; view = VIEW.tree; cam = { ...view }; cut = null; stroke = null; push = null; fruit = { th: .15, tw: 0, seen: false }; tree.open(); au.quiet(); au.duck(0, .5); au.level('bugs', .07); ui(); }

// ---- 花の図鑑
let shelf = false; const queue = new Set(); let watch;
const dateOf = e => new Date(e.t).toLocaleDateString(lang, { year: 'numeric', month: 'long', day: 'numeric' });
function openAlbum(keep) {
  shelf = true; banner(); $('album').hidden = false; if (keep) return; queue.clear(); watch?.disconnect();
  $('none').hidden = album.a.length > 0; $('grid').textContent = ''; $('album').scrollTop = 0;
  watch = new IntersectionObserver(l => l.forEach(x => { const b = x.target; if (!b.done) x.isIntersecting ? queue.add(b) : queue.delete(b); }), { root: $('album'), rootMargin: '200px' });
  for (const e of [...album.a].reverse()) { const b = document.createElement('button'), c = document.createElement('canvas'); c.width = c.height = 260; const s = document.createElement('small'); s.textContent = t['v_' + album.kind(e)] + (e.w ? ' · ' + t.tree : ''); b.append(c, dateOf(e), s); b.e = e; b.cv = c; b.onclick = () => look(e); $('grid').append(b); watch.observe(b); }
  $('shut').focus({ preventScroll: true });
}
// ---- 市場：切る実を選ぶ。並び順は順位ではない
const region = l => { try { const d = new Intl.DisplayNames([lang], { type: 'region' }); return l.map(c => d.of(c)).join(' · '); } catch { return ''; } };
const pics = {};
function openMarket() {
  shelf = true; banner(); queue.clear(); au.quiet(); au.duck(1); $('market').hidden = false; $('market').scrollTop = 0; $('stall').textContent = '';
  for (const k of KINDS) {
    const b = document.createElement('button'), add = (n, s) => { const e = document.createElement(n); e.textContent = s; b.append(e); };
    let c = pics[k]; if (!c) { c = pics[k] = document.createElement('canvas'); c.width = c.height = 260; } b.append(c); if (!c.done) queue.add({ kind: k, cv: c });
    add('b', t['v_' + k]); add('small', region(C.kinds[k].from)); add('span', lang === 'ja' ? t['d_' + k].replace('。', '。\n') : t['d_' + k]);
    b.onclick = () => { au.play('tap', 1); shutMarket(); newFruit(-1, k); cam = { ...view }; }; $('stall').append(b);
  }
  $('leave').focus({ preventScroll: true });
}
function shutMarket() { shelf = false; $('market').hidden = true; queue.clear(); }
const play = () => { shop = null; return count < C.seed.visibleFruits ? newFruit() : openMarket(); };
function shutAlbum() { shelf = false; $('album').hidden = true; queue.clear(); }
function flower(e) { shop = day = fil = null; kind(album.kind(e)); st = 'view'; cheek = album.grow(e); fruit = { th: .15, seen: false, soft: !!e.w }; torn = false; falls = []; cut = null; lines = []; push = null; dish = 1; core = cy = 0; glow = 0; }
function look(e) { au.play('tap', 1); flower(e); upload(true); spin = .3; view = fit(VIEW.view); cam = { ...view }; shutAlbum(); ui(); hint(t['v_' + album.kind(e)] + '\n' + dateOf(e)); }
// 小さな絵は、見える所に来た時に1枚ずつ咲かせて写す
function thumb() {
  fil = null; shop = null;
  const b = queue.values().next().value; if (!b) return; queue.delete(b); b.done = true;
  if (b.kind) {
    kind(b.kind); st = 'turn'; fruit = { th: .15, seen: false }; yaw = 1.05; cR = none(); cL = noneL(); cutNo = 0; cut = null; falls = []; cheek = null; torn = false; dish = 0; core = cy = seedA = 0; view = { p: .14, y: -.02, w: 1.42, h: 1.42, up: 0 }; if (V.zoom > 1) view.w = view.h *= V.zoom;
  } else { flower(b.e); upload(true); spin = .3; view = { p: .82, y: TB + .42, w: 1.34, h: 1.34, up: 0 }; } cam = { ...view }; camera(0); draw(); b.cv.done = true;
  const m = Math.min(cv.width, cv.height); b.cv.getContext('2d').drawImage(cv, (cv.width - m) / 2, (cv.height - m) / 2, m, m, 0, 0, 260, 260);
}

// ---- 動き
function update(dt) {
  time += dt; let busy = ptr.id !== null;
  shake *= Math.exp(-dt * 14); glow *= Math.exp(-dt * 2.2); if (shake > .01 || glow > .01) busy = true;
  if (st === 'turn') {
    if (cut && (ptr.mode === 'cut' || cut.auto)) { doCut(dt); busy = true; }
    const kx = cut ? cut.sd * cut.kx : knife.x, ky = cut ? cut.y : 2.2; knife.x = cut ? kx : knife.x; knife.y += (ky - knife.y) * (cut ? 1 : .1);
    const want = fruit.seen ? 1 : 0; seedA += (want - seedA) * .1;
  }
  for (const f of falls) if (f.t < 1) { const o = f.t; f.t = Math.min(1, f.t + dt * pace() / .7); busy = true; if (o < .62 && f.t >= .62) { au.play('poto', .8); buzz(14); } }
  if (st === 'fall' && falls[falls.length - 1].t >= .9) { if (cutNo < 2) { st = 'turn'; ui(); } else { busy = true; cy = Math.min(1, cy + dt * pace() / .9); if (cy >= 1) lay(); } }
  if (st === 'lay') { busy = true; cheek.k = Math.min(1, cheek.k + dt * pace() / .75); core += dt * 2 * pace(); if (cheek.k >= 1) { st = 'score'; ui(); } }
  if (st === 'score' && ptr.mode === 'score') doScore(dt);
  if (ads.on) $('mend').hidden = !(st === 'score' && torn && !shop && redo < C.ads.redo && before && ptr.id === null && time - tornAt > C.ads.wait && time - tornAt < C.ads.hide && ads.canReward);
  if (st === 'push' || st === 'bloom' || st === 'result') dish = Math.min(1, dish + dt * pace() / .5);
  if (st === 'push') { busy = true; doPush(dt); }
  if (st === 'bloom' || st === 'result') {
    cheek.b += ((torn ? .15 : cheek.to) - cheek.b) * (1 - Math.exp(-dt * 13)); if (torn) cheek.dice = Math.min(1, cheek.dice + dt * pace() / 1.3);
    busy = true; if (st === 'bloom' && time - popped > (shop ? .75 : fil ? 1.1 : 1.7)) { shop ? serve() : finish(); return true; } if (ptr.mode !== 'look') spin += dt * .16;
  }
  if (st === 'title' || st === 'view') { if (ptr.mode !== 'look') spin += dt * .2; busy = true; }
  if (st === 'tree') { busy = true; tree.step(dt, () => { au.play('poto', 1, .9); buzz([16, 60, 8]); pop(t.fell); ui(); }); }
  if (cheek && st !== 'tree' && st !== 'lay' && st !== 'score') { const m = cheek.step(dt); if (m || torn && cheek.dice < 1 || cheek.poseB !== cheek.b || cheek.poseD !== cheek.dice) { cheek.poseB = cheek.b; cheek.poseD = cheek.dice; cheek.pose(); upload(); } }
  // 待っている人にだけ、指の動きを見せる
  const g = ptr.id === null && time > ghostAt && !(shop && +store.get('best.stall')) && !document.querySelector('.sheet:not([hidden])') ? st === 'turn' ? (cut ? '' : cutNo ? 'cut' : turned ? 'cut' : 'turn') : st === 'score' ? (lines.length < 4 ? 'score' : '') : st === 'push' ? 'push' : st === 'gnaw' && !gnawed ? 'turn' : st === 'tree' && !tree.waiting() && tree.f.some(o => !o.net) ? 'net' : '' : '';
  if (($('ghost').dataset.g || '') !== g) { if (g) { $('ghost').dataset.g = g; const p = g === 'net' ? toPx(...tree.center(tree.f.findIndex(o => !o.net))) : 0; $('ghost').style.left = p ? p[0] + 'px' : ''; $('ghost').style.top = p ? p[1] + 'px' : ''; $('ghost').style.setProperty('--gx', (cutNo ? -falls[0].sd : 1) * .2 * vh / 2 / cam.h * Math.min(1, 1) + 'px'); } else delete $('ghost').dataset.g; }
  return busy;
}

// ---- 描く
const sh = new Float32Array(12);
const ONE = [[1, 1, 1], [1, 1, 1], [1, 1, 1]];
let pass = 0;                                      // 1 は、太陽から見た影を描いている間
function use(n) {
  const { p, u } = P[pass ? n + 'S' : n]; gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, pass ? LP : VP);
  if (!pass) { gl.uniform3fv(u.uEye, eye); gl.uniformMatrix4fv(u.uLP, false, LP); gl.uniform1f(u.uShOn, G.shadow ? 1 : 0); gl.uniform4fv(u.uSh, sh); gl.uniform1f(u.uGlow, 0); gl.uniform1f(u.uRipe, 1); gl.uniform1f(u.uWet, fil ? .22 : 1); gl.uniform3fv(u.uK, V.col); gl.uniform1f(u.uSweet, fruit && fruit.soft ? 1 : 0); const l = st === 'tree' ? tree.light() : ONE; gl.uniform3fv(u.uSun, l[0]); gl.uniform3fv(u.uAmb, l[1]); gl.uniform3fv(u.uBgc, l[2]); } return u;
}
function draw() {
  if (G.shadow) { pass = 1; G.shadow.begin(); objects(); G.shadow.end(); pass = 0; }
  gl.clear(gl.DEPTH_BUFFER_BIT);
  sh.fill(0); sh[2] = sh[6] = sh[10] = 1; const inHand = st === 'turn' || st === 'fall';
  if (inHand) sh.set([0, .05, .62, .5], 0); else if (st === 'lay' || st === 'score') sh.set([mix(1.2 * cheek.from.sd, 0, ease(cheek.k)), 0, 1.02, .42], 0);
  if (dish > 0) sh.set([dishX(), 0, 1.75, .45], 4);
  falls.forEach(f => { if (!f.used) sh.set([f.sd * 2.5 * ease(f.t), -.5, 1.1, .4 * f.t], 8); });
  // 手前から先に描き、隠れる所の計算を省く
  if (st === 'tree') {
    G.back.begin(); const u = use('sky'), a = vw / vh, b = 128 / 160; gl.uniform2f(u.uFit, Math.min(1, a / b), Math.min(1, b / a)); mRoom.draw(); G.back.end(); objects(); use('copy'); gl.depthFunc(gl.LEQUAL); mRoom.draw(); gl.depthFunc(gl.LESS); tree.drawNets(use, gl); return;
  }
  G.back.begin(); const u = use('room');
  gl.uniform1i(u.uE, shop ? 7 : 1); gl.uniform3fv(u.uRt, rt); gl.uniform3fv(u.uUp, up); gl.uniform3fv(u.uFw, fw); gl.uniform2f(u.uTan, TAN * asp, TAN); gl.uniform1f(u.uTb, TB - .17);
  mRoom.draw(); G.back.end(); objects(); use('copy'); gl.depthFunc(gl.LEQUAL); mRoom.draw(); gl.depthFunc(gl.LESS);
}
function objects() {
  if (st === 'tree') return tree.draw(use, pass, gl, mFruit);
  let u;

  if (st === 'turn' || st === 'fall' || st === 'lay') {
    u = use('fruit'); gl.uniform1f(u.uTh, fruit.th); gl.uniform2f(u.uSd, V.seedW, V.seedH); gl.uniform2f(u.uSw, Math.cos(yaw + fruit.tw), Math.sin(yaw + fruit.tw));
    gl.uniform2f(u.uYaw, Math.cos(yaw), Math.sin(yaw));
    const jit = shake * Math.sin(time * 90) * .012; let r = cR, l = cL;
    if (cut) { const a = cut.arr.map((x, i) => cut.sd * (i < cut.i ? x : cut.kx)); if (cut.sd > 0) r = a; else l = a; }
    gl.uniform1fv(u.uR, r); gl.uniform1fv(u.uLf, l); gl.uniform1f(u.uMode, cutNo ? 1 : 0); gl.uniform2f(u.uSeam, cut ? cut.sd : 0, 0); gl.uniform1f(u.uKy, cut ? cut.y : 9);
    if (cut) { const k = cut.sd > 0 ? cL : cR; gl.uniform1fv(cut.sd > 0 ? u.uLf : u.uR, k); if (cutNo) { const a = (cut.sd > 0 ? r : l); gl.uniform1fv(cut.sd > 0 ? u.uR : u.uLf, a); } }
    // 切っている途中の線では、まだ形を分けない
    const cutting = cut && cutNo; gl.uniform1f(u.uMode, cutNo ? (cutting ? .8 : 1) : 0);
    const cm = move(jit - core * core * 3 * (falls[1] ? falls[1].sd : 1) * -1, core * .3, -core * .6); const tm = cy ? mul(cm, rotY(-1.25 * falls[1].sd * ease(Math.min(1, cy * 1.6)))) : cm; gl.uniformMatrix4fv(u.uM, false, tm);
    if (cutting) drawPartial(u, cm); else mFruit.draw();
    gl.uniform2f(u.uSeam, 0, 0);
    for (const f of falls) { if (f.used) continue; const e = ease(f.t), m = mul(move(f.sd * (.12 * smooth(0, .15, f.t) + 2.45 * e), (TB + .8) * e + Math.sin(f.t * Math.PI) * .1, -.5 * e), rotZ(-f.sd * Math.PI / 2 * smooth(.05, .75, f.t))); gl.uniform1f(u.uMode, f.sd > 0 ? 2 : 3); gl.uniform1fv(u.uR, f.sd > 0 ? f.c : cR); gl.uniform1fv(u.uLf, f.sd > 0 ? cL : f.c); gl.uniformMatrix4fv(u.uM, false, m); mFruit.draw(); }
  }
  u = use('lit'); gl.uniform1f(u.uGlow, glow); gl.uniform3f(u.uS, 1, 1, 1);
  if (st === 'gnaw') {
    const m = mul(move(shake * Math.sin(time * 70) * .015, TB + .34, 0), mul(LAY, rotY(-Math.PI / 2))); gl.uniformMatrix4fv(u.uM, false, m); if (!gnawed) mFlesh.draw(); gl.uniform3f(u.uS, fruit.th, 1, 1); mStone.draw(); gl.uniform3f(u.uS, 1, 1, 1);
  } else if (fil && (st === 'bloom' || st === 'result' || st === 'title')) {
    const o = rotY(spin); [[mCheek, cheek, -.74, .2], [mCheek2, fil, .74, -.2]].forEach(([h, k, x, a]) => { gl.uniformMatrix4fv(u.uM, false, mul(move(0, TB + .1 + k.H0 * .86, 0), mul(o, mul(move(x, 0, 0), mul(rotY(a), mul(scale(.86), LAY)))))); h.draw(); });
  } else if (cheek) {
    let y = TB + cheek.H0 + .02, m;
    if (st === 'lay') { const e = ease(cheek.k), f = cheek.from; m = mul(move(f.sd * 2.5 * (1 - e), y + Math.sin(e * Math.PI) * .25, -.5 * (1 - e)), mul(rotY(-f.sd * Math.PI / 2 * (1 - e)), LAY)); }
    else { const b = clamp(cheek.b, 0, 1), k = torn ? cheek.dice : 0; y = TB + mix(.02, .1, dish) + mix(cheek.H0 * (1 - b) , 0, k) + (torn ? .5 * ease(dish) * (1 - k) : 0); m = mul(move(0, y, 0), mul(rotY(spin), LAY)); }
    gl.uniformMatrix4fv(u.uM, false, m); mCheek.draw(torn && cheek.dice > .12 ? cheek.fleshIx : mCheek.n);
    if (!pass && st === 'score' && lineMesh()) { gl.enable(gl.BLEND); gl.uniform4f(u.uC, 1, 1, 1, 1); mLine.draw(); gl.disable(gl.BLEND); }
  }
  if (dish > 0) { const bowl = torn && st !== 'gnaw'; gl.uniform4f(u.uC, .97, .98, .95, bowl ? 0 : 1); gl.uniformMatrix4fv(u.uM, false, move(dishX(), TB + .06, 0)); (bowl ? mBowl : mPlate).draw(); }
  if (st === 'turn' && cut) { gl.uniformMatrix4fv(u.uM, false, mul(mul(move(knife.x + shake * Math.sin(time * 110) * .012, cut.y, .95), rotY(.13 * cut.sd)), move(0, 0, -.85))); mKnife.draw(); }
  gl.uniformMatrix4fv(u.uM, false, move(0, 0, 0)); mBoard.draw();
  if (!pass && seedA > .02 && (st === 'turn' || st === 'fall')) {
    gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.uniform4f(u.uC, 1, 1, 1, .62 * seedA); gl.uniform3f(u.uS, fruit.th, 1, 1); gl.uniformMatrix4fv(u.uM, false, cy ? mul(rotY(-1.25 * falls[1].sd * ease(Math.min(1, cy * 1.6))), rotY(yaw + fruit.tw)) : rotY(yaw + fruit.tw)); mSeed.draw(); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  }
}
// 2回目を切っている間は、切り終えた側だけを平らにする
function drawPartial(u, m) {
  const sd = cut.sd; gl.uniform1f(u.uMode, 1); const a = cut.arr.map((x, i) => sd * (i < cut.i ? x : cut.kx));
  gl.uniform1fv(sd > 0 ? u.uR : u.uLf, sd > 0 ? none() : noneL()); gl.uniformMatrix4fv(u.uM, false, m); gl.uniform2f(u.uSeam, 0, 0); mFruit.draw(); if (pass) return;
  // 切れ目の線だけを重ねる
  gl.uniform1f(u.uMode, 0); gl.uniform1fv(sd > 0 ? u.uR : u.uLf, a); gl.uniform2f(u.uSeam, sd, 0); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -1);
  gl.enable(gl.SCISSOR_TEST); const x = Math.round((onScreen(cut.kx * sd * .5)) * cv.width); sd > 0 ? gl.scissor(x, 0, cv.width - x, cv.height) : gl.scissor(0, 0, x, cv.height); mFruit.draw(); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.POLYGON_OFFSET_FILL);
}
const onScreen = x => { const w = VP[3] * x + VP[15], X = VP[0] * x + VP[12]; return (X / w + 1) / 2; };
const ease = k => k * k * (3 - 2 * k), dishX = () => 5 * (1 - ease(dish)) ** 2;

let tick = false, last = 0, slow = 0, seen = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = now - last; last = now; if (document.hidden) return; if (paused) { if (!(still++ % 15)) draw(); return; } if (shelf) return thumb();
  const dt = clamp(raw / 1000, .001, .04), busy = (tickShop(Math.min(.25, raw / 1000)), update(dt)), moving = camera(dt);
  const skip = PHONE && (st === 'title' || st === 'tree' && ptr.id === null && !tree.f.some(o => o.vy)) && (tick = !tick);        // 題名の画面は半分のコマ数で足りる
  if (!skip && (busy || moving || dirty > 0)) { dirty--; draw(); frames++; if (raw < 100) { slow += (raw - slow) * .05; if (++seen > 50 && slow > 21 && ratio > C.render.minRatio && !/[?&]r=/.test(location.search)) { ratio = Math.max(C.render.minRatio, ratio * .8); seen = 0; slow = 16; size(); } else if (seen > 120 && slow > 26 && G.shadow) { G.shadow = null; seen = 0; } } }
}

// ---- 画面
function toTitle() {
  kind('apple'); shop = day = fil = core2 = null;
  st = 'title'; view = wide(VIEW.title); torn = false; fruit = { th: .15, tw: 0, seen: false }; const c = Float32Array.from({ length: N }, (_, i) => Math.max(.14, seedX(yAt(i), 0, 1, .15)));
  cheek = new Cheek(c, 0, 1); let k = 0; const w = () => Math.sin(++k * 12.9) * .025;
  for (const x of [-.56, -.28, 0, .28, .56]) cheek.lines.push(makeLine([[x + w(), -1.2], [x + w() * 2, 0], [x + w(), 1.2]], .92)); for (const y of [-.78, -.5, -.24, .04, .3, .57, .84]) cheek.lines.push(makeLine([[-1, y + w()], [0, y + w() * 2], [1, y + w()]], .92));
  cheek.build(); cheek.b = cheek.to = 1; cheek.cells.forEach(c => c.b = 1); cheek.pose(); upload(true); dish = 1; falls = []; cut = null; lines = []; push = null; core = 0; au.duck(1); au.level('bugs', 0); cam = { ...view }; ui();
}
function next() { au.play('tap', 1); if (from >= 0) return fade(toTree); gate(() => shop ? fade(startShop) : day ? startDay() : play()); }
// ---- アプリ：広告とポーズ。Web 版では広告がないので、すぐ先へ進む
let paused = false, gated = false, still = 0;     // 止まっている間も、ときどき描き直して絵が消えないようにする
const banner = () => ads.banner(paused || !shelf && (st === 'title' || st === 'result'));
function gate(f) { if (!ads.on) return f(); if (gated) return; gated = true; ads.inter().then(() => { gated = false; last = performance.now(); f(); }); }
ads.onSound(v => au.pause(!v || paused || document.hidden));
const playing = () => !shelf && ['turn', 'fall', 'lay', 'score', 'push', 'bloom'].includes(st);
function pause() { if (paused || fading || gated || !playing()) return; if (ptr.id !== null) lose({ pointerId: ptr.id, type: 'pointercancel' }); paused = true; still = 0; $('rest').hidden = false; au.pause(true); banner(); }
function unpause(f) { gate(() => { paused = false; $('rest').hidden = true; last = performance.now(); au.pause(false); banner(); f?.(); }); }
$('resume').onclick = () => unpause(); $('quit').onclick = () => unpause(() => { au.quiet(); toTitle(); });
$('mend').onclick = async () => {
  if (gated) return; gated = true; $('mend').hidden = true; const ok = await ads.reward(); gated = false; last = performance.now(); tornAt = -99;
  if (!ok || st !== 'score' || !torn) return; redo++; torn = false; lines = before; before = null; stroke = null; cheek.lines = lines; cheek.build(); upload(true); au.play('chime', .5); ui();
};
function back() {
  if (gated || fading) return; const s = [...document.querySelectorAll('.sheet:not([hidden])')].pop();
  if (paused) unpause(); else if (s) s.querySelector('[data-close]').click(); else if (!$('market').hidden) $('leave').click(); else if (!$('album').hidden) $('shut').click();
  else if (playing()) pause(); else if (st === 'title' || st === 'result') plugin('App').exitApp(); else $('home').click();
}
if (NATIVE) {
  root.classList.add('app'); $('about').hidden = false; $('ver').textContent = APP.version; plugin('App')?.addListener('backButton', back);
  ads.start.then(() => { $('adset').hidden = !ads.privacy; }); $('adset').onclick = () => ads.options();
  tell.load(store).then(() => { if (st === 'tree') ui(); }); tell.clear();
  $('tell').onclick = async () => { au.play('tap', 1); if (!await tell.toggle()) pop(t.tellno); if (st === 'tree') ui(); };
  // 知らせから開いた時は、木へ。切っている途中なら、そのまま続ける
  tell.onTap(() => { if (paused || gated || playing() || st === 'tree') return; document.querySelectorAll('.sheet').forEach(s => s.hidden = true); shutMarket(); shutAlbum(); fade(toTree); });
}
$('toDay').onclick = () => { au.unlock(); au.play('tap', 1); gate(() => fade(startDay)); };
$('toStall').onclick = () => { au.unlock(); au.play('tap', 1); gate(() => fade(startShop)); };
$('gnaw').onclick = () => { au.play('tap', 1); fade(toGnaw); };
$('toTree').onclick = () => { au.unlock(); au.play('tap', 1); fade(toTree); };
$('start').onclick = () => { au.unlock(); au.play('tap', 1); gate(play); };
$('leave').onclick = () => { au.play('tap', 1); shutMarket(); toTitle(); };
$('next').onclick = next; $('open').onclick = openUp; $('toAlbum').onclick = () => { au.unlock(); au.play('tap', 1); openAlbum(); };
$('shut').onclick = () => { au.play('tap', 1); shutAlbum(); toTitle(); };
$('home').onclick = () => { if (st === 'gnaw') { au.play('tap', 1); endGnaw(); return; } if (st === 'view') { au.play('tap', 1); openAlbum(true); return; } if (NATIVE && playing()) return pause(); au.quiet(); au.play('tap', 1); st === 'result' ? gate(() => fade(toTitle)) : fade(toTitle); };
const setMute = m => { root.classList.toggle('off', m); $('snd').setAttribute('aria-pressed', !m); au.mute(m); store.set('mute', m ? 1 : ''); };
$('snd').onclick = () => setMute(!root.classList.contains('off'));
$('how').onclick = () => { $('help').hidden = false; $('help').firstElementChild.scrollTop = 0; $('help').querySelector('[data-close]').focus({ preventScroll: true }); };
document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if (s.id !== 'rest' && (e.target === s || e.target.closest('[data-close]'))) { s.hidden = true; if (s.id === 'help') gate(() => { }); } }));
addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.sheet:not(#rest)').forEach(s => s.hidden = true); });
$('pc').hidden = !matchMedia('(hover:hover) and (pointer:fine)').matches;
// 咲いた花の写真を1枚作る。画面の部品は写らない
async function photo() {
  const keep = ratio, v = view, c0 = cam, w = 1080, h = 1290, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h;
  ratio = w / Math.min(vw, vh); size(); view = { p: .74, y: TB + .48, w: 1.62 * V.zoom, h: 1.62 * V.zoom, up: 0 }; cam = { ...view }; camera(0); draw(); const m = Math.min(cv.width, cv.height); x.drawImage(cv, (cv.width - m) / 2, (cv.height - m) / 2, m, m, 0, 0, w, w);
  ratio = keep; view = v; cam = c0; size(); camera(0); draw();
  x.fillStyle = '#fff9ea'; x.fillRect(0, w, w, h - w); x.textBaseline = 'middle'; x.textAlign = 'center'; x.direction = root.dir;
  const put = (s, X, max, size, col) => { let z = size; do { x.font = `900 ${z}px "Mango Title",system-ui,"Hiragino Maru Gothic ProN","Noto Sans",sans-serif`; z -= 4; } while (x.measureText(s).width > max && z > 24); x.fillStyle = col; x.fillText(s, X, w + (h - w) / 2 + 4); };
  put(t.name, 350, 600, 110, '#c62f1d'); put(res.big, 850, 380, 120, '#17383b');
  return new Promise(r => c.toBlob(b => r(new File([b], 'mango.jpg', { type: 'image/jpeg' })), 'image/jpeg', .9));
}
$('save').onclick = async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(await photo()); a.download = 'mango.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); };
$('share').onclick = async () => {
  const url = shareUrl(), msg = res.say + ' #techgym'; if (NATIVE) return shareSheet(msg, url, await photo());
  if (PHONE && navigator.share) { try { const f = [await photo()]; await navigator.share(navigator.canShare?.({ files: f }) ? { text: msg + '\n' + url, files: f } : { text: msg, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const m = encodeURIComponent(msg), w = encodeURIComponent(url), both = encodeURIComponent(msg + '\n' + url);
  $('via').innerHTML = [['X', `https://twitter.com/intent/tweet?text=${m}&url=${w}`], ['LINE', `https://line.me/R/share?text=${both}`], ['WhatsApp', `https://wa.me/?text=${both}`], ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${w}`]].map(([n, h]) => `<a href="${h}" target="_blank" rel="noopener">${n}</a>`).join('') + '<button id="copy" style="grid-column:1/-1"></button>';
  $('copy').textContent = t.copy; $('copy').onclick = async () => { try { await navigator.clipboard.writeText(msg + '\n' + url); $('copy').textContent = t.copied; } catch { $('copy').textContent = url; } };
  $('sharer').hidden = false;
};
$('lang').innerHTML = names.map(([l, n]) => `<option value="${l}">${n}</option>`).join('');
$('lang').onchange = e => { store.set('lang', e.target.value); setLang(e.target.value); };
document.addEventListener('visibilitychange', () => { if (NATIVE) document.hidden ? tell.book(tree.f, t.fallen, t.tree) : tell.clear(); if (NATIVE && document.hidden && !ads.showing) pause(); au.pause(document.hidden || paused || ads.showing); last = performance.now(); });
addEventListener('resize', () => { size(); if (st === 'title') view = wide(VIEW.title); else if (st === 'bloom' || st === 'result') view = wide(fit(VIEW.result)); clear(); });

// 言語別のページではその言語。最初のページでは、前に選んだ言語か端末の言語
setLang(page !== 'ja' ? page : LANGS.includes(store.get('lang')) ? store.get('lang') : pick(navigator.languages));
setMute(!!store.get('mute')); size(); if (SHOT) root.classList.add('shot'); toTitle(); requestAnimationFrame(frame);
au.loadSounds(p => { $('start').textContent = `${t.load} ${Math.round(p * 100)}%`; }).catch(() => { }).then(() => { ready = true; $('start').disabled = false; $('start').textContent = t.start; });
/* @web-only */ if (/[?&]debug/.test(location.search)) window.__m = { photo, daily, get shop() { return shop; }, get core2() { return core2; }, G, tree, album, toPx, bench(n) { const p = new Uint8Array(4), t = performance.now(); for (let i = 0; i < n; i++) { draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); } return (performance.now() - t) / n; }, get s() { return { st, yaw, cut, lines, cheek, torn, fruit, res, frames, ratio, slow, cam }; }, set(f) { f({ setYaw: v => yaw = v, setCount: v => count = v, newFruit }); }, seed: (y, sd) => seedX(y, yaw, sd, fruit.th, fruit.tw), px: (x, y, z) => { const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; return [((VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w + 1) / 2 * vw, (1 - (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w) / 2 * vh]; }, faceY, view: v => { Object.assign(VIEW.title, v); } };

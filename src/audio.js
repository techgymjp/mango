// 音は起動時にすべて計算して用意する。遊び始めてからの読み込みはない。
const SR = 22050; let cx, master, bufs = {}, loops = {}, muted = false, music;
const mk = (sec, f) => { const n = sec * SR | 0, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = f(i / SR, i); return a; };
const rnd = () => Math.random() * 2 - 1, { sin, exp, PI } = Math, TAU = 2 * PI;
function low(a, k, k2 = k) { let y = 0; for (let i = 0; i < a.length; i++) { y += (a[i] - y) * (k + (k2 - k) * i / a.length); a[i] = y; } return a; }
function high(a, k) { let y = 0; for (let i = 0; i < a.length; i++) { y += (a[i] - y) * k; a[i] -= y; } return a; }
function seam(a, n) { const m = a.length - n, o = a.slice(0, m); for (let i = 0; i < n; i++) o[i] = a[i] * i / n + a[m + i] * (1 - i / n); return o; }
const jobs = {
  tok: () => mk(.22, t => .9 * (sin(TAU * 760 * t) * exp(-t * 46) + .6 * sin(TAU * 1730 * t) * exp(-t * 80) + .5 * sin(TAU * 310 * t) * exp(-t * 30)) + .5 * rnd() * exp(-t * 420)),
  su: () => { const a = high(low(mk(.28, t => rnd() * sin(PI * Math.min(1, t / .28)) ** 1.5), .35, .6), .12); return a.map(x => x * .9); },
  purun: () => { let p = 0; return mk(.95, t => { p += TAU * (150 + 190 * exp(-t * 5) * (1 + .5 * sin(TAU * 11 * t)) + 70 * Math.min(1, t * 9)) / SR; return .85 * (sin(p) + .35 * sin(2 * p) * exp(-t * 8)) * exp(-t * 4.6) * (1 + .45 * sin(TAU * 11 * t)) * Math.min(1, t * 160) + .12 * rnd() * exp(-t * 60); }); },
  chime: () => mk(1.6, t => [523.25, 659.25, 783.99, 1046.5].reduce((s, f, i) => { const u = t - i * .07; return u < 0 ? s : s + .16 * sin(TAU * f * u) * exp(-u * 3.6) * Math.min(1, u * 300); }, 0)),
  poto: () => mk(.32, t => .95 * sin(TAU * (92 + 80 * exp(-t * 40)) * t) * exp(-t * 17) + .2 * rnd() * exp(-t * 130)),
  tear: () => low(mk(.35, t => rnd() * (.4 + .6 * (sin(TAU * 38 * t) > 0)) * exp(-t * 9)), .4),
  tap: () => mk(.07, t => .4 * sin(TAU * 620 * t) * exp(-t * 60)),
  cut: () => seam(high(low(mk(1.3, () => rnd()), .16), .03), 4000).map(x => x * 1.3),
  scrape: () => seam(high(low(mk(1.3, t => rnd() * (.35 + .65 * Math.max(0, sin(TAU * 27 * t + sin(TAU * 3 * t))))), .5), .25), 4000),
  glow: () => mk(1, t => .3 * (sin(TAU * 440 * t) + .5 * sin(TAU * 660 * t))),
  music: () => {
    const L = 19.2, a = new Float32Array(L * SR | 0), sc = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];
    const seq = [[0, 2, 4], [1, 3, 5], [0, 3, 6], [2, 4, 5], [0, 2, 4], [1, 4, 6], [0, 3, 5], [2, 3, 4]];
    const note = (at, f, g) => { const s = at * SR | 0; for (let i = 0; i < 1.7 * SR; i++) { const t = i / SR; a[(s + i) % a.length] += g * Math.min(1, t * 200) * (sin(TAU * f * t) * exp(-t * 3.2) + .25 * sin(TAU * f * 3 * t) * exp(-t * 9)); } };
    seq.forEach((n, i) => { note(i * 2.4, sc[n[0]] / 2, .2); n.forEach((k, j) => note(i * 2.4 + j * .6 + (i % 2) * .3, sc[k], .12)); });
    return a;
  }
};
export async function loadSounds(progress) {
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  cx = new A(); master = cx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(cx.destination);
  const k = Object.keys(jobs);
  for (let i = 0; i < k.length; i++) {
    const d = jobs[k[i]](), b = cx.createBuffer(1, d.length, SR); b.getChannelData(0).set(d); bufs[k[i]] = b;
    progress((i + 1) / k.length); await new Promise(r => setTimeout(r));
  }
}
const loop = (n, v = 0) => { const s = cx.createBufferSource(), g = cx.createGain(); s.buffer = bufs[n]; s.loop = true; g.gain.value = v; s.connect(g); g.connect(master); s.start(); return { s, g }; };
export function unlock() {
  if (!cx) return; if (cx.state !== 'running') cx.resume();
  if (!music) { music = loop('music', .16); for (const n of ['cut', 'scrape', 'glow']) loops[n] = loop(n); }
}
export function play(n, v = 1, rate = 1) { if (!music || muted) return; const s = cx.createBufferSource(), g = cx.createGain(); s.buffer = bufs[n]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(master); s.start(); }
export function level(n, v, rate) { const l = loops[n]; if (!l) return; if (l.last !== v) { l.g.gain.setTargetAtTime(v, cx.currentTime, .025); l.last = v; } if (rate) l.s.playbackRate.value = rate; }
export const quiet = () => ['cut', 'scrape', 'glow'].forEach(n => level(n, 0));
export function mute(m) { muted = m; if (master) master.gain.value = m ? 0 : 1; }
export const pause = h => { if (cx && music) h ? cx.suspend() : cx.resume(); };

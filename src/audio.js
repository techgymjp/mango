// 音は起動時にすべて計算して用意する。遊び始めてからの読み込みはない。
const SR = 22050; let cx, master, bufs = {}, loops = {}, muted = false, music;
const MUSIC = .5;                                  // 曲の大きさ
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
  // 夏の朝の台所の曲。ガットギターの分散和音、カリンバの旋律、丸い低音、軽い振り物。16小節で一回り
  // 木の画面の虫の声。「リーン、リーン」
  bugs: () => { const L = 6 * SR, a = new Float32Array(L); for (const [at, f, g, len] of [[.1, 3950, .5, 1.1], [1.45, 3950, .55, 1.1], [2.8, 3950, .45, 1.1], [.9, 4420, .16, 1.5], [3.4, 4420, .2, 1.5], [4.3, 3950, .5, 1.1], [4.9, 3300, .10, .9]]) for (let i = 0; i < len * SR; i++) { const t = i / SR, u = t / len; a[(at * SR + i | 0) % L] += g * sin(PI * u) ** 1.3 * sin(TAU * f * t) * (.35 + .65 * (.5 + .5 * sin(TAU * 27 * t)) ** 2); } return a; },
  music: async () => {
    const beat = 60 / 92, bar = beat * 4, L = Math.round(bar * 16 * SR), a = new Float32Array(L), hz = m => 440 * 2 ** ((m - 69) / 12);
    let sd = 5; const r = () => (sd = sd * 16807 % 2147483647) / 1073741823.5 - 1;
    const put = (at, n, f) => { const s = Math.round(at * SR); for (let i = 0; i < n; i++) a[(s + i) % L] += f(i); };
    const guitar = (at, m, g, len = 1.9) => { const N = Math.round(SR / hz(m) - .5), d = new Float32Array(N); let y = 0, k = 0, last = 0; for (let i = 0; i < N; i++) d[i] = y += (r() - y) * .42; const n = len * SR | 0; put(at, n, i => { const v = d[k]; d[k] = (v + last) * .4975; last = v; k = (k + 1) % N; return v * g * Math.min(1, (n - i) / 2500); }); };
    const kalimba = (at, m, g) => { const f = TAU * hz(m) / SR; put(at, 1.5 * SR | 0, i => { const t = i / SR; return g * Math.min(1, t * 350) * (sin(f * i) * exp(-t * 3.4) + .22 * sin(f * 2 * i) * exp(-t * 5) + .16 * sin(f * 5.4 * i) * exp(-t * 26)) * Math.min(1, (1.5 - t) * 8); }); };
    const bass = (at, m, len) => { const f = TAU * hz(m) / SR, n = len * SR | 0; put(at, n, i => { const t = i / SR; return .20 * Math.min(1, t * 90) * Math.min(1, (n - i) / 1500) * exp(-t * 1.5) * (sin(f * i) + .35 * sin(2 * f * i) * exp(-t * 4)); }); };
    const shake = (at, g) => { let y = 0; put(at, .07 * SR | 0, i => { const x = r(); y += (x - y) * .5; return (x - y) * g * Math.min(1, i / 300) * exp(-i / SR * 55); }); };
    // 和音（ヘ長調）と、旋律 [拍, 音]
    const C = { F: [41, 57, 60, 64, 67], Dm: [38, 57, 60, 65, 69], Gm: [43, 58, 62, 65, 69], C7: [36, 58, 60, 64, 67], Bb: [46, 57, 62, 65, 69], Am: [45, 55, 60, 64, 67], C: [48, 55, 60, 64, 70] };
    const chord = ['F', 'Dm', 'Gm', 'C7', 'F', 'Dm', 'Bb', 'C', 'Bb', 'Am', 'Gm', 'F', 'Bb', 'Am', 'Gm', 'C7'];
    const tune = [[[0, 81], [1.5, 79], [2, 77], [3, 72]], [[.5, 74], [1.5, 77], [2, 81]], [[0, 82], [1.5, 81], [2, 79], [3, 74]], [[.5, 76], [2, 79]], [[0, 81], [1.5, 79], [2, 77], [3, 84]], [[.5, 81], [1.5, 77], [2.5, 74]], [[0, 77], [1, 79], [2, 81], [3.5, 82]], [[0, 79]],
      [[1, 86], [1.5, 84], [2.5, 82]], [[0, 84], [2, 79]], [[1, 82], [1.5, 81], [2.5, 79]], [[0, 81], [2, 77]], [[1, 74], [1.5, 77], [2.5, 82]], [[0, 81], [1.5, 79], [2.5, 76]], [[0, 77], [1, 74], [2, 70]], [[0, 72], [2, 76], [3, 79]]];
    for (let b = 0; b < 16; b++) {
      const o = b * bar, c = C[chord[b]], up = b > 7 ? 1.12 : 1;
      bass(o, c[0], beat * 1.6); bass(o + beat * 2.5, c[0] + (b % 2 ? 7 : 0), beat * 1.3);
      [[0, 1], [.5, 3], [1.5, 2], [1.5, 4], [2, 3], [3, 2], [3, 4], [3.5, 3]].forEach(([k, i]) => guitar(o + k * beat + r() * .006 + .008, c[i], .155 * up * (1 + r() * .15)));
      for (const [k, m] of tune[b]) kalimba(o + k * beat + .01 + r() * .006, m, .125);
      for (let k = 0; k < 8; k++) shake(o + k * beat / 2, k % 2 ? .045 : .02);
      if (b % 3 === 2) await new Promise(q => setTimeout(q));
    }
    // 部屋の響き
    const w = a.slice(); for (const [d, g] of [[.043, .16], [.071, .13], [.113, .10], [.167, .07], [.241, .045]]) { const n = d * SR | 0; let y = 0; for (let i = 0; i < L; i++) { y += (w[(i - n + L) % L] - y) * .35; a[i] += y * g; } }
    return a;
  }
};
export async function loadSounds(progress) {
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  cx = new A(); master = cx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(cx.destination);
  const k = Object.keys(jobs);
  for (let i = 0; i < k.length; i++) {
    const d = await jobs[k[i]](), b = cx.createBuffer(1, d.length, SR); b.getChannelData(0).set(d); bufs[k[i]] = b;
    progress((i + 1) / k.length); await new Promise(r => setTimeout(r));
  }
}
const loop = (n, v = 0) => { const s = cx.createBufferSource(), g = cx.createGain(); s.buffer = bufs[n]; s.loop = true; g.gain.value = v; s.connect(g); g.connect(master); s.start(); return { s, g }; };
export function unlock() {
  if (!cx) return; if (cx.state !== 'running') cx.resume();
  if (!music) { music = loop('music', 0); duck(1); for (const n of ['cut', 'scrape', 'glow', 'bugs']) loops[n] = loop(n); }
}
export function play(n, v = 1, rate = 1) { if (!music || muted) return; const s = cx.createBufferSource(), g = cx.createGain(); s.buffer = bufs[n]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(master); s.start(); }
export function level(n, v, rate) { const l = loops[n]; if (!l) return; if (l.last !== v) { l.g.gain.setTargetAtTime(v, cx.currentTime, .025); l.last = v; } if (rate) l.s.playbackRate.value = rate; }
// 手ごたえが頼りの時は、曲を下げて「コツッ」を聞こえやすくする
export const duck = (v, t = .4) => { if (music) music.g.gain.setTargetAtTime(v * MUSIC, cx.currentTime, t); };
export const quiet = () => ['cut', 'scrape', 'glow'].forEach(n => level(n, 0));
export function mute(m) { muted = m; if (master) master.gain.value = m ? 0 : 1; }
export const pause = h => { if (cx && music) h ? cx.suspend() : cx.resume(); };

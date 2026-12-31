// 花の図鑑。写真ではなく、切り口と線の形そのものを残し、見る時に咲かせ直す。
import { C } from './config.js';
import { setKind } from './shape.js';
import { Cheek } from './bloom.js';
const r3 = x => Math.round(x * 1000) / 1000, L = ['ax', 'ay', 'tx', 'ty', 'L', 'q', 'd'];
export const album = {
  a: [],
  load(get, set) {
    try { this.a = JSON.parse(get('album')) || []; } catch { this.a = []; } if (!Array.isArray(this.a)) this.a = [];
    this.save = () => { while (this.a.length > C.album.max) this.a.shift(); set('album', JSON.stringify(this.a)); };
  },
  add(k, tree, kind) { this.a.push({ t: Date.now(), k: kind, w: tree ? 1 : 0, s: k.sd, y: r3(k.yaw), c: Array.from(k.cut, r3), l: k.lines.map(o => L.map(q => r3(o[q]))), n: k.chips || 0, b: r3(k.to) }); this.save(); },
  kind: e => C.kinds[e.k] ? e.k : 'apple',
  grow(e) {
    setKind(this.kind(e));
    const k = new Cheek(Float32Array.from(e.c), e.y, e.s); k.lines = e.l.map(o => Object.fromEntries(L.map((q, i) => [q, o[i]]))); k.build();
    for (let i = 0; i < e.n; i++) k.chip(); k.b = k.to = e.b; k.stiff = C.kinds[this.kind(e)].stiff * (e.w ? C.soft.stiff : 1); for (const c of k.cells) c.b = e.b; k.pose(); return k;
  }
};

// 今日の1玉。日付（世界共通のUTC）から決まるので、どこで開いても同じ実になる。
import { C } from './config.js';
export const today = () => Math.floor(Date.now() / 864e5);
export function daily(d = today()) {
  let s = (d * 2654435761) >>> 0; const r = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, mix = ([a, b]) => a + (b - a) * r();
  const K = Object.keys(C.kinds), k = K[Math.floor(r() * K.length)], V = C.kinds[k];
  return { d, k, th: mix(V.thick), tw: mix(C.daily.twist) * (r() < .5 ? -1 : 1), g: mix(V.gram), yaw: mix([.95, 1.9]) * (r() < .5 ? -1 : 1) };
}

// 「落ちました」の知らせ。アプリの中だけで動き、希望した人にだけ届く。
// 端末の中で時刻を予約するだけで、どこにも送らない。アプリを開いている間は予約を消し、閉じる時に入れ直す。
import { C } from './config.js';
import { plugin } from './native.js';
const L = plugin('LocalNotifications'); let want = false, ok = false, store;
const granted = async f => { try { ok = (await L[f]()).display === 'granted'; } catch { ok = false; } return ok; };
// 夜に落ちた実は、朝になってから知らせる
export function polite(ms) {
  const d = new Date(ms), h = d.getHours(), [night, morning] = C.tell.quiet; if (h < night && h >= morning) return ms;
  if (h >= night) d.setDate(d.getDate() + 1); d.setHours(morning, 0, 0, 0); return d.getTime();
}
export const tell = {
  can: !!L, get on() { return want && ok; },
  async load(s) { store = s; want = !!s.get('tell'); if (L) await granted('checkPermissions'); },
  // 押された時に初めて、端末に許可を求める。断られたら false
  async toggle() { if (this.on) { want = false; store.set('tell', ''); return true; } if (!await granted('requestPermissions')) return false; want = true; store.set('tell', 1); return true; },
  // 閉じる直前に呼ぶ。待たずに頼み切らないと、間に合わないことがある
  book(fruits, text, name) {
    if (!L || !this.on) return; const at = new Set(fruits.filter(o => o.net && o.fall > Date.now() && o.fall < 8e15).map(o => polite(o.fall))); if (!at.size) return;
    const quiet = () => { };
    L.createChannel({ id: 'tree', name, importance: 3, vibration: true }).catch(quiet);
    L.schedule({ notifications: [...at].map((t, i) => ({ id: i + 1, title: text, body: '', channelId: 'tree', isExactNotification: false, schedule: { at: new Date(t).toISOString(), allowWhileIdle: true } })) }).catch(quiet);
  },
  clear() { if (!L) return; L.cancelAll().catch(() => { }); L.removeAllDeliveredNotifications().catch(() => { }); granted('checkPermissions'); },
  onTap(f) { L?.addListener('localNotificationActionPerformed', f); }
};

// アプリ（Capacitor）の中だけで使う機能。Web 版では何もしない。
const cap = window.Capacitor;
export const NATIVE = !!cap?.isNativePlatform?.();
export const plugin = n => NATIVE ? cap.Plugins?.[n] : null;
export const APP = window.APP || { ads: 'test', version: '' };        // scripts/build-web.js がアプリ用に作る
const base64 = b => new Promise((ok, ng) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = ng; r.readAsDataURL(b); });
// 端末の共有メニューを開く。写真は、いったん一時フォルダーに置いてから渡す
export async function shareSheet(text, url, file) {
  let uri = ''; try { uri = (await plugin('Filesystem').writeFile({ path: file.name, data: await base64(file), directory: 'CACHE' })).uri; } catch { }
  try { await plugin('Share').share(uri ? { text: text + '\n' + url, files: [uri] } : { text, url }); } catch { }
}

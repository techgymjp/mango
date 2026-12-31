// ストアの掲載文を確かめ、docs/store/listings/listings.json にまとめる：node scripts/check-listings.mjs [言語コード…]
// <言語コード>.txt の形：1行目 アプリ名、2行目 簡単な説明、3行目 空、4行目から 詳しい説明
import { readFileSync as rd, writeFileSync as wr, existsSync } from 'node:fs';
import { text } from '../src/i18n.js';
export const CODE = { ja: 'ja-JP', en: 'en-US', es: 'es-ES', pt: 'pt-BR', de: 'de-DE', fr: 'fr-FR', it: 'it-IT', ko: 'ko-KR', 'zh-Hant': 'zh-TW', id: 'id', ru: 'ru-RU', vi: 'vi', tr: 'tr-TR', th: 'th', ar: 'ar', hi: 'hi-IN', bn: 'bn-BD', ur: 'ur', sw: 'sw', ta: 'ta-IN' };
const D = 'docs/store/listings/', only = process.argv.slice(2), out = {}; let bad = 0; const ng = (c, s) => { bad++; console.log('  NG', c, s); };
// ゲームの中の言葉（品種と遊びの名前）は、画面の表記とそろえる
const WORDS = ['v_apple', 'v_pelican', 'v_namdok', 'v_alphonso', 'v_dasheri', 'v_langra', 'day', 'stall', 'tree', 'album'];
for (const [l, c] of Object.entries(CODE)) {
  if (only.length && !only.includes(c)) continue; if (!existsSync(D + c + '.txt')) { ng(c, 'ファイルがない'); continue; }
  const [title, short, gap, ...r] = rd(D + c + '.txt', 'utf8').replace(/\r/g, '').trimEnd().split('\n'), full = r.join('\n').trim(), t = text(l), all = title + '\n' + short + '\n' + full;
  if (title.length > 30 || !title) ng(c, 'アプリ名 ' + title.length); if (short.length > 80 || !short) ng(c, '簡単な説明 ' + short.length); if (gap) ng(c, '3行目が空でない');
  if (full.length < 3300 || full.length > 4000) ng(c, '詳しい説明 ' + full.length);
  for (const w of WORDS) if (!full.toLocaleLowerCase(l).includes(t[w].toLocaleLowerCase(l))) ng(c, 'ゲーム内の言葉がない：' + t[w]);
  if (/\p{Extended_Pictographic}/u.test(all)) ng(c, '絵文字'); const x = all.match(/無料|gratis|gratuit|grátis|kostenlos|\bfree\b|무료|免費|бесплатн|miễn phí|ücretsiz|bedava|ฟรี|مجان|मुफ़्त|मुफ्त|फ्री|বিনামূল্যে|ফ্রি|مفت|\bbure\b|இலவச|No\. ?1|#1|fruit ninja|太陽のタマゴ|miyazaki|宮崎/i); if (x) ng(c, '使えない言葉：' + x[0]);
  out[c] = { title, short, full }; console.log(c, title.length, short.length, full.length);
}
if (!only.length && !bad) { wr(D + 'listings.json', JSON.stringify(out, null, 1) + '\n'); console.log('listings.json を作りました', Object.keys(out).length, '言語'); }
process.exitCode = bad ? 1 : 0;

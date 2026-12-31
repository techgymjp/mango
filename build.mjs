// 言語ごとのページを作る：node build.mjs
import { readFileSync as rd, writeFileSync as wr, mkdirSync } from 'node:fs';
import { LANGS, RTL, text } from './src/i18n.js';
const MODS = ['config', 'shape', 'bloom', 'gl', 'audio', 'i18n', 'tree', 'album', 'seed', 'daily', 'native', 'ads', 'tell'];
const base = 'https://techgymjp.github.io/mango/', tpl = rd('src/page.html', 'utf8'), v = Date.now().toString(36);
const url = l => l === 'ja' ? base : `${base}${l.toLowerCase()}/`;
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const alternates = LANGS.map(l => `<link rel="alternate" hreflang="${l}" href="${url(l)}">`).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${url('en')}">`;
for (const l of LANGS) {
  const t = text(l), root = l === 'ja' ? './' : '../';
  const m = { ...Object.fromEntries(Object.entries(t).map(([k, s]) => [k, esc(s)])), lang: l, page: l, dir: RTL.includes(l) ? 'rtl' : 'ltr', url: url(l), base, root, v, alternates,
    title: esc(l === 'ja' ? 'マンゴー：花咲きカットの果物切りゲーム' : l === 'hi' ? t.name + ': Mango Game' : l === 'en' ? 'Mango Game: Cut & Bloom' : t.name),
    // 更新直後に新旧のファイルが混ざらないよう、読み込む部品すべてに版の印を付ける
    preload: `<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(MODS.map(f => [`${root}src/${f}.js`, `${root}src/${f}.js?v=${v}`])) })}</script>\n` + MODS.map(f => `<link rel="modulepreload" href="${root}src/${f}.js?v=${v}">`).join('\n') };
  const h = tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => m[k]);
  if (l !== 'ja') mkdirSync(l.toLowerCase(), { recursive: true });
  wr(l === 'ja' ? 'index.html' : `${l.toLowerCase()}/index.html`, h);
}
wr('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${LANGS.map(l => `<url><loc>${url(l)}</loc></url>`).join('\n')}\n</urlset>\n`);
wr('.nojekyll', '');

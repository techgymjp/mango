// Web 版の控えと、アプリ（Android）に使うファイルを www/ にまとめる。アプリ用は --app を付ける
// src/ を変えたら、先に node build.mjs（npm run pages）でページを作り直しておく
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..'), out = path.join(root, 'www'), app = process.argv.includes('--app');
fs.rmSync(out, { recursive: true, force: true });
const pages = fs.readdirSync(root).filter(d => d !== 'www' && fs.existsSync(path.join(root, d, 'index.html')));
// アプリは最初のページ1枚で全言語を切り替えるので、言語別のページと、シェア用の画像は入れない
for (const f of ['index.html', 'src', 'assets', ...(app ? [] : [...pages, 'sitemap.xml'])]) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
// Google Play 用のビルドでは本番の広告を使う
const mode = process.env.ADMOB_MODE === 'production' ? 'production' : 'test';
const version = process.env.VERSION_CODE ? `v${process.env.VERSION_NAME || require('../package.json').version} (build ${process.env.VERSION_CODE})` : 'dev';
for (const f of fs.readdirSync(path.join(out, 'assets'))) if (!(app ? ['icon.png', 'title.woff2', 'title-font-LICENSE.txt'] : ['icon.png', 'title.woff2', 'title-font-LICENSE.txt', 'ogp.jpg']).includes(f)) fs.rmSync(path.join(out, 'assets', f));
if (app) {
  // Web 版だけの要素は、隠すのではなくファイルから取り除く
  const edit = (f, fn) => { const p = path.join(out, f), a = fs.readFileSync(p, 'utf8'), b = fn(a); if (a === b) throw new Error('変わらなかった: ' + f); fs.writeFileSync(p, b); };
  edit('src/main.js', s => s.split('\n').filter(l => !l.includes('@web-only')).join('\n'));   // 撮影とテスト用の __m
  edit('index.html', s => s.split('\n').filter(l => !/^<(link rel="(canonical|alternate)"|meta (property="og:|name="twitter:))/.test(l)).join('\n')
    .replace('</head>', `<script>window.APP=${JSON.stringify({ ads: mode, version })}</script>\n</head>`));
  fs.rmSync(path.join(out, 'src', 'page.html'));
}
console.log(`www/ を作りました (${app ? 'app' : 'web'}, ads: ${mode}, version: ${version})`);

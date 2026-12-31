# マンゴー

見えない種すれすれに切り、裏返して花を咲かせる、縦画面の3Dゲーム（段階1の試作）。

- 遊ぶ：https://techgymjp.github.io/mango/
- 数値の調整：`src/config.js`
- 文言（20言語）：`src/i18n.js`
- ページの作り直し：`node build.mjs`（`src/page.html`、文言、JS、CSS を変えたら実行する）
- 手元で動かす：`python3 -m http.server` で開く。`?debug` で内部の状態を見られる

外部ライブラリは使っていない。題名の書体は Mochiy Pop One（SIL OFL 1.1、`assets/title-font-LICENSE.txt`）。

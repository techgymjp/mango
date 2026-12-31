# マンゴー

見えない種すれすれに切り、裏返して花を咲かせる、縦画面の3Dゲーム（段階1の試作）。

- 遊ぶ：https://techgymjp.github.io/mango/
- 数値の調整：`src/config.js`
- 自分の木：`src/tree.js`、花の図鑑：`src/album.js`（どちらも遊ぶ人の端末の中だけに保存）
- 木の早回し：`?fast` を付けると1日が1分で過ぎる。`?hour=18` で時刻の光を試せる
- 品種：`src/config.js` の `kinds`（形、種、手ごたえ、色。今は仮の値）
- 今日の1玉：`src/daily.js`（UTCの日付から決まる。日本では朝9時に切り替わる）
- 種のまわりをかじる：`src/seed.js`、屋台と写真：`src/main.js`
- 文言（20言語）：`src/i18n.js`
- ページの作り直し：`node build.mjs`（`src/page.html`、文言、JS、CSS を変えたら実行する）
- 手元で動かす：`python3 -m http.server` で開く。`?debug` で内部の状態を見られる

外部ライブラリも、画像や音の素材も使っていない（質感、影、効果音、BGM はすべて `src/gl.js` と `src/audio.js` で計算している）。題名の書体は Mochiy Pop One（SIL OFL 1.1、`assets/title-font-LICENSE.txt`）。

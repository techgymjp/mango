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

## Android アプリ

[Capacitor](https://capacitorjs.com/) で、ゲームのファイルをアプリの中に入れている（オフラインで遊べる）。パッケージ名は `jp.techgym.mango`。構成は techgymjp/jet-fighter の `docs/ANDROID_PORTING.md` と同じ。

- 動作確認用の APK（テスト広告）：https://github.com/techgymjp/mango/releases/tag/android-latest
- APK を直接：https://github.com/techgymjp/mango/releases/latest/download/mango.apk

<img src="docs/apk-qr.png" alt="リリース画面の QR コード" width="180">

- `main` に push すると `.github/workflows/android.yml` が APK を作り、上のリリースに載せる
- GitHub Secrets に `ANDROID_KEYSTORE_BASE64`、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_KEY_ALIAS`、`ANDROID_KEY_PASSWORD` を登録すると、Google Play 用の署名付き AAB（`mango-release-aab`）もできる。鍵とパスワードは、リポジトリに入れない
- 手元で作る：`npm ci` → `node build.mjs` → `npm run android:sync` → `npm run android:open`
- アプリだけの機能（共有、戻るボタン）：`src/native.js`、`src/main.js`。ストアの素材と掲載文：`docs/store/`（掲載文を直したら `node scripts/check-listings.mjs` で確かめて `listings.json` を作り直す。登録と申請は techgymjp/play-publisher の Actions）

### 「落ちました」の知らせ（アプリだけ）

「自分の木」の画面で「落ちたら、知らせる」を押した人にだけ届く（最初はオフ。許可もその時に初めて求める）。端末の中で予約するだけで、サーバーは使わない。夜10時から朝7時に落ちた実は、朝7時に知らせる（`src/config.js` の `tell`）。正確なアラームの権限は使わないので、少し遅れて届くことがある。`src/tell.js`。

### 広告（アプリだけ。Web 版には出ない）

| 種類 | 出す場面 |
| --- | --- |
| バナー | 題名、遊び方、ポーズ、結果の画面 |
| 全画面 | 遊び始める時、題名にもどる時（遊び方、ポーズ、結果から）、ポーズからの再開、もう一度・次の実へ |
| リワード | 皮が破れた時、破れる前に戻す（1玉1回。`src/config.js` の `ads`。屋台では出さない） |

広告ユニット ID は `src/ads.js`、アプリ ID は `android/app/src/main/res/values/strings.xml`。ID を空にした種類は、本番のビルドでは出ない。本番の広告を自分で押さないこと。

ゲーム本体は、外部ライブラリも、画像や音の素材も使っていない（質感、影、効果音、BGM はすべて `src/gl.js` と `src/audio.js` で計算している）。題名の書体は Mochiy Pop One（SIL OFL 1.1、`assets/title-font-LICENSE.txt`）。

## ライセンス

All rights reserved. 著作権はテックジム株式会社に帰属します。無断での複製・改変・再配布、Web サイトやアプリとしての公開を禁止します。ただし、テックジムの受講生が学習目的で複製・改変することは許可します（商用利用は不可。詳しくは `LICENSE`）。

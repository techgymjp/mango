// Google AdMob の広告。アプリの中だけで動き、Web 版では何もしない。
import { NATIVE, plugin, APP } from './native.js';
const UNITS = {
  // Google 公式のテスト用広告ユニット
  test: { banner: 'ca-app-pub-3940256099942544/9214589741', inter: 'ca-app-pub-3940256099942544/1033173712', reward: 'ca-app-pub-3940256099942544/5224354917' },
  // 本番の広告ユニット。空にした種類は、本番では出ない
  production: { banner: 'ca-app-pub-6411535997477460/3748579134', inter: 'ca-app-pub-6411535997477460/7496252456', reward: 'ca-app-pub-6411535997477460/8861305012' }
};
const RETRY = 20000, Ad = plugin('AdMob'), testing = APP.ads !== 'production', ids = UNITS[testing ? 'test' : 'production'];
const on = NATIVE && !!Ad && Object.values(ids).some(Boolean);
let ready = false, showing = false, privacy = false, sound = () => { };
const done = {}, slot = {
  inter: { load: () => Ad.prepareInterstitial({ adId: ids.inter, isTesting: testing }), show: () => Ad.showInterstitial() },
  reward: { load: () => Ad.prepareRewardVideoAd({ adId: ids.reward, isTesting: testing }), show: () => Ad.showRewardVideoAd() }
};
// 先に読み込んでおく。失敗したら、少し待ってやり直す
function prepare(k) {
  const s = slot[k]; if (!ready || !ids[k] || s.loaded || s.busy) return; s.busy = true;
  s.load().then(() => { s.loaded = true; }, () => setTimeout(() => prepare(k), RETRY)).finally(() => { s.busy = false; });
}
function finish(k, r) { if (!done[k]) return; const f = done[k]; done[k] = null; showing = false; sound(true); prepare(k); clearTimeout(timer); timer = setTimeout(sync, 350); f(r); }   // バナーは、次の画面に変わってから
// 読み込めていなければ、広告を出さずにすぐ先へ進む
function show(k) {
  if (!ready || !slot[k].loaded || showing) return Promise.resolve(false);
  showing = true; slot[k].loaded = false; sync(); sound(false);
  return new Promise(ok => { done[k] = ok; slot[k].show().catch(() => finish(k, false)); });
}
async function init() {
  try { await Ad.initialize({ initializeForTesting: testing }); } catch { return; }
  // EU などで必要な同意の確認。確認そのものに失敗した時は、同意のいらない地域とみなして続ける
  try {
    let c = await Ad.requestConsentInfo(); if (c.status === 'REQUIRED' && c.isConsentFormAvailable) c = await Ad.showConsentForm();
    ready = c.canRequestAds !== false; privacy = c.privacyOptionsRequirementStatus === 'REQUIRED';
  } catch { ready = true; }
  let won = false; const l = (e, f) => Ad.addListener(e, f);
  l('bannerAdSizeChanged', i => { height = i?.height || 0; space(); }); l('bannerAdFailedToLoad', () => { height = 0; space(); });
  l('interstitialAdDismissed', () => finish('inter', true)); l('interstitialAdFailedToShow', () => finish('inter', false));
  l('onRewardedVideoAdShowed', () => { won = false; }); l('onRewardedVideoAdReward', () => { won = true; });
  l('onRewardedVideoAdDismissed', () => finish('reward', won)); l('onRewardedVideoAdFailedToShow', () => finish('reward', false));
  prepare('inter'); prepare('reward'); sync();
}
// ---- バナー。題名、遊び方、ポーズ、結果の画面だけに出す
let want = false, made = false, seen = false, height = 0, timer = 0;
const space = () => document.documentElement.style.setProperty('--banner', (seen ? height : 0) + 'px');
function sync() {
  if (!ready || !ids.banner) return; const w = want && !showing; if (w === seen) return; seen = w; space();
  if (!w) Ad.hideBanner().catch(() => { });
  else if (made) Ad.resumeBanner().catch(() => { });
  else { made = true; Ad.showBanner({ adId: ids.banner, adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 0, isTesting: testing }).catch(() => { made = seen = false; space(); }); }
}
const start = on ? init() : Promise.resolve();
export const ads = {
  on, start, get showing() { return showing; }, get privacy() { return privacy; }, get canReward() { return ready && !!slot.reward.loaded && !showing; },
  onSound: f => { sound = f; },
  banner(v) { if (!on) return; want = v; clearTimeout(timer); timer = setTimeout(sync, 60); },   // 画面が切り替わる途中の、ちらつきを避ける
  inter: () => show('inter'), reward: () => show('reward'),
  options: () => Ad.showPrivacyOptionsForm().catch(() => { })
};

// 調整する数値は、すべてここにまとめる。長さの単位は「実の幅の半分 = 1」。
export const C = {
  fruit: { thin: 0.8, wide: 1.0, tall: 1.25 },
  seed: {
    thick: [0.13, 0.19],   // 種の厚み（半分）。玉ごとにこの幅で変わる
    wide: 0.66, tall: 0.98,
    visibleFruits: 2       // 最初の何玉、種を見せるか
  },
  cut: {
    slide: 0.09,           // この深さまでのめり込みなら、刃が種の上をすべる
    speed: 4.5,            // 刃が下りる最高の速さ
    slideSpeed: 1.6,       // 種をこすっている時の速さ
    near: 0.05,            // 平均のすき間がこれ以下なら「すれすれ」
    max: 0.62
  },
  score: {
    fast: 6, slow: 1.5,    // 指の速さ（毎秒）。fast で浅く、slow で深くなる
    shallow: 0.35, deep: 0.88,
    follow: 0.22,          // 深さが指の速さに追いつく時間（秒）
    glow: 0.76,            // 皮の裏が光り始める深さ
    tear: 1.0,             // 破れる深さ
    minLines: 4, maxLines: 16
  },
  bloom: {
    dome: 0.62, splay: 1.3,
    popAt: 0.7,            // ここまで押すと「ぷるん」と開ききる
    tooFast: 7.5,          // これより急に押すと角が欠ける
    stiff: 150, damp: 7,   // 果肉の角の揺れ（ばねの強さ、止まりやすさ）
    vary: 0.45             // 角ごとの揺れのばらつき
  },
  weight: [240, 300],      // 1玉から取れる実（グラム）
  render: { phoneRatio: 1.5, pcRatio: 2, minRatio: 0.9 }
};

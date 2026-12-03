/* 手勢辨識：一筆畫分辨三種記號（座標為球場正規化座標，y 往底線遞增）
   圈＝繞回起點附近；勾＝一個明顯轉折且終點比起點高；斜線＝夠直的一筆
   認不出來時回傳 null，交給畫面上的按鈕手動指定 */
export function recognize(pts) {
  if (!pts || pts.length < 4) return null;
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let path = 0;
  for (let i = 1; i < pts.length; i++) path += d(pts[i - 1], pts[i]);
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  if (size < 0.05 || path < 0.1) return null; // 太小，當成誤觸
  const A = pts[0], B = pts[pts.length - 1];
  const chord = d(A, B);
  // 累積轉向角：圈接近 360°，勾只有一個轉折，直線幾乎為 0
  let turn = 0;
  for (let i = 2; i < pts.length; i++) {
    const a1 = Math.atan2(pts[i - 1][1] - pts[i - 2][1], pts[i - 1][0] - pts[i - 2][0]);
    const a2 = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
    let dd = a2 - a1;
    while (dd > Math.PI) dd -= 2 * Math.PI;
    while (dd < -Math.PI) dd += 2 * Math.PI;
    turn += dd;
  }
  if (Math.abs(turn) > 4.4) return "o";                     // 圈（畫不滿也算）
  if (chord / size < 0.45 && path / size > 2.2) return "o"; // 圈（有閉合）
  const cl = Math.max(chord, 1e-6);
  let maxPerp = 0, corner = null;
  for (const q of pts) {
    const t = Math.abs((B[0] - A[0]) * (A[1] - q[1]) - (A[0] - q[0]) * (B[1] - A[1])) / cl;
    if (t > maxPerp) { maxPerp = t; corner = q; }
  }
  if (maxPerp / cl > 0.22 && corner && corner[1] > A[1] && corner[1] > B[1] && B[1] < A[1]) return "v"; // 勾
  if (chord / path > 0.75) return "x"; // 斜線
  return null;
}

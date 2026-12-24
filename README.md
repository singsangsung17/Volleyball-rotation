# 排球輪轉板

給排球隊用的輪轉與站位工具。排好場上六個人、選一種攻守模式（4-2 攔中、4-2 副攻、6-2、5-1），就能看到六輪在發球、接發、防守時每個人該站哪裡，並自動檢查接發站位是否合法。也可以在定點頁微調每個站位、在比賽時用手畫記號記錄每一球，最後輸出整張輪轉表圖片。

線上網址：https://volleyball-rotation-azure.vercel.app/

## 在自己電腦上跑起來

需要先安裝 [Node.js](https://nodejs.org/)（22 版以上）。

```bash
npm install
npm run dev
```

終端機會顯示 `Local: http://localhost:5173/`，用瀏覽器打開這個網址就能使用。修改程式後畫面會自動更新。

## 常用指令

| 指令 | 用途 |
|---|---|
| `npm run dev` | 啟動開發用的網站（http://localhost:5173/） |
| `npm test` | 執行所有測試（Vitest） |
| `npm run lint` | 檢查程式寫法（ESLint） |
| `npm run build` | 產生正式版網站到 `dist/`；會先自動執行 `npm run css` |
| `npm run css` | 重新編譯 Tailwind，產生 `public/tw.css`；在 JSX 新增 Tailwind class 後要執行 |

## 資料夾結構

| 資料夾 | Layer | Package | 內容 |
|---|---|---|---|
| `src/ui/`、`src/App.jsx` | 人機互動層 | 畫面 | 畫面元件（`components/Court.jsx`、`components/CourtEditor.jsx`）與主畫面 `App.jsx` |
| `src/domain/team/` | 問題領域層 | 隊伍與陣容 | 模式與位置表、切換模式、團隊預設值（`team.js`）；定點（`anchors.js`） |
| `src/domain/rotation/` | 問題領域層 | 輪轉站位 | 輪轉、站位計算、合法性檢查（`rotation.js`） |
| `src/domain/match/` | 問題領域層 | 比賽記錄 | 比賽記錄與統計（`match.js`）、手勢辨識（`gesture.js`） |
| `src/data/` | 資料管理層 | 資料存取 | 存檔讀寫與舊版存檔升級（`storage.js`） |
| `src/foundation/` | 基礎層 | 基礎 | 共用常數：角色、模式、號位、顏色、字型（`constants.js`） |

依賴方向只能由上往下：畫面 → 資料存取 → 問題領域 → 基礎。問題領域層裡，「輪轉站位」與「比賽記錄」可以依賴「隊伍與陣容」，「隊伍與陣容」只依賴基礎層。這些規則由 `src/__tests__/architecture.test.js` 檢查。

## 資料存在哪裡

所有資料（團隊、名單、定點、比賽記錄）都存在瀏覽器的 localStorage，**每台裝置、每個瀏覽器各自一份**，不會上傳到任何伺服器，也不會在裝置之間同步。清除瀏覽器的網站資料、或使用無痕模式，資料就會消失。

目前還沒有匯出／匯入備份的功能。現在能匯出的只有「全圖」頁的輪轉表圖片（PNG），它不能拿來還原資料。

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

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Tailwind

index.html 的 Tailwind 改為本機 `public/tw.css`（Tailwind CLI v3 編譯，含 preflight），
不再從 CDN 載入，所以斷網也能正常顯示。
若之後在 JSX 新增 Tailwind class，要執行 `npm run css` 重新產生。

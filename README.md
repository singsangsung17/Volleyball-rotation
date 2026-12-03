## 資料夾結構

| 資料夾 | Layer | 內容 |
|---|---|---|
| `src/foundation/` | Foundation | 共用常數：角色、模式、號位、顏色、字型（`constants.js`） |
| `src/domain/` | Problem Domain | 排球規則與計算：定點（`anchors.js`）、輪轉與站位（`rotation.js`）、比賽記錄與統計（`match.js`）、手勢辨識（`gesture.js`）、團隊預設值（`team.js`） |
| `src/data/` | Data Management | 存檔讀寫與舊版存檔升級（`storage.js`） |
| `src/ui/` | Human–Computer Interaction | 畫面元件（`components/Court.jsx`、`components/CourtEditor.jsx`）；主畫面 `src/App.jsx` |

依賴方向只能由上往下：ui → data → domain → foundation。data 不依賴 ui，domain 不依賴 data 與 ui。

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

# 排球解析度

Volley Resolution，學生球隊訓練與比賽決策支援系統。

安排練習、排陣容、記比賽，再看分數丟在哪、練習有沒有變好。排好場上六個人、選一種攻守模式（4-2 砲中（舉砲中）、4-2 砲中（舉中砲）、4-2 兩邊、5-1 單舉、6-2 砲中背），就能看到六輪在發球、接發、防守時每個人該站哪裡，並自動檢查接發站位是否合法。也可以在定點頁微調每個站位，最後輸出整張輪轉表圖片。

使用順序：建立隊伍、輸入球員資料、排陣容、新增比賽（名稱、日期、第幾局必填）、記分、看分數丟在哪。記分有兩種：「按兩下」選怎麼得分或失分再點一個名字；「用畫的」一下一下畫記號。

線上網址：https://volleyball-rotation-azure.vercel.app/

## 在自己電腦上跑起來

需要先安裝 [Node.js](https://nodejs.org/)（22 版以上）。

```bash
npm install
npm run dev
```

終端機會顯示 `Local: http://localhost:5173/`，用瀏覽器打開這個網址就能使用。修改程式後畫面會自動更新。

## 用 container 跑整套系統（前端、後端、MySQL）

需要先安裝 [Docker Desktop](https://www.docker.com/products/docker-desktop/)。

1. 把 `.env.example` 複製成 `.env`，把兩個密碼改成自己的。`.env` 不會進 GitHub。
2. 執行：

```bash
docker compose up -d --build --wait
```

3. 用瀏覽器打開 http://localhost:8080/ 。

| container | 內容 | 預設 port | 改哪裡 |
|---|---|---|---|
| `web` | 前端網頁（nginx），把 `/api/` 轉給後端 | 8080 | `.env` 的 `WEB_PORT` |
| `api` | 後端（Node.js、Express），程式在 `server/` | 3000 | `.env` 的 `API_PORT` |
| `mysql` | MySQL 8.4，資料表在 `server/db/schema.sql` | 3306 | `.env` 的 `MYSQL_PORT` |

三個 port 都只開放給這台電腦。停止用 `docker compose down`，資料會留著；`docker compose down -v` 會把資料庫一起刪掉。

想看資料庫裡的資料，執行下面這行再輸入 `.env` 裡的 `MYSQL_PASSWORD`：

```bash
docker compose exec mysql mysql --default-character-set=utf8mb4 -u volleyball -p volleyball
```

`node docker/smoke.mjs` 會檢查三個 container 能不能一起運作。它只在資料庫是空的時候執行，會留下測試資料，做完用 `docker compose down -v` 清掉。

## 大家一起更新（線上網址）

管理員開啟共用後，傳一條專屬連結給每個隊友。大家記的比賽會自動合在一起，每一局寫上是誰記的、什麼時候更新。沒有設定下面兩個環境變數時，這個功能不會出現。

1. 開一個跟 MySQL 相容的線上資料庫，例如 [TiDB Cloud](https://tidbcloud.com/) 的 Starter，地區選東京。
2. 在 Vercel 專案的 Settings → Environment Variables 填這兩個，再重新部署。**這兩個都是機密，不要寫進程式、GitHub 或任何對話。**

| 名稱 | 內容 |
|---|---|
| `DATABASE_URL` | 資料庫的連線字串，`mysql://帳號:密碼@主機:4000/資料庫`。也可以改用 `TIDB_HOST`、`TIDB_PORT`、`TIDB_USER`、`TIDB_PASSWORD`、`TIDB_DATABASE` |
| `SHARE_CODE` | 開通碼，自己想一串 16 個字以上的英文數字。只有管理員需要知道 |

3. 打開網頁，在選隊伍的頁面按「我來管理，開始共用」，輸入開通碼。資料表會自動建立。

| 資料 | 誰看得到 | 誰能改 |
|---|---|---|
| 名單（名字、背號）、管理員排的陣容和定點 | 拿到連結的人 | 管理員 |
| 比賽和每一局 | 拿到連結的人 | 記的人和管理員 |
| 身高等數值、志願、一句話、防守範圍 | 本人、管理員、教練 | 管理員 |
| 自己試排的陣容 | 只有自己這台裝置 | 自己 |

- 權限由伺服器檢查，隊友的裝置收不到別人的身體數值。個人數據是用比賽記錄算的，畫面上只給本人、管理員和教練看。
- 資料庫只存連結的雜湊值，不存連結本身。連結可以換新或作廢。
- 同一局有兩個人記，兩份都留，比分和數據只算球數多的那一份。
- 同一筆被改兩次時，最後改的為準；比賽和局的舊內容留在 `shared_history`。
- 用 container 跑的時候沒有開放這個功能，那邊還是整份存檔同步。

程式：`api/index.js`（Vercel 的進入點）、`server/src/share*.js`（權限、讀寫、資料表）、`src/data/share.js`（跟伺服器同步）、`src/data/shareItems.js`（把存檔拆成一筆一筆）。連真的資料庫測試：`SHARE_TEST_URL=mysql://… npx vitest run shareDb`。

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
| `src/ui/`、`src/App.jsx` | 人機互動層 | 畫面 | 畫面元件（`components/Court.jsx`、`components/CourtEditor.jsx`）、新的頁面（`pages/`：球員、比賽、記分、結果）與主畫面 `App.jsx` |
| `src/domain/team/` | 問題領域層 | 隊伍與陣容 | 模式與位置表、切換模式、團隊預設值（`team.js`）；定點（`anchors.js`） |
| `src/domain/rotation/` | 問題領域層 | 輪轉站位 | 輪轉、站位計算、合法性檢查（`rotation.js`） |
| `src/domain/match/` | 問題領域層 | 比賽記錄 | 比賽和局（`game.js`）、按兩下記分和結果統計（`quick.js`）、用畫的記分與統計（`match.js`）、手勢辨識（`gesture.js`） |
| `src/data/` | 資料管理層 | 資料存取 | 存檔讀寫與舊版存檔升級（`storage.js`）、跟後端同步（`remote.js`） |
| `server/` | 後端 | 後端 | API（`app.js`）、存檔與資料表互轉（`mapping.js`）、讀寫 MySQL（`repository.js`）、資料表（`db/schema.sql`） |
| `src/foundation/` | 基礎層 | 基礎 | 共用常數：角色、模式、號位、顏色、字型（`constants.js`） |

依賴方向只能由上往下：畫面 → 資料存取 → 問題領域 → 基礎。問題領域層裡，「輪轉站位」與「比賽記錄」可以依賴「隊伍與陣容」，「隊伍與陣容」只依賴基礎層。這些規則由 `src/__tests__/architecture.test.js` 檢查。

## 資料存在哪裡

**線上網址和 `npm run dev`**：所有資料（隊伍、球員、定點、比賽記錄）都存在瀏覽器的 localStorage（開啟「大家一起更新」的那一隊會另外存進線上資料庫），**每台裝置、每個瀏覽器各自一份**，其他資料不會上傳到任何伺服器，也不會在裝置之間同步。清除瀏覽器的網站資料、或使用無痕模式，資料就會消失。

**用 container 跑的時候**：瀏覽器照樣存一份，另外同步一份進 MySQL。

- 打開網頁時，如果別台裝置存了新的資料、這台沒有還沒存進去的修改，就用資料庫的那一份。
- 後端或資料庫連不上時，網頁照常使用，畫面會提醒；連上後自動補存。
- 資料庫每存一次版本號就加一。兩台裝置都改過時不會互相蓋掉，畫面會請使用者選要留哪一份。
- 沒有登入，也不會把兩份修改合在一起。

### 匯出與匯入備份

在「選擇團隊」畫面最下方的「資料備份」：

- **匯出備份**：下載 `排球解析度備份-YYYYMMDD.json`，裡面是所有團隊、名單、定點與比賽記錄。建議定期匯出，或換裝置、清除瀏覽器資料之前先匯出。
- **匯入備份**：選擇之前匯出的 `.json` 檔。匯入會**覆蓋目前所有資料**：選好檔案後按鈕會變成「再按一次確認匯入」，3 秒內再按一次才會套用並立刻存檔。舊版程式匯出的備份會自動升級；不是本程式的檔案、或版本比目前程式新的備份會被拒絕，現有資料不受影響。

「全圖」頁輸出的輪轉表圖片（PNG）只能看，不能拿來還原資料。

### 畫面上方的提示

- **紅色**「自動存檔失敗……」：資料可能沒有存進瀏覽器（例如空間已滿）。請先匯出備份；下一次存檔成功後提示會自動消失。
- **黃色**「這份資料在另一個分頁被修改了……」：同一台裝置開了兩個以上的分頁。出現提示後，這一頁會暫停自動存檔，「儲存」、「匯入備份」與「清除儲存並還原預設」也會停用；請按「重新整理」載入最新資料。
- **黃色**「這台裝置的資料是比較新的版本存的……」：瀏覽器裡的資料來自比較新的程式，這一頁讀不出來，會先顯示預設隊伍。原本的資料不會被改動，自動存檔、「儲存」與「清除儲存並還原預設」都會停用；請按「重新整理」更新網頁。真的要改用舊備份時，仍可用「匯入備份」並再按一次確認，這會覆蓋比較新的資料。

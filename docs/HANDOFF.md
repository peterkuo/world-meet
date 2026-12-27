# world-meet 專案交接

## 狀態總覽

- **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**
- **目前版號**：`v001 · Beta`（`version.js` 嚴格保持 `const RELEASE = 'v001';`，頁首低調顯示 `v001 · Beta by TaiOne`）
- **專案路徑**：`C:\projects\webApp\world-meet`（獨立 Git 儲存庫，分支 `main`）
- **預計公開網址**（待 GH 發布員建倉啟用 Pages）：`https://peterkuo.github.io/world-meet/`
- **預計統計路徑**：GoatCounter `https://taione.goatcounter.com/count` → `/world-meet/`
- **公開目錄名稱**：已填妥 `tools/directory-names.json` 完整 18 語系名稱（並通過 `validateDirectoryNames` 驗證）
- **本機測試清單（Local）**：待下方收尾登記 `catalog.mjs --add world-meet` 與 `--refresh`

## 目標與使用情境

- 對標 World Time Buddy / Savvy Time / Every Time Zone（Top 100 #030｜生產力與商業辦公）。
- 解決痛點：免費版限 4 個城市、廣告干擾多。
- 80/20 核心體驗：開箱即有 5 個城市範例（偵測使用者時區＋台北、東京、倫敦、紐約、舊金山，去重），零廣告、不限城市數量、24 小時橫向時間軸＋滑桿同步拖曳、黃金重疊時段（全員核心工時）與最佳折衷推薦、一鍵複製多時區邀請文字、隱私安全分享連結（`#tz=...` 不含會議名稱）、`.ics` 行事曆匯出、JSON 備份／還原。

## 使用者已確認偏好、專案例外與原因

- **當次明確授權**：依使用者指示直接完成實作、自動化驗收、本機 Git 首次提交、`tools/directory-names.json`、`docs/HANDOFF.md`（標註待 GH 發布）、登記 Local `catalog.mjs` 與釋鎖；**禁止**本對話執行 `gh repo create`、`gh-throttle.mjs`、`git push` 或修改 `webApps`。
- **Beta `v001` 語言範圍**：依 `publishing.md` Beta 期規則與需求，UI 先提供 `en` + `zh-TW` 雙語（不支援語系嚴格回退至 `en`）；`tools/directory-names.json` 已齊備 18 語系。轉正移除 `Beta` 前需補齊 18 語系 UI 並通過 Persona QA。
- **R053 分享二分**：歸類為「帶參數設定／成果生成器型」，主畫面保留「複製邀請文字」唯一主強調色按鈕及「分享連結」、「匯出 .ics」。
- **裝置與排版**：全裝置 RWD。桌機（`>= 900px`）採經典 24 欄橫向矩陣對齊；手機（`< 900px`）採零水平溢位的堆疊城市卡片＋可拖曳 24 小時迷你條＋拇指滑桿。

## 檔案分工、資料保存、版本與快取機制

- `index.html` / `style.css` / `app.js`：主介面、無印低彩度視覺 Tokens、DST 精確換算、黃金重疊演算法、邀請文字／分享連結／`.ics` 匯出、JSON 備份與 Undo Toast（`popover="manual"` Top Layer）。
- `cities.js`：離線內建 90+ 全球城市中英對照與別名（含印度 `+5:30`、尼泊爾 `+5:45`、紐芬蘭 `-3:30` 等半小時／45 分時區），並於執行期安全整合 `Intl.supportedValuesOf('timeZone')`。
- `locales.js`：繁中／英文雙語介面字典與嚴格主語系回退。
- `sw.js` / `site.js` / `download.js` / `versions.js` / `version.js`：沿用 `webapp-kit` 瀏覽器自動查版與主畫面手動更新隔離機制、GoatCounter `/world-meet/` 統計（僅正式站線上頂層可見時觸發一次）、單檔下載與歷史版本按需載入。
- `localStorage` 鍵：`world-meet:state:v1`（含 `schemaVersion: 1`，全程 `try/catch` 包裝並驗證損毀降級）；語系鍵 `language`。會議名稱僅留記憶體，不寫入分享連結與統計。
- `offline.html`：由 `node tools/offline.mjs`／`prepare-preview.mjs` 產製之離線單檔，內嵌完整 MIT LICENSE、`cities.js`、`locales.js`、`version.js`、`app.js` 與 CSS，外部連結僅放行 `#feedback` 與 `#moreTools` 精確前綴。

## 本次更新的通用偏好與規範查核

- 開工查核日期：2026-12-26；已完整閱讀 `C:\projects\webApp\AGENTS.md`、`webapp-kit/AGENTS.md`、`START.md`、`publishing.md`、`docs/TASTE.md`、`design.md`、`languages.md`、`legal.md`、`template/*`。
- `docs/WEBAPP-RULES.md` 規則快照與 `.webapp-kit` 基準皆已建立。

## GH 發布員待辦清單（單線建倉與 Pages 發布）

1. 以 `gh-throttle` 單線冷卻建立公開儲存庫 `<owner>/world-meet`（`main` 分支，GitHub Pages 來源為 `main` 根目錄）。
2. 設定 GitHub About（英文簡述：`Ad-free cross-timezone meeting planner with unlimited cities, golden overlap hours, and one-click invites.`）與 Website `https://peterkuo.github.io/world-meet/`。
3. 推送 `main`，啟用並驗證 Pages 部署（確認首頁、`version.js`、`offline.html`、GoatCounter 路徑 `/world-meet/`）。
4. 投遞 `directory-queue` 並由 `webApps` 窗口同步公開清單（18 語系名稱取自 `tools/directory-names.json`，加註 `Beta` 標籤）。

## 本機預覽、測試與建置指令

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## 已測項目與結果、實機待測項目

- **靜態與單元測試（`node --test tools/verify.mjs`）**：**22/22 PASS**（含 JS 語法、無重複 `id`、雙語標籤完整、無寫死根路徑、離線單檔外部連結白名單、SW 隔離快取、GoatCounter 隱私隔離、18 語系 `directory-names.json`、城市 IANA 時區有效性、DST 冬夏季與印度 `+5:30`／尼泊爾 `+5:45`／跨日位移驗算）。
- **共用庫靜態與混沌測試**：`stability-lint world-meet` **PASS (0 error, 0 warn)**；`stability-smoke world-meet` **PASS (5/5 gates)**。
- **無頭瀏覽器（Microsoft Edge CDP）實測**：`1280×800` 桌機、`390×844` 手機、0 `console.error` / `pageerror` / HTTP ≥ 400、零水平溢位、零被遮擋或過小按鈕、滑桿與桌機 24 欄對齊截圖目測確認；完成核心流程（新增至 7 城市、移除＋Undo、12H 切換、會議標題不寫入分享連結、`2026-07-15` 夏季 DST Hash 還原、`localStorage` 損毀自癒、`file://` 開啟 `offline.html` 內嵌授權與雙語切換）。
- **實機待測**：iPhone / iPad Safari 加入主畫面、觸控拖曳 24 小時條與安全區頂部間距；Android Chrome 安裝與剪貼簿權限；正式站上線後 GoatCounter 後台入帳確認。

## 已知限制與下一步

- Beta 期尚未翻譯其餘 16 種 UI 語系，轉正移除 `Beta` 標記前需補齊並通過 5 角色黑盒假人驗貨（Persona QA）。
- 尚未支援多組命名團隊清單切換（目前透過 JSON 匯出／匯入覆蓋進階需求，維持主畫面 80/20 極簡）。
- 尚未建立 GitHub 遠端倉與 Pages，統一交由「GH 發布員」單線發布。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T16:39:21.674Z
- **GitHub 儲存庫**：https://github.com/peterkuo/world-meet（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/world-meet/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs world-meet --sync --queue` 投遞至 `webApps` 待合批收錄。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。

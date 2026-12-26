# world-meet 專案規則

此為獨立的 GitHub Pages 純靜態 Web App：**跨時區會議規劃 World Meet**。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。用繁體中文（台灣）溝通。

- 每次施工先從共用庫執行 `node tools/audit.mjs changes world-meet`（若已登記）核對規範差異，再按順序讀本專案 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（必先讀第一層願景／憲法／真人原話與第二層技術真相）、`docs/RIGHTS.md` 與 Git 狀態。
- **產品定位與核心紅線（Top 100 #030）**：對標 World Time Buddy / Savvy Time / Every Time Zone，主打「不限城市數量（破除免費版 4 城市限制）、零廣告、零後端、3 秒即開、黃金重疊時段／最佳折衷推薦、一鍵複製多時區邀請文字與 `.ics` 匯出、100% 離線可用」。
- **Beta `v001` 語言範圍說明**：依 `publishing.md` Beta 期規定與當次需求，`v001 · Beta` 先提供 `en` 與 `zh-TW` 雙語 UI（未支援之瀏覽器首選語系嚴格回退至 `en`）；`tools/directory-names.json` 已填妥完整 18 語系公開目錄名稱。轉正移除 `Beta` 前須補齊 18 語系 UI 並通過 5 角色黑盒假人驗貨（Persona QA）。
- **分享歸類（R053）**：本工具屬「帶參數設定／成果生成器」，主畫面提供「複製邀請文字」主按鈕與「分享連結」（僅編碼 `#tz=...` 非私人參數，絕不含會議名稱）、「匯出 .ics」。
- **隱私與備份**：所有城市清單與偏好只存本機 `localStorage`（`world-meet:state:v1`），會議名稱僅留記憶體且絕不編入網址或統計；「？」內提供一鍵 JSON 備份匯出／匯入與 Undo 重設。
- **交付指令**：修改後先跑 `node tools/prepare-preview.mjs`、`node --test tools/verify.mjs` 與瀏覽器煙霧測試；預覽用 `node tools/preview.mjs`。嚴守 **新 App 首發 GH 單線解耦**，未獲指示不自行執行 `gh repo create` 或推送。

# ARCHITECTURE

## 建置
`build.py` 讀 `src/shell.html`，將 `/*CSS*/` 換成 `base.css + p_new.css`，`/*JS*/` 換成 `JS` 列表（`p_consts, p_depts, p_engine, p_3dbase, p_3d, p_game, p_ui, p_ai, p_sandbox, p_tail`）。輸出 `dist/index.html`（Artifact）同 `dist/standalone.html`（瀏覽器、GitHub Pages）。three.js r128 由 cdnjs 載入（Artifact 白名單）；載唔到照開，冇 3D。

## 引擎 `shopStep(s, nz)`（p_engine.js）
`nz = {d: 客量隨機倍數, r: 隨機函數}`。分 12 段：
1. 落單：每類客 × 每週次數 × 季節 × 客量；計單量、金額、行數、文員分鐘（按渠道，AI 之後同冇 AI 兩套）。
2. 工時需要：`need0`（冇 AI）同 `need`（AI 之後），六個崗位。
3. 人手：自己職位 → 寫字樓互頂 → 老闆（扣管理時間，按 `pri`）→ 剩低變 `f < 1`。司機時數受車數限。
4. 結果：漏單率、錯單（收單＋執錯）、齊貨率、送到、遲到、營業額、投訴。
5. 毛利（`GM0 + 開局調整 + 採購 AI 比價`）、損耗、凍房壞機（隨機）。
6. 執笠走數：每類客按年執笠率走，佢欠嘅應收只收返一成半；收數 L3 減少損失。
7. 應收帳：入帳、到期後每週收、週齡後移；舊數另計（`s.oldAR`）。
8. 入貨、存貨、應付帳。
9. 開支 14 項（人工、強積金、老闆底薪、租、電、保險、宣傳、車、油、告票、AI、平台佣金、雜項、透支利息）。`profit` 同 `cf` 分開。
10. 體驗分 → 口碑 → 流失同新客；資料質素隨收單同倉務 AI 慢慢升。
11. 人手自動調整（沙盒 `adjust`、隔籬行 `hire`）。
12. 年結：核數同利得稅（法團／非法團兩級制）。之後 `s.cash += cf + oneoff`；透支額用晒再多 $3 萬就結業。

## 沙盒（p_sandbox.js）
`compute()` 跑主模擬（連隔籬行）、8 種做法、10 項敏感度（每項兩次）、150 次蒙地卡羅、4 種商業模式，約 190 次一年模擬，瀏覽器約 1 秒。`sbRender()` 每次撳掣重算重畫，保留側欄捲動位置。分頁：總覽、AI 崗位、人手同工時、現金同收數、比較同風險、商業模式、數據同假設。

## 遊戲（v0.2 起）
- 模式 `MODE`：`title`（主選單，背景係 `G.title = 1` 嘅真遊戲）、`game`、`sandbox`。`body` class 跟住變，CSS 決定顯示邊啲層。
- 狀態 `G`（可以 JSON 存檔，key `aiws_wholesale_v03`）：`sc`、`seed`、`day`、`t`（分鐘）、`speed`、`paused`、`s`（引擎店）、`wk`（今週引擎結果）、`cash0`、`custs`、`orders`、`plan`、`hireQ`、`log`、`aiDay`、`panel`。
- 主循環 `clockLoop`：`tick` 推時間（1× 每秒 12 分鐘）→ `update3D` → 每 0.25 秒 `renderGameUI`（各區 `setHTML` 只喺內容變咗先寫）。
- 一週：星期一 00:00 `startWeek()` → `shopStep` → `G.wk` → 引擎 log 入日誌 → `syncCusts` 跟引擎客數加減客。
- 一日：14:00 `genOrders`（按 `G.wk` 單量同比率抽）→ 每張單到時間入、處理（AI 或文員）、漏單 → 23:00 截單 `buildPlan` `pickSched` → 執好 → 05:00 起出車 → 到站 `done／late／undel`，寫客戶星數同故事 → 18:00 收工結數。
- 3D：`buildShop()` 用 `shopKey()`（開局＋車數＋員工）判斷要唔要重砌；車 `W3.vehs` 狀態機 `bay → pull → road → out → back → park`；員工 `W3.figsW`。

# 平衡同測試

每次改完：
1. `python3 build.py`，再抽 `<script>` 用 `new Function` 做語法檢查（build 後一行指令，見 CHANGELOG）。
2. 改過數值就跑 `node tests/balance_test.js`（`-v` 印商業模式），要印 `balance ok`。檢查：顧問組合唔會死而且好過唔用 AI；一人公司唔用 AI 老闆超過 60 個鐘；老店唔改會蝕；示範店有審核好過冇審核；種子可重現；漏斗每步唔多過上一步；應收應付存貨唔負；現金對數（`cf + oneoff`）。
3. `python3 tests/smoke_test.py`（加 `shots` 截圖去 `shots/`），要印 `errs []`。內容：淺色深色、四個開局 × 七個分頁、所有預設掣、商業模式、審核、重抽、售價滑桿、崗位詳情；1100、820、420 闊度冇橫向溢出；內容冇 NaN／undefined。
4. 要 Python playwright 同 /usr/bin/google-chrome。
5. `python3 tests/game_test.py`（加 `shots` 截圖；加 `no3d` 跳過 3D 部分），要印 `errs []`。要 `npm install three@0.128.0` 喺 `/tmp/three`（測試將 cdnjs 轉去本地檔）。內容：3D 日、夜、天光前、行緊、近鏡門面（swiftshader）；四個開局 × 所有 dock 面板同子目錄、推 15 日、部署 AI、顧問、拖站（`DragEvent` dispatch）、請人、請走、客戶故事、時鐘逐分鐘、空白鍵、Esc、返主選單、繼續存檔、沙盒來回；1100、820、420 闊度。全套約 8 分鐘，用 `nohup` 喺背景跑。
6. v0.4 起 `game_test.py` 加埋：落手做選項規則（60 次隨機、四個場景）、四個場景由頭做到尾（時間唔郁、介面收埋、做完解鎖）、逐個事件開彈窗揀選項、追數、年度總結、成長、法規、成果報告、參觀隔籬（切換同還原）、存檔讀返、示範模式 12 步。推時間嘅測試要設 `G.autoEv = 1`，否則事件彈窗會擋住之後嘅撳掣。
8. **Windows（v0.37.0）**：瀏覽器、three.js、暫存資料夾、Python、Node 嘅路徑由 `tests/_env.py` 揀（Linux 照舊 `/usr/bin/google-chrome`、`/tmp`；Windows 用 Chrome 或 Edge、`%TEMP%`）。可以用環境變數 `AIWS_CHROME`、`AIWS_THREE`、`AIWS_NODE` 指定。要先 `pip install playwright`、`playwright install chromium`（冇 Chrome 時用佢）、three.js r128 放 `%TEMP%\three\node_modules\three\build\three.min.js`。冇 Python 都可以用 `tools\build.ps1` build、`tools\serve.ps1` 開 http://localhost:8765/，喺瀏覽器 console 跑 `game_test.py` 入面某一段嘅 JS。
9. 排車結果固定（v0.37.0）：同一個種子、同一個開局，第 0 日截單排車結果每次一樣；如果唔一樣，先睇 `PLAN_EV.hit`（保險時限觸發咗幾多次）同有冇新 code 讀路線快取（AI_HANDOFF 150、151）。
7. 遊戲同隔籬行對照（`/tmp/late.py` 做法）：同一種子、唔出事件，12 週遲到率、體驗分、利潤應該差唔多；v0.4 試過遊戲遲到率比引擎高一倍（排程太緊），已改做「同自動排程比較」嘅回饋。

## 面板超出框檢查（v0.9.1）

逐個面板、逐個分頁、1440／1100／820 三個闊度、四個開局，搵內容超出面板（`.pbody` 要左右捲）或者超出有邊框嘅卡片嘅元素。腳本做法：喺每個分頁對 `.pbody` 入面每個元素比較 `getBoundingClientRect()` 同最近有邊框嘅上層，SVG 內部同 `position:absolute` 嘅唔計。`game_test.py` v0.9.0、v0.9.1 有部分檢查。

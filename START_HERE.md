# START HERE：AI 重構食材批發

hoslab 用嚟拍片嘅經營模擬網頁遊戲，非牟利。市場香港，餐飲食材批發（凍肉、冰鮮、乾貨、蔬果、醬料，供應茶餐廳、酒樓、飯堂、酒店）。介面用香港粵語書面語繁體，唔用 emoji。

而家版本：v0.34.1（2026-12-09，撳掣唔再自動向下捲）；v0.34.0（2026-12-08，員工更表、每日單量按星期幾變）；v0.33.1（2026-12-08，下晝轉貨溫規則、下晝更換更同更表）；v0.33.0（2026-12-08，第二日時間、司機凌晨更同下晝更、空間同車隊、司機同車平衡）；v0.32.2（2026-12-08，新選項改分段掣、修 three.js 警告）；v0.32.1（2026-12-08，隔日貨下晝送）；v0.32.0（2026-12-08，替更司機、鎖匙收貨、修正排車用錯休息名單）；v0.31.3（2026-12-08，增長係數加預警指標同 SGR）；v0.31.2（2026-12-08，增長曲線同增長係數）；v0.31.1（2026-12-08，兼職 AI 顧問、財務預測同建議）；v0.31.0（2026-12-08，AI 模型揀平價或者自建、建置費調低、隧道費對返運輸署）；v0.30.8（2026-12-08，行過嘅灰色路半透明）；v0.30.7（2026-12-08，行過嘅路變灰、修地圖唔更新）；v0.30.6（2026-12-08，送完變淡、行過嘅路變淡）；v0.30.5（2026-12-08，地圖撳車號睇成條路線）；v0.30.4（2026-12-08，改職責下星期一先計入、寫預計）；v0.30.3（2026-12-08，夜更裝車喺更入面唔使補水）；v0.30.2（2026-12-07，English 版全部轉英文）；v0.30.1（2026-12-07，斷貨可以用倉存頂）；v0.30.0（2026-12-07，經營提示卡、事件字眼修正、安全存量、買車當資產）；v0.29.1（2026-12-07，左下工時按職位分色同頂替）；v0.29.0（2026-12-07，夜更倉務直接裝車）；v0.28.4（2026-12-07，拎走街道環境聲）；v0.28.3（2026-12-07，主選單去走系列連結、暫停系列入口網站）；v0.28.2（2026-12-06，現金升但利潤負嘅提示）；v0.28.1（2026-12-06，右上現金「本週每日」講清楚）；v0.28.0（2026-12-06，就快過期貨預設處理步驟）；v0.27.2（2026-12-06，文員改職責、酒店試單按酒店自己張單計）；v0.27.1（2026-12-06，關咗每日自動調車唔再照租、講明日租車點嚟）；v0.27.0（2026-12-06，錄影同前後對比、字幕、挑戰四關同排行榜、新年劇情、系列入口、壓縮地圖、測試同時跑）；v0.26.0（2026-12-06，禁區時段、司機食飯、下晝更、天氣、錯單補送、合約價、逐件存貨）；v0.25.0（2026-12-06，HOS LAB 聯絡卡、跟車派車同告票、AI 覆核、轉型路線、成本測試）；v0.24.0（2026-12-06，用你間公司開局、崗位診斷、AI 維護、ERP、單據流、三分鐘挑戰）；v0.23.0（2026-12-06，拍片模式、新手任務、三個存檔位同匯出匯入、快測試）；v0.22.0（2026-12-06，畫面同錢對得上、司機工時、隧道費、冇收到貨改聽日）；v0.21.1（2026-12-05，地圖顯示提貨目的地、路線同時間）；v0.21.0（2026-12-05，回程提貨、員工職位介紹）；v0.20.2（2026-12-05，路上突發入經營策略、所有事件加「按上次做」）；v0.20.1（2026-12-05，租咗嘅上落貨位睇到幾時生效同效果、時間表變形修正）；v0.20.0（2026-12-05，營運流程一頁、逐間客分級、AI 營業回覆、同一日有冇 AI 比較、面板說明、手機檢查）；v0.19.0（2026-12-05，下晝第二轉、餐廳收貨時間、分貨類運力、司機即日病假、路上突發）；v0.18.0（2026-12-05，地圖揀車去區、WASD、車隊做唔做到、上限同保障運力、營業承諾、客戶分級策略）；v0.17.2（2026-12-05，交通唔再卡死、工廈封頂、時段運力改善建議）；v0.17.1（2026-12-04，AI 總覽直接揀級、撳名睇工作流）；v0.17.0（2026-12-04，客人心理、管理心理、老闆偏差）；v0.16.0（2026-12-04，每日自動調車、時段運力、分段送貨收費）；v0.15.2（2026-12-04，時間倍數掣唔再撳唔到）；v0.15.1（2026-12-04，篩選列同全部玻璃面板磨砂加強）；v0.15.0（2026-12-04，dock 分組、分頁分組、篩選列、搵功能）；v0.14.2（2026-12-04，財務總成本、保本達成、預計淨利潤）；v0.14.1（2026-12-04，早要嘅站唔再俾遲要嘅站拖遲、新車新人到位重新排、送貨點唔喺高速、線貼路）；v0.14.0（2026-12-04，生意 › 客點解揀我哋、營業做乜、售價水平）；v0.13.3（2026-12-03，路線唔再兜來兜去、星期一唔再下晝先出車）；v0.13.2（2026-12-03，裝車時間表畫出等執貨、講清楚點解拉長）；v0.13.1（2026-12-03，新買嘅車唔再卡入隔籬牆、員工面板買車有齊五種、車轆唔再插入車身）；v0.13.0（2026-12-03，排程車卡收埋同篩選、提早裝車、凌晨返工交通）；v0.12.0（2026-12-03，凍冷唔同格、冷車同雙溫車、易碎乾貨、生意 › 我哋賣乜）；v0.11.0（2026-12-03，每單貨嘅類型重量箱數、車空間、司機年資、排程顯示收款）；v0.10.1（2026-12-03，養車成本：保養、凍櫃機、輪胎、壞車、車齡）；v0.10.0（2026-12-03，車種同裝貨規則：凍車、常溫貨車、van，乾貨唔入凍車）；v0.9.1（2026-12-03，顧問自動推下一步、面板唔超出框、保費跟規模、客戶試算表）；v0.9.0（2026-12-03，空間面板、上落貨位限制裝車、外判送貨、日租車、估算要幾多架車）；v0.8.12（2026-12-02，彈出數字唔再暗、星期日全部人放假同五日工作周）；v0.8.11（冇司機嘅車唔出車）；v0.8.10（送完嘅車去支援快遲到嘅單）；v0.8.9（揀區時區界喺馬路上面）；v0.8.8（揀區即顯示嗰區路線、站名同要求時間）；v0.8.7（做唔切藍橙紅、排程唔遲先近先、送完半透明）；v0.8.6（夜晚光管、地圖預設簡化分區同區牌、路線要撳顯示）；v0.8.5（送貨 AI L2 用真實路程同收貨時間排車、同人手排法比較）；v0.8.4（地圖縮放唔再卡、開地圖唔畫 3D）；v0.8.3（全港地圖、canvas 底圖唔再卡、十八區分區）；v0.8.2（送貨地圖改用 OpenStreetMap 真實街道、谷歌地圖式底圖、沿街道行車跟單程路）；v0.8.1（2D 送貨路線地圖、實時車位、喺地圖拖站、按距離計送貨時間、排程拖站即刻顯示）；v0.8.0（2026-12-01，客戶信用風險、平價凍肉事件、讀單樣本、訪問稿 `docs/INTERVIEW.md`）；v0.7.0（存貨入貨、員工特質士氣、限期任務、對手店、工時拆解、收入線、示範 15 步、GitHub 網站 https://kenteechow.github.io/ai-food-wholesale/ ）；v0.6.2（AI 顧問版面重做）；v0.6.1（2026-11-29，環境聲同貨車聲、所需音效表 `docs/SOUNDS.md`）；v0.6.0（2026-11-28）：跟新 skill 規條：AI 分「節省時間／增加收入／慳成本」三組（加七個附加崗位、可以跳級降級停用、每週帳單）、事件三個版本同連鎖對手、經營策略（生意面板）、營業日同公眾假期、開局目標條、轉崗減鐘、年結圖表、彈數字、音效同背景音樂（重用維修店檔）、三種語言、落手做安全聲明同熟練度。之前有：v0.5 事件、追數、落手做、挑戰、保險法規、參觀隔籬、示範、年度總結；引擎、3D 遊戲、沙盒。設計：`docs/game-design-v1.md`（v1.1，用戶已確認）。程式架構跟「AI 重構維修店」v1.8.3。

**第一次接手請先讀 `HANDOFF.md`**。用戶要求：每次對話有改動，接手嘅 AI 都要更新 `HANDOFF.md`，規則喺佢第 0 節。

| 想搵 | 去邊 |
|---|---|
| 完整交接 | `HANDOFF.md` |
| 規則同陷阱 | `AI_HANDOFF.md` |
| 架構 | `docs/ARCHITECTURE.md` |
| 功能清單 | `docs/FEATURES.md` |
| 數字同來源 | `docs/GAME_DATA.md` |
| 設計同用戶決定 | `docs/game-design-v1.md` |
| 改動記錄 | `docs/CHANGELOG.md` |
| 估算同未做 | `docs/KNOWN_ISSUES.md` |
| 點測試 | `docs/BALANCE_AND_TESTING.md` |

| 系統 | 檔案 → function |
|---|---|
| 常數、客戶類型、渠道、貨品、季節、車、職位、開局、商業模式 | `src/p_consts.js` → `CTYPE` `CHAN` `CAT` `seasonOf` `VEH` `ROLES` `SCEN` `MODELS` `profitsTax` |
| 六個 AI 崗位、顧問建議組合 | `src/p_depts.js` → `DEPTS` `SMART` |
| 每週模擬 | `src/p_engine.js` → `newShop` `shopStep` `simulate` `summarize` `deployAI` `oneOff` `severance` `arAging` |
| 沙盒介面 | `src/p_sandbox.js` → `compute` `sbRender` 同各個 `*HTML`、`lineChart` `funnelChart` `tornadoChart` `histChart` `agingBar` |
| 社會背景 | `src/p_consts.js` → `SOC` `SOC_SENS` `HOLW` `socAt` `socDem` |
| 3D 共用（由維修店抽出） | `src/p_3dbase.js` → `makeFig` `figWalk` `bindCam` `camSmooth` `bldFade` `lightPool` `streetLamp` `makeCar` `trafficStep` `shadowize` |
| 3D 批發行 | `src/p_3d.js` → `init3D` `buildStreet` `buildShop` `makeTruck` `vehStep` `figsStep` `onShift` `update3D` `pickFig` `camFocus` |
| 遊戲狀態、時鐘、訂單、客戶、排程、員工、存檔 | `src/p_game.js` → `newGame` `startWeek` `tick` `genOrders` `buildPlan` `planEta` `syncCusts` `custStory` `hireCV` `dismiss` `save` `startLoop` |
| HUD、面板、主選單、彈窗、動作 | `src/p_ui.js` → `showTitle` `startGame` `renderGameUI` `renderPanel` `PDEF` `PBODY` `ACT` `moveStop` |
| AI 面板、體驗 | `src/p_ai.js` → `PBODY.ai` `rolePage` `effTable` `advRun` `flowHTML` `aiDayHTML` `PBODY.exp` |
| 事件、追數、挑戰、保險法規 | `src/p_events.js` → `EVENTS` `evPlanDay` `evFire` `dunHTML` `arCollect` `casesStep` `CHAL` `MILES` `UNLOCKS` `INS` `RULES` `weekHooks` |
| 落手做 | `src/p_hands.js` → `HSC` `hBuild` `hStart` `hRender` `hFinish` `hAnim` |
| 隔籬、總結、報告、示範、合成音效 | `src/p_demo.js` → `visitStart` `visitEnd` `yearHTML` `aiReport` `DEMO` `demoStart` `sfx` |
| 目標、假期、營業日、彈數字、彈窗排隊、事件版本、對手、經營策略、轉崗減鐘、年結圖表、落手做安全聲明 | `src/p_v06.js` → `GOALS` `HOLS` `holOf` `popNum` `popQ` `EVAR` `STRATS` `PDEF.biz` `retrainHTML` `shadowSync` `donut` `hSafeHTML` |
| 音效檔、背景音樂、音量 | `src/p_sound.js` → `SFILE` `sfxFile` `BGM` `sndHTML`；`src/sound/` |
| 存貨入貨、假期跟年份、商業模式 | `src/p_v07a.js` |
| 員工特質士氣、限期任務、對手 | `src/p_v07b.js` |
| 工時拆解、收入線 | `src/p_v07c.js` |
| 送貨路線地圖、真實街道路線、改站鎖車 | `src/p_map.js`；街道數據 `src/p_osm.js`（`tools/make_osm.py` 生成） |
| 客戶信用風險、平價凍肉、讀單樣本 | `src/p_v08.js` |
| 空間、上落貨位、外判、日租車、出車上限、賣車、估算車數 | `src/p_v09.js`；`SPACE` 等常數喺 `p_consts.js` |
| 車種同裝貨規則 | `src/p_game.js` `buildPlan`、`stopFits`；`src/p_v10.js` |
| 貨類、重量、箱數、車空間、司機年資 | `src/p_v11.js` |
| 排程收埋篩選、提早裝車、凌晨交通 | `src/p_v12.js` |
| 客點解揀我哋、營業做乜、售價水平 | `src/p_v13.js` |
| dock 分組、分頁分組、篩選列、搵功能 | `src/p_v14.js` |
| 每日自動調車、時段運力、分段收費 | `src/p_v15.js`；`TIERS` 等喺 `p_consts.js` |
| 客人心理、管理心理、老闆偏差 | `src/p_v16.js`；引擎 `pmRef`、`bond` |
| 交通防卡、工廈平台頂、時段運力改善建議 | `src/p_v17.js`（`trafficStep` 包裝、`podiumBuild`、`slotAdvice`） |
| 回程提貨、員工職位介紹 | `src/p_v21.js`（`BH_SITES`、`bhAssign`、`bhHTML`、`ROLEDESC`、`jobRolesHTML`） |
| 地圖實際結果入引擎、司機工時、隧道費、改聽日 | `src/p_v22.js`（`week22`、`drvHTML`、`redoOrder`、`bhArrive`）；`src/p_map.js` `TOLL_GV` |
| 拍片模式、新手任務、存檔位、匯出匯入 | `src/p_v23.js` |
| 自訂開局、崗位診斷、AI 維護、ERP、單據流、試作案例、換店名、三分鐘挑戰 | `src/p_v24.js`；聯絡資料 `CTA` |
| HOS LAB 聯絡卡、跟車、告票、AI 覆核、轉型、成本測試 | `src/p_v25.js`；標誌同 QR `src/p_hosimg.js` |
| 禁區、食飯、下晝更、天氣、補送、合約價、斷貨、逐件存貨 | `src/p_v26.js` |
| 錄影、字幕、挑戰關卡、排行榜、新年劇情、系列連結、背景預計路線 | `src/p_v27.js`；系列頁 `hub/series.html` |
| 地圖壓縮同解壓 | `build.py` `osmz()`、`src/p_tail.js` `osmUnzip` |
| 全套測試同時跑 | `tests/run_all.py` |
| 就快過期處理步驟 | `src/p_v28.js` |
| 夜更倉務直接裝車 | `src/p_v29.js` |
| 經營提示卡、事件字眼修正 | `src/p_v30.js` |
| 預測同建議、增長係數、AI 模型種類、兼職顧問 | `src/p_v31.js` |
| 替更司機、鎖匙收貨、隔日貨下晝送、分段掣卡 | `src/p_v32.js` |
| 第二日時間、司機更、司機同車平衡 | `src/p_v33.js` |
| 下晝轉貨溫同格位、下晝更換更、排程更表 | `src/p_v34.js` |
| 員工更表、每日單量按星期幾 | `src/p_v35.js` |
| 快測試（新版本段） | `python3 tests/quick_test.py [0.21]` |
| 營運流程、逐間客分級、AI 營業回覆、同一日比較、面板說明 | `src/p_v20.js`（`OPS`、`opsHTML`、`churnPick`、`inqList`、`cmpRun`、`PHELP`） |
| 第二轉、收貨開門時間、分貨類運力、即日病假遲到、路上突發 | `src/p_v19.js`（`trip2Assign`、`RECV`、`capGroups`、`drvLateApply`、`incFire`）；時間線停低同返倉裝貨喺 `p_map.js` `planEta` |
| 地圖揀車去區、WASD、做唔做到、上限同保障運力、營業承諾、客戶分級策略 | `src/p_v18.js`（`truckDistNow`、`mapKeyStep`、`capPlan`、`promiseHTML`、`segHTML`、`SEGO`） |
| 示範步驟 | `src/p_v07d.js`；旁白 `docs/VIDEO_SCRIPT.md` |
| 3D 繞貨架、AI 設備、落雨、對手店 | `src/p_v07_3d.js` |
| 語言 | `src/p_i18n.js` → `ZH_W` `EN_D` `EN_R` `langSet` |
| AI 附加崗位 | `src/p_depts.js` → `XDEPTS` `ALLD`；引擎 `xH`、`bill` |
| 啟動 | `src/p_tail.js` |
| 樣式 | `src/base.css`（照搬維修店），新樣式加 `src/p_new.css` 尾 |
| 建置 | `python3 build.py` → `dist/index.html`、`dist/standalone.html` |

用戶固定要求：社會背景（北上、回流）要影響生意；現實感第一（每個數合乎香港實際，估算要標明）；AI 要講真話（真實工具名、費用、限制、人把關）；崗位以清晰劃分職務為準；店名人名全部虛構；特殊客素材遲啲畀。

# AI_HANDOFF：規則同陷阱

1. 全部 JS 係全域變數，`build.py` 按 `JS` 列表次序合併。唔好用全域 function 名做區域變數名；頂層同名 function 後載入嗰個會靜靜雞覆蓋前面。
2. 一次性收支一律經 `oneOff(s, 金額, 原因)`，按字眼分類入 `s.ooBy`（`ooCat`）。`balance_test.js` 會對數。
3. 引擎唔可以掂 DOM，要喺 node 直接跑得。隨機數只可以用傳入嘅 `nz.r`，唔好用 `Math.random`。
4. **錢有兩條線**：`h.profit`（應計：賣咗就計收入，壞帳、損耗、凍房報廢都係費用）同 `h.cf`（現金：收到數、找供應商、付開支）。`s.cash` 只跟 `cf + oneoff` 郁。改任何收支要同時諗兩條線，`balance_test.js` 會用 `cf + oneoff` 對現金。
5. 應收帳 `s.ar[客戶類型]` 係 26 格週齡陣列（最後一格係 25 週或以上）。每週：當週營業額入第 0 格 → 到期（`dueWeeks(數期)`）之後每週收返一部分 → 成個陣列向後移一格。現金交收（數期 0）唔入應收。開局 `warm: 1` 會預先填穩定狀態；改 `dueWeeks` 或者收數率要同時改 `newShop` 嘅預填公式。
6. 應付帳 `s.ap` 長度 8，`supW` 週後找；`supCOD` 比例即時找。存貨 `s.inv` 跟 `invWk × cogsAvg` 慢慢調。
7. 每個 AI 崗位對應一個職位（用戶要求「以清晰劃分職務爲準」）：`DEPTS[].role` 同 `ROLES[].dept` 要對得返。加崗位要改：`DEPTS`、`ROLES`、`shopStep` 嘅 `need0`／`need`／`cap`、`SMART`、沙盒 `staffHTML`。
8. 人手分配次序（`shopStep` 第 3 段）：自己職位 → 寫字樓四個崗位（ord、cs、buy、ar）互相頂（慢一成半，記入 `cov`）→ 老闆（先扣 `owner.mgmt` 管理時間，按 `owner.pri` 次序頂，揸車要 `owner.drive` 同有空車）→ 剩低嘅變 `f[崗位] < 1`，即做唔晒。做唔晒嘅後果喺第 4 段（漏單、錯單、缺貨、遲到、送唔到）。
9. 讀崗位效果用 `lv(s, id, arr)`（有磨合）或者 `dqLv`（再按資料質素打折）；工時比例用 `keepOf`（有學習期）。唔好直接讀 `s.ai[id].lvl` 去計數。
10. AI 效果唔可以誇張。客量對體驗分嘅反應（`churnR`、`nNew`）已經調保守過兩次；改之前跑 `node /tmp` 類似嘅分解（只開一個崗位、keep 同 adjust 比較），睇清楚多賺嘅錢由邊度嚟。
11. 示範店（`allai`）用 `SCEN.allai.preAI` 預先部署（冇建置費同磨合），其他開局用 `cfg.ai`。隔籬行（`sh`）一律冇 AI、`staffing: 'hire'`；示範店嘅隔籬行用中型店班人。
12. 沙盒 `staffing: 'adjust'` 會請人（司機唔夠車會先買車）同請走年資最淺嗰個，照計一個月代通知金同 `severance()`。遊戲入面（v0.2 起）應該由玩家決定，用 `'keep'`。
13. 圖表配色：你間行 `--s1`，隔籬行 `--s2`，跌／虧 `--neg`；帳齡用 `age0`–`age3` class。文字唔用系列色。全闊卡入面嘅 SVG 要加 `narrow`（`lineChart` 用 `opt.narrow`），唔係字會放到好大。
14. 介面文字：香港粵語書面語、繁體、唔用 emoji，按鈕寫清楚撳咗會點。店名、人名虛構；AI 工具名同資料來源保留真名。
15. 用 Python `str.replace` 改 code 之前要 assert 舊字串只出現一次。
16. 季節 `seasonOf(週, 類型)`：遊戲第 1 週＝2027-01-04。節日週數寫死咗 2027 年；之後年份照用（已知簡化，見 KNOWN_ISSUES）。
17. 社會背景 `SOC` 只經 `socDem`（需求）、`so.haz`（執笠）、`so.col`（找數）、`inflC`／`inflP`（成本同售價，售價遲兩個月）入引擎。加新背景只改 `SOC`；新聞 `news: [[週, 文字]]` 會以 `soc: 1` 入 `s.log`，遊戲會彈 toast。
18. **遊戲唔准自己計錢**：`p_game.js` 嘅訂單、送貨、星數全部係由 `G.wk`（引擎嗰週結果）拆出嚟睇，唔會改 `s.cash`。要改錢就改引擎，再由 `startWeek()` 帶入遊戲。一次性收支（請人、遣散、買車、部署 AI）照用 `oneOff`，下個星期一結算。
19. 時間：`G.t` 係分鐘（0–1440，可以有小數），`tick(dm)` 每次最多推 1 分鐘，用 `cross(x)` 判斷過咗某個時刻。日界 1440 → `endDay` → `G.day++` → `dayStart`（星期一 `startWeek`）。`advance(日數)`／`jumpKey()` 都係逐分鐘行，唔好直接改 `G.t`。
20. 訂單屬於「收單嗰日」：`o.day` 晚上收、第二朝送（`o.day === G.day - 1`）。星期六晚唔收（星期日唔送）。`G.orders` 只留今日同尋日。
21. 隨機：遊戲用 `grng(n)`（局種子 × n），每張單、每週、每個 CV 用固定 n；UI 渲染唔准用隨機數。
22. 面板重畫：`renderPanel` 只喺 HTML 變咗先重砌；拖緊（`G.drag`）、撳緊（`PDOWN`）、揀緊 `<select>` 都唔重畫。撳完 `ACT` 會即刻重畫（記住清 `PDOWN`）。
23. 面板加新頁：`PDEF[id] = { t, wide, subs() }`、`PBODY[id] = sub => html`、`DOCK` 加一項。子目錄徽章係 `subs()` 每項第三個值。按鈕用 `data-act`，喺 `ACT` 加 function（`p_ai.js` 用 `Object.assign(ACT, …)`；`set` 用包住舊嗰個嘅方法擴充）。
24. 3D 門面（橫樑、招牌、捲閘箱）放 `W3.cutObjs`，預設收起，右下「門面」掣開返；冇天花嘅光管唔好畫（會浮喺半空）。
25. 主選單背景係一局 `G.title = 1` 嘅真遊戲（10× 速度），唔存檔、唔彈 toast。`startGame` 會換走佢。
26. 全域 `MODE`（'title'／'game'／'sandbox'）、`G`（遊戲）、`U`（沙盒）唔好再用做其他名。沙盒 click handler 只喺 `MODE === 'sandbox'` 先做嘢，遊戲用 `data-act`，兩邊唔好撞。
27. HUD「每月盈虧預計」用近 4 週 `profit + coldLoss` 平均 × 4.33（凍房意外係一次性，唔計入預計），唔好用單一週乘。
28. 事件 `EVENTS`：`when()` 篩走冇做嘅生意，`make()` 出內容同三個選項；選項 `f()` 只可以用 `oneOff`、`tmpAdd`（暫時，引擎 `tmpF`）、`fxSet`（長期，引擎 `fxOf`）、`loseCust`、`arCollect` 改數。每日開工 `evPlanDay` 決定（約一週一次），`tick` 入面 `evTick` 觸發。示範、主選單背景、`advance()` 用 `G.autoEv` 自動揀第一個。
29. 追數：仲做緊嘅客收返錢用 `arCollect`（應收帳變現金，唔係利潤，即時加 `s.cash` 同 `G.cash0`）；已撇帳嘅客收返錢用 `badRecover`（壞帳收回，一次性收入）。唔好撈亂，否則利潤會虛高。
30. 排程回饋：`buildPlan` 自動排嘅時候每張單記 `o.lw0`；送到時數 `lateW`（實際）同 `lw0`（自動）嘅差，下週一變 `s.playAdj` 加落引擎遲到率。唔郁排程就同引擎一樣；拖得好會減。唔好改返用絕對遲到比例（會同引擎越拉越開）。
31. 超時 `s.ot`：倉務同司機每人最多多一成二，補水 1.2 倍時薪（`cost.ot`），`s.fatigue` 令執錯多、意外（`crash` 事件）、士氣跌。`staffLoad` 嘅 `short` 係做唔晒嘅鐘數。
32. 士氣 `G.morale`：62 係中性，`s.moraleK = 1 + (士氣 − 62) × 0.0007`，影響全部員工產能。隔籬行冇士氣，所以 62 先公平。
33. 落手做：`G.lock = 1` 鎖時間（`clockLoop`、速度掣、快捷鍵、`jumpKey` 都睇 `G.lock`）；`body.m-hands` 收埋其他介面。題目喺 `hBuild`，每題三個選項：字數相差 ≤ 4、正確答案唔可以係唯一最長、只得一個啱（`tests/game_test.py` 有檢查，60 次隨機）。加新題要照呢個規則。
34. 參觀隔籬：`visitStart` 將 `G.s` 換成 `G.sh`、`G.wk` 換成隔籬最近一週，鎖時間，`buildShop` 用 `shopName()`（隔籬店名 `SH_NAME`）；`visitEnd` 還原。參觀期間 `save()` 唔存。隔籬行喺 `weekHooks('post')` 用同一套 `grng` 種子推一週。
35. 示範 `DEMO`：每步 `go()` 用 `ffTo(分鐘)`（逐分鐘行、自動揀事件）同 `advance(日)`；`G.demo` 期間唔出隨機事件同升級彈窗。示範卡 `#demo` 放喺工時面板右邊、dock 上面，闊 236px，唔可以遮住面板。
36. 音效 `sfx(kind)`：WebAudio 合成（click、close、alert、chime、good、bad），設定 `SND` 存 `localStorage` `aiws_snd`；主選單背景唔出聲。冇背景音樂。
37. 自己啲車（`W3.vehs`）喺街上要入 `W3.cars` 先會同其他車互相避；轉彎、倒車時設 `userData.hold = 1`（`trafficStep` 唔郁佢，但其他車當佢係障礙）；返倉停車用 `userData.stopX`；等出車用睇唔到嘅佔位 `vehMark`（`userData.mk`，自己車唔理）。改 `vehStep` 要保持「一架車喺一個狀態」，同 `vehReset` 可以由任何狀態擺返去。車身字用 `truckSideTex`，唔好用 `signTex` 貼成個箱身。
38. AI 崗位分 `DEPTS`（六個核心，有職位，引擎產能 loop 只用呢六個）同 `XDEPTS`（附加，冇職位，工時記落 `host` 崗位或者老闆）。凡係「所有崗位」嘅地方（費用、面板、存檔初始化、隔籬重設）一律用 `ALLD`；讀附加崗位效果用 `lvx(s, id, 數組)`，舊存檔冇呢個崗位都唔會炸。
39. 每週 AI 帳單 `hist[].bill = {time:{id:[鐘, 時薪]}, earn:{id:$}, cut:{id:$}, fee, build, err}`；畫面用 `billOf(h, k)`、`bill4(k)`。節省時間唔係現金，淨效益只計 earn + cut − fee − build − err。
40. 事件文字：`EVAR[id]` 係一列 function，每個收原本 `make()` 結果回傳要改嘅欄；用 `.replace` 改原文要確保原文真係有嗰段（測試會查每個事件最少三個版本），替換字串有 `$` 要用 function。事件、日誌、示範、彈窗唔可以寫 AI 品牌名（測試有 RX 檢查）。
41. 彈窗一律經 `popQ(html)`（有彈窗開住就排隊）；事件 `evFire` 有彈窗開住就入 `G.evQ`；`closeModal` 會逐個出。測試同示範設 `window.NOPOP = true` 唔彈目標、安全聲明、彈數字。
42. 經營策略 `G.strat[id]`（-1／冇＝每次問我）；`evFire` 遇到有策略就直接行 `o.f()`，記 `G.stStat`。加新策略：`STRATS` 加一項，事件選項次序要同 `o` 一樣。
43. 公眾假期：`HOLS`（2027 年），`holOf(day)` 用 `day % 364`（第二年起照用 2027 年日子，估）；休息日 `closedDay`；`delivDay` 已經包住（星期日睇 `G.s.days7`，下星期一先生效）。引擎每週由 `weekHooks('pre')` 收 `s.holClose`、`s.holOpen`、`s.days7`。`dateStr` 冇改（好多地方 slice 佢），假期名喺 HUD 用 `holTag` 加。
44. 對照店 `shadowSync()` 每週一抄玩家非 AI 決定（`pm`、`tmp`、`fx`、`insAdd`、`maint`、`noNew`、`ot`、`days7`、`holClose`、`holOpen`）；唔好抄 `ai`、`staff`、`rep`。
45. 聲音：`sfx(kind)` 先試檔案（`SFILE`、`sound/*.mp3`），唔得先用合成；`order`、`cash` 快進同落手做唔響；拉條用 `data-snd` + `input`／`change` 事件，唔好用 `data-act`。背景音樂要撳過一下先開始（`pointerdown`）。
46. 語言：原始碼照寫粵語；`p_i18n.js` 喺 DOM 層轉。新加嘅字唔使改 code，但書面語靠詞表，有怪字就加入 `ZH_W` 或者 `I18N_KEEP`；英文要入 `EN_D`（完整一粒掣嘅字）或者 `EN_R`（帶數字句式）。canvas 貼圖字唔轉。
47. 落手做：`hStart` 包咗安全聲明（`G.hSafe`；執貨同送貨次次彈；`G.hGoNow` 跳過一次）；`hAnswer` 記 `H.log` 同 `H.why`；`hRender` 之後加「做啱做錯」掣、紀錄、右上「點解咁做」；熟練度 `G.prof[k]`，`profLv` 每 120 分一級，最多 5 級，抓時間綠色位每級闊一成。
48. 環境聲 `p_sound.js` 尾：循環聲用 WebAudio（`AMB.L[k]` 係 GainNode），本機 file:// 用 audio 元素（`AMB.el`）。音量全部由 `ambTarget()` 計（0–1），再乘 `SND2.av`；加新環境聲：`AMBF` 加一項、`ambTarget` 加規則。貨車一次性聲由 `ambTick` 睇 `W3.vehs[].st` 轉變觸發，唔好改 `vehStep`。音檔加工腳本做法：numpy 交叉淡化做循環，見 CHANGELOG v0.6.1。
49. 面板 `.pbody` 係 flex column：入面任何有 overflow 嘅元素（例如 `.tw`）預設會被壓縮成細捲動區。v0.6.2 已經加 `.pbody > * { flex-shrink: 0; }`；唔好喺面板入面再整細捲動區（用戶話「上下滑一小塊區域不直觀」），長內容用卡片同 `details`，成頁一齊捲。
50. 存貨：玩家計劃喺 `G.inv`（每類貨日數、入貨渠道、auto），每週一 `invApply` 寫入 `s.invW` 等欄。引擎冇設定就同以前一樣（沙盒、平衡測試唔受影響）。預設日數一定要令 `fillK` ≈ 1（測試有查），唔係一開局就缺貨。
51. 員工：`p.tr`（兩個特質）、`p.rev`（幾時知）、`p.mo`（每人士氣）、`p.spd`、`p.absAcc`／`p.absH`、`p.leaveW`；`G.morale` 而家係平均值，`moraleAdd` 會加落每個人。加特質：`TRAITX` 加一項（spd、err、late、sick、rel、mo、aiFear、load）。3D 人物喺唔喺度用 `offNow(p, t)`。
52. 限期任務 `G.tasks`：type `trial`（每週 `tasksWeek` 檢查）、`tender`（每日 `tasksDay`）；左上 `taskHTML` 跟 `hudTL`。加新任務類型要喺 `taskProg` 寫進度字。
53. 3D 店內新嘢一律掛喺 `W3.shop` 入面嘅子 group（`W3.aiG`），用 key 判斷要唔要重砌；`v7Frame` 喺 `update3D` render 之前行，可以改燈光（落雨天暗）。貨架位置記喺 `W3.rk`，人物路線用 `rkRoute`。
54. 公眾假期：`holOf` 用真實日期查 `HOLDATE`（2027 憲報、2028–2029 估）；2030 年後三年循環。新一年刊憲之後要更新 `HOLS_Y` 同 `CNY_ISO`、`MA_WK`。
55. 信用風險：真實狀態 `c.dis`（`w` 開始、`close` 到期、`ok` 捱得過），訊號 `c.sig`，玩家見到 `credSeen`（按收數 AI 等級延遲）。執笠由 `syncCusts` 包住先處理到期嘅出事客，唔改 `s.cust`（引擎淨數照舊，空位由新客補）。唔好喺第二度直接執客而唔經呢度，否則數字會同引擎嘅執笠率對唔上。
56. 每間客嘅欠款係同類應收按 `arW` 權重分；收緊數期係減權重（`credK`），唔會改應收總數。「少咗壞帳」用 `custARraw`（冇收緊時嘅份額）減而家份額計。
57. 送貨地圖 `p_map.js`：座標單位係公里（`ll2km`），`dkm` 係路程（直線 × 1.35）。`planEta` 已經改做按距離計，引擎唔知；改站一律經 `moveStopTo(oid, 車, 位置)`（會檢查 `truckLocked`、寫日誌、`mapDirty`）。SVG 入面字一定用 inline `style="font-size:..px"`（全域 CSS 會蓋過 `font-size` 屬性），描邊用 `vector-effect: non-scaling-stroke` 同像素單位。地圖每幀只換 `#mtrucks`，其他用 `mapKey()` 判斷先重砌；拖緊（`MAP.drag`）唔重砌。HTML5 拖放冇 pointerup，所以面板要靠 drop／dragend 嘅 `PFORCE` 強制重畫。
58. 真實街道：`p_osm.js` 係生成檔（`python3 tools/make_osm.py`，讀 `tools/hk_map.json`），build 次序喺 `p_map.js` 前面。數據座標係 1e-5 度差分，`osmInit()` 一次過解碼做公里、建有向圖（單程路 `eow`）同最大強連通部分（`ok`）。客同倉一定要經 `custNode`／`depotNode` 擺（只揀 `ok` 嘅路口），路線一律 `routeN(路口a, 路口b)`（有快取）；客嘅路口快取 key 係「id|區」，換開局唔會錯。底圖（`osmBase`）好大，只砌一次；平移淨係改 viewBox，縮放改 `--z` 同重砌路名、路線層（`mapView`）。要換範圍或者更新數據：喺瀏覽器跑 Overpass（highway、natural=coastline、綠地、水），整理成同一格式。地圖一定要顯示「© OpenStreetMap 貢獻者」。
59. 地圖底圖係 canvas（`drawBase` 畫入快取 `MAP.cache`，範圍 `MAP.cvb` 比畫面大三成；`mapBase` 每幀只係將快取貼上畫面）。`MAP.need = 1`（`mapBaseDirty()`）會強制重畫，例如分區上色變咗。Canvas 2D 一條 path 塞幾千個多邊形會慢到幾百毫秒，一定要分批 fill／stroke。分區上色用 `source-atop`（只塗喺陸地上面），之後用 `destination-over` 補海。路線層 SVG 拖動期間用 CSS transform（`MAP.svb` 係上次 viewBox），停手先改 viewBox。十八區：`OSM.dist`（`nm`、`rings`、`bb`、`lab`），`distAt(座標)` 回傳區號，客嘅區快取喺 `OSM.cn`（key 'Q' + id）。
60. 地圖路線層唔可以俾 CSS transform 放大太多倍（超過 1.6 倍即刻改 viewBox），否則有顯示卡嘅瀏覽器會用巨大尺寸重畫 SVG，一格卡一秒；無頭測試（冇顯示卡）重現唔到，要喺真瀏覽器量。地圖開住時 `update3D` 會直接返回（3D 唔畫）。
61. 自動排車：`buildPlan` 最外一層喺 `p_map.js`：先 `manualOrder`（人手排法），送貨 AI L2 或以上（`aiPlanOn`）再 `aiPlan`。`aiPlan` 用估算時間搜尋，但揀方案同最後把關一定用 `planScore`（真實路線），保證唔差過人手排；改成本或者權重之後要跑 /tmp 式比較（每個開局人手 vs AI 遲到站同公里）。中型店一晚排車約 1 秒（23:00 一次）。
62. 地圖路線顯唔顯示：`lineOn(i)`（`MAP.show[i]` 或者 `MAP.sel === i`）；`MAP.simple`（冇路線顯示又冇揀區）時底圖畫分區上色、粗區界、淡馬路，變咗要 `MAP.need = 1`。區牌喺 SVG `#mdist`，同車一齊每次時間變咗就重畫。倉內光管材質喺 `W3.tubes`（`k` 係倍數），夜晚強度喺 `update3D` 設定。
63. 每架車嘅站序一律經 `seqNoLate(單, 車號, 出車時間)`：先保證遲到站唔多過「最早到期先送」，再揀最近，之後 `twoOpt`（先用直線距離篩，先計遲到）。改排程次序規則改呢度，人手同 AI 都會跟。`capBar(要, 有, 同事＋老闆頂, 完成率, 最大)` 係做唔切條棒。
64. 路線顯唔顯示有三個來源：`MAP.show`（路線分頁）、`MAP.sel`（撳車號）、`MAP.dline`（分區分頁揀咗區時，預設＝送呢區嘅車），全部經 `lineOn(i)` 判斷；`mapKey` 要包埋 `MAP.dline`。
65. 送貨支援：`supportCheck()` 喺每個 `tick` 之後行（有間隔）。事件記喺 `tk.ev`（`hold` 喺忙車、`meet` 喺閒車，`idx` 係喺第幾個站之前發生，`meetT` 係會合時間），`planEta` 按事件砌 `tk.tl`。改車位置、路線、行過嘅路都要用 `tk.tl`，唔好再由 `tk.stops` 直接推。`seqTools`／`seqNoLate` 而家可以由任何路口同時間開始（第 3、4 個參數）。
66. 畫面嘅出車數由 `driversFor(day)` 決定（送貨日＝day + 1，按 `p.rest` 扣放假，老闆 `SCEN.owner.drive` 頂一架），唔係 `G.s.veh.length`；即日病假未計。引擎嘅送貨能力喺 `shopStep`（`cap.drv` 同 `vehH` 揀細）。
67. 放唔放假一律經 `isRest(人, 星期幾)`（0＝星期一，6＝星期日）：冇 7 日送就星期日全部人放，`G.s.week5` 先加 `p.rest % 6` 嗰日；7 日送就放 `p.rest`，五日再加 `(p.rest + 3) % 7`。`G.days7` 係玩家揀嘅（下星期一生效），`G.s.days7` 係本週實際用緊嘅，引擎同排班讀後者。
68. 車隊同外判設定改喺 `G.n9`（`n9()` 攞），星期一 `n9Apply` 先抄入 `G.s`（`outD`、`outKeep`、`hireV`、`useV`、`baysAdd`，再計 `outF`、`outLate`）。排程：`buildPlan`（p_game）先剔走外判單（`P.outIds`）、出 `nOwn` 架自己車加 `hireV` 架租車（`tk.hire`），最外一層（p_v09）`loadSched` 按上落貨位定 `tk.dep` 同外判單到達時間，再 `planEta`。3D 要跳過 `tk.hire`；外判單 `o.out`，冇 `o.truck`，唔計 `wkDel`。估算 `fleetEval` 用 `G._fleetN` 試排之後一定要還原 `G.plan`、`G.drvNote` 同每張單嘅欄位。
69. 保費：強制部分喺引擎 `insBase(s)`（僱員補償按 `EC_RATE` 同人工、火險按 `SPACE` 面積），自選部分 `insOf(k)` 按營業額、車數、存貨值，買咗嘅加埋做 `s.insAdd`（每週一同撳掣時重計）。`SCEN.ins` 已經唔用。新面板內容唔好用一行放晒掣，要可以換行；改完用逐個面板檢查超出嘅腳本（見 `BALANCE_AND_TESTING.md`）。顧問 `G.advAuto` 撳過先會自動重計。
70. 排車有車種：`tk.cls`（cold／dry／van）、`tk.vi`（第幾架自己車，日租同估算加出嚟嘅係 −1）。3D 同車隊面板用 `vi` 對返自己車，唔好再用陣列位置。乾貨另送嘅部分唔喺 `G.orders`，喺 `G.plan.parts`（key 係原單 id，站 id 係負數），`oById` 識讀；佢哋送貨狀態喺 `p_v10.js` 嘅 `tick` 包住處理，唔計 `wkDel`。任何搬站（拖站、AI、支援）都要過 `stopFits`。`G._fleetN` 而家係 `{ cls, n }`。
71. 車齡 `s.vAge` 同 `s.veh` 一一對應：買車、賣車、引擎自動買車、商業模式清車都要同步改。養車成本只喺引擎 `vehCostW`（每週）同 `vehFixY`（每年固定），介面 `vehYear` 用同一套常數，改數要改 `VEH`、`REEFER`、`VBREAK`。`VEH.fix`、`VEH.maint`、`SCEN.vmaint` 已經唔用。
72. 每張單嘅貨（`ordCargo`，記喺 `o.cg`）同每個站喺嗰架車要佔幾多（`stopLoad`：乾貨部分只計乾同常溫、分咗嘅主單只計凍同冷）。任何放站入車嘅地方（人手分車、van 揀細單、AI `bestIns`、拖站）都要過 `capFits`／`loadOK`。落貨時間一律 `基本 × stopUnK(o)`，`planEta`、`planScore`、`seqTools`、`aiPlan` 四度要一致。司機年資喺 `tk.drvK`（`assignDrivers`）。
73. 車種類別 `tk.cls`：dual（雙溫）、frz（凍車）、chl（冷車）、dry（常溫）、van；每類可以載邊啲溫度睇 `ALLOW`，每格容量睇 `VCAP`。一張單拆做幾份：第一份跟主單（`o.take`），其餘係 `G.plan.parts[o.id * 10 + n]`（站 id 係負數，有 `take`、`part`）。`stopLoad` 按 `take` 計，易碎（`cg.frag`）多佔半箱。`G.s.dryRule`（准混裝）已經唔用。生意面板第一個分頁係「我哋賣乜」（`GOODS`），改貨品內容改呢度。
74. 裝車開始時間一律用 `loadStart()`（`G.s.loadT`，0 ＝ 預設 04:15），唔好再直接用 `LOAD0`。截單排車之後 `pickSched` 會按裝車次序執貨，再叫 `loadSched` 同 `planEta`；`loadSched` 每架車要等 `pickReady`。04:00 前開工（`EARLY_T`）先有交通安排 `G.s.ride`。排程車卡收埋同篩選係 HTML 後處理（加 `tk-closed`、`tk-hide` class），狀態喺 `G.schOpen`、`G.schF`。
75. 3D 倉前車位數 ＝ min(單位闊度擺得落幾多架, `spaceOf(G.s).park`)（`W3.bayFit`）；超出嘅車 `remote:true`，唔顯示、唔郁。加車種或者改單位闊度要跟住檢查唔好穿牆。任何買車掣一律用 `VNAME`／`BUY` 五種，唔好寫死。
76. 改車模型（`makeTruck`）：轆頂 5.5 噸 0.9 米、van 0.66 米；任何白色車身件要喺轆頂之上，或者喺轆前後留拱位。game_test 會逐個轆同車身做碰撞盒檢查。
77. 裝車時間表：`P.loads` 每項有 `ready`（貨幾點執晒）同 `lt`。紅框＝等位（貨好咗冇位）；斜紋 `.gb.pk`＝等執貨（有位貨未好）。改執貨或者裝車邏輯要保持兩樣分得開。
78. 夜更（22:00 起）係做聽日嘅貨：倉務返唔返工一律睇 `(day + 1) % 7` 嘅休息日同 `delivDay(day + 1)`，唔好用 `G.restToday`。
79. 人手排車：地區用 `distSweep()` 繞倉次序分車；冷車凍車有 `terr` 區；一架車入面次序 `seqNoLate` → `twoOpt` → `orOpt`，遲到用 `lateCost`（每站 30 ＋ 分鐘），最後用真實路線核對先採用。
80. 「客點解揀我哋」每張卡嘅「遊戲點計」係照抄引擎 `shopStep` 第 10 段嘅係數（體驗分扣分、`churnR`、`nNew`）。改引擎係數要同步改 `p_v13.js` 嘅字。
81. 排車次序最後一步：`pickSched` 之後 `resequence(G.plan)` 用真實出車時間同 `realRepair`（真實路線）。任何改車、改人嘅動作用 `replanIf(原因)`（只喺截單後至裝車前生效，`P.auto === 0` 唔郁）。
82. 客嘅路口要過 `custOK`（唔接高速快速、唔喺佢哋 45 米內、要有雙程路）；改地圖數據要檢查。
83. 保本：變動成本清單係 `VAR_COST`（加入貨、損耗、錯單、壞帳），其餘開支當固定。引擎 `cost` 加新項目要諗清楚係固定定變動，變動就加入 `VAR_COST`。右上 HUD 用 `--trh` 推面板頂，改 HUD 高度唔使再改面板。
84. 加新面板或者分頁：記得喺 `DOCK_G`（dock 組）、`SUB_GROUP`（分頁組）、`FKW`（搵功能關鍵字）加返；長列表加 `FCFG` 篩選（篩選係畫完之後喺 DOM 收埋元素，測試要用元素入面嘅字或者 class，唔好靠 index）。搜尋格用 `input` 事件，唔好用 `data-act`。
85. HUD（`MORPH_IDS`：hud-tl、hud-tr、hud-bl、dock、hud-vis）用 `morphKids` 逐個節點更新，唔好喺呢幾個框用會成塊重砌嘅方法（例如直接設 innerHTML），否則時鐘一變掣就撳唔到。面板（#panel）未用呢套，因為篩選靠 class。
86. 分段收費：張單揀慢送就設 `o.slot`、`o.winT`、`o.disc`（`genOrders`），所有用收貨時限嘅地方一律用 `winOf(o)`；冷貨分單跟主單 `winT`。引擎嘅折扣要喺 `cogs` 之後扣。每日自動調車只喺 `buildPlan` 包住嗰度計，`G._fleetN`（估算車數）唔計。
87. 客人心理：引擎 `s.pmRef`（參考價）同 `s.bond`（關係深度）係狀態，改價或者加新嘅客人體驗因素要諗佢哋點樣影響 `bond`；心理頁嘅字（例如「加 1% 走多 12%」）係照抄引擎係數，改咗要同步。
88. AI 總覽崗位行由 `kRow`（`p_v16.js`）砌，級數格用 `lvPick`：高過而家嘅級行 `aiDo`（跳級），低過行 `aiDown`；名同印章用 `data-act="sub"` 去崗位頁。改 `aiDo` 嘅費用或週數規則，滑鼠提示嘅字要跟住改。
89. 街上 `W3.cars` 除咗車仲有「打燈佔位」（`userData.mk`，睇唔到，記住 `owner`）。任何重砌或者移走自己車嘅地方都要清埋佔位，否則條線永遠塞車；`p_v17.js` 每幀會清走冇主嘅佔位，街車停超過 `STUCK_MAX` 秒會兜路。加新交通物件要記住呢兩樣。
90. 自己幢工廈地下由 `podiumBuild`（`p_v17.js`，包住 `buildShop`）封頂：自己單位同一人公司上落貨區留空。改 `DIM`、`SLOT`、`BLD_D` 或者加新開局，要截圖睇平台有冇蓋住自己單位。
91. 時段運力改善建議（`slotAdvice`）逐站分類遲到原因，每張卡嘅掣用現有動作（`finderGo`、`set`、`aiDo`、`replan`）；加新運力功能（例如下晝第二轉）要加返對應建議。
92. 地圖揀咗區（`MAP.dist`）唔再跟分頁：路線分頁都顯示 `distSide`，`lineOn` 揀咗區就只跟 `MAP.dline`。`ACT.mapSel` 會轉區（`truckDistNow`），再撳收返。
93. 地圖 WASD 喺 document 捕獲階段攔截（開住地圖先），`stopImmediatePropagation` 令 3D 鏡頭唔郁；加新快捷鍵要避開 W A S D Q E。
94. 上限、保障運力（`capPlan`）用排程嘅出車時間同 `minPerStop`，冇計車種、載貨量同路線；`G.capInfo` 按排程快取。營業承諾開關會改新客嘅收貨時間（`makeCust` 包住），引擎新客 × `capLeadK`。改 `truckNeed`、`minPerStop` 或者收貨時間格式要跟住睇呢度。
95. 客戶分級策略只係引擎嘅成間公司倍數（`segChurnK`、`segH`、`segLead`），冇逐間客改流失；黃燈自動做喺 `weekHooks('post')`，紅燈仍然用 `G.credAuto`。
96. 車嘅時間線（`planEta`）而家有三樣新嘢：`tk.hold`（某站前嗰段路停低，`leg.stall`）、`ev.k === 'load'`（返倉裝貨：第二轉、急單）、等開門／等午市完（`w` 段，有 `n`）。`truckPos` 識畫停低同喺客門口等。加新時間線類型記得兩邊都改。
97. 第二轉喺 `resequence` 之後做（`trip2Assign`），搬完用真實路線核對，差咗會還原；`tk.t2` 係第二轉開始嘅站序。手動排程（`P.auto === 0`）唔郁。
98. 路上突發所有「預計」都係 `incTry`：snapshot → 改 → `planEta` → 計 → 還原。改排程結構（加新欄位）要加入 `SNAP_F` 或者 `planSnap`，否則試計會留低改動。
99. 收貨時間（`RECV`）影響排車成本：`seqTools` 回傳 `opn`，`lateOf`、`lateCost`、`realRepair`、`seqNoLate`、AI 排車 `cost` 都用 `max(到達, 開門)`。新排車函數要跟。
100. 「同一日比較」（`cmpRun`）會暫時改 `s.ai.drv`、`G.title`、`G.plan` 再排兩次車，`finally` 一定還原（排程用 `planSnap`／`planRestore`、日誌截返長度）。加新排車副作用（例如寫入 `G` 嘅統計）要喺度一齊還原。
101. 面板說明（`PHELP`）喺 `renderPanel` 之後用 DOM 插入，唔改 `PBODY`；新面板加說明就喺 `PHELP` 加一行。`G.helpSeen` 跟存檔。
102. 每週揀邊間客轉走用 `churnPick`（風險 × 跟進效果）；執笠只按出事名單（`c.dis`）加權，唔受跟進影響。改 `SEG_RED` 會同時影響引擎倍數同逐間客揀法。
103. CSS 類名係全域：加新圖表前先 grep `p_new.css` 有冇同名（v0.20.0 比較圖用咗 `.gr`／`.gb`，撞咗上落貨位時間表）。新樣式用有前綴嘅名。
104. 「下星期一生效」嘅設定（`n9()`：外判、租車、出車上限、上落貨位）要喺用嘅地方講明生效日；上落貨位有 `bayWhatIf` 試排，其他設定想加試排可以跟呢個做法（暫時換 `bayN` 之類，`finally` 還原）。
105. 經營策略：事件 `G.strat[id] === -2` 係「按上次做」，由 `evFire` 包裝暫時換做 `G.stLast[id]` 再還原；路上突發用 `G.incSt[k]`（ask／last／做法 id）。加新事件或者突發類型，要加入 `STRATS` 或者 `INCS` 先會喺經營策略出現。
106. 回程提貨喺 `resequence` 最尾做（第二轉之後），用 `ev.k === "bh"`（`idx` = 站數，送完先去）。`bhAssign` 每次先清走舊嘅 `bh` 事件。改送貨時間線或者車種要睇 `BH_CAN`。
107. 頂層 function 名同沙盒、舊檔撞名會靜靜被後面嗰個蓋咗（`rolesHTML` 試過）；加之前 `grep -h "^function 名"`，或者跑 game_test 嘅重複檢查。
108. 錢嘅真相仍然係引擎，但 v0.22.0 起每星期將地圖實際遲到、冇送到（最近兩個星期）撈入去（`s.obsLate`／`s.obsUnd`，`OBS_W` 0.7），喺 `shopStep` 用完即清。改送貨時間線會直接影響錢；對照店冇呢個校正，改用 `trip2Gain`。
109. 遊戲入面嘅車開支（隧道費 `tollPer`、補水 `xOT`、第二轉同提貨油錢 `xVeh`）一律做引擎參數，唔好用 `oneOff`，咁對照店先可以同步（`week22` 按單量比例縮放）。
110. `routeN` 嘅 `min` 係真實行車分鐘；A* 揀路時加咗隧道費（`TOLL_VOT` 每分鐘 $3），所以最短時間未必係揀咗嗰條。結果帶 `toll`、`tun`。冇搵到路嗰個情況冇 `toll`，用 `r.toll || 0`。
111. 冇收到貨嘅單喺 21:00（`dayLog22`）處理一次（`o.redo2`），改聽日優先併入同一間客嘅單（`redoM`），唔好再開多個站，試過開新站令中型分銷商每日多百幾個站、越積越多。
112. 存檔：`G.slot`（1–3），存檔 1 用舊 `SAVE_KEY`，2、3 加 `_2`、`_3`。`save`、`loadGame`、`hasSave` 喺 `p_v23.js` 重新定義；新開一局由 `startGame` 包住設 `G.slot`。改存檔格式要照顧三個位同匯入（`impText` 只檢查 `s`、`sc`、`s.hist`）。
113. `p_v23.js` 用 `EN_D`、`EN_R`，所以排喺 `p_i18n.js` 之後（`p_tail.js` 之前）。新頁加英文：整句一樣先對到（`EN_D`），有數字嘅用 `EN_R` 正則。
114. 每版喺 `game_test.py` 加嘅段要以「# ---------- v0.xx.x：」開頭、同一層縮排，`quick_test.py` 先抽得到；段入面唔好依賴前面段整嘅變數（只用 `pg`、`errs`、`shot`、`bad`、`br`）。
115. 用你間公司開局係開局一刻暫時改 `SCEN[基本設定]`（`shop`、`cash`、`cust`、`staff`、`veh`、`vAge`、`erp`、`owner`），`startGame` 完即刻還原；之後狀態全部喺 `G.s`。唔好喺開局之後再讀 `SCEN[G.sc].staff` 之類當係玩家嘅數。
116. AI 效果衰退經 `dqLv` 乘 `1 − aiDrift`；`s.aiMaint` 冇設定（沙盒、對照店、舊存檔）就唔衰退。新開局由 `startGame` 包住設 `staff`。
117. ERP 校正：`SCEN.mid.erpBase` 表示原本嘅數已經計咗 ERP；`erpK` 對有 `erpBase` 嘅開局，有 ERP 唔再減、冇 ERP 反而多。加新開局要諗清楚佢本身有冇 ERP。
118. 三分鐘挑戰期間 `G.challenge.phase === 'on'`：`save` 唔存、速度掣同空白鍵、1–4 唔郁時間；挑戰局嘅車隊少咗一架（常溫車），唔好當正常局。
119. HOS LAB 聯絡資料喺 `p_v25.js` `CTA` 同 `HOS_SVC`；改價錢或者聯絡方式改呢度。QR 係遊戲自己按 `CTA.url` 生成（`p_hosimg.js`），用戶宣傳圖上面嗰個掃唔到，唔好用返佢。
120. 跟車：`planEta`、排車成本、`planScore` 一律經 `tkHelp(tk, i, n)`；`helperAssign` 喺 `resequence` 前派（`tk.help`）。冇派過（舊存檔）照舊頭幾架。
121. `planEta` 每站落貨時間加 `stopXtra`（禁區），每架車一次 `mealGap`（食飯）；兩樣都喺 `p_v26.js`，改時間要跑平衡（地圖實際遲到會入錢）。
122. 下晝更司機係 `role: 'driver'` 加 `pm: 1`：`assignDrivers` 唔會派佢揸朝早車（暫時當佢休息），`driversFor` 唔計佢；第二轉 host 有 `tk.pmD`，`drvEnd` 冇上限，`drvShift` 計到交更（`tk.pmAt`）。
123. 逐件存貨（`G.sku`）同出事客落少單、錯單補送都係睇得見嘅版本，唔會直接改引擎嘅錢；要入錢就學 `obsLate` 咁做引擎參數。
124. 新事件要加入 `EVENTS` 同 `EVN`（`EVN` 喺 `p_events.js` 載入時建，後加嘅要自己補），每個事件三個版本可以喺 `make` 入面揀。
125. 錄影（`recStart`）係包住 `update3D` 每幀抄 3D 畫布；冇 3D（`W3.ok` false）唔錄。錄前後對比會自動「參觀隔籬」再切返，改參觀隔籬要試埋錄影。
126. `OSMD` 而家開遊戲先由 `OSMD_Z` 解壓（非同步）；任何用地圖嘅嘢要喺啟動解壓之後先行，唔好喺載入 script 時讀 `OSMD`。
127. `game_test.py` 分 `part=a|b|c`（3D／四個開局同主選單／其餘）；新測試段放 c，用 `tests/run_all.py` 同時跑；`quick_test.py` 照用版本標記抽段。
128. 系列入口頁原始檔 `hub/series.html`。用戶 12-07 叫暫停：主選單唔顯示（`SERIES_URL` 空）、gh-pages 冇 `series/`。用戶再要先放返，唔好自己加返。
129. 每日自動調車開住時 `G.s.hireV` 係引擎用嘅「上星期平均」（有小數），唔係玩家設定；玩家自己定嘅數記喺 `s.hireMan`。改租車相關嘢要經 `ACT.set('dayAuto')`，唔好直接改 `s.dayAuto`，否則 `hireV` 會留低繼續租。
130. 酒店試單嘅酒店客有 `c.trial`，`syncCusts` 會暫時當佢唔存在（唔計入引擎客數）；試單成功先刪 `trial` 兼 `G.s.cust.hotel += 1`。改 `syncCusts` 要保留呢個包裝。
131. `o.late`（排程以外嘅遲）而家喺 `planEta` 令到達時間遲 `o.jam` 分鐘；遲唔遲只睇 `o.lateW`。唔好再喺 tick 用 `o.late` 直接當遲到。
132. 改職責要經 `roleOK`：揸車要牌（`p.role`、`p.had`、`p.lic`），會計要資歷。
133. 逐件存貨每晚次序：`_skuUseOnly28`（用貨）→ `expRun`（就快過期處理）→ `_skuDead28`（報廢）。改 `skuUse` 要保留呢個次序；過期貨（`exp <= G.day`）唔可以畀處理步驟賣或者送。
134. 夜更裝車（`G.s.nightLoad`）時，`loadSched` 暫時將 `G.s.loadT` 設 1 令上落貨位由午夜起用，排完還原；司機返工改用 `nlDrvT()`（`drvStart` 包住）。`loadStart()` 唔變，3D 司機出現時間仍然跟 `loadStart`。
135. 左下工時分段（`hourSegs`）用引擎週結果 `h.cap`、`h.need`、`h.cov`、`h.ownerBy` 推算邊個頂邊個；改引擎第 3 段（人手同頂替）要同步改呢度。顏色喺 `ROLE_COL`，唔好用灰做主色。
136. 經營提示卡（`p_v30.js`）每個鐘先重計（`hintKey`），加提示就喺 `hintItems` 加一項 `add(嚴重度 0–3, key, 標題, 而家, 之後, [面板, 子頁, 掣字])`；唔好彈窗。高度由 `hintFit` 設 CSS 變數 `--hintmax`，要喺 `fitHoursBox` 之前行。
137. `needOf(sup, pk, c)` 第三個參數係貨類（`CAT` 項目），冇傳就當冇安全量；新加嘅呼叫要傳。
138. 事件字眼要跟返公司實況：提到員工名就喺而家 `G.s.staff` 揀；提到某個 AI 就先睇 `lvlOf`；提到地區就用 `liveCusts()` 嘅 `dist`。
139. 斷貨類事件要加「用倉存頂」就喺 `STOCK_HOLD` 加一行（事件標題 → 貨類、要幾多日、有冇部分頂）；選項放第一個，存貨唔夠一定要 `dis` 寫差幾多日。新年劇情選項而家支援 `dis`。

140. English：加或者改中文字串之後跑 `python3 tools/make_en.py extract`，將 `tools/en/todo.txt` 譯好寫入 `tools/en/out_new_*.tsv`（`編號\t英文`），再跑 `python3 tools/make_en.py` 生成 `src/p_en.js`；唔好直接改 `p_en.js`。插名或者數字嘅句拆開之後寫入 `extra.tsv`（`中文\t英文`）；常用字詞入 `words.tsv`。批量譯完要檢查有冇錯位（例如數字、英文字對唔對得上），v0.30.2 試過成批向後移一格。
141. 路線點（`routeN(...).pts`）係 Float32Array：用 `concat`、`slice` 拼普通陣列之前要 `Array.from`，唔係會變成一個元素，畫線出錯而地圖停咗更新（v0.30.6 試過）。
142. 新加「揀做法」嘅選項一律用 `segCardHTML`（經營策略款式：一行分段掣、揀咗藍底寫「（而家）」、下面列好處同代價），唔好用 `.evopt` 三格大卡（用戶 v0.32.2 要求）。
143. three.js r128 嘅 `MeshLambertMaterial` 冇 `flatShading`，加咗會每個物件出警告；game_test 起頁有 THREE 警告就當錯。
144. 下晝轉（第二轉、隔日貨）搬站要經 `t2Fits`（貨溫）同 `t2CapOK`（每格裝唔裝得落）；下晝更司機喺 `pmCrew`（resequence 最後一步）分，唔好喺第二轉之前分。
145. 面板捲動：`renderPanel` 會成頁重砌，之後仲有幾層包裝改內容；捲動位置喺 `p_v35.js` 最外層最後還原，瀏覽器捲動錨定全部關咗（`overflow-anchor: none`）。再包 `renderPanel` 要放喺 p_v35.js 之前，或者自己保留捲動位置。
146. 司機每日上限硬性 12 個鐘（`DRV_CAP`），排車最後一步 `pmCrew` → `capCut`：做唔切嘅站會由路線拎走、記入 `G.plan.cutIds`、當冇送到。改排車要保持呢個次序。
147. 車廂容量一律用標準紙箱（`BOX_STD`）。排車加站之後如果車可能超載，`overflowFix`（喺 `pmCrew` 前）會搬去第二轉或者剪走；凍、冷、雙溫車嘅乾貨計入冷格，用 `coldMerge`，唔好另開 amb 格。
148. 排車最後一步係 `preFix`（包喺最外層 `pmCrew`）：隔日貨（`o.pre`）喺下晝轉 17:30 後先到就拎走，`o.preBack` 改聽朝送，`o.eta = 9999` 唔俾原本 `tick` 當冇送到，由 `preBackTick` 17:30 處理。新加排車步驟要放喺佢之前。
149. 面板砌好之後 `panelDeco` 先加返回、喺邊度、相關掣（放 `.phead`／`.psubs` 後面，唔好放入 `.pbody` 頂，否則捲動位置會跳）同 `linkify`。新加會撳嘅元素要有 `data-act`，咁 `linkify` 先唔會喺入面加連結。新面板記得喺 `REL` 加相關頁。
150. **排車唔准用時間做上限**（v0.37.0）：`realRepair`、`orOpt`、`aiPlan` 用 `PLAN_EV` 計算次數（每毫秒預算 × 12／10／300 次），`evStop` 只係超過 60 倍時間嘅保險。新寫嘅改善迴圈都要數次數，唔好用 `performance.now()` 停，否則同一個種子喺唔同電腦會排出唔同結果，地圖結果又會入錢。
151. **排車估算唔准讀路線快取 `O.rc`**（v0.37.0）：快取由背景 `rwStep` 慢慢填，讀咗結果就跟住電腦快慢變。估算用 `ttEst`、`kmQ`、`kmE`（直線 × 係數），真路線（`routeN`）只喺 `planEta`、`realRepair` 核對用。`ttRatio` 按 `G.sc|G.seed` 記，唔好改返全頁一個。
152. **新寫嘅排車成本 function 要計 `ruleAt(o, t)` 同 `mealIn(t, dep, ate)`**（`p_map.js`）：`ruleAt` 回 `[加分鐘, 罰分]`（禁區 `RESTR_MIN` 同 `RULE_PEN.restr`；過咗 `recvOf(c).close` 罰 `RULE_PEN.shut`，當遲到）；`mealIn` 喺出車 `MEAL_AFTER` 分鐘後加一次 `MEAL_MIN`。`planEta` 同呢套規則要一致。
153. **`pickSched` 由 `p_v40.js` 一個 function 做晒**（`pickCore` → `loadSched` → `planEta` → 自動就 `resequence`），取代 `p_v12`／`p_v13` 兩層。執貨按出車次序：每條倉務線揀最早得閒，夜更裝車工作優先，之後揀第一張「嗰架車同時揀緊少過 `PICK_TK` 人」嘅單。分咗開嘅單用 `pickPid` 搵返原單。結果喺 `G.pkInfo`（`n`、`crowd`、`cap`、`waitTk`、`loadMin`、`end`）。
154. **右上現金**（v0.37.0）：`cashNow = G.cash0 + 流動 × 已過份額 + 固定 × 已過日數 ÷ 7 + G.s.oneoff`；份額由 `cashSplit`（按 `delivDay` 同 `dowK`）計，快取 key 係 `週|cash0|cash`。`startWeek` 包住：開新一週前 `G.cash0 += 上星期已顯示嘅 s.oneoff`，所以一次性唔會計兩次。改 `startWeek`、`oneOff` 或者 `G.cash0` 要諗呢度。
155. **Windows 冇 Python**：`powershell -ExecutionPolicy Bypass -File tools\build.ps1`（JS 次序讀 `build.py`，輸出同 `build.py` 一樣）；`tools\serve.ps1` 開 http://localhost:8765/（內置瀏覽器開唔到 3 MB 嘅 file://）。測試路徑集中喺 `tests/_env.py`（`AIWS_CHROME`、`AIWS_THREE`、`AIWS_NODE`）。
156. **執貨由 22:00 計**（v0.37.1 `p_v41.js` `pickCore`）：截單（23:00）嗰下排，會補返 22:00–23:00 已經執咗嘅單（只執 `procOf(o)` 之前處理好嘅）；之後重排（`nowAbs > CUTOFF + 2`）已經 `st === 'picked'` 嘅單固定，未執嘅由而家開始。唔好再用 `PICK0` 做執貨開始時間。
157. **`pickSched` 喺 `resequence` 搬過站之後會再行一次 `pickCore` → `loadSched` → `planEta`**（p_v41）。新加會搬站嘅步驟要喺 `resequence` 入面，或者自己重計執貨同裝車。
158. **夜更裝車時間由 `pickCore` 決定**：每架車兩段（`tk.nlA` 六成箱數執好、`tk.nlB` 執晒之後），用 `s.nlCrew` 個倉務、一個上落貨位；`loadSched`（p_v41 包住）直接用呢兩段，唔再用「執晒先裝」。`tk.load.t0` 可以係負數（截單後、午夜前）。
159. **替更分兩樣**：`s.relief`＝病假（只頂 `r.sick`）；`s.relIdle`＝有車冇人開最多幾多個（0 唔叫）。`driversFor`（p_v41 包住）重計 `r.relief`、`r.relSick`、`r.relIdle`、`r.idleLeft`。系統唔可以自己加 `relIdle`。
160. **隔日貨時間跟每張單**：`o.winT = preWinOf(o)`（有鎖匙客開咗 `s.preLate` 係 21:30，其餘 `PRE.win`）；下晝轉最遲返倉 `preEnd()`。`preFix`、`winTxt` 用 `o.winT`；`recvShut`、`ruleAt` 對 `o.pre` 喺 `o.winT` 前唔當收咗工。

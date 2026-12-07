# 音效表（v0.6.1，2026-11-29）

所有音檔放喺 `src/sound/`，build 時抄去 `dist/sound/`，Artifact 會連音檔一齊上載。來源係用戶「AI 維修店」嘅 sound 資料夾（`A:\Hoslab AI重構系列\AI 維修店\sound`），我轉成單聲道 MP3（96kbps，背景音樂 128kbps），剪頭尾、調音量；循環聲頭尾交叉淡化，可以無縫重播。

設定入面有三組，各自開關同音量拉條：**背景音樂**、**音效**、**環境聲**（新）。

## 一、而家用緊

### 介面同落手做（音效組）

| 遊戲名 | 原檔 | 處理 | 幾時響 |
|---|---|---|---|
| click | UI_Click_01 | 剪到 0.2 秒 | 撳掣 |
| close | UI_Confirm_01 | −6 dB | 關面板、關彈窗 |
| error | UI_Error_01 | −3 dB | 提示字有「唔到」「唔夠」「唔可以」「未夠」「做唔切」 |
| good／bad | Repair_Success_01／Failure_01 | −5 dB | 落手做答啱答錯 |
| order | Shop_OrderReceived_01 | −8 dB，1.5 秒最多一次 | 新單入系統 |
| cash | Shop_CashReceived_01 | +3 dB | 18:00 收工有錢入 |
| alert | Shop_CustomerEnter_01 | 剪 1.4 秒 | 事件彈窗 |
| scale | Repair_Multimeter_01 | −4 dB | 落手做抓時間做啱 |
| pick／put | Repair_Pickup_01／Putdown_01 | 剪頭 0.15 秒、推高 | 執貨、送貨答啱 |
| scan（新） | One_clean,_short,_hi_…（估計係短「嗶」） | 剪到 0.14 秒 | 落手做掃碼步驟、過磅步驟出現 |
| probe（新） | Repair_Connect_01 | 原聲 | 落手做驗溫探針步驟出現 |
| cold_door（新） | Repair_CoverOpen_01 | +2 dB | 落手做夜更執貨開始（開凍房門） |
| ai_on（新） | Repair_PowerOn_01 | +4 dB | 有 AI 崗位上線嗰個星期一 |
| chime | 合成 | | 月結、里程碑 |

### 環境聲同貨車（環境聲組，新）

按鏡頭離倉幾遠調音量；主選單、落手做、暫停、彈窗時細聲；快進 10× 以上冇貨車聲。

| 遊戲名 | 原檔（我按頻譜估計係咩） | 處理 | 幾時響 |
|---|---|---|---|
| amb_street | A_realistic_daytime__…（日間街道，好細聲） | +10 dB，30 秒無縫循環 | **v0.28.4 起唔播**（用戶 12-07 叫拎走）；以前長開，07:00–20:00 大聲，夜晚三成半 |
| amb_rain | 30_seconds_of_contin_…（連續闊頻聲，似大雨或者風雨） | −4 dB，30 秒循環 | 八號風球事件嗰日同第二日 |
| amb_comp | Steady_low-frequency_…677923（低頻嗡嗡） | +6 dB，9.6 秒循環 | 鏡頭近倉時；一人公司細聲（得凍櫃）；凍房壞機嗰日停 |
| amb_office | Ambient_Shop_01 | +4 dB，循環 | 09:00–23:00 寫字樓有人，鏡頭近先聽到 |
| veh_reverse | A_single_cycle_of_a__…（1,275 Hz 長「嘟」） | 剪成 0.45 秒響、0.45 秒靜 | 凍車倒車入位期間（`rev`、`rev2`） |
| veh_start | A_realistic_small_di_…（細柴油引擎） | +14 dB | 凍車轉出馬路（`turn`） |
| veh_brake | A_single_short_reali_…（短「嗤」，似氣閘） | 剪 0.32 秒 | 返倉停低準備倒車（`rev`） |

**請你試聽確認**：新嘅 AI 生成檔個名截咗，我睇唔到完整提示字，係用頻譜估計係咩聲。如果估錯（例如「30 秒連續聲」其實唔係雨），話我知就換。另一個 Steady_low-frequency_…766440 同 677923 差唔多，未用，留做後備。

## 二、仲欠嘅音效（所需音效表）

按優先次序。長度、循環、檔名都寫咗；「英文提示」可以直接貼落 AI 音效生成器。生成完放落同一個資料夾，用下面個檔名（或者話我知邊個係邊個），我再接入遊戲。

| 優先 | 檔名 | 用喺邊度 | 循環 | 長度 | 英文提示（參考） |
|---|---|---|---|---|---|
| 高 | bgm_night | 夜更背景音樂（19:00–07:00，執貨同出車） | 係 | 2–3 分鐘 | calm late-night lo-fi instrumental, soft electric piano and light beat, 80 bpm, no vocals |
| 低（街道聲已拎走） | amb_street_night | 夜晚街道（而家用日間街道細聲代替） | 係 | 30 秒 | quiet Hong Kong industrial street at night, distant traffic hum, occasional truck passing, no voices |
| 高 | wh_cart | 夜更執貨推板車（倉入面） | 係 | 5–10 秒 | warehouse hand trolley with hard rubber wheels rolling on concrete floor, steady |
| 高 | cold_alarm | 凍房壞機事件、溫度警報 | 係 | 2 秒 | industrial freezer temperature alarm, repeating electronic beeping |
| 高 | ord_phone | 電話落單 | 否 | 1.5 秒 | old office desk telephone ringing once |
| 中 | shop_shutter | 捲閘：04:30 開閘、收工落閘 | 否 | 3 秒 | metal roller shutter being pulled up, rattling |
| 中 | cold_door_heavy | 凍房厚門（換走而家借用嘅開蓋聲） | 否 | 1.5 秒 | heavy walk-in freezer door opening with rubber seal suction pop |
| 中 | wh_pallet | 手動叉車／油壓板車升降 | 否 | 2 秒 | manual pallet jack hydraulic pump and release |
| 中 | veh_tailgate | 落貨尾板升降（落手做送貨） | 否 | 3 秒 | truck hydraulic tail lift going down, motor whine and clunk |
| 中 | veh_door | 司機關車門 | 否 | 0.5 秒 | truck cab door closing, solid metal thud |
| 中 | ord_print | 23:00 截單打印送貨單 | 否 | 2 秒 | dot matrix printer printing a short invoice |
| 中 | ord_typing | 文員人手入單（同 AI 入單對比） | 係 | 3 秒 | office keyboard typing, steady |
| 中 | street_ped | 過路燈「噠噠」（鏡頭近斑馬線） | 係 | 1 秒 | Hong Kong pedestrian crossing signal ticking, slow |
| 中 | ord_fax | 傳真落單 | 否 | 2 秒 | fax machine receiving, dial tone and printing |
| 低 | ui_levelup | 升等級、解鎖（而家合成） | 否 | 1 秒 | short bright game level-up chime, warm, not childish |
| 低 | ui_month | 月結（而家合成） | 否 | 0.6 秒 | soft three-note bell chime |
| 低 | ui_ai | 「AI 嘅一日」出新一條 | 否 | 0.2 秒 | soft subtle digital notification blip |
| 低 | ui_page | 示範模式翻頁 | 否 | 0.3 秒 | paper page turn, soft |
| 低 | ui_visit | 參觀隔籬入、出（而家冇聲） | 否 | 0.4 秒 | soft whoosh transition |
| 低 | env_wind | 颱風強風（同雨聲疊） | 係 | 20 秒 | strong typhoon wind gusts through city buildings |

規格：MP3 或者 WAV 都得；短音效頭尾唔好留靜音；循環聲最好 20 秒以上、頭尾音量差唔多（我會做交叉淡化）。

## 三、維修店資料夾仲有、但唔啱用

| 檔案 | 原因 |
|---|---|
| UI_Click_01_Copy02、Copy03 | 同 UI_Click_01 一模一樣 |
| Repair_CoverClose_01 | 可以做凍房門關，但同開門聲太似，未用 |
| Repair_Brush、HeatGun、Solder、Screw*（四個）、AirBlow、Unplug | 維修專用，批發行冇對應動作 |
| Steady_low-frequency_…766440 | 同另一個壓縮機聲差唔多，留做後備 |

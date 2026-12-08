/* p_depts: 六個 AI 崗位，每個對應一個職位（用戶 11-25：「以清晰劃分職務爲準」）。
   build 建置費、fee 月費、wk 部署週數：全部示範估算。
   keep  = 有人審核時，嗰個崗位剩低嘅人手比例 [無AI, L1, L2, L3]
   keepN = 冇人審核
   effect = 對客人嘅效果（每級一句） */
const DEPTS = [
  {
    id: 'ord', seal: '單', name: '收單同開單', who: '文員', role: 'clerk',
    desc: '將 WhatsApp 文字、語音、手寫單相、電話、傳真變成標準訂單，再開送貨單。',
    load: '每張單 3 至 6 分鐘（按渠道），另加開送貨單半分鐘',
    keep: [1, 0.85, 0.40, 0.18], keepN: [1, 0.80, 0.25, 0.07],
    err: [0.015, 0.013, 0.008, 0.005], errN: [0.015, 0.014, 0.016, 0.026],
    miss: [0.035, 0.030, 0.020, 0.006],
    effect: ['人手抄單，夜晚冇人覆就有客搵第二間', '範本同目錄，抄單快少少', 'AI 讀單出草稿，文員撳確認', '24 小時收單，連語音單都處理，只將異常單交人睇'],
    levels: [
      { title: 'WhatsApp 目錄加範本', build: 1000, fee: 0, wk: 1, flow: '客人落單 → 文員對住目錄抄入 Google Sheets → 開送貨單', tools: ['WhatsApp Business', 'Google Sheets'], guard: '全部人手', steps: ['將常用貨品整成 WhatsApp 目錄', '設定十條快速回覆', '每個客一個標籤'] },
      { title: 'AI 讀單出草稿', build: 18000, fee: 1800, wk: 3, flow: '客人落單 → AI 讀文字同相片 → 對貨品表出草稿 → 文員逐張撳確認 → 開送貨單', tools: ['Claude API', 'Make', 'Google Sheets'], guard: '數量單位（斤、箱、包）、新客、大單、代替品要人確認', steps: ['整理貨品表：每樣貨一個名、幾個別名', '定好 AI 唔確定就標黃', '每日抽查二十張單'] },
      { title: '24 小時收單助手', build: 55000, fee: 6500, wk: 6, flow: '任何時間落單 → AI 讀文字、相、語音 → 同客人以往落單比較 → 正常單自動入系統，異常單交文員 → 缺貨即刻建議代替品', tools: ['WhatsApp Business Platform（SleekFlow）', 'Claude API', '語音轉文字', '參考 Choco OrderAgent 做法'], guard: '異常單（數量差好遠、新貨、新客）同代替品一定要人批', steps: ['接通 WhatsApp Business Platform', '設定自動入單嘅條件', '粵語語音夾英文要人覆核', '每週睇錯單紀錄'] }
    ]
  },
  {
    id: 'cs', seal: '客', name: '銷售同客服', who: '營業', role: 'sales',
    desc: '跟熟客、處理投訴同退貨、推新貨、搵返落單減少嘅客、開發新客。',
    load: '每間客每週約 13 分鐘，另加每宗投訴 25 分鐘',
    keep: [1, 0.85, 0.60, 0.45], keepN: [1, 0.80, 0.50, 0.35],
    churn: [1, 0.97, 0.88, 0.72], basket: [1, 1, 1.015, 1.035],
    effect: ['靠營業記性，客走咗先知', '客人有標籤，跟進有提示', 'AI 草擬投訴回覆同推介，人審批先發', 'AI 監察每間客落單頻率，提早標出有流失風險嘅客'],
    levels: [
      { title: '客人標籤同跟進提示', build: 500, fee: 0, wk: 1, flow: '客人分類 → 營業按提示定期問候', tools: ['WhatsApp Business'], guard: '全部人手', steps: ['每間客寫低老闆、主廚、採購', '定每月探一次大客', '投訴即日覆'] },
      { title: 'AI 客服草稿同 CRM', build: 12000, fee: 1500, wk: 3, flow: '客人查詢或投訴 → AI 草擬回覆同補償建議 → 營業改完先發 → 記入 CRM', tools: ['SleekFlow', 'HubSpot 免費 CRM', 'Claude'], guard: '賠償、價錢承諾、投訴最終回覆由人決定', steps: ['常見問題入知識庫', '設定唔准 AI 答嘅題目（價錢、賠償）', '每週睇投訴分類'] },
      { title: '流失預警同挽留方案', build: 35000, fee: 3500, wk: 5, flow: '每日分析落單頻率同單額 → 標出落單減少嘅客 → AI 擬挽留方案 → 營業親身跟', tools: ['HubSpot', 'Claude', 'Google Looker Studio'], guard: 'AI 只係提示，見客同人情要營業做', steps: ['最少半年落單紀錄', '定義「流失風險」', '每週開會睇名單'] }
    ]
  },
  {
    id: 'buy', seal: '採', name: '採購同補貨', who: '採購', role: 'buyer',
    desc: '數貨、預計用量、比較供應商價錢、落採購單、追到貨。',
    load: '每週 3 小時，另加每 $1 萬入貨約 36 分鐘',
    keep: [1, 0.85, 0.50, 0.30], keepN: [1, 0.80, 0.40, 0.20],
    fill: [0.94, 0.95, 0.965, 0.977], spoil: [1, 0.9, 0.7, 0.55], gmUp: [0, 0.002, 0.006, 0.010], inv: [1, 0.95, 0.85, 0.78],
    effect: ['約 6% 貨要話客「冇貨」', '低過最低存量會提，缺貨少咗', 'AI 按落單同節日預測補貨，比較供應商價單', '預算內自動落採購單，冰鮮蔬果損耗少咗'],
    levels: [
      { title: '最低存量表', build: 0, fee: 0, wk: 1, flow: '入貨出貨 → 人手更新 Excel → 低過最低量就訂', tools: ['Excel'], guard: '全部人手', steps: ['每樣貨一行', '定最低存量', '每週數一次倉'] },
      { title: '預測補貨同比價', build: 25000, fee: 2200, wk: 4, flow: '落單紀錄、節日、天氣 → AI 預測下週用量 → 讀供應商價單同漁護署每日批發價 → 出補貨建議 → 採購批', tools: ['Odoo 庫存', 'Claude', '漁護署每日鮮活食品批發價'], guard: '大額入貨、新供應商、颱風前囤貨要老闆批', steps: ['最少半年出貨紀錄', '每個供應商嘅價單每週更新', '每週對比預測同實際'] },
      { title: '自動落採購單', build: 60000, fee: 5000, wk: 8, flow: '預測 → 自動向供應商落採購單（預算內）→ 超出預算交老闆 → 到貨對單', tools: ['Odoo 庫存', 'Claude', '供應商電郵或者 WhatsApp'], guard: '每週預算上限、超出要人批；突發事件（禽流感、颱風）AI 預測唔到', steps: ['同主要供應商定好落單格式', '定每類貨預算', '每月檢討滯銷貨'] }
    ]
  },
  {
    id: 'wh', seal: '執', name: '倉務同冷鏈', who: '倉務', role: 'picker',
    desc: '夜更執貨、秤重、入冰包裝、貼標籤、收貨驗貨、凍房溫度同食物進出紀錄。',
    load: '每張單 2.5 分鐘加每行 0.9 分鐘；收貨同紀錄每週另計',
    keep: [1, 0.95, 0.80, 0.68], keepN: [1, 0.95, 0.78, 0.65],
    mispick: [0.010, 0.008, 0.004, 0.002], rec: [1, 0.8, 0.5, 0.2], cold: [1, 1, 0.6, 0.15],
    effect: ['紙本執貨單，執錯約 1%', '執貨單按溫區同貨架位排好', '手機掃碼同電子磅自動對單，執錯少一半', '鏡頭點數加凍房溫度警報，食安事件一個鐘內追到邊個客收過貨'],
    levels: [
      { title: '按溫區排執貨單', build: 3000, fee: 0, wk: 1, flow: '訂單 → 按凍房、冷房、乾貨區同貨架位排執貨單 → 執貨 → 人手核對', tools: ['Excel', '標籤印表機'], guard: '全部人手', steps: ['每個貨架編號', '執貨單按路線排', '執完由另一個人核對'] },
      { title: '掃碼同電子磅對單', build: 30000, fee: 1200, wk: 4, flow: '執貨 → 手機掃貨品條碼 → 電子磅讀重量 → 系統同訂單比較 → 唔啱即刻響', tools: ['Odoo 條碼', 'Zebra 標籤機', '藍牙電子磅'], guard: '貨靚唔靚、入冰夠唔夠要人睇', steps: ['全部貨品貼條碼', '倉務培訓兩晚', '批次號同屆滿日入系統'] },
      { title: '鏡頭點數同溫度警報', build: 80000, fee: 3000, wk: 8, flow: '裝車前鏡頭點數 → 凍房 Wi-Fi 溫度記錄器 24 小時監察 → 超溫即刻 WhatsApp 警報 → 批次同送貨對象自動記錄', tools: ['Testo Saveris', 'Odoo 批次追溯', '倉庫鏡頭'], guard: '警報要有人半夜起身處理；回收決定由老闆做', steps: ['凍房、冷房各裝兩個記錄器', '設定警報溫度', '每月試一次食安回收演習'] }
    ]
  },
  {
    id: 'drv', seal: '送', name: '送貨路線', who: '司機', role: 'driver',
    desc: '排每架車嘅站序同時間窗、泊車、落貨、簽收。',
    load: '每個站揸車 8 分鐘、落貨 8 分鐘（有跟車快三成），另加每車每日 45 分鐘上落貨同入油',
    keep: [1, 0.96, 0.86, 0.80], keepN: [1, 0.96, 0.86, 0.80],
    late: [0.07, 0.065, 0.05, 0.035], tick: [0.008, 0.0075, 0.005, 0.0035], eta: [0, 0, 0, 3], perVeh: [0, 0, 450, 900],
    effect: ['約 7% 站遲到', '司機用 Google 地圖自己排', '路線優化加時間窗，遲到同告票少咗', '即時改路線、自動通知客人預計到達時間、電子簽收'],
    levels: [
      { title: 'Google 地圖人手排', build: 0, fee: 0, wk: 1, flow: '文員按區分單 → 司機自己排站序', tools: ['Google 地圖'], guard: '全部人手', steps: ['每區一張客人地址表', '記低每個客嘅落貨位同時間窗'] },
      { title: '路線優化', build: 6000, fee: 0, wk: 2, flow: '截單 → 系統按時間窗、車容量排站序 → 司機手機睇路線', tools: ['Routific', 'Circuit for Teams'], guard: '新路線頭兩星期司機可以改', steps: ['輸入每個客嘅時間窗同落貨位', '每架車設容量', '每週對比預計同實際時間'] },
      { title: '即時改路線同到達通知', build: 25000, fee: 0, wk: 4, flow: '出車 → 塞車或者車壞即時重排 → 自動 WhatsApp 客人預計到達 → 電子簽收相片', tools: ['Onfleet', 'Google Maps Route Optimization API', 'WhatsApp Business Platform'], guard: 'AI 唔識揸車、泊車、搬貨上廚房', steps: ['司機手機裝 app', '客人同意收到達通知', '簽收相片保留 90 日'] }
    ]
  },
  {
    id: 'ar', seal: '數', name: '收數同帳目', who: '會計', role: 'acct',
    desc: '開發票、出月結單、對轉數快同支票、追數、記帳、出糧同強積金。',
    load: '每張單 2.4 分鐘（發票同對數），每間客每月 18 分鐘月結，逾期客另計',
    keep: [1, 0.80, 0.42, 0.28], keepN: [1, 0.75, 0.30, 0.15],
    col: [0.55, 0.60, 0.72, 0.80], bad: [1, 1, 0.9, 0.65],
    effect: ['月尾人手出月結單，追數靠打電話', '月結單用範本，準時出', '會計軟件自動出單同對數，AI 擬追數訊息', '信貸風險分：提早收緊有危險嘅客，執笠前少輸啲'],
    levels: [
      { title: '月結單範本', build: 0, fee: 0, wk: 1, flow: '月尾 → 人手出月結單 → 逐間打電話追', tools: ['Excel'], guard: '全部人手', steps: ['每間客一張帳卡', '月結單每月 1 號出', '逾期 7 日打電話'] },
      { title: '會計軟件加 AI 追數', build: 15000, fee: 1600, wk: 3, flow: '送貨單 → 自動出發票 → 銀行入帳自動對數 → 逾期 AI 擬追數訊息 → 會計批先發', tools: ['Xero', 'Dext', '轉數快', 'Claude'], guard: '追數訊息語氣、停貨決定由人做', steps: ['舊客帳搬入 Xero', '接通銀行戶口', '定好追數訊息範本'] },
      { title: '信貸風險分', build: 40000, fee: 3200, wk: 6, flow: '遲找數、落單減少、同區執笠新聞 → 每週計風險分 → 高風險建議改現金交收 → 老闆決定', tools: ['Xero', 'Claude', 'Google 新聞提示'], guard: '風險分會冤枉好客；停貨、入稟追數一定由老闆決定', steps: ['定風險分條件', '每週睇高風險名單', '每季檢討冤枉咗幾多間'] }
    ]
  }
];

/* v0.6 用戶 11-28：AI 部署分三組：節省時間（time）、增加收入（earn）、慳成本（cut）。
   核心六個崗位各有職位；下面七個係「附加崗位」，冇自己職位，工時由 host 崗位（或者老闆）負擔，冇時間就打折。
   hrs = 每週額外工時（按規模 sizeK 乘），全部數字示範估算。 */
const KIND_OF = { ord: 'time', wh: 'time', drv: 'time', ar: 'time', cs: 'earn', buy: 'cut' };
DEPTS.forEach(d => { d.kind = KIND_OF[d.id]; });
const XDEPTS = [
  { id: 'mgmt', seal: '管', kind: 'time', name: '老闆行政同報表', who: '老闆', role: null, host: 'owner', hrs: [0, 0, 0, 0],
    desc: '老闆每週對數、睇報表、排更、寫供應商同銀行文件。', load: '老闆每週管理時間（一人公司冇）',
    keep: [1, 0.9, 0.7, 0.55], effect: ['老闆逐張單、逐份表自己睇', '統一範本，少啲重複抄', 'AI 每週出營運摘要同排更建議，老闆改完先用', '自動儀表板加異常提示，老闆只睇要決定嘅嘢'],
    levels: [
      { title: '週報同排更範本', build: 3000, fee: 0, wk: 1, flow: '每週 → 人手填範本 → 老闆睇', tools: ['Google Sheets', 'Looker Studio'], guard: '全部人手', steps: ['定週報格式', '排更表範本', '每週一填'] },
      { title: 'AI 營運摘要', build: 8000, fee: 600, wk: 2, flow: '銷售、送貨、收數數據 → AI 寫一頁摘要同排更建議 → 老闆改 → 發畀主管', tools: ['Claude', 'ChatGPT Team', 'Google Sheets'], guard: '排更、加人工、炒人由老闆決定', steps: ['匯出每週數據', '用固定提示寫摘要', '老闆逐點確認'] },
      { title: '儀表板同異常提示', build: 30000, fee: 2200, wk: 5, flow: '系統自動拉數 → 儀表板 → 數字異常（毛利跌、某客冇落單）即刻提示 → 老闆決定', tools: ['Power BI Copilot', 'Looker Studio', 'Odoo'], guard: 'AI 只提示，唔自動做決定', steps: ['接通各系統數據', '定異常規則', '每日睇一次提示'] }] },
  { id: 'lead', seal: '拓', kind: 'earn', name: '開發新客', who: '營業', role: 'sales', host: 'cs', hrs: [0, 1.5, 3, 3.5],
    desc: '搵新開嘅餐廳同飯堂，介紹、報價、試單、跟進。', load: '營業每週額外跟進時間',
    leadK: [1, 1.1, 1.25, 1.4], effect: ['靠熟客介紹', '用食環署持牌食物業處所名單逐間打', 'AI 篩出新開業餐廳、擬介紹訊息同報價，營業親身上門', 'CRM 自動評分同跟進，營業集中見有機會嘅客'],
    levels: [
      { title: '持牌餐廳名單', build: 2000, fee: 0, wk: 1, flow: '政府開放數據名單 → 人手篩新牌照 → 逐間打', tools: ['資料一線通（食環署持牌食物業處所）', 'Google Sheets'], guard: '全部人手', steps: ['每月下載名單', '標出新牌照', '營業逐間打'] },
      { title: 'AI 篩名單同擬訊息', build: 15000, fee: 1200, wk: 3, flow: '名單 → AI 按區、菜式、規模評分 → 擬 WhatsApp 介紹同樣板報價 → 營業改完先發 → 上門試單', tools: ['Claude', 'Make', 'SleekFlow'], guard: '價錢同數期由營業定', steps: ['設定目標客類型', 'AI 出每週名單', '營業發訊息同約見'] },
      { title: 'CRM 評分同自動跟進', build: 40000, fee: 3500, wk: 6, flow: '每個潛在客入 CRM → AI 按回覆同落單評分 → 到期自動跟進 → 營業見高分客', tools: ['HubSpot', 'Claude', 'SleekFlow'], guard: '試單同正式報價要營業同老闆批', steps: ['定評分規則', '自動跟進訊息經營業批', '每週檢討轉化'] }] },
  { id: 'price', seal: '價', kind: 'earn', name: '報價同定價', who: '採購', role: 'buyer', host: 'buy', hrs: [0, 1, 1.5, 0.8],
    desc: '按入貨價、客人歷史、對手價定每間客嘅價目表；淡市推特價貨。', load: '採購每週額外時間',
    gm: [0, 0.0015, 0.004, 0.006], churnK: [1, 1, 1.02, 1.03], effect: ['全部客同一張價目表，入貨價升咗遲咗先改', '毛利計算表，入貨價一變就提', 'AI 按每間客嘅歷史同對手價建議報價，採購批', '價目表自動更新推畀客，淡市貨自動做特價'],
    levels: [
      { title: '毛利計算表', build: 3000, fee: 0, wk: 1, flow: '入貨價 → Excel 算毛利 → 人手改價目表', tools: ['Excel'], guard: '全部人手', steps: ['每樣貨記入貨價', '定目標毛利', '每週檢查'] },
      { title: 'AI 報價建議', build: 20000, fee: 1800, wk: 4, flow: '入貨價、客歷史、市價 → AI 建議每間客價錢 → 採購同營業批 → 發價目表', tools: ['Odoo 價目表', 'Claude'], guard: '加價超過 3% 要老闆批', steps: ['整理客戶分級', 'AI 每週出建議', '人手批先發'] },
      { title: '自動價目表同特價', build: 50000, fee: 4000, wk: 8, flow: '入貨價變 → 自動計新價 → 推送價目表 → 快過期貨自動做特價', tools: ['Odoo 價目表', 'Claude', 'SleekFlow'], guard: '大客價錢同合約價唔自動改', steps: ['定自動改價上限', '特價規則', '每月檢討流失'] }] },
  { id: 'tender', seal: '標', kind: 'earn', name: '機構合約投標', who: '老闆', role: null, host: 'owner', hrs: [0, 1.5, 2.5, 2],
    desc: '飯堂、院舍、酒店嘅食材供應招標：讀標書、準備文件、報價。', load: '老闆每週額外時間',
    win: [0, 0.015, 0.04, 0.06], effect: ['偶然先知有標', '訂閱招標公告，人手讀標書', 'AI 讀標書、列要求、擬回覆，老闆改完先交', '文件庫加 AI 自動填表，可以多投幾個標'],
    levels: [
      { title: '訂閱招標公告', build: 0, fee: 0, wk: 1, flow: '政府物流服務署、院舍、學校公告 → 人手讀 → 決定投唔投', tools: ['政府物流服務署招標公告', 'Google Alerts'], guard: '全部人手', steps: ['訂閱公告', '每週睇一次', '揀啱規模嘅標'] },
      { title: 'AI 讀標書同擬文件', build: 12000, fee: 1000, wk: 3, flow: '標書 PDF → AI 列出要求同評分準則 → 擬回覆同報價表 → 老闆改同簽', tools: ['Claude', 'Adobe Acrobat'], guard: '報價同承諾由老闆簽', steps: ['整理公司文件', 'AI 出要求清單', '老闆逐項確認'] },
      { title: '文件庫同自動填表', build: 35000, fee: 2500, wk: 6, flow: '公司資料、牌照、過往合約入文件庫 → AI 自動填標書 → 老闆審 → 交標', tools: ['Claude', 'Notion', 'Adobe Acrobat'], guard: '每份標書老闆簽', steps: ['建文件庫', '設定範本', '每份交之前覆核'] }] },
  { id: 'energy', seal: '電', kind: 'cut', name: '凍房用電', who: '倉務', role: 'picker', host: 'wh', hrs: [0, 0.5, 0.3, 0.2],
    desc: '凍房同冷房壓縮機、除霜、開門時間，佔水電大部分。', load: '倉務每週額外時間',
    util: [1, 0.95, 0.87, 0.80], effect: ['壓縮機長開，門開耐咗冇人知', '每日抄電錶同溫度，門簾同門封檢查', '智能電錶加溫度感應，AI 搵出耗電異常同開門太耐', '壓縮機智能控制，離峰除霜'],
    levels: [
      { title: '電錶同溫度紀錄', build: 1500, fee: 0, wk: 1, flow: '每日抄電錶同溫度 → 人手比較', tools: ['紙本紀錄表', 'Google Sheets'], guard: '全部人手', steps: ['每日同一時間抄', '檢查門封', '每月比較電費'] },
      { title: '感應器同耗電提示', build: 18000, fee: 600, wk: 3, flow: '智能電錶、溫度、開門感應 → AI 搵異常 → 通知倉務主管', tools: ['Testo Saveris', 'Shelly 智能電錶', 'Claude'], guard: '調溫要倉務主管批', steps: ['裝感應器', '定提示規則', '每週睇報告'] },
      { title: '壓縮機智能控制', build: 65000, fee: 900, wk: 8, flow: '控制器按負荷同電價時段調壓縮機同除霜 → 溫度超標即刻警報', tools: ['Danfoss 冷庫控制器', 'Testo Saveris'], guard: '溫度唔可以高過 −18°C，超標即刻人手接手', steps: ['冷凍師傅改裝', '試行兩星期', '定期檢查'] }] },
  { id: 'returns', seal: '退', kind: 'cut', name: '對單同供應商索償', who: '會計', role: 'acct', host: 'ar', hrs: [0, 1, 0.8, 0.4],
    desc: '收貨單同發票對數，少貨、重量唔夠、價錢唔對、壞貨向供應商要扣數。', load: '會計每週額外時間',
    cogs: [1, 0.9985, 0.996, 0.994], effect: ['發票照付，少貨冇人追', '收貨單同發票人手對', 'AI 讀發票同收貨單，自動標出少貨、價錢唔對', '自動向供應商發扣數要求同跟進'],
    levels: [
      { title: '對單表', build: 1000, fee: 0, wk: 1, flow: '收貨單 → 人手對發票 → 唔啱就打電話', tools: ['Excel'], guard: '全部人手', steps: ['收貨單影相存檔', '每週對一次', '記低差異'] },
      { title: 'AI 讀發票對單', build: 15000, fee: 1500, wk: 3, flow: '發票、收貨單、驗貨紀錄 → AI 逐行對 → 標出差異 → 會計確認', tools: ['Dext', 'Xero', 'Claude'], guard: '扣數要求要會計確認', steps: ['掃描發票', '設定容差', '每日睇差異'] },
      { title: '自動索償同跟進', build: 30000, fee: 2800, wk: 5, flow: '差異 → 自動發扣數要求同證據相 → 跟進到供應商出扣數單', tools: ['Xero', 'Claude', '電郵'], guard: '大額同長期供應商由老闆傾', steps: ['定自動索償上限', '證據相自動附上', '每月對帳'] }] },
  { id: 'train', seal: '訓', kind: 'cut', name: '新人培訓助手', who: '老闆', role: null, host: 'owner', hrs: [0, 1, 0.5, 0.3],
    desc: '新人學貨架位、溫區、驗溫、路線。要有新人先見效。', load: '老闆每週額外時間',
    ramp: [1, 1.3, 1.7, 2], misp: [1, 0.97, 0.93, 0.9], effect: ['師傅帶徒弟，新人四週先熟', '影片 SOP 同貨架相', 'AI 問答助手：新人 WhatsApp 問「XX 放邊」「點驗溫」', '個人化培訓、小測同執錯分析'],
    levels: [
      { title: '影片 SOP', build: 5000, fee: 0, wk: 2, flow: '拍執貨、驗溫、裝車片 → 新人睇', tools: ['手機', 'Google Drive'], guard: '師傅示範', steps: ['拍十條短片', '貨架位相', '新人第一週睇晒'] },
      { title: 'AI 問答助手', build: 10000, fee: 800, wk: 3, flow: '新人問問題 → AI 按公司 SOP 答 → 答唔到交師傅', tools: ['Claude', 'WhatsApp Business'], guard: '食安問題一定問師傅', steps: ['整理 SOP 文字', '測試常見問題', '每月補漏'] },
      { title: '個人化培訓同執錯分析', build: 25000, fee: 1800, wk: 5, flow: '掃碼執錯紀錄 → AI 分析邊個常錯咩 → 出小測同重點提示', tools: ['Claude', 'Odoo 條碼'], guard: '唔可以用嚟扣人工或者炒人', steps: ['接通執貨紀錄', '每週小測', '師傅跟進'] }] }
];
const ALLD = DEPTS.concat(XDEPTS);
/* v0.31.0：建置費調低到六成（估）。用戶：「ai 月費和建制費沒那麽貴吧」；參考 HOS LAB 小型自動化試作 HK$3,800 起。大部分係設定同接駁嘅人工，唔係軟件本身 */
ALLD.forEach(d => d.levels.forEach(L => { L.build = Math.round(L.build * 0.6 / 500) * 500; }));
/* v0.31.0：AI 模型用邊種（全公司一個設定，`s.aiSrc`）。月費入面有一部分係模型用量（`LLM_SHARE`），其餘係軟件訂閱（WhatsApp 平台、CRM、Odoo、路線軟件等）
   pro：商用大模型（Claude、GPT），最準；cheap：平價模型 API（例如 DeepSeek），模型部分約一成價錢，中文手寫同廣東話語音差少少；
   local：自建開源模型（例如 Qwen、DeepSeek 開源權重喺自己電腦行），冇用量費、資料唔出公司，但要買機、交電費、自己維護，讀手寫同語音再弱啲（全部估） */
const AI_SRC = {
  pro: { n: '商用大模型', eg: 'Claude、GPT', k: 1, err: 1, elec: 0, hw: 0 },
  cheap: { n: '平價模型 API', eg: 'DeepSeek 等', k: 0.12, err: 1.12, elec: 0, hw: 0 },
  local: { n: '自建開源模型', eg: 'Qwen、DeepSeek 開源版喺自己電腦行', k: 0, saas: 0.75, err: 1.25, elec: 350, hw: 30000, maint: 2 }   /* saas：連埋自己裝 n8n、Odoo 社群版等開源軟件，訂閱少四分一（估） */
};
const LLM_SHARE = { ord: 0.5, cs: 0.35, buy: 0.3, wh: 0.1, drv: 0.05, ar: 0.3, mgmt: 0.6, lead: 0.4, price: 0.4, tender: 0.6, energy: 0.05, returns: 0.4, train: 0.6 };
const KINDS = [['time', '節省時間'], ['earn', '增加收入'], ['cut', '慳成本']];
const DEPT = {}; ALLD.forEach(d => DEPT[d.id] = d);

/* 按規模嘅建議組合（沙盒「顧問建議」同平衡測試用）。一人公司唔應該乜都買：先做平又即時見效嘅 */
const SMART = {
  solo: { ai: { ord: 2, ar: 2, drv: 2, cs: 1, buy: 1, wh: 1 }, staffing: 'keep', why: '一個人做：先慳收單同追數嘅時間，路線優化平又見效；其他用 L1 範本就夠。唔請人。' },
  family: { ai: { ord: 2, cs: 2, buy: 2, wh: 2, drv: 2, ar: 2 }, staffing: 'adjust', why: '人手過多：全部用 L2 有人審核，跟工作量調人手（會計遣散費）。' },
  mid: { ai: { ord: 3, cs: 2, buy: 2, wh: 2, drv: 3, ar: 2 }, staffing: 'adjust', why: '規模夠大：收單同路線直接上 L3，其他 L2。' },
  allai: { ai: {}, staffing: 'keep', why: '示範店已經部署好。' }
};

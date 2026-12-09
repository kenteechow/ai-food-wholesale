/* p_consts: 版本、常數、客戶類型、落單渠道、貨品類別、季節、車、開局。
   標「估」嘅數字係示範估算，見 docs/GAME_DATA.md；有出處嘅數字喺 docs/GAME_DATA.md 列明來源同年份。 */
const VERSION = '0.35.4';
const WPM = 52 / 12;            /* 每月週數 */
const OWNER_PAY = 15000;        /* 老闆底薪（規範） */
const MIN_WAGE = 43.1;          /* 2026-05-01 起法定最低時薪（勞工處） */
const AUDIT_FEE = 12000;        /* 估：細公司年度核數 */
const DIESEL = 30;              /* 估：柴油每公升（2026 年 4 月消委會數據約 $31.45，之後有回落） */
/* v0.9 空間同外判（全部估算，見 GAME_DATA） */
const SPACE = {
  solo: { ft: 600, bays: 1, bayMax: 1, park: 1, seats: 2, pick: 1, bayNote: '大廈公共上落貨區（同其他租戶輪）', parkNote: '大廈月租車位',
    rooms: [['凍櫃（4 個）', 60, 'cold'], ['乾貨架', 220, 'dry'], ['執貨枱', 80, 'pick'], ['寫字枱', 60, 'office'], ['通道同雜物', 180, '']] },
  family: { ft: 3000, bays: 2, bayMax: 3, park: 4, seats: 8, pick: 3, bayNote: '舖前上落貨位', parkNote: '舖前同大廈車位',
    rooms: [['凍房', 800, 'cold'], ['乾貨倉', 900, 'dry'], ['執貨同分車區', 450, 'pick'], ['寫字樓', 350, 'office'], ['上落貨區', 300, 'bay'], ['通道', 200, '']] },
  mid: { ft: 9000, bays: 6, bayMax: 8, park: 10, seats: 18, pick: 10, bayNote: '地廠上落貨台', parkNote: '廠前空地同大廈車位',
    rooms: [['凍房', 2200, 'cold'], ['冷房（0–4°C）', 1000, 'cold'], ['乾貨倉', 2400, 'dry'], ['執貨同分車區', 1500, 'pick'], ['寫字樓', 900, 'office'], ['上落貨台', 700, 'bay'], ['通道', 300, '']] }
};
SPACE.allai = SPACE.mid;
const LOAD0 = 255, LOAD_FIX = 10, LOAD_STOP = 1;   /* 04:15 開始裝車；每架車 10 分鐘加每站 1 分鐘（估） */
const OUT_DROP = 65, OUT_MIN = 12000, OUT_CAP = 30, OUT_PICK = 300;   /* 冷鏈外判：每站 $65、每月最低 $12,000、一架車 30 站、05:00 嚟收貨（估） */
const HIRE_DAY = 1800, PARK_M = 4500, BAY_M = 9000, BAY_WORK = 20000, SELL = { truck: 150000, chill: 140000, dual: 170000, van: 60000, dry: 90000 };   /* 日租凍車連司機、月租貨車位、多租一個上落貨位、改裝、二手賣車（估） */
const TICKET = 400;             /* 違例泊車定額罰款，2026-01-01 起（運輸及物流局） */
const OD_RATE = 0.085;          /* 估：透支年息 */
const ERR_COST = 220;           /* 估：每次錯單（退貨、補送、折扣） */
const SEV_CAP_M = 22500;        /* 遣散費計算月薪上限（《僱傭條例》） */
const SEV_CAP = 390000;         /* 遣散費總額上限 */

function mpfEmployer(monthly) { return monthly < 7100 ? monthly * 0.05 : Math.min(monthly * 0.05, 1500); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function RNG(seed) { let t = (seed >>> 0) || 1; return function () { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
function fmt$(v) { const n = Math.round(v); return (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US'); }
function fmtK(v) { const a = Math.abs(v); const s = v < 0 ? '-' : ''; return a >= 1e6 ? s + '$' + (a / 1e6).toFixed(2) + 'M' : a >= 1000 ? s + '$' + Math.round(a / 1000) + 'k' : s + '$' + Math.round(a); }
/* 利得稅兩級制：法團 8.25%／16.5%，非法團 7.5%／15%，分界 $200 萬（稅務局） */
function profitsTax(p, corp) { if (p <= 0) return 0; const a = Math.min(p, 2e6), b = Math.max(0, p - 2e6); return corp ? a * 0.0825 + b * 0.165 : a * 0.075 + b * 0.15; }

/* 落單渠道：min 文員人手處理一張單要幾多分鐘（估）；ai 呢種渠道 AI 處理得幾好（0 至 1，粵語語音同電話最難） */
const CHAN = [
  { id: 'text', name: 'WhatsApp 文字', min: 3, ai: 1.0 },
  { id: 'voice', name: '語音訊息', min: 5, ai: 0.6 },
  { id: 'photo', name: '手寫單相', min: 5, ai: 0.85 },
  { id: 'phone', name: '電話', min: 6, ai: 0.35 },
  { id: 'fax', name: '傳真／電郵', min: 4, ai: 0.9 }
];

/* 客戶類型（全部估）：spend 每間每週向我哋買幾多；freq 每週落單次數；lines 每張單幾多行；term 數期（日）；
   haz 每年執笠機率；mix 落單渠道比例（對應 CHAN）；accept 對 AI 回覆嘅接受度；col 到期後每週找數傾向倍數；win 送貨時間窗 */
const CTYPE = [
  { id: 'cha', name: '茶餐廳', spend: 3600, freq: 4, lines: 8, term: 30, haz: 0.08, mix: [0.35, 0.30, 0.20, 0.15, 0], accept: 0.8, col: 1.0, win: '10:30 前' },
  { id: 'jau', name: '粵式酒樓', spend: 11000, freq: 6, lines: 14, term: 60, haz: 0.10, mix: [0.15, 0.15, 0.15, 0.45, 0.10], accept: 0.5, col: 0.85, win: '07:00 前' },
  { id: 'jp', name: '日式／亞洲菜館', spend: 4000, freq: 3, lines: 7, term: 30, haz: 0.07, mix: [0.50, 0.15, 0.20, 0.10, 0.05], accept: 0.9, col: 1.0, win: '10:30 前' },
  { id: 'west', name: '西餐廳／咖啡店', spend: 3000, freq: 3, lines: 6, term: 30, haz: 0.09, mix: [0.55, 0.10, 0.15, 0.05, 0.15], accept: 0.95, col: 1.0, win: '10:30 前' },
  { id: 'fast', name: '小店／外賣店', spend: 2000, freq: 3, lines: 5, term: 7, haz: 0.12, mix: [0.40, 0.35, 0.15, 0.10, 0], accept: 0.85, col: 0.9, win: '11:00 前' },
  { id: 'canteen', name: '學校／院舍飯堂', spend: 4000, freq: 5, lines: 10, term: 60, haz: 0.01, mix: [0.30, 0.05, 0.15, 0.20, 0.30], accept: 0.6, col: 1.3, win: '08:30 前', hol: 1 },
  { id: 'hotel', name: '酒店／會所', spend: 14000, freq: 6, lines: 18, term: 60, haz: 0.01, mix: [0.15, 0, 0.05, 0.10, 0.70], accept: 0.9, col: 1.2, win: '06:30 前', strict: 1 }
];
const CT = {}; CTYPE.forEach(c => CT[c.id] = c);

/* 貨品類別：share 佔營業額、gm 毛利、perish 易壞程度（0 至 1）。整體毛利約 20.8%（參考 GEM 招股書 21.7% 至 23.5%，2015–2016，舊） */
const CAT = [
  { id: 'frozen', name: '凍肉', temp: '−18°C', share: 0.30, gm: 0.17, perish: 0 },
  { id: 'chill', name: '冰鮮', temp: '0–4°C', share: 0.10, gm: 0.21, perish: 1 },
  { id: 'dry', name: '乾貨米油', temp: '常溫', share: 0.22, gm: 0.22, perish: 0 },
  { id: 'sauce', name: '醬料調味', temp: '常溫', share: 0.10, gm: 0.19, perish: 0 },
  { id: 'dairy', name: '蛋奶', temp: '冷藏', share: 0.10, gm: 0.22, perish: 0.5 },
  { id: 'veg', name: '蔬果', temp: '冷藏／常溫', share: 0.10, gm: 0.25, perish: 1 },
  { id: 'supply', name: '用品', temp: '常溫', share: 0.08, gm: 0.27, perish: 0 }
];
const GM0 = CAT.reduce((a, c) => a + c.share * c.gm, 0);
const PERISH = CAT.reduce((a, c) => a + c.share * c.perish, 0);

/* 季節：遊戲第 1 週＝2027 年 1 月 4 日。農曆新年 2027-02-06、復活節 2027-03-28、中秋 2027-09-15、冬至 2027-12-22 */
function seasonOf(w, t) {
  const k = ((w - 1) % 52) + 1; let m = 1;
  if (k === 3) m = 1.12; else if (k === 4) m = 1.35; else if (k === 5) m = 1.10; else if (k === 6) m = 0.65; else if (k === 7) m = 0.95;
  if (k >= 27 && k <= 39) m *= 0.98;                       /* 颱風季：平均少少損失 */
  if (t === 'jau' && k === 37) m *= 1.10;                  /* 中秋 */
  if (k === 51) m *= t === 'jau' ? 1.15 : 1.05;            /* 冬至 */
  if ((t === 'west' || t === 'hotel') && (k === 51 || k === 52)) m *= 1.15;   /* 聖誕 */
  if (CT[t] && CT[t].hol) { if (k >= 29 && k <= 35) m *= 0.15; else if (k === 12 || k === 13 || k === 52) m *= 0.3; else if (k === 6) m *= 0.5; }
  return m;
}

/* 車（估）：lpk 每公里幾多公升柴油；fix 每年牌費加保險；maint 每月維修 */
/* v0.10.1 養車成本拆開（每年，除咗註明）：牌費按運輸署 TD341（1.9–5.5 噸貨車 $2,404、客貨車超過 1.9 噸 $4,254）；其餘估算
   ins 第三者連車身保險、insp 驗車、gps 車隊定位同溫度記錄、box 箱身保溫門膠（凍車）／保溫箱（van）、svcKm 定期保養每公里、tyreKm 輪胎每公里 */
const VEH = {
  van: { name: '客貨 van（分格保溫箱）', lpk: 0.10, lic: 4254, ins: 8000, insp: 600, gps: 1200, box: 1500, svcKm: 0.35, tyreKm: 0.10, rf: null },
  truck: { name: '5.5 噸凍車（−18°C）', lpk: 0.17, lic: 2404, ins: 14000, insp: 600, gps: 1800, box: 2000, svcKm: 0.55, tyreKm: 0.22, rf: { svc: 7200, rsv: 5000, fuel: 0.12 } },
  chill: { name: '5.5 噸冷車（0–4°C）', lpk: 0.165, lic: 2404, ins: 13000, insp: 600, gps: 1800, box: 2000, svcKm: 0.55, tyreKm: 0.22, rf: { svc: 6000, rsv: 4000, fuel: 0.08 } },
  dual: { name: '5.5 噸雙溫車（凍格＋冷格）', lpk: 0.175, lic: 2404, ins: 15000, insp: 600, gps: 2200, box: 2600, svcKm: 0.55, tyreKm: 0.22, rf: { svc: 9600, rsv: 7000, fuel: 0.14 } },
  dry: { name: '5.5 噸常溫貨車', lpk: 0.15, lic: 2404, ins: 12000, insp: 600, gps: 1200, box: 0, svcKm: 0.50, tyreKm: 0.22, rf: null }   /* v0.10：冇凍櫃機，平啲（估） */
};
/* 凍櫃機（估）：每季保養 $1,800、每年維修儲備 $5,000（車齡大就貴）、行車時多食一成二油；壞車（每週機會，車齡大、唔定期保養就多）：維修 $7,000，凍櫃機壞另加 $4,000 維修同約 $8,000 貨壞 */
const REEFER = VEH.truck.rf, VBREAK = { p: 0.006, rp: 0.004, cost: 7000, rcost: 12000 }, VAGE_BUY = 7;
function vAgeK(age) { return 1 + Math.max(0, age - 5) * 0.08; }
/* 一架車一年固定成本（唔理行幾多） */
function vehFixY(k, age, pol) { const v = VEH[k] || VEH.truck; return v.lic + v.ins + v.insp + v.gps + v.box + (v.rf ? v.rf.svc * (pol === 'cheap' ? 0.5 : 1) + v.rf.rsv * vAgeK(age || 5) : 0); }

/* v0.10 車種同裝貨規則（估）：
   凍車（冷凍格 −18°C＋冷藏格 0–4°C）：凍肉、冰鮮、蛋奶、蔬果；乾貨唔入凍車（開門結霜、紙箱濕爛、浪費凍櫃位）
   常溫貨車：乾貨米油、醬料、用品；乾貨通常落午收（17:00 前）
   客貨 van（保溫箱）：細單（8 行或以下）冷同乾可以一齊放，每架每日最多 20 站 */
/* v0.11 貨物分四類（食物安全中心：易腐食物要冷藏 4°C 或以下、冷凍 −18°C 或以下）同每單貨嘅重量、箱數；車嘅載重同空間（估） */
/* v0.12 每類貨拆落溫度：雞蛋同玻璃樽醬料係乾貨但易碎；牛奶忌廉芝士係冷貨；調味粉、用品係常溫 */
const CSPLIT = { frozen: [['frz', 1]], chill: [['chl', 1]], dairy: [['dry', 0.6, 1], ['chl', 0.4]], veg: [['chl', 1]], dry: [['dry', 1]], sauce: [['dry', 0.5, 1], ['amb', 0.5]], supply: [['amb', 1]] };
const TEMPC = { frozen: 'frz', chill: 'chl', dairy: 'chl', veg: 'chl', dry: 'dry', sauce: 'amb', supply: 'amb' };
const KGP = { frozen: 38, chill: 60, dairy: 25, veg: 14, dry: 12, sauce: 22, supply: 30 };   /* 每公斤平均幾錢（估），用嚟由單價估重量 */
const TBOX = { frz: 15, chl: 10, dry: 20, amb: 12 };   /* 每箱（空間單位，約一個標準紙箱）平均幾公斤（估） */
const TNAME = { frz: '凍貨', chl: '冷貨', dry: '乾貨', amb: '常溫貨' }, TTEMP = { frz: '−18°C 或以下，凍車或者雙溫車凍格', chl: '0–4°C，冷車或者雙溫車冷格，唔可以同凍貨同一格', dry: '常溫乾爽，常溫車；雞蛋、玻璃樽易碎唔疊重嘢', amb: '常溫，常溫車（調味粉、用品）' };
/* 每類車可以載幾多（估）：5.5 噸車總重 5.5 噸，扣車身、凍櫃箱同凍櫃機約可載 2 噸；雙溫車中間係固定隔熱板，兩格各自有冷氣，唔會混；amb ＝ 乾貨加常溫貨 */
/* v0.35.2：用戶「合理化貨車能搭載的箱子，你用標準箱來做正常一個箱子，而且小字説明」：1 箱＝標準紙箱 50 × 40 × 35 厘米（約 0.07 立方米）。
   5.5 噸常溫貨車車斗約 11.5 尺（345 × 190 × 190 厘米，約 12 立方米），扣疊放空隙約 110–140 箱，用 130；凍車、冷車有隔熱牆同要留冷氣流通位，約 110；雙溫車中間有隔板，凍格 50、冷格 55；
   客貨 van 車廂約 5–6 立方米，放保溫箱：凍 8、冷 12、常溫 25（全部估）。 */
/* v0.35.3：用戶「加2成車廂空間和可放的箱子」：全部箱數同各格加兩成（載重公斤唔變）；當疊得密啲、用盡車頂位 */
const VCAP = { truck: { kg: 2000, box: 132, frz: 132 }, chill: { kg: 2100, box: 132, chl: 132 }, dual: { kg: 1900, box: 126, frz: 60, chl: 66 }, dry: { kg: 2500, box: 156, amb: 156 }, van: { kg: 900, box: 54, frz: 22, chl: 14, amb: 24 } };
const BOX_STD = '標準紙箱 50 × 40 × 35 厘米（約 0.07 立方米）';
/* v0.13 提早裝車：04:00 前返工冇港鐵、巴士，交通要安排（估）：報銷的士每人每程 $150；老闆揸車接每日用 1.5 個鐘 */
const EARLY_T = 240, TAXI_NIGHT = 150, BOSS_RIDE_H = 1.5;
function loadStart() { return (typeof G !== 'undefined' && G && G.s && G.s.loadT) || LOAD0; }
const LOAD_BOX = 0.3, UNLOAD_BOX = 0.5, BOX_AVG = 4;   /* 裝車每箱 0.3 分鐘、落貨每箱 0.5 分鐘（估） */
/* v0.12 車種：凍車淨係凍貨、冷車淨係冷貨（蔬果、冰鮮、奶）、雙溫車兩格分開製冷、常溫車乾貨同常溫貨、van 分格保溫箱 */
const VCLS = { truck: 'frz', chill: 'chl', dual: 'dual', dry: 'dry', van: 'van' }, CLSS = ['dual', 'frz', 'chl', 'dry', 'van'], COLD_CLS = ['dual', 'frz', 'chl'], ALLOW = { frz: ['frz'], chl: ['chl'], dual: ['frz', 'chl'], dry: ['dry', 'amb'], van: ['frz', 'chl', 'dry', 'amb'] }, VAN_LINES = 8, VAN_CAP = 20, DRY_WIN = 1020, SPLIT0 = 0.25, BUY = { truck: 280000, chill: 260000, dual: 320000, van: 120000, dry: 180000 };
/* 每類客一張單有冷有乾（M）、淨係冷（C）、淨係乾（D）嘅機會（估） */
const CTMP = { cha: [0.30, 0.60], jau: [0.30, 0.65], jp: [0.20, 0.75], west: [0.25, 0.65], fast: [0.30, 0.50], canteen: [0.35, 0.55], hotel: [0.35, 0.62] };   /* 乾貨米油多數一星期入一兩次，所以大部分單淨係冷貨 */

/* 員工職位：pool office 寫字樓、wh 倉、drv 車。pay 係估算月薪範圍中位 */
const ROLES = {
  clerk: { name: '文員', dept: 'ord', pool: 'office', pay: 16000 },
  sales: { name: '營業', dept: 'cs', pool: 'office', pay: 19000 },
  buyer: { name: '採購', dept: 'buy', pool: 'office', pay: 21000 },
  acct: { name: '會計', dept: 'ar', pool: 'office', pay: 20000 },
  picker: { name: '倉務', dept: 'wh', pool: 'wh', pay: 17000 },
  driver: { name: '司機', dept: 'drv', pool: 'drv', pay: 22000 },
  helper: { name: '跟車', dept: 'drv', pool: 'drv', pay: 15500 }
};

function P(name, role, pay, yrs, o) { return Object.assign({ name: name, role: role, h: role === 'driver' || role === 'helper' ? 48 : 44, pay: pay || ROLES[role].pay, yrs: yrs || 1 }, o || {}); }

/* 開局。cust 每類客戶數；term 個別類型數期改動；supCOD 入貨現金交收比例；invWk 存貨週數；od 透支額 */
const SCEN = {
  solo: {
    name: '一人貿易公司', shop: '謙記凍肉食材', place: '葵涌工廈 600 呎 · 4 個凍櫃 · 一架客貨 van',
    story: '你喺一間大批發行做咗 12 年營業，公司今年結業，你帶住 25 個熟客出嚟自己做。冇凍房，用四個凍櫃；揸自己架二手 van。新公司，熟客肯先用週結，供應商要你一半現金交收。收單、執貨、送貨、追數全部你一個人。',
    cash: 300000, od: 0, rep: 64, corp: 0, dataQ: 0.55, consent: 0.6,
    cust: { cha: 20, fast: 3, west: 2 }, term: { cha: 7, west: 7, fast: 0 }, lead: 0.25, newMix: { cha: 0.7, fast: 0.15, west: 0.15 },
    supCOD: 0.6, supW: 2, invWk: 1.2, coldRoom: 0, rent: 9000, util: 2500, ins: 600, mk: 0,
    veh: ['van'], vAge: [8], kmStop: 2.6, gm: -0.01, spendF: 1, hazF: 1, vmaint: 1,
    owner: { h: 72, mgmt: 0, drive: 1, pri: ['drv', 'wh', 'ord', 'ar', 'buy', 'cs'] },
    staff: [], warm: 0,
    goal: '一年後仲有現金，同時老闆每週唔使做超過 60 個鐘'
  },
  family: {
    name: '家族批發老店（人手過多）', shop: '福昌隆糧油凍肉', place: '長沙灣工廈 3,000 呎 · 凍房 800 呎 · 兩架雙溫凍車、一架常溫貨車加一架 van',
    story: '爸爸 1985 年開舖，而家交俾你。120 間熟客，好多係做咗廿年嘅茶餐廳同酒樓。三個文員抄電話同傳真單，會計月尾先出月結單。帳面有 $60 萬收唔返嘅舊數。人多但數照蝕。裁員要計遣散費，老伙記亦好難開口。',
    cash: 500000, od: 800000, rep: 58, corp: 1, dataQ: 0.25, consent: 0.45,
    cust: { cha: 80, jau: 15, canteen: 12, fast: 8, west: 5 }, term: {}, lead: 0.6, newMix: { cha: 0.6, jau: 0.15, canteen: 0.1, fast: 0.1, west: 0.05 },
    supCOD: 0.3, supW: 4, invWk: 2.2, coldRoom: 1, rent: 45000, util: 16000, ins: 3500, mk: 500,
    veh: ['dual', 'dual', 'dry', 'van'], vAge: [14, 11, 12, 10], kmStop: 2.0, gm: -0.015, spendF: 1, hazF: 1.2, vmaint: 1.6, oldAR: 600000,
    owner: { h: 55, mgmt: 18, drive: 1, pri: ['drv', 'ord', 'cs', 'ar', 'wh', 'buy'] },
    staff: [P('陳姐', 'clerk', 17000, 22), P('阿芬', 'clerk', 16000, 8), P('May', 'clerk', 15500, 3), P('Wing', 'acct', 20000, 12),
      P('Tony', 'sales', 19000, 6), P('發哥', 'picker', 17500, 18), P('阿強', 'picker', 17000, 9), P('細佬', 'picker', 16500, 2),
      P('炳叔', 'driver', 23000, 25), P('阿輝', 'driver', 22000, 7), P('Ken', 'driver', 21500, 3), P('阿東', 'helper', 15500, 4)],
    warm: 1, goal: '一年內轉虧為盈，同時唔使大裁員'
  },
  mid: {
    name: '中型分銷商', shop: '利源泰食品供應', place: '葵涌地廠 9,000 呎 · 凍房加冷房 · 上落貨台 · 六架雙溫車、一架冷車、兩架常溫車加一架 van',
    story: '400 間客，包括酒樓、連鎖日式店、學校飯堂同幾間酒店。有舊 ERP，但收單仍然靠五個文員逐張打。送貨時間窗愈收愈窄，車頂唔順，酒店又要每批貨嘅溫度紀錄。你想擴張，但每加 50 間客就要加人加車。',
    cash: 2500000, od: 1500000, rep: 62, corp: 1, dataQ: 0.45, consent: 0.55,
    cust: { cha: 230, jau: 50, jp: 40, west: 30, fast: 20, canteen: 20, hotel: 10 }, term: {}, lead: 1.6, newMix: { cha: 0.45, jau: 0.12, jp: 0.15, west: 0.1, fast: 0.05, canteen: 0.05, hotel: 0.08 },
    erp: 1, erpBase: 1, supCOD: 0.2, supW: 4, invWk: 2.0, coldRoom: 1, rent: 150000, util: 38000, ins: 8000, mk: 3000,
    veh: ['dual', 'dual', 'dual', 'dual', 'dual', 'dual', 'chill', 'dry', 'dry', 'van'], vAge: [3, 4, 5, 6, 6, 7, 8, 5, 9, 6], kmStop: 2.2, gm: -0.005, spendF: 0.85, hazF: 1, vmaint: 1,
    owner: { h: 50, mgmt: 25, drive: 0, pri: ['cs', 'ord', 'ar', 'buy', 'wh', 'drv'] },
    staff: [].concat(
      ['阿雯', 'Joyce', '何姑娘', 'Candy', '阿詩'].map((n, i) => P(n, 'clerk', 16000, 2 + i)),
      [P('Ivy', 'acct', 21000, 9), P('阿琪', 'acct', 18000, 3)],
      ['Jason', '阿Sam', 'Ricky', '阿南'].map((n, i) => P(n, 'sales', 19000, 3 + i)),
      [P('David', 'buyer', 22000, 7)],
      ['阿華', '阿聰', '阿B', '大隻佬', '阿業', '阿光', 'Eric', '阿祥', '阿豪'].map((n, i) => P(n, 'picker', 17000, 1 + i)),
      ['亮哥', '阿威', '阿偉', '阿康', '阿基', '阿洪', '阿正', '阿全', '阿標', '阿Kit'].map((n, i) => P(n, 'driver', 22500, 2 + i)),
      ['阿駿', '阿龍', '阿傑'].map((n, i) => P(n, 'helper', 15500, 1 + i))),
    warm: 1, goal: '一年內加到 450 間客，準時率保持九成以上'
  },
  allai: {
    name: '全 AI 示範', shop: '利源泰食品供應（AI 示範）', place: '同中型分銷商一樣嘅地廠同客',
    story: '同中型分銷商一樣規模，但六個 AI 崗位一開始已經用緊 L2 至 L3，有人審核。寫字樓由 12 人減到 5 人，倉同車照要人（倉務只少一個）：AI 唔識搬貨、唔識揸車。用嚟示範 AI 接手之後成間公司點運作，同埋 AI 出錯嗰陣點算。',
    cash: 2500000, od: 1500000, rep: 62, corp: 1, dataQ: 0.8, consent: 0.75,
    cust: { cha: 230, jau: 50, jp: 40, west: 30, fast: 20, canteen: 20, hotel: 10 }, term: {}, lead: 1.6, newMix: { cha: 0.45, jau: 0.12, jp: 0.15, west: 0.1, fast: 0.05, canteen: 0.05, hotel: 0.08 },
    erp: 1, erpBase: 1, supCOD: 0.2, supW: 4, invWk: 2.0, coldRoom: 1, rent: 150000, util: 38000, ins: 8000, mk: 3000,
    veh: ['dual', 'dual', 'dual', 'dual', 'dual', 'dual', 'chill', 'dry', 'dry', 'van'], vAge: [3, 4, 5, 6, 6, 7, 8, 5, 9, 6], kmStop: 2.2, gm: -0.005, spendF: 0.85, hazF: 1, vmaint: 1,
    owner: { h: 50, mgmt: 25, drive: 0, pri: ['cs', 'ord', 'ar', 'buy', 'wh', 'drv'] },
    staff: [P('阿雯', 'clerk', 16000, 2), P('Ivy', 'acct', 21000, 9), P('Jason', 'sales', 19000, 3), P('阿Sam', 'sales', 19000, 4), P('David', 'buyer', 22000, 7)].concat(
      ['阿華', '阿聰', '阿B', '大隻佬', '阿業', '阿光', 'Eric', '阿祥'].map((n, i) => P(n, 'picker', 17000, 1 + i)),
      ['亮哥', '阿威', '阿偉', '阿康', '阿基', '阿洪', '阿正', '阿全', '阿標', '阿Kit'].map((n, i) => P(n, 'driver', 22500, 2 + i)),
      ['阿駿', '阿龍', '阿傑'].map((n, i) => P(n, 'helper', 15500, 1 + i))),
    preAI: { ord: 3, cs: 2, buy: 3, wh: 2, drv: 3, ar: 3 },
    warm: 1, goal: '睇 AI 接手之後嘅樣，同埋 AI 出錯嗰陣點算'
  }
};

/* 商業模式（沙盒比較用，估） */
const MODELS = {
  deliver: { name: '送貨批發', desc: '而家嘅做法：每朝送到廚房，畀數期。' },
  cashcarry: { name: '自取現金交收', desc: '冇車冇司機，客人自己嚟攞，現金或者轉數快即找。客少咗，價錢要平啲。' },
  platform: { name: '上採購平台', desc: '經網上採購平台接單：單有格式，收單快；平台抽佣，同區比價激烈。' },
  process: { name: '加工增值', desc: '幫客切肉、醃料、分包。三成貨毛利高啲，要食物製造廠牌照同多倉務人手。' }
};

/* 社會背景（用戶 11-26：「可以加入社會背景（市民北上熱潮，茶餐廳入貨少了。市民回流，本地消費力回升等等）」）
   四季數值（第 1 至 4 季）係相對遊戲開始（等同 2026 年底）嘅變化，全部係模擬情景，唔係預測。
   north 北上人次變化；tour 訪港旅客變化；local 本地居民留港餐飲消費變化；haz 餐廳執笠率倍數；col 找數速度倍數；infl 一年食材入貨價升幅 */
const SOC = {
  now: { name: '2026 現況延續', desc: '港人北上維持高位慢慢再升，旅客繼續增加，本地消費少少回暖，入貨價每年升約 3%。',
    north: [0, 0.03, 0.06, 0.09], tour: [0, 0.04, 0.08, 0.10], local: [0, 0.01, 0.02, 0.03], haz: 1, col: 1, infl: 0.03,
    news: [[6, '農曆新年長假，港人北上人次創新高，屋邨茶餐廳生意淡過往年'], [18, '五一黃金周內地旅客增加，旅遊區西餐廳同酒店入貨多咗'], [40, '國慶黃金周港人北上、旅客南下雙向增加']] },
  north: { name: '北上熱潮加劇', desc: '更多港車北上、深圳新商場開幕，週末同長假本地茶餐廳同酒樓生意再跌，老字號接連結業。',
    north: [0.05, 0.15, 0.25, 0.35], tour: [0, 0.03, 0.05, 0.06], local: [0, -0.02, -0.04, -0.05], haz: 1.4, col: 0.92, infl: 0.03,
    news: [[8, '港車北上名額再增，週末北上車流創新高'], [22, '深圳口岸新商場開幕，屋邨茶餐廳週末客少咗兩成'], [36, '又一批老字號酒樓宣布結業，有批發商收唔返數'], [48, '冬至前市民北上食飯，酒樓訂枱冷淡']] },
  back: { name: '市民回流、本地消費回升', desc: '深圳排隊同物價令部分港人減少北上，本地盛事帶動晚市，食肆收益連續幾季上升。',
    north: [0, -0.05, -0.12, -0.20], tour: [0, 0.03, 0.06, 0.08], local: [0, 0.02, 0.05, 0.07], haz: 0.8, col: 1.05, infl: 0.025,
    news: [[12, '部分港人話北上排隊太耐，週末留港食飯多咗'], [26, '本地盛事接連舉行，晚市回暖，酒樓加單'], [44, '統計處數字：食肆收益連續幾個月按年上升']] },
  tour: { name: '旅客帶動、本地疲弱', desc: '旅客多咗但好多係即日來回，旅遊區酒店同西餐受惠；屋邨茶餐廳同快餐店照淡。',
    north: [0.03, 0.08, 0.12, 0.15], tour: [0.05, 0.15, 0.25, 0.30], local: [0, -0.02, -0.03, -0.04], haz: 1.15, col: 1, infl: 0.035,
    news: [[10, '旅客人次創疫後新高，即日來回客佔多'], [24, '旅遊區酒店自助餐加量，入貨單大咗'], [38, '屋邨茶餐廳話旅客唔會嚟，生意靠街坊']] },
  down: { name: '經濟轉差', desc: '失業率上升、市民慳錢，北上同自己煮多咗；餐廳執笠多，找數慢咗。',
    north: [0.05, 0.10, 0.15, 0.18], tour: [0, -0.05, -0.08, -0.10], local: [-0.02, -0.05, -0.08, -0.10], haz: 1.8, col: 0.85, infl: 0.01,
    news: [[8, '裁員消息多咗，打工仔午飯改食兩餸飯'], [20, '有餐廳話月尾先找得到上個月數'], [34, '多間連鎖餐廳收縮分店'], [46, '銀行收緊中小企透支']] }
};
/* 每類客對社會背景嘅敏感度（估）：N 北上、T 旅客、L 本地消費 */
const SOC_SENS = {
  cha: { N: 0.10, T: 0.03, L: 1.0 }, jau: { N: 0.14, T: 0.05, L: 1.0 }, jp: { N: 0.06, T: 0.08, L: 0.8 }, west: { N: 0.06, T: 0.08, L: 0.8 },
  fast: { N: 0.06, T: 0.02, L: 1.0 }, canteen: { N: 0, T: 0, L: 0.2 }, hotel: { N: -0.02, T: 0.25, L: 0.3 }
};
const HOLW = [6, 13, 30, 31, 32, 33, 40, 52];   /* 長假週：北上集中 */
function socAt(id, w) {
  const p = SOC[id || 'now'] || SOC.now, x = clamp(((w - 1) % 52 + 1 - 6.5) / 13, 0, 3), i = Math.min(2, Math.floor(x)), t = Math.min(1, x - i);
  const g = k => lerp(p[k][i], p[k][i + 1], t), yr = Math.floor((w - 1) / 52);
  const keep = yr > 0;   /* 第二年起停喺第 4 季嘅水平 */
  return { north: keep ? p.north[3] : g('north'), tour: keep ? p.tour[3] : g('tour'), local: keep ? p.local[3] : g('local'), haz: p.haz, col: p.col, infl: p.infl * (w / 52) };
}
function socDem(so, t, w) {
  const z = SOC_SENS[t], hol = HOLW.indexOf(((w - 1) % 52) + 1) >= 0 ? 2 : 1;
  return (1 + so.local * z.L) * Math.max(0.5, 1 - so.north * z.N * hol) * (1 + so.tour * z.T);
}

/* v0.16.0：分段送貨收費。繁忙時段（10:30 前到）原價；肯晏啲收貨就有折。
   TFLEX：每類客有幾多張單肯改晏啲收（95 折，估）；凍貨乾貨多、有地方擺嘅客肯啲，酒樓、酒店朝早要貨就少。 */
const TIERS = {
  flat: { n: '一口價', d: '全部原價，客要幾點就幾點', slots: [] },
  two: { n: '兩段', d: '10:30 前到：原價；10:30 至 17:00 到：95 折', slots: [{ k: 'mid', t: 1020, d: 0.05, n: '慢送 17:00 前', m: 1 }] },
  three: { n: '三段', d: '10:30 前到：原價；10:30 至 14:00：95 折；14:00 至 17:00：9 折', slots: [{ k: 'mid', t: 840, d: 0.05, n: '慢送 14:00 前', m: 0.6 }, { k: 'late', t: 1020, d: 0.10, n: '下晝送 17:00 前', m: 0.6 }] }
};
const TFLEX = { cha: 0.22, jau: 0.12, jp: 0.30, west: 0.45, fast: 0.40, canteen: 0.18, hotel: 0.10 };
/* 引擎用：每星期預計幾多張單轉咗去慢送（shift）、營業額少咗幾多（disc） */
function tierStats(s) { const T = TIERS[s.tier || 'flat']; if (!T || !T.slots.length) return { shift: 0, disc: 0 }; let on = 0, ov = 0, sh = 0, dv = 0;
  CTYPE.forEach(c => { const n = s.cust[c.id] || 0, f = TFLEX[c.id] || 0.2; if (n <= 0) return; const o = n * c.freq, v = n * c.spend; on += o; ov += v; T.slots.forEach(x => { const p = Math.min(0.9, f * x.m); sh += o * p; dv += v * p * x.d; }); });
  return { shift: on ? sh / on : 0, disc: ov ? dv / ov : 0 }; }

const REC_COST = 80;   /* v0.17.0：每宗投訴即刻補救（道歉、補送運費、細禮）大約幾錢（估） */

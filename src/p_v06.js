/* p_v06：跟 skill 新規條（11-28）補嘅經營細節。
   目標提示條、公眾假期同營業日、彈數字、彈窗排隊、事件多版本同對手、經營策略（生意面板）、
   對照店跟足玩家嘅非 AI 決定、AI 接手之後啲人點（轉崗、減鐘、員工對 AI 嘅睇法）、年結圖表、AI 嘅一日（附加崗位）。 */

/* ---------- 公眾假期（2027 年，政府憲報；勞工假 = 法定假日） ---------- */
const HOLS = [['2027-01-01', '一月一日', 1], ['2027-02-06', '農曆年初一', 1], ['2027-02-08', '農曆年初三', 1], ['2027-02-09', '農曆年初四（補假）', 1], ['2027-03-26', '耶穌受難節', 0], ['2027-03-27', '耶穌受難節翌日', 0], ['2027-03-29', '復活節星期一', 1], ['2027-04-05', '清明節', 1], ['2027-05-01', '勞動節', 1], ['2027-05-13', '佛誕', 1], ['2027-06-09', '端午節', 1], ['2027-07-01', '香港特別行政區成立紀念日', 1], ['2027-09-16', '中秋節翌日', 1], ['2027-10-01', '國慶日', 1], ['2027-10-08', '重陽節', 1], ['2027-12-25', '聖誕節', 1], ['2027-12-27', '聖誕節後第一個周日', 0]];
const HOLD = {}; HOLS.forEach(h => { const d = Math.round((Date.UTC(+h[0].slice(0, 4), +h[0].slice(5, 7) - 1, +h[0].slice(8, 10)) - START_DATE) / 864e5); HOLD[d] = { n: h[1], stat: h[2] }; });
function holOf(day) { const d0 = day % 364; return HOLD[d0] || null; }   /* 第二年起照用 2027 年日子（估） */
function cnyRest(day) { const cny = HOLD[33] ? 33 : -1; const d0 = day % 364; return cny >= 0 && d0 >= cny && d0 < cny + (G.cnyDays === undefined ? 3 : G.cnyDays); }
function closedDay(day) { return (G.holMode === 'close' && !!holOf(day)) || cnyRest(day); }
const _delivDay = delivDay; delivDay = function (day) { if (closedDay(day)) return false; if (day % 7 === 6) return !!(G && G.s && G.s.days7); return true; };
function holTag(day) { const h = holOf(day); return h ? h.n + (h.stat ? '' : '（非法定）') : cnyRest(day) ? '新年休息' : ''; }
function weekHolInfo() { let close = 0, open = 0; for (let d = G.day; d < G.day + 7; d++) { const h = holOf(d); if (closedDay(d) && d % 7 !== 6) close++; else if (h && h.stat && delivDay(d)) open++; } return { close: close, open: open }; }

/* ---------- 每個開局嘅目標同限期 ---------- */
const GOALS = {
  solo: { wk: 52, txt: '一年後仲有現金，老闆每週唔超過 60 個鐘', prog: s => { const L = s.hist.slice(-4), oh = L.reduce((a, r) => a + r.ownerH, 0) / Math.max(1, L.length); return [Math.round(oh) + ' 個鐘／週（目標 60）', clamp((80 - oh) / 20, 0, 1)]; }, ok: s => s.week >= 52 && s.cash > 0 && s.hist.slice(-4).reduce((a, r) => a + r.ownerH, 0) / 4 <= 60 },
  family: { wk: 52, txt: '一年內轉虧為盈，唔使大裁員（最少留 8 個人）', prog: s => { const L = s.hist.slice(-8), p = L.reduce((a, r) => a + r.profit, 0) / Math.max(1, L.length) * WPM; return ['近 8 週每月 ' + fmtK(p) + ' · ' + s.staff.length + ' 人', clamp((p + 80000) / 80000, 0, 1)]; }, ok: s => s.week >= 13 && s.hist.slice(-8).reduce((a, r) => a + r.profit, 0) > 0 && s.staff.length >= 8 },
  mid: { wk: 52, txt: '一年內加到 450 間客，準時率保持九成以上', prog: s => { const c = custTotal(s), L = s.hist.slice(-4), ot = 1 - L.reduce((a, r) => a + r.lateRate, 0) / Math.max(1, L.length); return [Math.round(c) + '／450 間 · 準時 ' + (ot * 100).toFixed(1) + '%', clamp((c - 380) / 70, 0, 1)]; }, ok: s => custTotal(s) >= 450 && 1 - s.hist.slice(-4).reduce((a, r) => a + r.lateRate, 0) / 4 >= 0.9 },
  allai: { wk: 26, txt: '睇 AI 接手之後嘅樣，同埋 AI 出錯嗰陣點算', prog: s => [(G.evDone && G.evDone.aiUpdate ? '已經經歷 AI 出事' : '等 AI 出事') + ' · 第 ' + s.week + '／26 週', clamp(s.week / 26, 0, 1)], ok: s => !!(G.evDone && G.evDone.aiUpdate) && s.week >= 8 }
};
function goalCheck() {
  if (!G || G.title || G.goalDone) return; const g = GOALS[G.sc], s = G.s;
  if (g.ok(s)) { G.goalDone = 'ok'; xpAdd(500, '完成開局目標'); popQ('<p class="evtag">目標完成 · 第 ' + s.week + ' 週</p><h2>' + g.txt + '</h2><p>做到！可以繼續玩落去，睇下一年後同隔籬行差幾遠。</p><div class="mbtns"><button class="pill pri" data-act="closeM">繼續</button></div>'); if (typeof sfx === 'function') sfx('chime'); return; }
  if (s.dead || s.week > g.wk) { G.goalDone = 'fail'; popQ('<p class="evtag">目標未完成</p><h2>' + g.txt + '</h2><p>' + (s.dead ? '現金斷流。' : '限期過咗。') + '可以繼續玩，或者返主選單再試。' + (s.dead ? '' : '試下喺 AI 顧問睇邊個崗位最抵，或者調人手。') + '</p><div class="mbtns"><button class="pill pri" data-act="closeM">繼續</button></div>'); }
}
function goalHTML() { if (!G || G.goalDone || G.visit) return ''; const g = GOALS[G.sc], p = g.prog(G.s); return '<div class="goalbar glass"><small>目標 · 仲有 ' + Math.max(0, g.wk - G.s.week) + ' 週</small><b>' + g.txt + '</b><span class="pb"><i style="width:' + Math.round(p[1] * 100) + '%"></i></span><span class="hint">' + p[0] + '</span></div>'; }
const _hudTL = hudTL; hudTL = function () { let h = _hudTL(); const ds = dateStr(G.day), tg = G.title ? '' : holTag(G.day); if (tg && h.indexOf(ds) >= 0) h = h.replace(ds, () => ds + ' <em class="holtag">' + tg + '</em>'); return h + goalHTML(); };

/* ---------- 彈窗排隊：一個未關，下一個等；彈住時間暫停（clockLoop 睇 G.modal） ---------- */
function popQ(h) { if (window.NOPOP) return; if (G && G.modal) { (G.mq = G.mq || []).push(h); return; } modal(h); }
const _closeModal = closeModal; closeModal = function () { _closeModal(); if (G && G.mq && G.mq.length) { const h = G.mq.shift(); setTimeout(() => modal(h), 30); } else if (G && G.evQ && G.evQ.length) { const id = G.evQ.shift(); setTimeout(() => evFire(id), 30); } };

/* ---------- 彈數字：收錢「+$」、新單「訂單 +N」，喺介面後面，快進同落手做唔彈 ---------- */
function popNum(txt, cls, wx, wy, wz) {
  if (!W3.ok || !G || G.title || G.hands || G.demo || G.visit || G.speed >= 10 || window.NOPOP) return;
  const v = new THREE.Vector3(wx, wy, wz).project(W3.cam); if (v.z > 1) return;
  const e = document.createElement('div'); e.className = 'popn ' + cls; e.textContent = txt;
  e.style.left = ((v.x + 1) / 2 * window.innerWidth) + 'px'; e.style.top = ((1 - v.y) / 2 * window.innerHeight) + 'px';
  document.getElementById('pops').appendChild(e); setTimeout(() => e.remove(), 1700);
}
function officeXY() { const D = DIM[G.sc], sp = W3.spots || {}, d = sp.desk && sp.desk[0] ? sp.desk[0] : [0, -D.d / 2]; return [UX0 + D.w / 2 + d[0], 2.4, d[1]]; }
let _popN = 0, _popT = 0;
function popOrder() { _popN++; const now = performance.now(); if (now - _popT < 1200) return; _popT = now; const p = officeXY(); popNum('訂單 +' + _popN, 'ord', p[0] + 0.6, p[1] + 0.4, p[2]); _popN = 0; if (typeof sfxFile === 'function') sfxFile('order'); }
const _tick = tick; tick = function (dm) {
  const n0 = G.orders.filter(o => o.day === G.day && o.st !== 'wait').length, t0 = G.t, c0 = cashNow();
  _tick(dm);
  if (G.title) return;
  const n1 = G.orders.filter(o => o.day === G.day && o.st !== 'wait').length; if (n1 > n0) for (let i = n0; i < n1; i++) popOrder();
  if (t0 < 1080 && G.t >= 1080) { const p = officeXY(); popNum((todayDelta() >= 0 ? '+' : '−') + fmtK(Math.abs(todayDelta())), todayDelta() >= 0 ? 'cash' : 'cashneg', p[0], p[1] + 0.8, p[2]); if (typeof sfxFile === 'function' && todayDelta() > 0) sfxFile('cash'); }
};

/* ---------- 事件：每個最少三個版本（細節同原因隨機），唔寫具體 AI 名 ---------- */
const EVAR = {
  typhoon: [m => ({ t: '八號風球', b: '天文台話今晚落八號波，聽朝 08:00 前未必除波。車隊聽朝 05:00 本來要出車。' }), m => ({ t: '黑色暴雨警告', b: '凌晨四點掛黑雨，好多路段水浸，觀塘道同彌敦道有車壞喺路中心。' }), m => ({ t: '颱風加天文大潮', b: '颱風吹襲加天文大潮，鯉魚門同大澳一帶水浸，有幾間茶餐廳話今日未必開到門。' })],
  closure: [m => m, m => ({ t: '熟客老闆走咗佬', b: m.b.replace(/今朝冇開門，閘口貼咗結業告示。/, '老闆電話打唔通，伙記話佢已經返咗內地，舖頭落咗閘。') }), m => ({ t: '熟客被業主收舖', b: m.b.replace(/今朝冇開門，閘口貼咗結業告示。/, '業主收舖重建，佢搵唔到新舖，月尾結業。') })],
  supplier: [m => m, m => ({ b: '冷藏貨櫃運費同燃油附加費一齊加，凍肉供應商話下個月起加 6%。' }), m => ({ b: '產地豬肉出口收緊，加埋匯率，豬扒同排骨供應商話下個月起加 6%。' })],
  wrong: [m => m, m => ({ b: m.b.replace('要 20 公斤去骨雞髀，收到係帶骨', '要牛腩，收到係牛筋') }), m => ({ b: m.b.replace('要 20 公斤去骨雞髀，收到係帶骨', '要冰鮮雞，收到係凍雞，酒店話唔收') })],
  coldFail: [m => m, m => ({ b: m.b.replace('凍房壓縮機半夜停咗', '大廈半夜停電三個鐘') }), m => ({ b: m.b.replace('凍房壓縮機半夜停咗', '凍房門封爛咗漏冷，溫度慢慢升') })],
  inspect: [m => m, m => ({ b: '有客投訴食物中毒，食環署嚟追查貨源，要睇你嘅食物進出紀錄同送貨對象（《食物安全條例》）。' }), m => ({ b: '食環署抽查預先包裝食物標籤同到期日，同時睇凍房溫度紀錄。' })],
  quit: [m => m, m => ({ b: m.b.replace('話最近日日超時、搬到腰痛', '話隔籬行出多 $2,000 搵佢過去') }), m => ({ b: m.b.replace('話最近日日超時、搬到腰痛', '話屋企老人家要人照顧，返唔到夜更') })],
  bigCust: [m => m, m => ({ t: '安老院查詢', b: '一間私營安老院問可唔可以每日 07:00 前送早餐同午餐食材，每週約 $9,000 貨，數期 60 日。' }), m => ({ t: '連鎖茶餐廳試單', b: '一個有六間分店嘅茶餐廳集團想試單一個月，每週約 $1.6 萬貨，要分店分開送、統一月結。' })],
  terms: [m => m, m => ({ b: m.b.replace('老闆話生意差', '換咗新老闆接手，話集團規定') }), m => ({ b: m.b.replace('老闆話生意差', '老闆話北上消費令佢生意跌三成') })],
  crash: [m => m, m => ({ b: m.b.replace('倒後撞到燈柱', '喺東區走廊追尾撞到私家車').replace('修車同賠燈柱', '修車同賠對方') }), m => ({ b: m.b.replace('倒後撞到燈柱', '轉彎刮花咗一架泊喺路邊嘅私家車').replace('修車同賠燈柱', '修車同賠償') })],
  damage: [m => m, m => ({ b: m.b.replace('撞爛咗', '撞跌咗').replace('嘅玻璃門，維修報價', () => '嘅雪櫃，維修報價') }), m => ({ b: m.b.replace('撞爛咗', '刮花咗').replace('嘅玻璃門，維修報價', () => '大堂嘅雲石地，維修報價') })]
};
EVENTS.forEach(e => { const V = EVAR[e.id]; if (!V) return; const m0 = e.make; e.make = () => { const m = m0(), i = Math.floor(grng(G.day * 13 + e.id.length * 7)() * V.length); const v = V[i](m); return Object.assign({}, m, v, { vi: i }); }; });
/* AI 出事：模型更新、停機、改收費，三個版本選項唔同 */
EVN.aiUpdate.make = () => { const i = Math.floor(grng(G.day * 17)() * 3);
  if (i === 1) return { t: 'AI 服務停機', b: '你用緊嘅 AI 模型服務今晚 19:00 起停機兩個鐘，收單高峰入唔到單。', ai: '呢個係依賴外面服務嘅風險：要有後備流程，例如文員即刻轉返人手收單。', o: [{ l: '文員即刻轉人手收單', pro: '單照收', con: '文員要加班', f: () => { oneOff(G.s, -1200, '停機加班'); return '文員頂咗兩個鐘，冇漏單。'; } }, { l: '叫客聽朝先落單', pro: '唔使加班', con: '漏單同客唔滿', f: () => { tmpAdd('churn', 1.06, 2); return '有客唔滿意，轉咗第二間落單。'; } }, { l: '開後備 AI 服務', pro: '轉得快', con: '要額外月費', f: () => { G.s.maint = (G.s.maint || 0) + 600; return '加咗後備服務，每月多 $600。'; } }] };
  if (i === 2) return { t: 'AI 供應商改收費', b: 'AI 供應商通知下個月起由月費改做按用量收費，你嘅單量計落貴兩成。', ai: '按用量收費喺高峰月會貴，要定預算上限同監察用量。', o: [{ l: '接受，定預算上限', pro: '服務唔斷', con: 'AI 月費貴兩成', f: () => { G.s.mod.aifee *= 1.2; return 'AI 月費貴咗兩成。'; } }, { l: '轉另一間供應商', pro: '價錢返正常', con: '要重新測試兩週', f: () => { oneOff(G.s, -3000, '轉 AI 供應商測試'); tmpAdd('err', 1.15, 2); return '轉咗供應商，頭兩週錯多少少。'; } }, { l: '降低用量，部分人手', pro: '慳錢', con: '文員多做啲', f: () => { G.s.mod.aifee *= 1.05; tmpAdd('err', 1.05, 4); return '部分單改返人手。'; } }] };
  return { t: 'AI 模型更新', b: '你用緊嘅 AI 模型服務推出新版本，舊版會喺三個月後停用。今朝有文員話讀手寫單同廣東話語音嘅準確度好似唔同咗。', ai: '模型係人哋嘅，佢更新你就要跟住測試。實際做法係鎖定版本、用舊單做測試集再轉。', o: [{ l: '開兩週人手全數覆核', pro: '錯單唔會多', con: '文員工時多', f: () => { tmpAdd('err', 1.05, 2); moraleAdd(-1); return '兩週人手全數覆核，錯單冇升。'; } }, { l: '照用新版本唔理', pro: '唔使額外人手', con: '錯單可能多幾成', f: () => { tmpAdd('err', 1.6, 2); return '頭兩週錯單明顯多咗。'; } }, { l: '鎖舊版先測試再轉', pro: '最穩陣', con: '要畀顧問測試費', f: () => { oneOff(G.s, -2500, 'AI 版本測試（顧問）'); tmpAdd('err', 1.08, 2); return '用 200 張舊單做測試，確認冇跌先轉。'; } }] }; };
EVN.coldFail.make = (m0 => () => { const m = m0(); m.ai = lvlOf(G.s, 'wh') >= 3 ? '倉務 L3 嘅遠端溫度警報半夜已經通知老闆，救返大部分。' : '倉務 L3 嘅遠端溫度監察：溫度一升就半夜通知人。'; return m; })(EVN.coldFail.make);
/* 連鎖對手：減價、推 AI 落單、挖角 */
EVENTS.push({ id: 'rival', w: 2, when: () => G.s.week > 4, make: () => { const i = Math.floor(grng(G.day * 23)() * 3);
  if (i === 0) return { t: '連鎖批發商減價', b: '一間大型連鎖食材批發商喺你嗰區減價一成搶茶餐廳客，有熟客問你跟唔跟。', ai: '定價崗位（增加收入）可以按每間客嘅歷史建議邊啲客值得跟價。', o: [{ l: '跟住減三個百分點', pro: '大部分客留低', con: '毛利跌', f: () => { G.s.pmBack = { v: G.s.pm, w: G.s.week + 8 }; G.s.pm *= 0.97; tmpAdd('churn', 0.95, 8); return '減咗三個百分點，八週後再檢討。'; } }, { l: '唔減，講服務同準時', pro: '毛利唔跌', con: '有客會走', f: () => { tmpAdd('churn', G.wk.exp > 75 ? 1.1 : 1.3, 6); return G.wk.exp > 75 ? '你準時率高，大部分客冇走。' : '有幾間茶餐廳轉咗過去。'; } }, { l: '同大客簽一年鎖價', pro: '大客穩定', con: '一年唔加得價', f: () => { tmpAdd('churn', 1.05, 8); tmpAdd('cogs', 1.004, 26); return '簽咗幾間大客。'; } }] };
  if (i === 1) return { t: '對手推 24 小時落單 App', b: '對手推出 24 小時 AI 落單 App，餐廳半夜落單即刻有確認，有幾間客問你有冇。', ai: '收單 L3 可以做到 24 小時自動確認；但要有人處理異常單。', o: [{ l: '去 AI 面板睇收單', pro: '追得上', con: '要建置費', f: () => { setTimeout(() => openP('ai', 'ord'), 50); tmpAdd('churn', lvlOf(G.s, 'ord') >= 3 ? 1 : 1.08, 4); return '打開咗收單崗位頁。'; } }, { l: '營業逐間上門跟', pro: '關係更穩', con: '營業工時多', f: () => { oneOff(G.s, -5000, '營業探客交通同時間'); return '營業逐間上門，大部分客留低。'; } }, { l: '唔理佢', pro: '唔使用錢', con: '流失多啲', f: () => { tmpAdd('churn', 1.15, 8); return '有客轉咗過去試。'; } }] };
  const p = G.s.staff.find(x => x.role === 'driver'); if (!p) return EVN.supplier.make();
  G.evCtx = { name: p.name };
  return { t: '對手挖角司機', b: '對手出多 $3,000 挖 ' + p.name + '（司機）過去。', ai: 'AI 揸唔到車；送貨 L3 嘅路線系統可以減少每個司機嘅工時，司機冇咁辛苦。', o: [{ l: '加人工 5% 留佢', pro: '留到人', con: '人工升', f: () => { const q = G.s.staff.find(x => x.name === G.evCtx.name); if (q) q.pay = Math.round(q.pay * 1.05 / 100) * 100; return '留低咗。'; } }, { l: '畀留任獎金', pro: '一次過', con: '$8,000', f: () => { oneOff(G.s, -8000, '司機留任獎金'); moraleAdd(2, '公司肯留人'); return '佢收咗獎金留低一年。'; } }, { l: '由佢走，請過新人', pro: '人工唔使加', con: '新人要時間熟路', f: () => { const k = G.s.staff.findIndex(x => x.name === G.evCtx.name); if (k >= 0) G.s.staff.splice(k, 1); moraleAdd(-3, '有同事被挖走'); return '佢走咗，要去員工面板請人。'; } }] }; } });
EVN.rival = EVENTS[EVENTS.length - 1];

/* ---------- 經營策略：重複決定預先揀，事件發生自動照做；「每次問我」先彈窗 ---------- */
const STRATS = {
  supplier: { n: '供應商加價', d: '入貨價升時點做', o: ['即刻同客加價', '自己食兩個月先加', '轉第二間供應商'], fx: ['毛利保住，流失多啲', '兩個月毛利少咗', '入貨價平返，頭一個月送貨唔穩'] },
  wrong: { n: '大客投訴錯單', d: '錯單點補', o: ['即刻派車補送', '聽朝一齊補', '叫佢自己出去買'], fx: ['多一轉車，客滿意', '慳車，有機會失客', '口碑跌'] },
  terms: { n: '客要求延長數期', d: '酒樓要 90 日找數點應', o: ['答應', '要先清一半舊數', '唔答應'], fx: ['留住客，收錢慢', '有機會收返舊數，有機會失客', '現金流穩，有機會失客'] },
  closure: { n: '熟客執笠走數', d: '欠數點追', o: ['入稟小額錢債審裁處', '交收數公司', '撇帳'], fx: ['費用低，老闆要用時間', '唔使自己跟，佣金三四成', '唔使用時間，錢冇得收'] },
  damage: { n: '送貨整爛客嘢', d: '點賠', o: ['照價賠償', '同客傾分擔一半'], fx: ['客關係保住', '慳一半，客唔開心'] }
};
const DUNS = { n: '逾期客自動追數', o: ['唔自動', '每月自動打電話', '超過 90 日自動停貨'], fx: ['全部由你決定', '會計每月追一次，四成半即刻找部分', '六成會找大部分，有機會失客'] };
function stratOf(id) { G.strat = G.strat || {}; return G.strat[id] === undefined ? -1 : G.strat[id]; }
function stLog(id, i, money) { (G.stStat = G.stStat || []).push({ w: G.s.week, id: id, i: i, m: money || 0 }); }
const _evFire = evFire; evFire = function (id) {
  if (!G) return; if (G.modal && !G.autoEv && !G.title) { (G.evQ = G.evQ || []).push(id); return; }
  const k = stratOf(id), e = EVN[id];
  if (STRATS[id] && k >= 0 && !G.title && !G.autoEv) {
    gs(); G.evDone[id] = G.s.week; const m = e.make(), o = m.o[Math.min(k, m.o.length - 1)]; if (o.dis) { _evFire(id); return; }
    const c0 = G.s.oneoff, res = o.f(); stLog(id, k, G.s.oneoff - c0); glog('事件：' + m.t + ' → 按經營策略「' + o.l + '」。' + res, 'event', { toast: 1 }); return;
  }
  _evFire(id);
  if (STRATS[id] && G.evCur && document.getElementById('modal').classList.contains('show')) { const box = document.querySelector('#modal .evopts'); if (box) box.insertAdjacentHTML('afterend', '<label class="evkeep"><input type="checkbox" id="evkeep"> 以後都咁做（喺「生意」面板改返）</label>'); G.evCurId = id; }
};
const _evPick = ACT.evPick; ACT.evPick = (v, b) => { const id = G.evCurId, keep = document.getElementById('evkeep'); if (id && keep && keep.checked) { G.strat = G.strat || {}; G.strat[id] = +v; glog('經營策略：' + STRATS[id].n + ' 以後都「' + STRATS[id].o[+v] + '」', 'event'); } const c0 = G.s.oneoff; _evPick(v, b); if (id) stLog(id, +v, G.s.oneoff - c0); G.evCurId = null; };
function dunAuto() {
  const k = G.dunAuto || 0; if (!k || G.s.week % 4 !== 0) return; const L = liveCusts().filter(c => custAR(c) > 3000 && (!c.dun || G.s.week - c.dun >= 4)).sort((a, b) => custAR(b) - custAR(a)).slice(0, 5);
  L.forEach(c => ACT.dun(c.id, { dataset: { k: k === 1 ? 'call' : 'stop' } })); if (L.length) { glog('經營策略：自動' + (k === 1 ? '打電話追' : '停貨追') + ' ' + L.length + ' 間逾期客', 'money'); stLog('dun', k, 0); }
}
PDEF.biz = { t: '生意', wide: 1, subs: () => [['strat', '經營策略', Object.keys(G.strat || {}).length + (G.dunAuto ? 1 : 0) || ''], ['hours', '營業日同假期', G.days7 ? '7 日' : '6 日'], ['rival', '對手', '']] };
PBODY.biz = sub => {
  if (sub === 'hours') { const w = weekHolInfo(), up = []; for (let d = G.day; d < G.day + 60 && up.length < 6; d++) { const h = holOf(d); if (h) { const x = dateOf(d); up.push(x.m + '月' + x.d + '日' + h.n + (h.stat ? '' : '（非法定）')); }; }
    return '<div class="stcard"><b>送貨日</b>' + seg2('days7', G.days7 ? 1 : 0, [[0, '星期一至六（6 日）'], [1, '7 日都送']]) + '<ul class="pc"><li class="pro">＋ 7 日送：星期日開門嘅餐廳都送到，生意多約 5%（估）</li><li class="con">－ 司機同車多做一日，要排多啲人；下星期一生效</li></ul></div>' +
      '<div class="stcard"><b>公眾假期</b>' + seg2('holMode', G.holMode === 'close' ? 'close' : 'open', [['open', '照送，員工補假'], ['close', '全行休息']]) + '<ul class="pc"><li class="pro">＋ 照送：餐廳假期照開，唔失生意</li><li class="con">－ 法定假日返工要補假或者補錢（估：每日一日人工）</li><li class="con">－ 休息：嗰日冇單，每日少約一成二週生意（估）</li></ul><p class="hint">今週：休息 ' + w.close + ' 日、法定假日返工 ' + w.open + ' 日。之後嘅假期：' + up.join('、') + '</p></div>' +
      '<div class="stcard"><b>農曆新年休幾日</b>' + seg2('cnyDays', G.cnyDays === undefined ? 3 : G.cnyDays, [[0, '唔休'], [2, '兩日'], [3, '三日'], [5, '五日']]) + '<p class="hint">好多茶餐廳年初一至初三唔開，休三日最常見（估）。</p></div>';
  }
  if (sub === 'rival') { const n = (G.stStat || []).length; return '<p class="sub">連鎖對手會減價、推 AI 落單、挖角，以事件形式出現，每次你揀點應對。</p><div class="stcard"><b>對手（虛構）</b><p>大型連鎖食材批發商，有自己凍倉同車隊，價錢平你三至八個百分點，但送貨時間冇咁彈性、唔肯細單。</p><p class="hint">隔籬行（對照店）同你面對一樣嘅對手。</p></div>'; }
  const L4 = (G.stStat || []).filter(x => x.w > G.s.week - 4);
  return '<p class="sub">玩家成日重複嘅決定，預先揀好做法；事件一出就自動照做，右下角提示結果。揀「每次問我」先彈窗。</p><div class="stcards">' + Object.keys(STRATS).map(id => { const st = STRATS[id], k = stratOf(id), l = L4.filter(x => x.id === id);
    return '<div class="stcard"><b>' + st.n + '</b><small>' + st.d + '</small><div class="seg wrap">' + [[-1, '每次問我']].concat(st.o.map((o, i) => [i, o])).map(x => '<button data-act="strat" data-k="' + id + '" data-v="' + x[0] + '" aria-pressed="' + (k === x[0]) + '">' + x[1] + (k === x[0] ? '（而家）' : '') + '</button>').join('') + '</div><p class="hint">' + (k >= 0 ? '預計：' + st.fx[k] : '每次彈窗問你') + ' · 近四週 ' + l.length + ' 次' + (l.length ? '，一次性收支 ' + fmtK(l.reduce((a, x) => a + x.m, 0)) : '') + '</p></div>'; }).join('') +
    '<div class="stcard"><b>' + DUNS.n + '</b><small>每四週一次，揀欠得最多嘅五間</small><div class="seg wrap">' + DUNS.o.map((o, i) => '<button data-act="set" data-k="dunAuto" data-v="' + i + '" aria-pressed="' + ((G.dunAuto || 0) === i) + '">' + o + ((G.dunAuto || 0) === i ? '（而家）' : '') + '</button>').join('') + '</div><p class="hint">預計：' + DUNS.fx[G.dunAuto || 0] + '</p></div></div>';
};
Object.assign(ACT, { strat: (v, b) => { G.strat = G.strat || {}; const id = b.dataset.k; if (+v < 0) delete G.strat[id]; else G.strat[id] = +v; glog('經營策略：' + STRATS[id].n + ' → ' + (+v < 0 ? '每次問我' : STRATS[id].o[+v]), 'event'); } });
const _setV6 = ACT.set; ACT.set = (v, b) => { const k = b.dataset.k;
  if (k === 'dunAuto') { G.dunAuto = +v; glog('經營策略：逾期客 → ' + DUNS.o[+v], 'money'); return; }
  if (k === 'days7') { G.days7 = +v; glog('送貨日改做' + (+v ? '7 日' : '星期一至六') + '（下星期一生效）', 'order', { toast: 1 }); return; }
  if (k === 'holMode') { G.holMode = v; glog('公眾假期：' + (v === 'close' ? '全行休息' : '照送，員工補假'), 'staff', { toast: 1 }); return; }
  if (k === 'cnyDays') { G.cnyDays = +v; glog('農曆新年休 ' + v + ' 日', 'staff', { toast: 1 }); return; }
  _setV6(v, b); };

/* ---------- AI 接手之後啲人點：轉崗、減鐘、員工對 AI 嘅睇法 ---------- */
function aiStaffReact(id, l) { const d = DEPT[id]; if (!d.role) return; const n = G.s.staff.filter(p => p.role === d.role).length; if (!n) return; if (l >= 2) { moraleAdd(-2, d.who + '擔心 AI 取代自己'); glog(d.who + '：「AI 嚟咗，我哋會唔會冇工開？」', 'staff'); } }
function staffAIView(p) {
  const d = ALLD.find(x => x.role === p.role && DEPTS.includes(x)), l = d ? lvlOf(G.s, d.id) : 0, tr = p.trait || '';
  if (!d) return '';
  if (l === 0) return tr === '怕新嘢' ? '「聽講隔籬行用 AI，我唔識用電腦㗎。」' : '「而家咁做都得啦。」';
  if (l === 1) return '「新範本順手咗少少。」';
  if (p.moved) return '「轉咗崗，學緊新嘢，比以前日日抄單好。」';
  return tr === '怕新嘢' ? '「AI 啲草稿我要逐張睇，驚佢錯，又驚冇咗份工。」' : l >= 3 ? '「大部分 AI 做晒，我淨係處理佢搞唔掂嘅單。」' : '「AI 出草稿，我改完先發，快咗。」';
}
function retrainHTML(i) { const p = G.s.staff[i]; return '<h2>' + esc(p.name) + ' 轉崗</h2><p>而家係' + ROLES[p.role].name + '。轉崗頭兩週學嘢，工時效率一半；人工唔減。員工會覺得公司肯留人，士氣升；轉去嘅崗位要真係缺人先有用（睇員工面板「邊個做唔切」）。</p><div class="evopts">' + Object.keys(ROLES).filter(r => r !== p.role).map(r => { const dd = ROLES[r].dept, h = G.wk, gap = h.need[dd] - h.cap[dd]; return '<button class="evopt" data-act="retrainDo" data-k="' + i + '" data-v="' + r + '"><b>' + ROLES[r].name + '</b><span class="' + (gap > 0 ? 'pro' : 'con') + '">' + (gap > 0 ? '＋ 缺 ' + Math.round(gap) + ' 小時／週' : '－ 唔缺人') + '</span>' + (r === 'driver' && G.s.staff.filter(x => x.role === 'driver').length >= G.s.veh.length ? '<span class="con">－ 司機已經多過車</span>' : '') + '</button>'; }).join('') + '</div><div class="mbtns"><button class="pill" data-act="closeM">唔轉</button></div>'; }
Object.assign(ACT, {
  retrain: v => modal(retrainHTML(+v)),
  retrainDo: (v, b) => { const p = G.s.staff[+b.dataset.k]; if (!p) return; const r0 = p.role; p.role = v; p.train = 2; p.moved = 1; if (v === 'driver' || v === 'helper') p.h = 48; closeModal(); moraleAdd(3, '公司幫 ' + p.name + ' 轉崗，冇炒人'); glog(p.name + ' 由' + ROLES[r0].name + '轉做' + ROLES[v].name + '，頭兩週學嘢', 'staff', { toast: 1 }); },
  cutHrs: v => { const p = G.s.staff[+v]; if (!p) return; if (!p.cut) { p.cut = { h: p.h, pay: p.pay }; p.h = Math.round(p.h * 0.8); p.pay = Math.round(p.pay * 0.8 / 100) * 100; moraleAdd(-3, p.name + ' 被減鐘'); glog(p.name + ' 減鐘：每週 ' + p.h + ' 小時，月薪 ' + fmt$(p.pay), 'staff', { toast: 1 }); } else { p.h = p.cut.h; p.pay = p.cut.pay; p.cut = null; moraleAdd(1); glog(p.name + ' 回復全職', 'staff', { toast: 1 }); } }
});
const _dismiss = dismiss; dismiss = function (i) { const p = G.s.staff[i], ai = p && ALLD.some(d => d.role === p.role && lvlOf(G.s, d.id) >= 2); _dismiss(i); if (ai) { moraleAdd(-5, '有同事因為 AI 被請走，其他人驚'); G.s.rep = Math.max(5, G.s.rep - 1); glog('行內傳開你用 AI 之後炒人，口碑跌少少', 'cust'); } };
/* 員工卡加轉崗、減鐘同對 AI 嘅睇法 */
const _staffBody = PBODY.staff; PBODY.staff = sub => { let h = _staffBody(sub); if (sub && sub !== 'list') return h;
  G.s.staff.forEach((p, i) => { h = h.replace('<button class="mini" data-act="dismissQ" data-v="' + i + '">', '<span class="aiview">' + staffAIView(p) + '</span><span class="sbtns"><button class="mini" data-act="retrain" data-v="' + i + '">轉崗</button><button class="mini" data-act="cutHrs" data-v="' + i + '">' + (p.cut ? '回復全職' : '減鐘兩成') + '</button><button class="mini" data-act="dismissQ" data-v="' + i + '">'); });
  return h.replace(/(請走（代通知金[^<]*）<\/button>)/g, '$1</span>'); };

/* ---------- 對照店跟足玩家嘅非 AI 決定（唔抄 AI、人手、口碑） ---------- */
function shadowSync() { const s = G.s, h = G.sh; if (!h) return; h.pm = s.pm; h.model = s.model; h.tmp = JSON.parse(JSON.stringify(s.tmp || [])); h.fx = JSON.parse(JSON.stringify(s.fx || {})); h.insAdd = s.insAdd; h.maint = s.maint; h.noNew = s.noNew; h.ot = s.ot; h.days7 = s.days7; h.holClose = s.holClose; h.holOpen = s.holOpen; h.soc = s.soc; }

/* ---------- 每週鈎：假期、對照店、目標、自動追數、價錢還原 ---------- */
const _weekHooks = weekHooks; weekHooks = function (when) {
  if (!G) return;
  if (when === 'pre') { G.s.days7 = G.days7 ? 1 : 0; const w = weekHolInfo(); G.s.holClose = w.close; G.s.holOpen = w.open; if (G.s.pmBack && G.s.week >= G.s.pmBack.w) { G.s.pm = G.s.pmBack.v; G.s.pmBack = null; glog('減價期完，價錢返正常', 'money'); } shadowSync(); }
  _weekHooks(when);
  if (when === 'post' && !G.title) { dunAuto(); setTimeout(goalCheck, 60); }
};

/* ---------- 附加崗位喺「AI 嘅一日」 ---------- */
const _dayStart = dayStart; dayStart = function () {
  _dayStart(); if (!G || G.title) return; const a = (k, t, txt) => { if (lvlOf(G.s, k) >= 2) G.aiDay.push({ day: G.day, t: t, k: k, txt: txt }); };
  const wd = G.day % 7;
  a('energy', 180, '凍房除霜改喺離峰時段，提示：' + pick2(grng(G.day), ['冷房門開咗 9 分鐘', '壓縮機耗電比上週高 6%', '一切正常']));
  if (wd === 0) a('mgmt', 480, '出咗上週營運摘要同下週排更建議，等你確認');
  a('price', 570, '按今日入貨價更新 ' + (6 + G.day % 9) + ' 樣貨嘅建議報價，等採購批');
  a('lead', 600, '篩出 ' + (2 + G.day % 4) + ' 間新開業餐廳，擬好介紹訊息等營業發');
  a('returns', 660, '對咗昨日 ' + (5 + G.day % 7) + ' 張發票，標出 ' + (G.day % 3) + ' 張少貨或者價錢唔對');
  if (wd === 2) a('tender', 720, '讀咗一份院舍食材供應標書，列出 ' + (12 + G.day % 6) + ' 項要求等你睇');
  if (G.s.staff.some(p => p.ramp > 0)) a('train', 1400, '答咗新人 ' + (3 + G.day % 5) + ' 條問題（「雞中翼放邊」「點驗溫」）');
};

/* ---------- 年結：數字卡、環形圖、折線圖（你對對照店）＋點計說明 ---------- */
function donut(parts, label) { const tot = parts.reduce((a, p) => a + Math.max(0, p[1]), 0) || 1; let a0 = -Math.PI / 2, o = ''; parts.forEach((p, i) => { const a1 = a0 + Math.max(0, p[1]) / tot * Math.PI * 2, L = a1 - a0 > Math.PI ? 1 : 0, r = 46, x0 = 60 + r * Math.cos(a0), y0 = 60 + r * Math.sin(a0), x1 = 60 + r * Math.cos(a1), y1 = 60 + r * Math.sin(a1); o += '<path d="M' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' A' + r + ' ' + r + ' 0 ' + L + ' 1 ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + '" stroke="var(--' + (p[2] || 'c' + (i + 1)) + ')" stroke-width="18" fill="none"><title>' + p[0] + ' ' + fmtK(p[1]) + '</title></path>'; a0 = a1; });
  return '<div class="donut"><svg viewBox="0 0 120 120" role="img" aria-label="' + label + '"><circle cx="60" cy="60" r="46" stroke="var(--line)" stroke-width="18" fill="none"/>' + o + '<text x="60" y="64" text-anchor="middle" class="dl">' + label + '</text></svg><div class="legend col">' + parts.map((p, i) => '<span><i style="background:var(--' + (p[2] || 'c' + (i + 1)) + ')"></i>' + p[0] + ' ' + fmtK(p[1]) + '</span>').join('') + '</div></div>'; }
const _yearHTML = yearHTML; yearHTML = function () {
  const me = G.visit ? G.vSave.s : G.s, sh = G.sh, n = Math.min(52, me.hist.length); if (n < 4) return _yearHTML();
  const H = me.hist.slice(-n), HS = sh.hist.slice(-n), sum = (L, f) => L.reduce((a, r) => a + f(r), 0);
  const card = (l, a, b) => '<div class="kc"><span>' + l + '</span><b>' + fmtK(a) + '</b><i>隔籬 ' + fmtK(b) + '</i></div>';
  const cs = k => sum(H, r => r.cost[k] || 0), costParts = [['人工連強積金', cs('wage') + cs('mpf') + cs('ot') + cs('owner')], ['租金水電', cs('rent') + cs('util')], ['車同油', cs('veh') + cs('fuel') + cs('tick')], ['AI', cs('ai')], ['其他', cs('ins') + cs('mk') + cs('misc') + cs('int') + (cs('hol') || 0)]];
  const bl = k => sum(H, r => r.bill ? billOf(r, k).v : 0), aiParts = [['節省時間（折合）', bl('time'), 'k-time'], ['增加收入', bl('earn'), 'k-earn'], ['慳成本', bl('cut'), 'k-cut']];
  return '<div class="kcs">' + card('營業額', sum(H, r => r.rev), sum(HS, r => r.rev)) + card('利潤（連一次性）', sum(H, r => r.profit + r.oneoff), sum(HS, r => r.profit + r.oneoff)) + card('年尾現金', me.cash, sh.cash) + card('人工', costParts[0][1], sum(HS, r => r.cost.wage + r.cost.mpf + (r.cost.ot || 0) + r.cost.owner)) + '</div>' +
    '<div class="charts2">' + donut(costParts, '開支') + donut(aiParts, 'AI 效益') + '</div>' +
    '<div class="legend"><span><i style="background:var(--s1)"></i>你（實線）</span><span><i style="background:var(--s2)"></i>隔籬（虛線）</span></div>' + lineChart([{ v: H.map(r => r.cash), col: 's1', name: '你' }, { v: HS.map(r => r.cash), col: 's2', name: '隔籬', dash: 1 }], { label: '現金：你對隔籬' }) +
    '<details class="how"><summary>呢幾個數點計？</summary><ul class="help"><li>營業額、利潤、現金：引擎每週結算加埋，最近 ' + n + ' 週；利潤連一次性支出（部署 AI、請人、遣散費、買車、事件）。</li><li>隔籬行：同一個社會背景、同一套隨機數、同樣嘅價錢、事件、假期安排同解鎖；唔用 AI，做唔切就請人買車；冇你嘅士氣同口碑變化。</li><li>開支環形圖：人工包括強積金、超時補水、老闆底薪。</li><li>AI 效益：節省時間按崗位時薪折算（唔係現金）；增加收入計毛利；慳成本計少咗嘅支出。全部係估算。</li></ul></details>' + _yearHTML();
};

/* ---------- 落手做：安全聲明、點解咁做、做啱做錯紀錄、熟練度 ---------- */
const HRISK = { read: ['長時間對住螢幕同手寫單，記得休息眼'], pick: ['凍房零下 18 度，要着凍房衣、手套，唔好一個人長時間留喺入面', '搬重貨要屈膝，唔好扭腰；手推車同叉車要受訓先用', '凍房門要有內開掣，入去前通知同事'], recv: ['驗溫要用校正過嘅探針，探針用完要消毒', '貨板疊高會塌，唔好企喺貨板下面'], drop: ['落貨要泊合法位置，開雙閃，留意行人同單車', '搬上樓梯同後巷要小心濕滑，重貨兩個人搬', '貨車尾板升降時手腳唔好放喺夾位'] };
const HHIGH = { pick: 1, drop: 1 };
function hSafeHTML(k) { return '<p class="evtag">安全聲明</p><h2>' + HSC[k].n + '</h2><p><b>此為虛擬演示，非真實作業環境。請勿在沒有相關資質的人士陪同下，照住喺真機上面操作。</b></p><ul class="help">' + HRISK[k].map(x => '<li>' + x + '</li>').join('') + '</ul><div class="mbtns"><button class="pill" data-act="closeM">唔做住</button><button class="pill pri" data-act="hGo" data-v="' + k + '">明白，開始</button></div>'; }
const _hStart = hStart; hStart = function (k) {
  if (hWhy(k)) { toast(hWhy(k)); return; }
  G.hSafe = G.hSafe || {}; if (!window.NOPOP && (HHIGH[k] || !G.hSafe[k]) && !G.hGoNow) { modal(hSafeHTML(k)); return; }
  G.hGoNow = 0; _hStart(k); const H = G.hands; if (!H) return; H.log = []; const lv = profLv(k); H.lv = lv; H.steps.forEach(s => { if (s.tm) { s.tm = Object.assign({}, s.tm, { w: Math.min(0.6, s.tm.w * (1 + 0.1 * lv)) }); } }); hRender();
};
function profLv(k) { const x = (G.prof || {})[k] || 0; return Math.min(5, Math.floor(x / 120)); }
Object.assign(ACT, { hGo: v => { closeModal(); G.hSafe = G.hSafe || {}; G.hSafe[v] = 1; G.hGoNow = 1; hStart(v); }, hLog: () => { if (G.hands) { G.hands.showLog = !G.hands.showLog; hRender(); } } });
const _hAnswer = hAnswer; hAnswer = function (ok) { const H = G.hands, s = H.steps[H.i]; _hAnswer(ok);
  let why = ''; if (s.tm) why = s.why || (ok ? '時間撳得啱，讀數先準。' : '太早或者太遲，讀數唔準。'); else { const c = s.o.find(o => o[1]); why = c ? c[2] : ''; }
  H.log.push({ q: s.q, a: s.tm ? (ok ? '撳啱時間' : '撳錯時間') : (s.o[H.ans ? H.ans.j : 0] || [''])[0], ok: ok, why: why }); H.why = why;
  if (ok && typeof sfxFile === 'function') sfxFile(s.tm ? 'scale' : H.k === 'pick' || H.k === 'drop' ? 'put' : 'click'); };
const _hNextV6 = ACT.hNext; ACT.hNext = () => { const H = G.hands; if (H) H.why = ''; _hNextV6(); };
const _hRender = hRender; hRender = function () { _hRender(); const H = G.hands, box = document.querySelector('#hands .hbox'); if (!H || !box) return; document.querySelectorAll('#hands .hlogb,#hands .hlog,#hands .hwhy,#hands .hlv').forEach(e => e.remove());
  const hd = box.querySelector('.hhd'); if (hd) hd.insertAdjacentHTML('beforeend', '<button class="mini hlogb" data-act="hLog">做啱做錯（' + (H.log || []).length + '）</button>');
  if (H.showLog) box.insertAdjacentHTML('beforeend', '<div class="hlog">' + ((H.log || []).length ? H.log.map((x, i) => '<div class="hlrow ' + (x.ok ? 'up' : 'down') + '"><b>' + (i + 1) + '. ' + (x.ok ? '啱' : '錯') + '</b> ' + esc(x.q) + '<br><span>你揀：' + x.a + '</span><br><span class="hint">點解：' + x.why + '</span></div>').join('') : '<p class="hint">未答。</p>') + '</div>');
  if (H.why && !H.done) document.getElementById('hands').insertAdjacentHTML('beforeend', '<div class="hwhy"><small>點解咁做</small>' + H.why + '</div>');
  if (H.lv) { const sp = hd && hd.querySelector('span'); if (sp) sp.insertAdjacentHTML('beforeend', '<i class="hlv"> · 熟練 Lv' + H.lv + '</i>'); } };
const _hFinish = hFinish; hFinish = function () { _hFinish(); const H = G.hands; if (!H) return; const sc = H.ok / Math.max(1, H.n), add = Math.round(20 + sc * 60), l0 = profLv(H.k); G.prof = G.prof || {}; G.prof[H.k] = (G.prof[H.k] || 0) + add; const l1 = profLv(H.k);
  H.done.d += '（熟練度 +' + add + (l1 > l0 ? '，升到 Lv' + l1 + '：抓時間嘅綠色位闊咗' : '，而家 Lv' + l1) + '）'; };

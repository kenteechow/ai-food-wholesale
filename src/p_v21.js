/* v0.21.0：回程提貨（車隊送完去供應商提貨返倉）、員工 › 職位介紹
   用戶：「那如果車隊再分別對接供應商，把他們的產品送到倉庫，減少閑置運力和降低進貨成本？同時，員工面版單加一個介紹頁面，分別説一下每個職位是負責什麽的」 */

/* ---------- 回程提貨（backhaul） ----------
   供應商送貨價包咗運費；自己架車去佢個倉提貨，代理通常畀「自提價」（遊戲估 2–3.5%）。
   車朝早送完（加埋第二轉）先去：要喺供應商收工前到、提貨約 40 分鐘加每箱 0.15 分鐘，再返倉；18:00 前返到。
   凍肉要凍車或者雙溫車；蛋奶要有冷格；乾貨、醬料、用品咩車都得。蔬果、冰鮮要凌晨去菜欄同街市，同送貨撞時間，唔做。
   每架車一日最多一轉提貨，裝到佢車廂上限；每個供應商只提佢每日供貨量（按上星期入貨額同貨類比例計）。
   冇「採購同補貨」AI L2：採購要逐間打電話約，一日最多約兩轉，每轉用 15 分鐘；L2 起 AI 自動配對，冇上限，每轉 5 分鐘。
   錢：自提價慳嘅入引擎入貨成本（`s.bhCogs`）；油錢每公里 $3.2、司機做超過 8.25 個鐘按 1.5 倍補水，每星期記帳。全部估算。 */
const BH_SITES = [
  { id: 'frz1', n: '葵涌凍肉代理凍倉', cat: ['frozen'], ll: [114.128, 22.360], open: 480, close: 1050, save: 0.03, d: '凍肉代理自提價；近倉，順路' },
  { id: 'frz2', n: '屯門進口凍肉倉', cat: ['frozen'], ll: [113.973, 22.392], open: 480, close: 1020, save: 0.035, d: '進口商凍倉，平啲但遠' },
  { id: 'dairy', n: '荃灣蛋奶代理', cat: ['dairy'], ll: [114.115, 22.372], open: 420, close: 1020, save: 0.02, d: '蛋同奶類，要冷格' },
  { id: 'dry1', n: '西環海味乾貨行', cat: ['dry', 'sauce'], ll: [114.137, 22.286], open: 540, close: 1050, save: 0.025, d: '米油乾貨、醬料，街道窄，泊車慢' },
  { id: 'dry2', n: '元朗米油代理倉', cat: ['dry'], ll: [114.031, 22.445], open: 510, close: 1020, save: 0.025, d: '米、油大批，遠但好泊車' },
  { id: 'sup', n: '觀塘用品批發', cat: ['supply'], ll: [114.224, 22.313], open: 540, close: 1080, save: 0.03, d: '外賣盒、清潔用品' }
];
const BH_LOAD = 40, BH_BOX = 0.15, BH_END = 18 * 60, BH_KM = 3.2, BH_OT = 1.5, BH_SHIFT = 8.25 * 60;
const BH_CAN = { frozen: ['dual', 'truck'], dairy: ['dual', 'truck', 'chill'], dry: null, sauce: null, supply: null };
const BH_GRP = { frozen: 'frz', dairy: 'chl', dry: 'dry', sauce: 'amb', supply: 'amb' };
function bhOn() { return G.s && G.s.bh !== 0; }
function bhSites() { G.s.bhSite = G.s.bhSite || { frz1: 1, dairy: 1, dry1: 1, sup: 1 }; return BH_SITES.filter(x => G.s.bhSite[x.id]); }
function bhNode(x) { const O = osmInit(), k = 'BH' + x.id; if (O.cn.has(k)) return O.cn.get(k); const n = nearNode(ll2km(x.ll[0], x.ll[1]), i => O.nmin[i] >= 3); O.cn.set(k, n); return n; }
/* 每日要入幾多（$）：上星期入貨額 × 貨類比例 ÷ 送貨日；兩間供應商做同一類就平分 */
function bhNeed() { const h = G.s.hist[G.s.hist.length - 1] || {}, pur = (h.purch || h.cogs || 0) / (G.days7 ? 7 : 6), S = bhSites(), need = {};
  S.forEach(x => { x.cat.forEach(c => { const share = CAT.find(k => k.id === c).share, n = S.filter(y => y.cat.includes(c)).length; need[x.id] = (need[x.id] || 0) + pur * share / n; }); }); return need; }
function bhFits(tk, x) { return x.cat.every(c => !BH_CAN[c] || BH_CAN[c].includes(tk.cls)); }
function bhBoxOf(x, val) { return x.cat.reduce((a, c) => a + val / x.cat.length / KGP[c] / TBOX[BH_GRP[c]], 0); }
function kmE(a, b) { const O = osmInit(), r = O.rc.get(a * 65536 + b); return r ? r.km : Math.hypot(O.nx[a] - O.nx[b], O.ny[a] - O.ny[b]) * 1.35; }
function bhAssign(P) { if (!P || P.auto === 0 || !osmInit()) return; P.trucks.forEach(tk => { tk.ev = (tk.ev || []).filter(e => !e.bh); }); delete P.bh;
  if (!bhOn()) { planEta(); return; } planEta();
  const ai = lvlOf(G.s, 'buy') >= 2, maxT = ai ? 99 : 2, d0 = depotNode(), need = bhNeed(), left = Object.assign({}, need), trips = [];
  const free = P.trucks.map((tk, i) => { if (!tk.stops.length || tk.hire) return null; const last = tk.tl && tk.tl.length ? tk.tl.filter(x => x.k === 's').pop() : null; if (!last) return null; return { i, tk, node: last.n, t: last.t1 }; }).filter(Boolean).sort((a, b) => a.t - b.t);
  free.forEach(f => { if (trips.length >= maxT) return; let best = null;
    bhSites().forEach(x => { if (!(left[x.id] > 300) || !bhFits(f.tk, x)) return; const n = bhNode(x), go = 3 + ttEst(f.node, n), back = 3 + ttEst(n, d0);   /* 用估算揀（真實路線好慢），揀定先用真實路線計時間線 */ let t = Math.max(f.t + go, x.open); if (t > x.close - 30) return;
      const cap = capOf(f.tk), cb = x.cat.includes('frozen') ? (cap.frz || cap.box) : x.cat.includes('dairy') ? (cap.chl || cap.box) : cap.box, box = Math.min(cb, bhBoxOf(x, left[x.id])), val = left[x.id] * box / Math.max(0.01, bhBoxOf(x, left[x.id])), min = BH_LOAD + box * BH_BOX;
      const end = t + min + back; if (end > BH_END || (typeof drvEnd === 'function' && end > drvEnd(f.tk))) return;   /* v0.22.0：司機工時上限 */ const km = Math.max(0, kmE(f.node, n) + kmE(n, d0) - kmE(f.node, d0)), sv = val * x.save, wage = (f.tk.drv && G.s.staff.find(p => p.name === f.tk.drv) || { pay: 22000 }).pay / 26 / 8.25, ot = Math.max(0, end - (loadStart() + BH_SHIFT) - Math.max(0, f.tk.ret - (loadStart() + BH_SHIFT))) / 60 * wage * BH_OT;
      const net = sv - km * BH_KM - ot; if (net > 50 && (!best || net > best.net)) best = { x, n, box: Math.round(box), val, sv, km, ot, net, end }; });
    if (!best) return; left[best.x.id] -= best.val; const e = { k: 'bh', idx: f.tk.stops.length, node: best.n, site: best.x.n, open: best.x.open, min: Math.round(BH_LOAD + best.box * BH_BOX), bh: 1 }; f.tk.ev.push(e);
    trips.push({ i: f.i, site: best.x.id, n: best.x.n, box: best.box, val: Math.round(best.val), save: Math.round(best.sv), km: Math.round(best.km * 10) / 10, ot: Math.round(best.ot), net: Math.round(best.net) }); });
  if (trips.length) planEta(); P.bh = { trips, need, ai, day: P.day };
  G.bhLog = G.bhLog || {}; G.bhLog[P.day] = { save: trips.reduce((a, x) => a + x.save, 0), cost: trips.reduce((a, x) => a + x.km * BH_KM + x.ot, 0), fuel: trips.reduce((a, x) => a + x.km * BH_KM, 0), n: trips.length, ai };
  if (trips.length && !G.title) glog('回程提貨：' + trips.length + ' 架車送完去供應商提貨（' + [...new Set(trips.map(x => x.n))].join('、') + '），自提價慳約 ' + fmt$(trips.reduce((a, x) => a + x.save, 0)), 'order'); }
const _reseq21 = resequence; resequence = function (P) { _reseq21.apply(this, arguments); try { if (P && P.auto !== 0) bhAssign(P); } catch (e) { console.warn('bh', e); } };
/* 引擎：每星期按上星期實際提貨計 */
function bhWeek() { const s = G.s, L = Object.values(G.bhLog || {}), h = s.hist[s.hist.length - 1] || {}; if (!L.length || !bhOn()) { s.bhCogs = 0; s.bhH = 0; s.bhFuel = 0; s.bhTrips = 0; G.bhLog = {}; return; }
  const sv = L.reduce((a, x) => a + x.save, 0), cost = L.reduce((a, x) => a + x.cost, 0), n = L.reduce((a, x) => a + x.n, 0);
  s.bhCogs = h.cogs > 0 ? Math.min(0.03, sv / h.cogs) : 0; s.bhH = n * (L[0].ai ? 5 : 15) / 60; s.bhFuel = Math.round(L.reduce((a, x) => a + (x.fuel === undefined ? x.cost : x.fuel), 0)); s.bhTrips = n / L.length;   /* v0.22.0：油錢入引擎每週開支；補水由「司機工時」統一計 */
  G.bhWk = { sv: Math.round(sv), cost: Math.round(cost), n, w: s.week }; G.bhLog = {}; }
const _weekHooks21 = weekHooks; weekHooks = function (when) { if (when === 'pre' && G && !G.title) try { bhWeek(); } catch (e) { } _weekHooks21(when); };
/* 車有幾閒：出車到 18:00 之間，喺路上或者提貨嘅時間佔幾多 */
function fleetUse(P, withBh) { let used = 0, avail = 0; P.trucks.forEach(tk => { if (!tk.stops.length) return; const a = BH_END - tk.dep; avail += a; let u = 0; (tk.tl || []).forEach(x => { if (!withBh && /提貨/.test(x.lab || '')) return; if (x.t0 >= tk.dep && x.t0 < BH_END) u += Math.min(BH_END, x.t1) - x.t0; }); used += Math.min(a, u); }); return avail ? used / avail : 0; }
function bhHTML() { const P = G.plan, s = G.s, on = bhOn(), B = P && P.bh, ai = lvlOf(s, 'buy') >= 2, need = bhNeed(), W = G.bhWk;
  const head = '<h3>回程提貨：送完順路去供應商提貨</h3><p class="hint">供應商送貨價包咗運費；自己車去提貨通常有「自提價」（估 2–3.5%）。啲車朝早送完就閒住（時段運力見到下晝空），送完順路去供應商倉提貨返倉，車用得盡啲、入貨平啲。代價：油錢、司機做長咗要補水、要人約時間。蔬果同冰鮮要凌晨去菜欄同街市，同送貨撞時間，唔做。</p>' +
    '<div class="stcard"><b>回程提貨</b> ' + seg2('bh', on ? 1 : 0, [[1, '開'], [0, '關']]) + '<p class="hint">' + (ai ? '「採購同補貨」AI L' + lvlOf(s, 'buy') + '：自動配對邊架車去邊間，冇上限，每轉 5 分鐘採購覆核。' : '冇採購 AI L2：採購逐間打電話約，一日最多約兩轉，每轉用 15 分鐘。部署「採購同補貨」L2 可以自動配對。') + '今晚排車起生效。</p></div>';
  const sites = '<div class="bhs">' + BH_SITES.map(x => { const sel = (s.bhSite || {})[x.id], tr = B ? B.trips.filter(t => t.site === x.id) : [], nd = need[x.id] || 0;
    return '<div class="bhc' + (sel ? ' on' : '') + '"><div class="bhh"><b>' + x.n + '</b>' + seg2('bhs_' + x.id, sel ? 1 : 0, [[1, '用'], [0, '唔用']]) + '</div><small>' + x.cat.map(c => CAT.find(k => k.id === c).name).join('、') + ' · ' + hm(x.open) + '–' + hm(x.close) + ' · 自提價平 ' + (x.save * 100).toFixed(1) + '%（估）</small><span class="hint">' + x.d + (x.cat.includes('frozen') ? '；要凍車或者雙溫車' : x.cat.includes('dairy') ? '；要有冷格' : '') + '</span>' +
      (sel ? '<span>每日入貨約 ' + fmtK(nd) + '（約 ' + Math.round(bhBoxOf(x, nd)) + ' 箱）' + (tr.length ? '；聽朝 ' + tr.map(t => (t.i + 1) + ' 號車提 ' + t.box + ' 箱').join('、') : '；聽朝冇車去') + '</span>' : '') + '</div>'; }).join('') + '</div>';
  let plan = '';
  if (P && on) { const T = B ? B.trips : [], sv = T.reduce((a, x) => a + x.save, 0), km = T.reduce((a, x) => a + x.km, 0), ot = T.reduce((a, x) => a + x.ot, 0), u0 = fleetUse(P, false), u1 = fleetUse(P, true), totNeed = Object.values(need).reduce((a, b) => a + b, 0), got = T.reduce((a, x) => a + x.val, 0);
    plan = '<h3>聽朝安排</h3><div class="kcs"><div class="kc"><span>去提貨</span><b>' + T.length + ' 架車</b><i>' + (T.length ? T.reduce((a, x) => a + x.box, 0) + ' 箱，佔揀咗嘅供應商每日入貨 ' + Math.round(got / Math.max(1, totNeed) * 100) + '%' : '冇車喺供應商收工前送完，或者唔抵') + '</i></div>' +
      '<div class="kc"><span>自提價慳</span><b>' + fmt$(sv) + '</b><i>每日（估）</i></div><div class="kc"><span>油錢＋司機補水</span><b>' + fmt$(Math.round(km * BH_KM + ot)) + '</b><i>多行 ' + Math.round(km) + ' 公里</i></div>' +
      '<div class="kc"><span>車用得幾盡</span><b>' + Math.round(u0 * 100) + '% → ' + Math.round(u1 * 100) + '%</b><i>出車至 18:00 喺路上或者提貨嘅時間</i></div></div>' +
      (T.length ? '<div class="tw"><table><tr><th>車</th><th>去邊</th><th>箱</th><th>貨值</th><th>慳</th><th>多行</th><th>補水</th><th>淨慳</th></tr>' + T.map(x => '<tr><td>' + (x.i + 1) + ' 號車</td><td>' + x.n + '</td><td class="num">' + x.box + '</td><td class="num">' + fmtK(x.val) + '</td><td class="num">' + fmt$(x.save) + '</td><td class="num">' + x.km + ' 公里</td><td class="num">' + fmt$(x.ot) + '</td><td class="num good">' + fmt$(x.net) + '</td></tr>').join('') + '</table></div>' : '') +
      (W ? '<p class="hint">上星期：' + W.n + ' 轉，自提慳 ' + fmt$(W.sv) + '，油錢同補水 ' + fmt$(W.cost) + '；入貨成本少約 ' + ((s.bhCogs || 0) * 100).toFixed(2) + '%。</p>' : ''); }
  else if (!P) plan = '<p class="empty">今晚截單（23:00）排完車先計到。</p>';
  return head + sites + plan + '<p class="hint">揀法：最早送完嘅車先揀，喺佢最後一站去每間供應商試計：要喺收工前 30 分鐘到、18:00 前返倉，自提價慳嘅錢扣油錢同補水仲有 $50 以上先去；揀最抵嗰間。每架車一日一轉，裝到車廂上限。地圖見到車去提貨。</p>'; }
const _spaceSubs21 = PDEF.space.subs; PDEF.space.subs = () => { const L = _spaceSubs21(), i = L.findIndex(x => x[0] === 'out'), B = G.plan && G.plan.bh; L.splice(i + 1, 0, ['bh', '回程提貨', bhOn() && B && B.trips.length ? B.trips.length + ' 架' : '']); return L; };
const _spaceBody21 = PBODY.space; PBODY.space = sub => sub === 'bh' ? bhHTML() : _spaceBody21(sub);
if (typeof FKW === 'object') FKW['space.bh'] = '回程 提貨 供應商 自提 閒置 運力 入貨成本 backhaul';
const _set21 = ACT.set; ACT.set = (v, b) => { const k = b && b.dataset.k;
  if (k === 'bh') { G.s.bh = +v ? 1 : 0; glog('回程提貨：' + (+v ? '開' : '關') + '（今晚排車起生效）', 'order', { toast: 1 }); if (G.plan && G.plan.auto !== 0) bhAssign(G.plan); return; }
  if (k && k.indexOf('bhs_') === 0) { bhSites(); G.s.bhSite[k.slice(4)] = +v ? 1 : 0; if (G.plan && G.plan.auto !== 0) bhAssign(G.plan); return; }
  return _set21(v, b); };

/* ---------- 員工 › 職位介紹 ---------- */
const ROLEDESC = {
  owner: { n: '老闆', h: '冇固定', day: ['見大客、傾價、傾數期', '睇數：現金、應收、保本', '人手唔夠時頂：開車、執貨、追數', '決定請人、買車、上 AI'], human: '同客同供應商嘅關係、最後拍板', kpi: '現金流、利潤、客走唔走' },
  clerk: { n: '文員', h: '13:00–23:00', day: ['收 WhatsApp、語音、手寫單相、電話單', '抄入系統，問清楚貨名、數量、幾點要', '截單（23:00）之後開送貨單、排車（冇送貨 AI 時）', '覆客：幾點到、有冇貨、改單'], human: '問清楚模糊嘅單、處理特別要求', kpi: '漏單、入錯單、覆客快唔快' },
  sales: { n: '營業', h: '09:00–18:00', day: ['跟熟客：上門、試新貨、處理投訴', '追落單少咗嘅客', '搵新客（新開嘅餐廳）', '答客「聽朝做唔做到」（睇保障運力）'], human: '面對面信任、傾價、處理投訴', kpi: '新客、走咗幾多客、答應咗做唔做到' },
  buyer: { n: '採購', h: '09:00–18:00', day: ['對存貨、落單畀供應商', '揀供應商同入貨渠道（代理、入口、街市）', '節日前加存貨、缺貨搵代替品', '約供應商回程提貨'], human: '同供應商傾價、驗新供應商', kpi: '齊貨率、入貨成本、損耗' },
  acct: { n: '會計', h: '09:00–18:00', day: ['開發票、月結單', '對銀行入數、對現金', '追逾期數、提醒停貨', '出糧、強積金、交稅'], human: '追數嘅電話、決定停唔停貨', kpi: '收數日數、壞帳' },
  picker: { n: '倉務', h: '22:00–05:00（夜更）', day: ['按單執貨：先入先出、磅重', '凍房冷房溫度、冷鏈紀錄', '驗收供應商送嚟（或者回程提返嚟）嘅貨', '幫手上車、點數'], human: '搬貨、驗貨、凍房入面做嘢', kpi: '錯單、執貨快唔快、損耗' },
  driver: { n: '司機', h: '04:15–13:00（加第二轉、提貨會長啲）', day: ['驗貨上車、凍櫃機溫度', '按排程送貨、落貨、等開門', '收現金、簽收、退貨', '下晝第二轉、回程去供應商提貨'], human: '揸車、落貨、同客見面', kpi: '準時、錯單、意外' },
  helper: { n: '跟車', h: '04:15–13:00', day: ['同司機一齊落貨（每站快大約三成）', '點貨、搬上樓、搬入凍房', '幫司機睇位、收現金'], human: '搬貨', kpi: '落貨快唔快、整爛嘢' }
};
function jobRolesHTML() { const s = G.s, cnt = r => s.staff.filter(p => p.role === r).length;
  const card = (id, R) => { const ro = ROLES[id], d = ro && (DEPT[ro.dept] || null), L = d ? lvlOf(s, d.id) : 0, lvTxt = d && L ? d.levels[L - 1].title : '';
    return '<div class="rlc"><div class="rlh"><b>' + R.n + '</b><span>' + (id === 'owner' ? '1 人' : cnt(id) + ' 人' + (ro ? ' · 月薪約 ' + fmtK(ro.pay) : '')) + '</span></div><small>返工：' + R.h + '</small><ul>' + R.day.map(x => '<li>' + x + '</li>').join('') + '</ul>' +
      (d ? '<div class="rla"><button class="mini ghost" data-act="sub" data-v="' + d.id + '" data-p="ai" title="睇工作流">' + d.seal + ' ' + d.name + ' L' + L + '</button><span class="hint">' + (L ? 'AI 而家做：' + esc(lvTxt) : 'AI 可以接手：' + esc(d.levels[1].title) + '（L2）') + '</span></div>' : '') +
      '<p class="hint"><b>一定要人做：</b>' + R.human + '<br><b>睇佢做得好唔好：</b>' + R.kpi + '</p></div>'; };
  return '<h3>職位介紹</h3><p class="hint">批發行每個職位負責乜、幾點返工、AI 接手到邊度、邊度一定要人做。撳 AI 崗位名去 AI 頁睇工作流。</p><div class="rlcs">' + Object.keys(ROLEDESC).map(id => card(id, ROLEDESC[id])).join('') + '</div>'; }
const _staffSubs21 = PDEF.staff.subs; PDEF.staff.subs = () => _staffSubs21().concat([['roles', '職位介紹', '']]);
const _staffBody21 = PBODY.staff; PBODY.staff = sub => sub === 'roles' ? jobRolesHTML() : _staffBody21(sub);
if (typeof FKW === 'object') FKW['staff.roles'] = '職位 介紹 負責 文員 會計 營業 採購 倉務 司機 跟車 做乜';

/* ---------- 地圖：提貨同第二轉都顯示目的地、時間 ----------
   用戶：「如果去提貨也要等在地圖裏面顯示目的地和路綫，時間等」。路線本身已經跟時間線畫（去供應商、返倉）；而家加：
   - 供應商點（方形「提」字，車嘅顏色框），旁邊寫供應商名、幾點到、提貨幾點至幾點、要唔要等開門、幾點返倉、提幾多箱。
   - 揀咗車：站表加「返倉裝第二轉」同「去 X 提貨」兩行，有時間。 */
function tkExtras(tk, i) { const out = [], tl = tk.tl || [], P = G.plan, trip = P && P.bh ? P.bh.trips.find(x => x.i === i) : null;
  (tk.ev || []).forEach(e => { if (e.k === 'bh') { const w = tl.find(x => x.k === 'w' && x.lab === '喺 ' + e.site + ' 提貨'), op = tl.find(x => x.k === 'w' && x.lab === '等 ' + e.site + ' 開門'), dv = tl.find(x => x.k === 'd' && x.b === e.node), back = tl.filter(x => x.k === 'd' && x.a === e.node).pop();
      if (w) out.push({ k: 'bh', node: e.node, name: e.site, arr: dv ? dv.t1 : w.t0, wait: op ? op.t1 : 0, t0: w.t0, t1: w.t1, back: back ? back.t1 : tk.ret, box: trip ? trip.box : 0, idx: e.idx }); }
    if (e.k === 'load') { const w = tl.find(x => x.k === 'w' && x.lab === (e.lab || '返倉裝貨')); if (w) out.push({ k: 'load', name: e.lab || '返倉裝貨', t0: w.t0, t1: w.t1, idx: e.idx }); } });
  return out; }
const _mapDyn21 = mapDyn; mapDyn = function (sw) { let h = _mapDyn21(sw); const P = G.plan; if (!P) return h; let add = '';
  P.trucks.forEach((tk, i) => { if (!lineOn(i)) return; const col = LCOL[i % LCOL.length], dim = MAP.sel >= 0 && MAP.sel !== i;
    tkExtras(tk, i).filter(x => x.k === 'bh').forEach(x => { const p = nodeXY(x.node), done = planLive() && G.t >= x.t1, r = sw * 8;
      add += '<g class="mbh' + (dim ? ' dim' : '') + (done ? ' done' : '') + '" data-line="' + i + '"><rect x="' + f3(p[0] - r) + '" y="' + f3(p[1] - r) + '" width="' + f3(2 * r) + '" height="' + f3(2 * r) + '" rx="' + f3(sw * 2.5) + '" fill="#fff4dc" stroke="' + col + '" stroke-width="' + f3(sw * 2.6) + '"/><text x="' + f3(p[0]) + '" y="' + f3(p[1] + sw * 3.6) + '" style="font-size:' + f3(sw * 9.5) + 'px" fill="#7a4b00">提</text>' +
        (!dim ? '<text class="meta" x="' + f3(p[0] + sw * 11) + '" y="' + f3(p[1] - sw * 1) + '" style="font-size:' + f3(sw * 10.5) + 'px">' + esc(x.name) + '（' + (i + 1) + ' 號車提貨）</text><text class="meta sub" x="' + f3(p[0] + sw * 11) + '" y="' + f3(p[1] + sw * 10) + '" style="font-size:' + f3(sw * 9) + 'px">' + hm(x.arr) + ' 到' + (x.wait ? '，等到 ' + hm(x.wait) + ' 開門' : '') + ' · 提貨 ' + hm(x.t0) + '–' + hm(x.t1) + ' · ' + hm(x.back) + ' 返倉' + (done ? ' · 提咗' : '') + '</text>' : '') +
        '<title>' + (i + 1) + ' 號車回程提貨：' + esc(x.name) + '\n' + hm(x.arr) + ' 到' + (x.wait ? '，等 ' + hm(x.wait) + ' 開門' : '') + '\n提貨 ' + hm(x.t0) + '–' + hm(x.t1) + (x.box ? '（約 ' + x.box + ' 箱）' : '') + '\n' + hm(x.back) + ' 返到倉</title></g>'; }); });
  const k = h.lastIndexOf('<g class="mdepot">'); return k < 0 ? h + add : h.slice(0, k) + add + h.slice(k); };
/* 站表加返倉裝貨同提貨嗰兩行 */
function exLi(x) { return x.k === 'bh' ? '<li class="mbhli"><b>' + hm(x.arr) + '</b> 去 ' + esc(x.name) + ' 提貨<small>' + (x.wait ? '等到 ' + hm(x.wait) + ' 開門 · ' : '') + '提貨 ' + hm(x.t0) + '–' + hm(x.t1) + (x.box ? '（約 ' + x.box + ' 箱）' : '') + ' · ' + hm(x.back) + ' 返倉</small></li>' : '<li class="mbhli ld"><b>' + hm(x.t0) + '</b> ' + esc(x.name) + '<small>' + hm(x.t0) + '–' + hm(x.t1) + ' 喺倉裝貨，之後繼續送</small></li>'; }
function addExLi(h, i) { const P = G.plan, tk = P && P.trucks[i]; if (!tk) return h; const ex = tkExtras(tk, i); if (!ex.length) return h;
  const s0 = h.indexOf('<ol class="mstops">'); if (s0 < 0) return h; const s1 = h.indexOf('</ol>', s0); let ol = h.slice(s0, s1);
  ex.forEach(x => { if (x.idx < tk.stops.length) { const key = 'data-oid="' + tk.stops[x.idx] + '"', j = ol.indexOf(key); if (j >= 0) { const li = ol.lastIndexOf('<li', j); ol = ol.slice(0, li) + exLi(x) + ol.slice(li); return; } }
    const a = ol.indexOf('<li class="add"'); ol = a >= 0 ? ol.slice(0, a) + exLi(x) + ol.slice(a) : ol + exLi(x); });
  return h.slice(0, s0) + ol + h.slice(s1); }
const _mapSide21 = mapSide; mapSide = function () { const h = _mapSide21(); return MAP.sel >= 0 ? addExLi(h, MAP.sel) : h; };

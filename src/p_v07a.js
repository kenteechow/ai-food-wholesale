/* p_v07a：第二年起假期跟年份、存貨同入貨、商業模式入遊戲（v0.7） */

/* ---------- 公眾假期按年份：2027 年係政府憲報；2028、2029 年未刊憲，按農曆同補假規則估 ---------- */
const HOLS_Y = {
  2028: [['2028-01-01', '一月一日', 1], ['2028-01-26', '農曆年初一', 1], ['2028-01-27', '農曆年初二', 1], ['2028-01-28', '農曆年初三', 1], ['2028-04-04', '清明節', 1], ['2028-04-14', '耶穌受難節', 0], ['2028-04-15', '耶穌受難節翌日', 0], ['2028-04-17', '復活節星期一', 1], ['2028-05-01', '勞動節', 1], ['2028-05-02', '佛誕', 1], ['2028-05-29', '端午節翌日', 1], ['2028-07-01', '香港特別行政區成立紀念日', 1], ['2028-10-02', '國慶日翌日', 1], ['2028-10-04', '中秋節翌日', 1], ['2028-10-26', '重陽節', 1], ['2028-12-25', '聖誕節', 1], ['2028-12-26', '聖誕節後第一個周日', 0]],
  2029: [['2029-01-01', '一月一日', 1], ['2029-02-13', '農曆年初一', 1], ['2029-02-14', '農曆年初二', 1], ['2029-02-15', '農曆年初三', 1], ['2029-03-30', '耶穌受難節', 0], ['2029-03-31', '耶穌受難節翌日', 0], ['2029-04-02', '復活節星期一', 1], ['2029-04-04', '清明節', 1], ['2029-05-01', '勞動節', 1], ['2029-05-21', '佛誕翌日', 1], ['2029-06-16', '端午節', 1], ['2029-07-02', '香港特別行政區成立紀念日翌日', 1], ['2029-09-24', '中秋節翌日（補假）', 1], ['2029-10-01', '國慶日', 1], ['2029-10-16', '重陽節', 1], ['2029-12-25', '聖誕節', 1], ['2029-12-26', '聖誕節後第一個周日', 0]]
};
const HOLDATE = {}; HOLS.forEach(h => HOLDATE[h[0]] = { n: h[1], stat: h[2] }); Object.keys(HOLS_Y).forEach(y => HOLS_Y[y].forEach(h => HOLDATE[h[0]] = { n: h[1], stat: h[2], est: 1 }));
function isoOf(day) { const x = dateOf(day); return x.y + '-' + String(x.m).padStart(2, '0') + '-' + String(x.d).padStart(2, '0'); }
/* 2030 年之後冇資料：用三年循環（估） */
holOf = function (day) { const k = isoOf(day); if (HOLDATE[k]) return HOLDATE[k]; const x = dateOf(day); if (x.y > 2029) { const d2 = day - Math.round((Date.UTC(x.y, 0, 1) - Date.UTC(2027 + (x.y - 2027) % 3, 0, 1)) / 864e5); const k2 = isoOf(d2); if (HOLDATE[k2]) return Object.assign({}, HOLDATE[k2], { est: 1 }); } return null; };
/* 每年農曆年初一係第幾日（由 2027-01-04 計） */
const CNY_ISO = ['2027-02-06', '2028-01-26', '2029-02-13'];
const CNY_DAY = CNY_ISO.map(s => Math.round((Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) - START_DATE) / 864e5));
function cnyDayOf(day) { const y = Math.floor(day / 364); if (y < CNY_DAY.length) return CNY_DAY[y]; return CNY_DAY[y % 3] + 364 * (y - y % 3); }
cnyRest = function (day) { const c = cnyDayOf(day); return day >= c && day < c + (G.cnyDays === undefined ? 3 : G.cnyDays); };
/* 季節：農曆新年同中秋前後嗰幾週按真實年份移（seasonOf 原本寫死 2027） */
const CNY_WK = CNY_DAY.map((d, y) => Math.floor(d / 7) + 1 - 52 * y), MA_WK = [37, 40, 38];
const _seasonOf = seasonOf; seasonOf = function (w, t) {
  const y = Math.floor((w - 1) / 52); if (y < 1) return _seasonOf(w, t);
  const k = ((w - 1) % 52) + 1, cw = CNY_WK[y % 3], mw = MA_WK[y % 3], d = k - cw;
  let m;
  if (d >= -2 && d <= 2) m = _seasonOf(5 + d, t); else if (k >= 3 && k <= 7) m = _seasonOf(10, t); else m = _seasonOf(k, t);
  if (t === 'jau') { if (k === 37 && mw !== 37) m /= 1.10; if (k === mw && mw !== 37) m *= 1.10; }
  return m;
};

/* ---------- 存貨同入貨 ---------- */
/* 每類貨預設存幾多日（2027 年家族老店做參考，估）；按開局 invWk 比例縮放 */
const INV_D0 = { frozen: 21, chill: 3, dry: 18, sauce: 21, dairy: 6, veg: 2, supply: 21 };
const INV_COLD = { frozen: 1, chill: 1, dairy: 0.6, veg: 0.5 };   /* 要入凍房或者冷房嘅比例 */
/* 入貨渠道（估）：cogs 入貨價倍數、lead 由落單到到貨日數、def 次貨率、cod 要即付現金比例 */
const SUPS = {
  agent: { n: '本地代理', d: '而家用緊：價錢中間，隔日到，月結', cogs: 1, lead: 1, def: 0.008 },
  import: { n: '直接入口（貨櫃）', d: '平四個百分點，但要兩星期先到、要預付，次貨率高少少', cogs: 0.96, lead: 14, def: 0.015, cod: 1 },
  market: { n: '街市／散貨批發', d: '即日有，價錢貴三個百分點，質素唔穩定', cogs: 1.03, lead: 0, def: 0.03, cod: 1 }
};
const SUP_OK = { frozen: ['agent', 'import'], chill: ['agent', 'market'], dry: ['agent', 'import'], sauce: ['agent', 'import'], dairy: ['agent', 'market'], veg: ['agent', 'market'], supply: ['agent', 'import'] };
function invInit() {
  if (G.inv) return; const k = SCEN[G.sc].invWk / (CAT.reduce((a, c) => a + c.share * INV_D0[c.id], 0) / 7);
  G.inv = { days: {}, sup: {}, auto: 1 }; CAT.forEach(c => { G.inv.days[c.id] = Math.max(1, Math.round(INV_D0[c.id] * k)); G.inv.sup[c.id] = 'agent'; });
}
/* 未來兩週需求高幾多（農曆新年、聖誕） */
function peakAhead(w) { const L = Object.keys(CT); let m = 0; [w + 1, w + 2].forEach(x => { m = Math.max(m, L.reduce((a, t) => a + seasonOf(x, t), 0) / L.length); }); return m; }
/* 要存幾多日先唔會缺貨：本地代理隔日到，但代理都會缺貨、送錯，唔易壞嘅貨要多約 3 日安全量（v0.30.0）；直接入口兩星期到，要多存兩日安全量；節日按需求放大 */
function needOf(sup, pk, c) { const sf = c ? 1 + 3 * (1 - (c.perish || 0)) : 1; return (sup.lead < 1 ? 1 : sup.lead <= 1 ? sf : sup.lead + 2) * pk; }   /* v0.30.0：本地代理都要安全存量（唔易壞嘅貨約 3 日，估），唔係存 1 日已經齊貨 */
function needDays(cid, w) { return needOf(SUPS[G.inv.sup[cid]], Math.max(1, peakAhead(w)), CAT.find(c => c.id === cid)); }
/* AI 採購 L2：節日前自動加存貨；L3：每類貨按需要日數加安全量，減少壓貨 */
function invAutoPlan() {
  const l = lvlOf(G.s, 'buy'); if (l < 2 || !G.inv.auto) return null; const w = G.s.week + 1, ch = [];
  CAT.forEach(c => { const need = needDays(c.id, w), cur = G.inv.days[c.id]; let to = cur;
    if (l >= 3) to = Math.max(1, Math.ceil(need * (c.perish ? 1.1 : 1.35)));
    else if (cur < need) to = Math.ceil(need * 1.15);
    if (to !== cur) { ch.push(c.name + ' ' + cur + ' → ' + to + ' 日'); G.inv.days[c.id] = to; } });
  if (ch.length) glog('採購 AI L' + l + ' 調咗存貨：' + ch.slice(0, 3).join('、') + (ch.length > 3 ? ' 等 ' + ch.length + ' 樣' : ''), 'order');
  return ch;
}
function invCalc(s, inv, w) {
  const sc = SCEN[s.sc], sh = c => c.share;
  const days = c => inv.days[c.id], sp = c => SUPS[inv.sup[c.id]];
  const invW = CAT.reduce((a, c) => a + sh(c) * days(c), 0) / 7;
  const pk = Math.max(1, peakAhead(w));
  const fillK = CAT.reduce((a, c) => a + sh(c) * clamp(days(c) / needOf(sp(c), pk, c), 0.55, 1), 0);
  const pw = CAT.reduce((a, c) => a + sh(c) * c.perish * INV_D0[c.id], 0), invSpK = pw ? CAT.reduce((a, c) => a + sh(c) * c.perish * days(c), 0) / pw / (sc.invWk / 2.16) : 1;
  const supCogs = CAT.reduce((a, c) => a + sh(c) * sp(c).cogs, 0), supDef = CAT.reduce((a, c) => a + sh(c) * sp(c).def, 0) - 0.008;
  const supCOD = CAT.reduce((a, c) => a + sh(c) * (sp(c).cod !== undefined ? sp(c).cod : sc.supCOD), 0);
  /* 凍房、冷房：預設存量嘅 1.6 倍（一人公司凍櫃 1.3 倍）就爆倉，爆咗要租外判凍倉（估：每週貨值 1.5%） */
  const coldW = CAT.reduce((a, c) => a + sh(c) * (INV_COLD[c.id] || 0) * days(c), 0) / 7, k0 = sc.invWk / 2.16;
  const coldCap = CAT.reduce((a, c) => a + sh(c) * (INV_COLD[c.id] || 0) * INV_D0[c.id] * k0, 0) / 7 * (sc.coldRoom ? 1.6 : 1.3);
  const over = Math.max(0, coldW - coldCap) * (s.cogsAvg || 0), extCold = over * 0.015;
  return { invW: invW, fillK: fillK, invSpK: clamp(invSpK, 0.3, 4), supCogs: supCogs, supDef: Math.max(0, supDef), supCOD: supCOD, coldW: coldW, coldCap: coldCap, over: over, extCold: extCold, pk: pk };
}
function invApply(s, inv) { const r = invCalc(s, inv, s.week + 1); s.invW = r.invW; s.fillK = r.fillK; s.invSpK = r.invSpK; s.supCogs = r.supCogs; s.supDef = r.supDef; s.supCOD = r.supCOD; s.extCold = r.extCold; return r; }
/* 每類貨而家有幾多、在途幾多、到貨時估計 */
function invByCat() {
  const s = G.s, tot = CAT.reduce((a, c) => a + c.share * G.inv.days[c.id], 0) || 1, cw = (s.cogsAvg || 0);
  return CAT.map(c => { const part = c.share * G.inv.days[c.id] / tot, have = s.inv * part, tr = (s.lastPurch || 0) * c.share, use = cw * c.share;
    return { c: c, have: have, tr: tr, eta: Math.max(0, have + tr - use), cover: use > 0 ? have / use * 7 : 0, need: needDays(c.id, s.week + 1) }; });
}

/* ---------- 商業模式（遊戲入面可以轉；下星期一生效） ---------- */
const MODEL_COST = { deliver: 0, platform: 3000, process: 60000 };
function modelOK(k) { if (k === 'cashcarry') return '工廈樓上冇地舖、冇客泊車位，要搬去地舖先做到（沙盒可以試）'; if (k === G.s.model) return '而家用緊'; if (G.modelQ === k) return '下星期一轉'; return ''; }

/* ---------- 每週鈎 ---------- */
const _weekHooks7 = weekHooks; weekHooks = function (when) {
  if (G && when === 'pre' && !G.title) {
    invInit(); invAutoPlan(); const r = invApply(G.s, G.inv);
    if (r.over > 0 && !G.overWarn) { G.overWarn = 1; glog('凍房爆倉：多出 ' + fmtK(r.over) + ' 貨要租外判凍倉，每週約 ' + fmt$(r.extCold), 'order', { toast: 1 }); } else if (!r.over) G.overWarn = 0;
    if (r.fillK < 0.96) glog('存貨唔夠應付下兩週（' + (r.pk > 1.05 ? '節日旺季' : '入貨要時間') + '），預計齊貨率跌 ' + Math.round((1 - r.fillK) * 100) + '%', 'order', { toast: 1 });
    if (G.modelQ && G.modelQ !== G.s.model) { const k = G.modelQ; G.s.model = k; G.modelQ = null; if (MODEL_COST[k]) oneOff(G.s, -MODEL_COST[k], k === 'process' ? '加工：食物製造廠牌照同裝修' : '上採購平台開戶同上架'); glog('商業模式轉做「' + MODELS[k].name + '」', 'money', { toast: 1 }); }
    G.s.ownXH = G.ownXHq || 0; G.ownXHq = 0;
    /* 對照店：跟玩家嘅入貨渠道同手動存貨日數（唔跟 AI 自動調）、商業模式 */
    if (G.sh) { const man = { days: Object.assign({}, G.inv.manual || G.inv.days), sup: G.inv.sup }; invApply(G.sh, man); G.sh.model = G.s.model; }
  }
  _weekHooks7(when);
};

/* ---------- 面板：存貨 ---------- */
PDEF.stock = { t: '存貨同入貨', wide: 1, subs: () => { if (!G.inv) invInit(); const r = invCalc(G.s, G.inv, G.s.week + 1); return [['plan', '存貨計劃', r.fillK < 0.97 ? '唔夠' : ''], ['room', '倉位', r.over > 0 ? '爆倉' : ''], ['sup', '入貨渠道', '']]; } };
PBODY.stock = sub => {
  invInit(); const r = invCalc(G.s, G.inv, G.s.week + 1), l = lvlOf(G.s, 'buy');
  const top = '<div class="kcs"><div class="kc"><span>存貨總值</span><b>' + fmtK(G.s.inv) + '</b><i>約 ' + (r.invW * 7).toFixed(0) + ' 日貨</i></div><div class="kc"><span>下兩週需求</span><b>' + (r.pk > 1.02 ? '+' + Math.round((r.pk - 1) * 100) + '%' : '正常') + '</b><i>' + (r.pk > 1.05 ? '節日旺季' : '冇大節') + '</i></div><div class="kc"><span>預計齊貨率影響</span><b class="' + (r.fillK < 0.97 ? 'down' : '') + '">' + (r.fillK >= 0.999 ? '冇影響' : '−' + ((1 - r.fillK) * 100).toFixed(1) + '%') + '</b><i>存貨唔夠就缺貨</i></div><div class="kc"><span>凍房</span><b class="' + (r.over > 0 ? 'down' : '') + '">' + Math.round(r.coldW / r.coldCap * 100) + '%</b><i>' + (r.over > 0 ? '外判 ' + fmt$(r.extCold) + '／週' : '用咗幾多') + '</i></div></div>';
  const aiLine = '<div class="needai' + (l >= 2 ? ' ok' : '') + '">' + (l >= 2 ? '採購 AI L' + l + '：' + (l >= 3 ? '每類貨按入貨日數加安全量自動補' : '節日前自動加存貨') + seg2('invAuto', G.inv.auto ? 1 : 0, [[1, '自動'], [0, '我自己調']]) : '採購 L2 會喺節日前自動加存貨；L3 每類貨自動補到啱啱好。<button class="mini" data-act="aiDo" data-k="buy" data-v="2">用 L2</button>') + '</div>';
  if (sub === 'room') {
    const pct = r.coldW / r.coldCap;
    return top + '<div class="stcard"><b>' + (SCEN[G.sc].coldRoom ? '凍房同冷房' : '凍櫃') + '</b><span class="pb big"><i class="' + (pct >= 1 ? 'red' : pct > 0.85 ? 'yel' : '') + '" style="width:' + Math.min(100, Math.round(pct * 100)) + '%"></i></span><p class="hint">而家計劃要放 ' + (r.coldW * 7).toFixed(1) + ' 日要冷藏嘅貨，房最多放到 ' + (r.coldCap * 7).toFixed(1) + ' 日（按開局嘅量估）。' + (r.over > 0 ? '多出嘅 ' + fmtK(r.over) + ' 要租外判凍倉，每週約 ' + fmt$(r.extCold) + '（估：貨值 1.5%），仲要司機去拎。' : '未爆倉。') + '</p><ul class="pc"><li class="con">－ 爆倉：租外判凍倉要錢，仲要多一程車</li><li class="con">－ 存太多冰鮮蔬果：放耐咗會變壞，損耗跟存貨日數升</li><li class="pro">＋ 節日前存夠：唔會缺貨，客唔會走</li></ul></div>';
  }
  if (sub === 'sup') return top + '<div class="stcards">' + Object.keys(SUPS).map(k => { const S = SUPS[k], n = CAT.filter(c => G.inv.sup[c.id] === k).map(c => c.name); return '<div class="stcard"><b>' + S.n + '</b><small>' + S.d + '</small><p class="hint">入貨價 ' + (S.cogs === 1 ? '基準' : (S.cogs < 1 ? '平 ' : '貴 ') + Math.round(Math.abs(1 - S.cogs) * 100) + '%') + ' · ' + (S.lead ? S.lead + ' 日到' : '即日') + ' · 次貨率約 ' + (S.def * 100).toFixed(1) + '%' + (S.cod ? ' · 要即付' : ' · 月結') + '</p><p class="hint">而家用嚟入：' + (n.join('、') || '冇') + '</p></div>'; }).join('') + '</div><p class="hint">價錢、到貨日數、次貨率都係估算。直接入口要存夠兩星期貨，即係壓多咗現金；街市貨即日有但貴。</p>';
  const rows = invByCat().map(x => { const c = x.c, d = G.inv.days[c.id], short = d < x.need;
    return '<div class="invr' + (short ? ' short' : '') + '"><div class="ivn"><b>' + c.name + '</b><small>' + c.temp + (c.perish ? ' · 易壞' : '') + '</small></div>' +
      '<div class="ivd"><button class="mini" data-act="invD" data-k="' + c.id + '" data-v="-1" aria-label="少一日">−</button><b class="num">' + d + ' 日</b><button class="mini" data-act="invD" data-k="' + c.id + '" data-v="1" aria-label="多一日">＋</button><small>要 ' + x.need.toFixed(1) + ' 日</small></div>' +
      '<div class="ivs">' + seg2('sup_' + c.id, G.inv.sup[c.id], SUP_OK[c.id].map(k => [k, SUPS[k].n.replace('（貨櫃）', '')])) + '</div>' +
      '<div class="ivv"><span>而家 <b>' + fmtK(x.have) + '</b></span><span>在途 ' + fmtK(x.tr) + '</span><span>到貨後 ' + fmtK(x.eta) + '</span></div></div>'; }).join('');
  return top + aiLine + '<p class="sub">每類貨想存幾多日。存少咗會缺貨（尤其農曆新年前），存多咗壓住現金、保費貴啲、凍房壞機損失大啲、易壞嘅貨會變壞、凍房會爆；但存多啲遇到貨櫃遲到、扣關、斷貨可以用倉存頂（事件會多一個選擇），唔使高價搵貨。凍房電費固定，存少啲唔會慳電。下星期一生效。</p><div class="invtab">' + rows + '</div>';
};
Object.assign(ACT, { invD: (v, b) => { invInit(); const k = b.dataset.k; G.inv.days[k] = clamp(G.inv.days[k] + +v, 0, 45); G.inv.manual = Object.assign({}, G.inv.days); if (lvlOf(G.s, 'buy') >= 2 && G.inv.auto) { G.inv.auto = 0; glog('你自己調咗存貨，採購 AI 自動調暫停', 'order', { toast: 1 }); } } });
const _setV7 = ACT.set; ACT.set = (v, b) => { const k = b.dataset.k;
  if (k === 'invAuto') { invInit(); G.inv.auto = +v; return; }
  if (k && k.indexOf('sup_') === 0) { invInit(); const c = k.slice(4); G.inv.sup[c] = v; glog(CAT.find(x => x.id === c).name + ' 改由「' + SUPS[v].n + '」入貨（下星期一生效）', 'order', { toast: 1 }); return; }
  if (k === 'modelQ') { const why = modelOK(v); if (why && v !== G.s.model) { toast(why); return; } G.modelQ = v === G.s.model ? null : v; glog(v === G.s.model ? '取消轉商業模式' : '下星期一轉做「' + MODELS[v].name + '」' + (MODEL_COST[v] ? '，一次過 ' + fmt$(MODEL_COST[v]) : ''), 'money', { toast: 1 }); return; }
  _setV7(v, b); };
DOCK.splice(DOCK.findIndex(d => d[0] === 'sched') + 1, 0, ['stock', '存貨']);

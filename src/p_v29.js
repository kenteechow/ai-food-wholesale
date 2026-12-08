/* ---------- v0.29.0：夜更倉務直接裝車 ----------
   用戶 12-07：「倉務不是晚上直接把貨裝上車的嗎，4點多司機就可以直接開走送了」
   以前：司機返工先開始裝車（預設 04:15），一架車要 10 分鐘加每箱 0.3 分鐘，仲要排上落貨位，所以啲車 05:00 後先陸續出。
   而家可以揀「夜更倉務直接裝車」：每架車啲貨執晒，倉務即刻上車（午夜起用上落貨位），司機返工撳完車就開。
   代價（估）：倉務多咗裝車工夫，按 1.5 倍補水計；凍車、冷車、雙溫車裝好之後要開住凍櫃機等司機，每個鐘 $35 柴油；
   上落貨位唔夠或者執貨執得慢，部分車仍然要等。 */
const NL_DRV_OPT = [[240, '04:00'], [270, '04:30（建議）'], [300, '05:00']], NL_REEF_H = 35, NL_OT_K = 1.5, NL_END = 300;   /* v0.30.3：夜更倉務 22:00–05:00；更入面裝車係本份工作唔使補水，裝到 05:00 之後先計 */
function nlOn() { return !!(G && G.s && G.s.nightLoad); }
function nlDrvT() { return (G.s && G.s.nlDrv) || 270; }
const _loadSched29 = loadSched; loadSched = function (p) {
  if (!nlOn()) return _loadSched29(p);
  const keep = G.s.loadT; G.s.loadT = 1;   /* 上落貨位由午夜起用（0 會當冇設定） */
  try { _loadSched29(p); } finally { G.s.loadT = keep; }
  const D = nlDrvT(); let min = 0, reef = 0, ot = 0;
  p.trucks.forEach(tk => { if (!tk.stops.length) { tk.dep = D + 10; return; } const t1 = tk.load ? tk.load.t1 : D; tk.dep = Math.max(t1, D + 5);   /* 司機到咗點貨、開車：5 分鐘 */
    if (tk.load) { min += tk.load.t1 - tk.load.t0; ot += Math.max(0, tk.load.t1 - Math.max(tk.load.t0, NL_END)); if (COLD_CLS.includes(tk.cls)) reef += Math.max(0, D - t1) / 60; } });
  p.nl = { min: Math.round(min), ot: Math.round(ot), reef: Math.round(reef * 10) / 10, drv: D };
  if (p.loads) p.loads.forEach(l => l.lt = 0);
};
drvStart = (f0 => function () { return nlOn() ? nlDrvT() : f0.apply(this, arguments); })(drvStart);
/* 每晚記低（21:00，同 dayLog22 一齊），星期一入引擎：倉務補水入 xOT、凍櫃機油錢入 xVeh */
const _dayLog29 = dayLog22; dayLog22 = function (day) { const P = G.plan; if (P && P.nl && G.nlDay !== P.day) { G.nlDay = P.day; const A = G.nlAcc = G.nlAcc || { min: 0, otm: 0, reef: 0, n: 0 }; A.min += P.nl.min; A.otm = (A.otm || 0) + (P.nl.ot || 0); A.reef += P.nl.reef; A.n++; } return _dayLog29.apply(this, arguments); };
function nlOTcost(A) { return Math.round((A.otm || 0) / 60 * nlPickWage() * NL_OT_K); }   /* 只計過咗 05:00 收工嘅裝車分鐘 */
function nlPickWage() { const pk = G.s.staff.filter(p => p.role === 'picker'); const avg = pk.length ? pk.reduce((a, p) => a + p.pay, 0) / pk.length : 17000; return avg / (4.33 * 44); }
const _wh29 = weekHooks; weekHooks = function (when) { _wh29(when); if (when !== 'pre' || !G || G.title || !G.s) return; const A = G.nlAcc; G.nlLast = A || null; G.nlAcc = null; if (!A || !A.n) return;
  const ot = nlOTcost(A), fuel = Math.round(A.reef * NL_REEF_H); G.s.xOT = (G.s.xOT || 0) + ot; G.s.xVeh = (G.s.xVeh || 0) + fuel; G.nlLast = Object.assign({}, A, { ot, fuel }); };
function nlCardHTML() { const s = G.s, on = nlOn(), P = G.plan, L = G.nlLast, D = nlDrvT();
  const deps = P && P.trucks ? P.trucks.filter(t => t.stops.length).map(t => t.dep) : [], first = deps.length ? Math.min.apply(null, deps) : 0, last = deps.length ? Math.max.apply(null, deps) : 0, wait = P && P.trucks ? P.trucks.filter(t => t.stops.length && t.dep > D + 10).length : 0;
  return '<div class="stcard nlcard"><b>夜更倉務直接裝車</b>' + seg2('nightLoad', on ? '1' : '0', [['0', '司機返工先裝（舊做法）'], ['1', '倉務執完即刻裝']]) +
    '<p class="hint">' + (on ? '而家：每架車啲貨執晒，夜更倉務即刻裝上車（午夜起用上落貨位）；司機 ' + hm(D) + ' 返工，點完貨就開。' : '而家：司機 ' + hm(loadStart()) + ' 返工先開始裝車，每架車 10 分鐘加每箱 0.3 分鐘，仲要等上落貨位，所以啲車要陸續出。') + '</p>' +
    (on ? '<div class="prow"><span>司機幾點返工</span>' + NL_DRV_OPT.map(x => '<button class="mini" data-act="nlDrv" data-v="' + x[0] + '" aria-pressed="' + (D === x[0]) + '">' + x[1] + '</button>').join('') + '</div>' : '') +
    '<ul class="pc2"><li class="pro">＋ 司機一到就開車，第一架同最後一架都早好多出</li><li class="pro">＋ 唔使為咗早出車叫司機凌晨返工（冇交通費、冇士氣代價）</li><li class="pro">＋ 裝車係倉務本份工作：喺夜更（22:00–05:00）入面裝完唔使額外錢</li><li class="con">－ 倉務執貨之外多咗裝車工夫；裝到 05:00 收工之後嗰段先按 1.5 倍補水（估）</li><li class="con">－ 凍車、冷車、雙溫車裝好要開住凍櫃機等司機：每個鐘約 $' + NL_REEF_H + ' 柴油（估）</li><li class="con">－ 執貨慢或者上落貨位唔夠，部分車照樣要等</li></ul>' +
    (P && P.trucks && deps.length ? '<p>' + (P.day === G.day ? '聽朝' : '今朝') + '：第一架 ' + hm(first) + ' 出、最後一架 ' + hm(last) + ' 出' + (on && P.nl && wait ? '；<b>' + wait + ' 架車司機到咗都要等裝車</b>（執貨未完或者等上落貨位）' : '') + (on && !P.nl ? '（呢批係舊做法排嘅，下一晚截單排車起用夜更裝車）' : '') + (on && P.nl ? '；倉務裝車合共 ' + P.nl.min + ' 分鐘（' + (P.nl.ot ? '其中 ' + P.nl.ot + ' 分鐘過咗 05:00 收工，要補水' : '全部喺夜更入面，唔使補水') + '）、凍櫃機等 ' + P.nl.reef + ' 個鐘' : '') + '</p>' : '') +
    (L && L.n ? '<p class="hint">上星期 ' + L.n + ' 晚：倉務補水 ' + fmt$(L.ot) + '、凍櫃機油錢 ' + fmt$(L.fuel) + '。</p>' : '') + '</div>'; }
earlyHTML = (f0 => function () { return nlOn() ? '' : f0.apply(this, arguments); })(earlyHTML);   /* 夜更裝車時唔顯示「幾點開始裝車」 */
const _loadHTML29 = loadHTML; loadHTML = function () { return nlCardHTML() + _loadHTML29(); };
Object.assign(ACT, {
  nlDrv: v => { G.s.nlDrv = +v; glog('夜更倉務直接裝車：司機改做 ' + hm(+v) + ' 返工', 'order', { toast: 1 }); if (typeof replanIf === 'function') replanIf('司機返工時間改咗'); } });
const _set29 = ACT.set; ACT.set = (v, b) => { const k = b && b.dataset && b.dataset.k; if (k === 'nightLoad') { const on = +v ? 1 : 0; if (on === (G.s.nightLoad ? 1 : 0)) return;
    G.s.nightLoad = on; glog(on ? '改咗夜更倉務直接裝車：司機 ' + hm(nlDrvT()) + ' 返工點完貨就開' : '改返司機返工先裝車', 'order', { toast: 1 });
    if (typeof replanIf === 'function') replanIf('裝車做法改咗'); else if (G.plan) { loadSched(G.plan); planEta(); } return; } return _set29(v, b); };
if (typeof FKW === 'object') FKW['space.load'] = (FKW['space.load'] || '') + ' 夜更裝車 倉務裝車 司機幾點返工 凍櫃機';

/* ---------- v0.29.1：左下工時按職位分色，頂替嘅時間用被頂職位嘅顏色 ----------
   用戶 12-07：「你看左下角的那個工時表能不能按不同職位劃分不同顔色，然後如果有頂替的話把顔色範圍修改到不同頂替的人上」
   引擎（shopStep 第 3 段）：寫字樓四個崗位（收單、客服營業、採購、收數會計）先做自己嘅，有空就頂其他寫字樓崗位（慢一成半，h.cov）；
   再唔夠老闆頂（h.ownerBy）。以前左下每人只係一條（按忙唔忙紅黃藍），睇唔到邊個幫緊邊個。
   而家每人一條分段：自己職位嘅顏色 + 頂其他崗位嗰段用嗰個崗位嘅顏色；滑鼠移過寫幾多鐘。 */
const ROLE_COL = { clerk: '#4c9be8', sales: '#3fbf7f', buyer: '#a77be0', acct: '#2fb5b5', picker: '#f0a14a', driver: '#e8c547', helper: '#c98a5a', owner: '#ec7fb0' };
const DEPT_ROLE = { ord: 'clerk', cs: 'sales', buy: 'buyer', ar: 'acct', wh: 'picker', drv: 'driver' };
const OFFICE_D = ['ord', 'cs', 'buy', 'ar'];
function hourSegs() { const h = G.wk, out = {}; if (!h || !h.need || !h.cap) return out;
  const cov = h.cov || {}, covT = OFFICE_D.reduce((a, k) => a + (cov[k] || 0), 0), spare = {}; let slack = 0;
  OFFICE_D.forEach(k => { spare[k] = Math.max(0, h.cap[k] - h.need[k]); slack += spare[k]; });
  const spent = covT / 0.85;   /* 頂人慢一成半：做咗幾多鐘 */
  G.s.staff.forEach((p, i) => { const d = ROLES[p.role].dept, cap = h.cap[d] || 0, segs = [];
    if (OFFICE_D.includes(d) && cap > 0) { const own = Math.min(h.need[d], cap) / cap * p.h; segs.push([p.role, own, ROLES[p.role].name]);
      if (slack > 0 && covT > 0) { const help = spare[d] / cap * p.h * Math.min(1, spent / slack); OFFICE_D.forEach(k => { if (k === d || !cov[k]) return; const x = help * cov[k] / covT; if (x >= 0.3) segs.push([DEPT_ROLE[k], x, '頂' + ROLES[DEPT_ROLE[k]].name]); }); } }
    else { const L = staffLoad(p); segs.push([p.role, L.use, ROLES[p.role].name]); }
    out['s' + i] = segs; });
  const ob = h.ownerBy || {}, obT = Object.keys(ob).reduce((a, k) => a + ob[k], 0), oseg = [['owner', Math.max(0, (h.ownerH || 0) - obT), '管理同見客']];
  Object.keys(ob).forEach(k => { if (ob[k] >= 0.3) oseg.push([DEPT_ROLE[k] || 'owner', ob[k], '頂' + (ROLES[DEPT_ROLE[k]] ? ROLES[DEPT_ROLE[k]].name : k)]); }); out.owner = oseg; return out; }
const _hrow291 = hrow; hrow = function (n, sub, use, cap, id) { let html = _hrow291.apply(this, arguments); const S = G._hseg && G._hseg[id]; if (!S || !cap) return html;
  const tot = S.reduce((a, x) => a + x[1], 0), mx = Math.max(cap, tot), pct = v => (v / mx * 100).toFixed(1) + '%', full = tot / cap >= 0.95;
  const bar = '<span class="pb hseg" title="' + esc(S.map(x => x[2] + ' ' + Math.round(x[1]) + ' 鐘').join('；')) + '">' + S.map(x => '<i style="width:' + pct(x[1]) + ';background:' + ROLE_COL[x[0]] + '"></i>').join('') + '</span>';
  html = html.replace(/<span class="pb">[\s\S]*?<\/span>/, bar); if (full) html = html.replace('<i class="num">', '<i class="num full">'); return html.replace(/<i class="num( full)?">[^<]*<\/i>/, m => m.replace(/>\d+\//, '>' + Math.round(tot) + '/')); };
const _hudBL291 = hudBL; hudBL = function () { if (G.visit) return _hudBL291.apply(this, arguments); G._hseg = hourSegs(); const html = _hudBL291.apply(this, arguments); G._hseg = null;
  const used = new Set(['owner'].concat(G.s.staff.map(p => p.role))), lg = Object.keys(ROLE_COL).filter(r => used.has(r)).map(r => '<span><i style="background:' + ROLE_COL[r] + '"></i>' + (r === 'owner' ? '老闆' : ROLES[r].name) + '</span>').join('');
  return html.replace('<div class="hlist">', '<div class="hleg">' + lg + '</div><div class="hlist">'); };

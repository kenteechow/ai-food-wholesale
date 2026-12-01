/* p_ai (v0.6)：AI 面板分三組（節省時間、增加收入、慳成本，用戶 11-28 定）。
   子頁：總覽（三張組卡）、顧問（逐級試行 12 週同 52 週）、三組各一頁、帳單、成果報告、流程、AI 嘅一日；崗位頁由「工作流」入。
   數字全部由引擎週結果嚟（h.bill）。 */
PDEF.ai = {
  t: 'AI 部署', wide: 1,
  subs: () => [['ov', '總覽', ''], ['adv', '顧問', ''], ['time', '節省時間', kBadge('time')], ['earn', '增加收入', kBadge('earn')], ['cut', '慳成本', kBadge('cut')], ['bill', '帳單', ''], ['flow', '流程', aiStuck() ? '有塞' : ''], ['day', 'AI 嘅一日', G.aiDay.filter(a => a.day >= G.day - 1).length || '']],
  okSub: sub => !!DEPT[sub]
};
function kBadge(k) { const l = ALLD.filter(d => d.kind === k), n = l.filter(d => G.s.ai[d.id] && G.s.ai[d.id].lvl > 0).length; return n + '/' + l.length; }
function aiBadge(id) { const a = G.s.ai[id]; return a.p ? '部署中' : 'L' + a.lvl; }
function aiStuck() { const h = G.wk; return DEPTS.some(d => h.f[d.id] < 0.98); }
function lvBoxes(id) { const a = G.s.ai[id]; return '<span class="lvb">' + [1, 2, 3].map(l => '<i class="' + (a.lvl >= l ? 'on' : a.p && a.p.lvl >= l ? 'dep' : '') + '">' + l + '</i>').join('') + '</span>'; }
function deployProg(id) { const a = G.s.ai[id]; if (!a.p) { const r = a.lvl && G.s.week - a.since < 4 ? aiRamp(G.s, id) : 1; return a.lvl ? (r < 1 ? '磨合 ' + Math.round(r * 100) + '%' : '已上線') : a.prev > 0 && G.s.week - a.since < 4 ? '停用中，效果退緊' : '未用'; } const d = DEPT[id], tot = d.levels[a.p.lvl - 1].wk + 0.0001, left = Math.max(0, a.p.ready - G.s.week); return '<span class="pb sm"><i style="width:' + Math.round((1 - left / Math.max(tot, left)) * 100) + '%"></i></span> 仲有 ' + left + ' 週'; }
function whoDoes(id) {
  const d = DEPT[id];
  if (!d.role) return '你（老闆）' + (G.s.ai[id].lvl >= 2 ? '＋AI' : '');
  const n = G.s.staff.filter(p => p.role === d.role).length, own = (G.wk.ownerBy || {})[id] > 0.5, cov = (G.wk.cov || {})[id] > 0.5;
  return (n ? n + ' 個' + d.who : '冇' + d.who) + (cov ? '＋同事頂' : '') + (own ? '＋你' : '') + (G.s.ai[id].lvl >= 2 ? '＋AI' : '');
}
function curLv(id) { const a = G.s.ai[id]; return a.p ? a.p.lvl : a.lvl; }
function nextLv(id) { const c = curLv(id); return c >= 3 ? 0 : c + 1; }
/* 直接揀目標級：建置費＝中間幾級加埋；週數＝目標級＋每跳一級多一週 */
function lvBtns(id, cls) { const c = curLv(id), d = DEPT[id]; let o = ''; for (let l = c + 1; l <= 3; l++) o += '<button class="' + (cls || 'mini') + '" data-act="aiDo" data-k="' + id + '" data-v="' + l + '">用 L' + l + ' · ' + fmtK(buildCost(id, c, l)) + '</button>'; return o || '<span class="hint">最高</span>'; }
function downBtns(id) { const a = G.s.ai[id], c = curLv(id); if (!c) return ''; let o = ''; for (let l = c - 1; l >= 0; l--) o += '<button class="mini ghost" data-act="aiDown" data-k="' + id + '" data-v="' + l + '">' + (l ? '降 L' + l : a.p && !a.lvl ? '取消部署' : '停用') + '</button>'; return o; }
/* 呢組每週效益（估） */
function billOf(h, k) {
  const b = h.bill; if (!b) return { v: 0, hrs: 0 };
  if (k === 'time') { let hrs = 0, v = 0; for (const id in b.time) { hrs += b.time[id][0]; v += b.time[id][0] * b.time[id][1]; } return { v: v, hrs: hrs }; }
  let v = 0; for (const id in b[k]) v += b[k][id]; return { v: v, hrs: 0 };
}
function bill4(k) { const L = G.s.hist.slice(-4), r = { v: 0, hrs: 0 }; L.forEach(h => { const x = billOf(h, k); r.v += x.v / L.length; r.hrs += x.hrs / L.length; }); return r; }
function kSummary(k) { const x = bill4(k); return k === 'time' ? '每週慳約 ' + Math.round(x.hrs) + ' 個鐘（折合 ' + fmtK(x.v) + ' 人工，唔係現金）' : k === 'earn' ? '每週多賺約 ' + fmtK(x.v) + '（毛利）' : '每週慳約 ' + fmtK(x.v); }
function aiRow(d) {
  const s = G.s, h = G.wk, nl = nextLv(d.id), core = !!h.need0[d.id];
  const hrs = core ? '每週 ' + Math.round(h.need0[d.id]) + ' → ' + Math.round(h.need[d.id]) + ' 小時' : d.id === 'mgmt' ? '老闆管理 ' + SCEN[G.sc].owner.mgmt + ' → ' + Math.round(h.mgmtH || 0) + ' 小時' : '額外工時 ' + (xH(s, d.id)).toFixed(1) + ' 小時（' + (d.host === 'owner' ? '老闆' : DEPT[d.host].who) + '）';
  return '<div class="aion"><span class="seal">' + d.seal + '</span><span class="ain"><b>' + d.name + '</b><small>' + whoDoes(d.id) + '</small></span>' + lvBoxes(d.id) + '<span class="aiprog">' + deployProg(d.id) + '</span><span class="aih num">' + hrs + '</span><span class="aibtn">' + lvBtns(d.id) + downBtns(d.id) + '<button class="mini" data-act="sub" data-v="' + d.id + '">工作流</button></span><span class="aieff">' + (nl ? '升下一級：' + d.effect[curLv(d.id)] + ' → ' + d.effect[nl] : '而家：' + d.effect[3]) + '</span></div>';
}
PBODY.ai = sub => {
  const s = G.s, h = G.wk;
  if (sub === 'adv') return advHTML();
  if (sub === 'flow') return flowHTML();
  if (sub === 'day') return aiDayHTML();
  if (sub === 'bill') return billHTML();
  if (DEPT[sub]) return rolePage(sub);
  const review = '<div class="prow"><span>人手審核</span>' + seg2('review', s.review ? 1 : 0, [[1, '有（建議）'], [0, '冇']]) + '<span class="hint">冇審核慳多啲人手，但錯單同 AI 答錯會多。</span><span class="aifee">AI 月費合共 <b class="num">' + fmt$(aiFee(s, h.orders) * WPM) + '</b></span></div>';
  if (sub === 'time' || sub === 'earn' || sub === 'cut') {
    const kn = KINDS.find(k => k[0] === sub)[1], note = { time: '慳出嚟嘅時間唔會自動變錢：要調人、接多啲客，或者請少啲人（員工面板有「轉崗」「減鐘」「請走」）。', earn: '增加收入嘅崗位會食營業、採購或者老闆嘅時間；佢哋做唔切，效果會打折。', cut: '慳成本要有前提先見效：例如培訓助手要有新人、凍房用電要有凍房。' }[sub];
    return review + '<p class="sub">' + kn + '：' + kSummary(sub) + '（近四週平均，估）</p><div class="aiov">' + ALLD.filter(d => d.kind === sub).map(aiRow).join('') + '</div><p class="hint">' + note + '</p>';
  }
  /* 總覽：三張組卡，一版睇晒 */
  const fee = aiFee(s, h.orders) * WPM;
  return review + '<div class="kcards">' + KINDS.map(k => '<div class="kcard k-' + k[0] + '"><div class="kch"><b>' + k[1] + '</b><button class="mini" data-act="sub" data-v="' + k[0] + '">詳細</button></div><p class="ksum">' + kSummary(k[0]) + '</p>' + ALLD.filter(d => d.kind === k[0]).map(d => { const nl = nextLv(d.id); return '<div class="krow"><span class="seal sm">' + d.seal + '</span><span class="kn">' + d.name + '<small>' + deployProg(d.id) + '</small></span>' + lvBoxes(d.id) + (nl ? '<button class="mini" data-act="aiDo" data-k="' + d.id + '" data-v="' + nl + '">升 L' + nl + '</button>' : '<span class="hint">最高</span>') + '</div>'; }).join('') + '</div>').join('') + '</div>' + netLine() + '<p class="hint">每組效益係估算：節省時間按崗位時薪折算，唔係現金；增加收入計毛利；慳成本計少咗嘅支出。詳細喺「帳單」。月費 ' + fmt$(fee) + '。</p>';
};
function netLine() { const t = bill4('time'), e = bill4('earn'), c = bill4('cut'), L = G.s.hist.slice(-4), av = f => L.reduce((a, h) => a + (h.bill ? f(h.bill) : 0), 0) / Math.max(1, L.length); const fee = av(b => b.fee), bd = av(b => b.build), er = av(b => b.err), net = e.v + c.v - fee - bd - er;
  return '<div class="netl"><span>每週現金淨效益（估）</span><b class="' + (net < 0 ? 'down' : 'up') + '">' + (net >= 0 ? '+' : '') + fmtK(net) + '</b><small>＝增加收入 ' + fmtK(e.v) + ' ＋慳成本 ' + fmtK(c.v) + ' − 月費 ' + fmtK(fee) + ' − 建置費攤分 ' + fmtK(bd) + ' − AI 出錯 ' + fmtK(er) + '；另外節省時間折合 ' + fmtK(t.v) + '</small></div>'; }
/* 每週 AI 帳單（按三組） */
const BILLN = { ord: '收單同開單', wh: '倉務執貨', drv: '送貨路線', ar: '收數同帳目', mgmt: '老闆行政', cs: '保客同加單', lead: '開發新客', price: '報價同定價', tender: '機構合約', buy: '入貨格價同損耗', energy: '凍房用電', returns: '供應商索償', train: '新人執錯少咗' };
function billHTML() {
  const L = G.s.hist.slice(-4); if (!L.length || !L[0].bill) return '<p class="empty">做多一週先有帳單。</p>';
  const av = f => L.reduce((a, h) => a + f(h.bill), 0) / L.length;
  const tr = (n, v, sub) => '<tr><td class="lft">' + n + (sub ? '<small>' + sub + '</small>' : '') + '</td><td>' + v + '</td></tr>';
  let o = '<p class="sub">近 ' + L.length + ' 週平均，每週。全部係估算，同引擎用同一套數。</p><div class="bills">';
  o += '<div class="billc"><h3>節省時間</h3><table>' + Object.keys(L[0].bill.time).map(id => { const hrs = av(b => b.time[id][0]), hr = av(b => b.time[id][1]); return tr(BILLN[id], Math.round(hrs) + ' 小時 · ' + fmtK(hrs * hr), '時薪約 ' + fmt$(hr)); }).join('') + '</table><p class="hint">慳出嚟嘅鐘唔係現金，要調人或者接多啲生意先變錢。</p></div>';
  o += '<div class="billc"><h3>增加收入</h3><table>' + Object.keys(L[0].bill.earn).map(id => tr(BILLN[id], fmtK(av(b => b.earn[id])))).join('') + '</table><p class="hint">計毛利，唔係營業額。新客同機構合約累積計，會隨流失慢慢減。</p></div>';
  o += '<div class="billc"><h3>慳成本</h3><table>' + Object.keys(L[0].bill.cut).map(id => tr(BILLN[id] || DEPT[id].name, fmtK(av(b => b.cut[id])))).join('') + '</table><p class="hint">送貨路線同收數雖然屬節省時間，佢哋慳嘅油費、告票、壞帳都計喺呢度。</p></div></div>';
  o += '<div class="tw"><table><tr><th>減</th><th>每週</th></tr>' + tr('AI 月費', fmtK(av(b => b.fee))) + tr('建置費攤分', fmtK(av(b => b.build)), '總建置費 ÷ 52 週') + tr('AI 出錯損失', fmtK(av(b => b.err)), '冇人審核時讀錯單嘅補送成本') + '</table></div>' + netLine();
  return o;
}
function rolePage(id) {
  const d = DEPT[id], a = G.s.ai[id], h = G.wk, cur = curLv(id), core = !!h.need0[id], kn = KINDS.find(k => k[0] === d.kind)[1];
  let o = '<div class="rolegrid"><div class="rstat"><h3>' + d.seal + ' ' + d.name + ' <span class="chip k-' + d.kind + '">' + kn + '</span></h3><p>' + d.desc + '</p><p class="hint">工作量：' + d.load + '</p><div class="kcs"><div class="kc"><span>而家</span><b>L' + a.lvl + '</b><i>' + deployProg(id) + '</i></div><div class="kc"><span>邊個做</span><b>' + whoDoes(id) + '</b></div>' +
    (core ? '<div class="kc"><span>每週要做</span><b>' + Math.round(h.need[id]) + ' 小時</b><i>冇 AI 要 ' + Math.round(h.need0[id]) + '</i></div><div class="kc"><span>做唔晒</span><b class="' + (h.f[id] < 0.98 ? 'down' : '') + '">' + Math.round((1 - h.f[id]) * 100) + '%</b></div>' : '<div class="kc"><span>額外工時</span><b>' + xH(G.s, id).toFixed(1) + ' 小時</b><i>' + (d.host === 'owner' ? '老闆' : DEPT[d.host].who) + '負擔</i></div>') +
    '</div><div class="prow"><span>人手審核</span>' + seg2('review', G.s.review ? 1 : 0, [[1, '有'], [0, '冇']]) + downBtns(id) + '</div></div>';
  o += '<div class="lvcols">' + d.levels.map((L, i) => { const l = i + 1, st = a.lvl >= l ? '已上線' : a.p && a.p.lvl >= l ? '部署中' : '';
    return '<div class="lvc' + (a.lvl === l ? ' now' : '') + '"><div class="lvh"><b>L' + l + ' ' + L.title + '</b>' + (l === 1 && !L.fee ? '<span class="chip">工具</span>' : '<span class="chip ai">AI</span>') + (st ? '<span class="chip st-ready">' + st + '</span>' : '') + '</div><p class="eff">' + d.effect[l] + '</p><p class="flow">' + L.flow + '</p><p><small>工具</small>' + L.tools.join('、') + '</p><p><small>人工把關</small>' + L.guard + '</p><ol>' + L.steps.map(x => '<li>' + x + '</li>').join('') + '</ol><p class="num"><small>費用</small>建置 ' + fmt$(L.build) + ' · 月費 ' + (L.fee ? '約 ' + fmt$(L.fee) + ' 起（跟單量）' : '$0') + (d.perVeh && d.perVeh[l] ? '＋每架車 ' + fmt$(d.perVeh[l]) : '') + ' · ' + L.wk + ' 週</p>' + (l > cur ? '<button class="pill pri" data-act="aiDo" data-k="' + id + '" data-v="' + l + '">部署 L' + l + '（' + fmt$(buildCost(id, cur, l)) + '，' + (L.wk + (l - cur - 1)) + ' 週' + (l - cur > 1 ? '，跳級' : '') + '）</button>' : '') + '</div>'; }).join('') + '</div>';
  o += effTable(id);
  o += '<p class="hint">限制：上線頭四週效率由一半升到足額；冇人審核錯多啲；資料質素 ' + Math.round(G.s.dataQ * 100) + '% 會打折；未同意 AI 處理嘅客要人手做；供應商更新模型可能令效果變、加價或者停機。降級或者停用：月費即刻減，建置費唔退，效果四週內退返。</p>';
  return o;
}
const EFFM = { ord: [['missRate', '漏單率', 'p'], ['errRate', '錯單率', 'p'], ['wait', '回覆等候（小時）', 'n']], cs: [['lostC', '每週流失客', 'n'], ['newC', '每週新客', 'n'], ['exp', '體驗分', 'n']], buy: [['fill', '齊貨率', 'p'], ['spoil', '每週損耗', '$']], wh: [['errRate', '錯單率', 'p'], ['coldLoss', '凍房損失', '$']], drv: [['lateRate', '遲到率', 'p'], ['onTime', '每週準時站數', 'n']], ar: [['dso', '收數日數', 'n'], ['bad', '每週壞帳', '$']],
  mgmt: [['mgmtH', '老闆管理工時', 'n'], ['ownerH', '老闆總工時', 'n']], lead: [['newC', '每週新客', 'n'], ['cust', '客數', 'n']], price: [['rev', '每週營業額', '$'], ['lostC', '每週流失客', 'n']], tender: [['tendN', '每週機構新客（估）', 'n'], ['cust', '客數', 'n']], energy: [['util', '每週水電', '$c']], returns: [['cogs', '每週入貨成本', '$']], train: [['errRate', '錯單率', 'p']] };
function effTable(id) {
  const H = G.s.hist, a = G.s.ai[id], val = (r, k) => k === 'util' ? r.cost.util : (r[k] || 0), fmtv = (v, t) => t === 'p' ? (v * 100).toFixed(1) + '%' : t[0] === '$' ? fmt$(v) : v.toFixed(1);
  const av = (sl, k) => sl.reduce((x, r) => x + val(r, k), 0) / Math.max(1, sl.length);
  const ok = a.lvl > 0 && a.since > 0 && G.s.week - a.since >= 4;
  const pre = ok ? H.filter(r => r.w < a.since && r.w >= a.since - 4) : [], post = H.slice(-4);
  return '<h3>效果</h3><div class="tw"><table><tr><th>指標</th>' + (ok ? '<th>部署前 4 週</th><th>最近 4 週（實際）</th>' : '<th>最近 4 週</th>') + '</tr>' + EFFM[id].map(m => '<tr><td class="lft">' + m[1] + '</td>' + (ok ? '<td>' + fmtv(av(pre, m[0]), m[2]) + '</td>' : '') + '<td>' + fmtv(av(post, m[0]), m[2]) + '</td></tr>').join('') + '</table></div><p class="hint">' + (ok ? '前後對比唔可以全部歸因於 AI：季節、社會背景、人手變動都會影響。' : '部署 L1 以上並上線滿四週，先會顯示前後對比。') + '</p>';
}
/* 顧問：每個崗位每一級都試行 12 週同 52 週（固定隨機數），標「短期最抵」「長遠最抵」 */
function advRun() {
  const base = JSON.stringify(Object.assign({}, G.s, { hist: G.s.hist.slice(-4), log: [] }));
  const sim = (id, l, weeks) => { const s = JSON.parse(base); if (id) deployAI(s, id, l); const c0 = s.cash; let ex = 0; for (let w = 0; w < weeks; w++) { shopStep(s, { d: 1, r: RNG(9000 + w) }); ex += s.hist[s.hist.length - 1].exp; } return { cash: s.cash - c0, exp: ex / weeks }; };
  const b12 = sim(null, 0, 12), b52 = sim(null, 0, 52), res = [];
  ALLD.forEach(d => { const c = curLv(d.id); for (let l = c + 1; l <= 3; l++) { const a = sim(d.id, l, 12), b = sim(d.id, l, 52); res.push({ id: d.id, l: l, kind: d.kind, d12: a.cash - b12.cash, d52: b.cash - b52.cash, exp: a.exp - b12.exp }); } });
  const s12 = res.slice().sort((x, y) => y.d12 - x.d12)[0], s52 = res.slice().sort((x, y) => y.d52 - x.d52)[0];
  G.adv = { w: G.s.week, res: res, best12: s12 && s12.d12 > 0 ? s12.id + s12.l : '', best52: s52 && s52.d52 > 0 ? s52.id + s52.l : '' };
}
function advHTML() {
  if (!G.adv || G.adv.w !== G.s.week) return '<p class="sub">用今週嘅狀態，每個崗位每一級都試行 12 週同 52 週（固定隨機數、同一個社會背景），同「唔郁」比較現金。唔包括你之後請人或者請走人。</p><button class="pill pri" data-act="advGo">開始比較</button>';
  const r = G.adv.res; if (!r.length) return '<p class="empty">全部崗位已經係 L3。</p>';
  const money = v => '<b class="' + (v < 0 ? 'down' : 'up') + '">' + (v >= 0 ? '+' : '−') + fmtK(Math.abs(v)) + '</b>';
  const mx = Math.max(1, ...r.map(x => Math.abs(x.d52)));
  const bar = v => '<span class="advbar"><i class="' + (v < 0 ? 'neg' : 'pos') + '" style="width:' + Math.round(Math.abs(v) / mx * 50) + '%"></i></span>';
  const find = k => r.find(x => x.id + x.l === k);
  const pickCard = (k, lab, f, n) => { const x = find(k); return '<div class="advpick">' + '<small>' + lab + '</small>' + (x ? '<b>' + DEPT[x.id].name + ' L' + x.l + '</b><span>' + n + ' ' + money(x[f]) + '</span><button class="mini" data-act="aiDo" data-k="' + x.id + '" data-v="' + x.l + '">部署 · ' + fmtK(DEPT[x.id].levels.slice(curLv(x.id), x.l).reduce((a, v) => a + v.build, 0)) + '</button>' : '<b>冇</b><span class="hint">冇一級好過唔郁</span>') + '</div>'; };
  const lvRow = x => { const tag = (G.adv.best12 === x.id + x.l ? '<span class="chip st-ready">短期最抵</span>' : '') + (G.adv.best52 === x.id + x.l ? '<span class="chip ai">長遠最抵</span>' : '');
    return '<div class="advlv' + (tag ? ' hl' : '') + '"><span class="lv">L' + x.l + '</span><span class="n12">' + money(x.d12) + '</span><span class="n52">' + money(x.d52) + bar(x.d52) + '</span><span class="ex' + (x.exp < -0.05 ? ' down' : '') + '">' + (x.exp >= 0 ? '+' : '') + x.exp.toFixed(1) + '</span><button class="mini" data-act="aiDo" data-k="' + x.id + '" data-v="' + x.l + '">部署</button>' + (tag ? '<span class="tags">' + tag + '</span>' : '') + '</div>'; };
  const groups = KINDS.map(k => { const l = r.filter(x => x.kind === k[0]); if (!l.length) return '';
    const ids = [...new Set(l.map(x => x.id))].sort((a, b) => Math.max(...l.filter(x => x.id === b).map(x => x.d52)) - Math.max(...l.filter(x => x.id === a).map(x => x.d52)));
    const best = l.slice().sort((a, b) => b.d52 - a.d52)[0];
    return '<section class="advg k-' + k[0] + '"><div class="advgh"><span class="chip k-' + k[0] + '">' + k[1] + '</span><span class="hint">' + (best.d52 > 0 ? '最好：' + DEPT[best.id].name + ' L' + best.l + '，一年 ' + money(best.d52) : '而家冇一個好過唔郁') + '</span></div><div class="advcards">' +
      ids.map(id => '<div class="advc"><div class="advch"><b>' + DEPT[id].name + '</b><small>而家 L' + curLv(id) + '</small></div><div class="advlv head"><span class="lv">級</span><span class="n12">12 週</span><span class="n52">52 週</span><span class="ex">體驗</span><span></span></div>' + l.filter(x => x.id === id).map(lvRow).join('') + '</div>').join('') + '</div></section>'; }).join('');
  return '<p class="sub">由第 ' + G.adv.w + ' 週起試行，數字係同「唔郁」比較嘅現金差（綠色好過唔郁），體驗係體驗分差。</p><div class="advpicks">' + pickCard(G.adv.best12, '短期最抵（12 週）', 'd12', '12 週') + pickCard(G.adv.best52, '長遠最抵（52 週）', 'd52', '一年') + '</div>' + groups +
    '<details class="how"><summary>點解有啲崗位係負數？</summary><ul class="help"><li>建置費一次過扣，所以 12 週現金可能差過唔郁。</li><li>節省時間嘅崗位：人手冇變嘅話，慳出嚟嘅時間未變成錢；要請走人、減鐘或者接多啲客先見到。</li><li>增加收入嘅崗位要有人手跟進新客，做唔切就冇效。</li></ul></details><button class="mini" data-act="advGo">再計一次</button>';
}
/* 流程：落單 → 收單 → 執貨 → 送貨 → 收數，旁邊係入貨同客服 */
function flowHTML() {
  const h = G.wk, node = (id, nm, sub) => { const f = h.f[id], u = h.need[id] / Math.max(1, h.cap[id] + (h.cov[id] || 0) + (h.ownerBy[id] || 0)), cls = f < 0.98 ? 'stuck' : u > 0.9 ? 'slow' : 'ok';
    return '<div class="fn ' + cls + '"><span class="seal">' + DEPT[id].seal + '</span><b>' + nm + '</b><small>' + sub + '</small><span>' + (G.s.ai[id].lvl ? '<span class="chip ai">AI L' + G.s.ai[id].lvl + '</span>' : '<span class="chip">人手</span>') + (cls === 'stuck' ? '<span class="chip bad">塞：做唔晒 ' + Math.round((1 - f) * 100) + '%</span>' : cls === 'slow' ? '<span class="chip warn">慢：用咗 ' + Math.round(u * 100) + '%</span>' : '<span class="chip st-ready">順</span>') + '</span></div>'; };
  return '<p class="sub">每週一張單由落單到收錢要經過嘅崗位。紅色＝做唔晒（漏單、遲到、錯單）；黃色＝就嚟做唔切。</p><div class="flowc"><div class="fn src"><b>餐廳落單</b><small>' + Math.round(h.orders) + ' 張／週 · 14:00–23:00</small></div><i class="arr"></i>' + node('ord', '收單', '漏單 ' + (h.missRate * 100).toFixed(1) + '% · 等 ' + h.wait.toFixed(1) + ' 小時') + '<i class="arr"></i>' + node('wh', '執貨', '23:00–05:00 · 錯 ' + (h.errRate * 100).toFixed(1) + '%') + '<i class="arr"></i>' + node('drv', '送貨', '遲到 ' + (h.lateRate * 100).toFixed(1) + '% · ' + G.s.veh.length + ' 架車') + '<i class="arr"></i>' + node('ar', '收數', Math.round(h.dso) + ' 日 · 欠 ' + fmtK(h.ar)) + '</div><div class="flowc side">' + node('buy', '入貨', '齊貨 ' + (h.fill * 100).toFixed(1) + '%') + node('cs', '客服', '流失 ' + h.lostC.toFixed(1) + ' 間／週') + '</div>';
}
function aiDayHTML() {
  const l = G.aiDay.filter(a => a.day >= G.day - 1).slice().sort((a, b) => (b.day - a.day) || (b.t - a.t));
  if (!l.length) return '<p class="empty">' + (ALLD.some(d => G.s.ai[d.id].lvl >= 2) ? '今日 AI 未做嘢。14:00 開始收單之後就會有。' : '未有 L2 或以上嘅 AI。L1 係範本同表格，唔會自己做嘢。') + '</p>';
  return '<div class="loglist">' + l.slice(0, 150).map(a => '<div class="lrow k-ai"><span class="num">' + hm(a.t) + '</span><p><span class="seal sm">' + DEPT[a.k].seal + '</span>' + esc(a.txt) + '</p></div>').join('') + '</div><p class="hint">L2 嘅草稿要人撳確認先生效；L3 正常單自動處理，異常單交人。</p>';
}
/* 喺用嘅地方寫明靠邊個崗位邊一級，直接放升級掣（用戶話過「標識不太清楚」） */
function needAI(id, l, txt) { const d = DEPT[id], c = lvlOf(G.s, id), dep = G.s.ai[id].p && G.s.ai[id].p.lvl >= l; return '<span class="needai' + (c >= l ? ' ok' : '') + '"><span class="seal sm">' + d.seal + '</span>' + txt + '：要「' + d.name + '」L' + l + (c >= l ? '（已有）' : dep ? '（部署緊）' : '<button class="mini" data-act="aiDo" data-k="' + id + '" data-v="' + l + '">升 L' + l + ' · ' + fmtK(buildCost(id, curLv(id), l)) + '</button>') + '</span>'; }

/* 體驗 */
PDEF.exp = { t: '客人體驗', subs: () => [['now', '今週', Math.round(G.wk.exp)], ['trend', '走勢', '']] };
PBODY.exp = sub => {
  const h = G.wk, H = G.s.hist;
  if (sub === 'trend') return H.length < 2 ? '<p class="empty">做多兩週先有圖。</p>' : '<div class="legend"><span><i style="background:var(--s1)"></i>體驗分</span><span><i style="background:var(--s2)"></i>口碑（虛線）</span></div>' + lineChart([{ v: H.map(r => r.exp), col: 's1', name: '體驗分' }, { v: H.map(r => r.rep), col: 's2', name: '口碑', dash: 1 }], { label: '體驗分同口碑', pct: 0 }) + '<p class="hint">口碑每週向體驗分靠近 5%，所以要好幾週先追得上。</p>';
  const c = [['遲到', -h.lateRate * 100], ['缺貨', -(1 - h.fill) * 120], ['錯單（包括 AI 讀錯）', -h.errRate * 180], ['漏單', -h.missRate * 100], ['回覆等候', -Math.min(12, h.wait * 2)], ['客服做唔晒', -(1 - h.f.cs) * 12], ['到達通知', lv(G.s, 'drv', DEPT.drv.eta)]];
  const mx = Math.max.apply(null, c.map(x => Math.abs(x[1]))) || 1;
  return '<div class="kcs"><div class="kc"><span>體驗分</span><b>' + Math.round(h.exp) + '</b><i>滿分 100，基數 94</i></div><div class="kc"><span>口碑</span><b>' + Math.round(h.rep) + '</b></div><div class="kc"><span>每週流失</span><b>' + h.lostC.toFixed(1) + ' 間</b></div><div class="kc"><span>每週新客</span><b>' + h.newC.toFixed(1) + ' 間</b></div></div><h3>邊度扣分</h3><div class="caps">' + c.map(x => '<div class="caprow"><span class="capn">' + x[0] + '</span><span class="capbar2"><i class="' + (x[1] < 0 ? 'bad' : '') + '" style="width:' + (Math.abs(x[1]) / mx * 100).toFixed(1) + '%"></i></span><span class="capv num">' + (x[1] >= 0 ? '+' : '') + x[1].toFixed(1) + '</span></div>').join('') + '</div><p class="hint">體驗分影響下週流失同新客。AI 讀錯單一樣扣分，所以冇人審核唔一定抵。' + needAI('drv', 3, '到達通知') + '</p>';
};

Object.assign(ACT, {
  aiGo: v => { const nl = nextLv(v); if (nl) ACT.aiDo(nl, { dataset: { k: v } }); },
  aiDo: (v, b) => { const id = b.dataset.k, l = +v, d = DEPT[id], cur = curLv(id), c = buildCost(id, cur, l);
    if (l <= cur) return; if (G.s.cash + G.s.od < c) { toast('部署唔到：要 ' + fmt$(c) + '，現金加透支得 ' + fmt$(Math.max(0, G.s.cash + G.s.od))); return; }
    if (deployAI(G.s, id, l)) { glog(d.name + ' 開始部署 L' + l + '：' + d.levels[l - 1].title + '，建置費 ' + fmt$(c) + '，' + (G.s.ai[id].p.ready - G.s.week) + ' 週後上線', 'ai', { toast: 1 }); G.adv = null; if (typeof aiStaffReact === 'function') aiStaffReact(id, l); } },
  aiDown: (v, b) => { const id = b.dataset.k, l = +v, d = DEPT[id]; if (downAI(G.s, id, l)) { glog(d.name + (l ? ' 降到 L' + l : ' 停用') + '：月費即刻減，建置費唔退，效果四週內退返', 'ai', { toast: 1 }); G.adv = null; if (typeof moraleAdd === 'function' && d.role) moraleAdd(1, d.who + '覺得冇咁快被取代'); } },
  advGo: () => advRun()
});
const _setAct = ACT.set; ACT.set = (v, b) => { if (b.dataset.k === 'review') { G.s.review = !!+v; glog('人手審核：' + (+v ? '開' : '關') + '（下週起生效）', 'ai'); G.adv = null; return; } _setAct(v, b); };

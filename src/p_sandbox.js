/* p_sandbox: 沙盒模擬器介面。唔玩遊戲都可以直接試數。v0.1 只有呢一頁，3D 遊戲喺 v0.2。 */
const U = { sc: 'family', ai: {}, review: true, pm: 1, staffing: 'adjust', model: 'deliver', soc: 'now', seed: 7, tab: 'overview', role: 'ord' };
Object.assign(U.ai, SMART.family.ai);
let OUT = null;

function esc(t) { return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function aiAll(l) { const o = {}; DEPTS.forEach(d => o[d.id] = l); return o; }
function cfgOf(over) {
  const c = { sc: U.sc, review: U.review, pm: U.pm, staffing: U.staffing, model: U.model, soc: U.soc, seed: U.seed };
  if (U.sc === 'allai') c.pre = Object.assign({}, U.ai); else c.ai = Object.assign({}, U.ai);
  return Object.assign(c, over || {});
}
function withAI(ai, extra) { const o = Object.assign({ noShadow: true }, extra || {}); if (U.sc === 'allai') { o.pre = ai; o.ai = null; } else { o.ai = ai; o.pre = null; } return cfgOf(o); }

function compute() {
  const main = simulate(cfgOf());
  const sm = SMART[U.sc];
  const plays = [
    { n: '你而家嘅設定', me: 1, r: main.sum },
    { n: '全人手，唔用 AI，人手唔變', r: simulate(withAI(aiAll(0), { staffing: 'keep' })).sum },
    { n: '全人手，唔用 AI，跟工作量調人手', r: simulate(withAI(aiAll(0), { staffing: 'adjust' })).sum },
    { n: '只做收單 L2', r: simulate(withAI(Object.assign(aiAll(0), { ord: 2 }))).sum },
    { n: '顧問建議組合', r: simulate(withAI(U.sc === 'allai' ? SCEN.allai.preAI : sm.ai, { staffing: sm.staffing })).sum },
    { n: '全部 L2，有人審核', r: simulate(withAI(aiAll(2), { review: true })).sum },
    { n: '全部 L3，有人審核', r: simulate(withAI(aiAll(3), { review: true })).sum },
    { n: '全部 L3，冇人審核', r: simulate(withAI(aiAll(3), { review: false })).sum }
  ];
  const names = { demand: '客量', price: '售價', cogs: '入貨成本', col: '收數速度', haz: '餐廳執笠率', wage: '員工人工', rent: '租金', fuel: '柴油價', spoil: '損耗', aifee: 'AI 月費' };
  const base = simulate(cfgOf({ noShadow: true })).sum.cash;
  const torn = Object.keys(names).map(k => {
    const lo = simulate(cfgOf({ noShadow: true, mod: { [k]: k === 'price' || k === 'cogs' ? 0.97 : 0.8 } })).sum.cash - base;
    const hi = simulate(cfgOf({ noShadow: true, mod: { [k]: k === 'price' || k === 'cogs' ? 1.03 : 1.2 } })).sum.cash - base;
    return { k: k, name: names[k], lo: lo, hi: hi, span: Math.max(Math.abs(lo), Math.abs(hi)) };
  }).sort((a, b) => b.span - a.span);
  const rr = RNG(U.seed * 31 + 5), mc = [];
  for (let i = 0; i < 150; i++) {
    const mod = { demand: 0.88 + 0.24 * rr(), haz: 0.5 + 1.5 * rr(), col: 0.8 + 0.35 * rr(), fuel: 0.85 + 0.4 * rr(), spoil: 0.7 + 0.7 * rr(), cogs: 0.99 + 0.02 * rr() };
    const r = simulate(cfgOf({ noShadow: true, seed: 100 + i, mod: mod })).sum;
    mc.push({ cash: r.cash, dead: r.dead ? 1 : 0, minCash: r.minCash });
  }
  const models = Object.keys(MODELS).map(k => ({ k: k, r: simulate(cfgOf({ noShadow: true, model: k })).sum }));
  const socs = Object.keys(SOC).map(k => ({ k: k, r: simulate(cfgOf({ soc: k })) }));
  OUT = { main: main, plays: plays, torn: torn, mc: mc, models: models, base: base, socs: socs };
}

/* ---------- 圖表 ---------- */
function niceStep(range, n) { const raw = range / n, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
function lineChart(series, opt) {
  /* series: [{v:[...], col:'s1', name, dash}] */
  const W = 640, H = opt.h || 270, L = 56, Rr = 92, T = 12, B = 26, n = series[0].v.length, cls = opt.narrow ? ' class="narrow"' : '';
  const all = [0]; series.forEach(s => all.push.apply(all, s.v)); let lo = Math.min.apply(null, all), hi = Math.max.apply(null, all);
  const st = niceStep(hi - lo || 1, 4); lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st;
  const x = i => L + (W - L - Rr) * i / Math.max(1, n - 1), y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  let g = '';
  for (let v = lo; v <= hi + 1; v += st) g += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--' + (Math.abs(v) < 1e-6 ? 'axis' : 'line') + ')" stroke-width="1"/><text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + (opt.pct ? Math.round(v) + '%' : fmtK(v)) + '</text>';
  for (let m = 0; m < 12; m += 2) { const i = Math.round(m * WPM); g += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle">第 ' + (m + 1) + ' 月</text>'; }
  const path = v => v.map((c, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(c).toFixed(1)).join('');
  const ends = series.map(s => ({ s: s, y: y(s.v[n - 1]) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 26) ends[i].y = ends[i - 1].y + 26;
  series.slice().reverse().forEach(s => { g += '<path d="' + path(s.v) + '" fill="none" stroke="var(--' + s.col + ')" stroke-width="2" stroke-linejoin="round"' + (s.dash ? ' stroke-dasharray="6 4"' : '') + '/>'; });
  ends.forEach(e => { const s = e.s; g += '<circle cx="' + x(n - 1) + '" cy="' + y(s.v[n - 1]) + '" r="4" fill="var(--' + s.col + ')" stroke="var(--panel)" stroke-width="2"/><text class="ink" x="' + (x(n - 1) + 9) + '" y="' + (e.y - 1) + '">' + s.name + '</text><text class="ink2" x="' + (x(n - 1) + 9) + '" y="' + (e.y + 12) + '">' + (opt.pct ? (s.v[n - 1] >= 0 ? '+' : '') + s.v[n - 1].toFixed(0) + '%' : fmtK(s.v[n - 1])) + '</text>'; });
  if (opt.dead) g += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y(opt.dead) + '" y2="' + y(opt.dead) + '" stroke="var(--neg)" stroke-dasharray="4 4"/><text x="' + (L + 4) + '" y="' + (y(opt.dead) - 5) + '" fill="var(--neg)">透支用晒就結業</text>';
  return '<svg' + cls + ' viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opt.label) + '">' + g + '</svg>';
}

function funnelChart(me, sh) {
  const st = [['orders', '落單'], ['captured', '收到單'], ['delivered', '送到'], ['onTime', '準時送到'], ['complete', '準時又齊貨']];
  const W = 420, rowH = 44, L = 76, Rr = 44, mx = Math.max(me.orders, sh.orders);
  let g = '';
  st.forEach((s, i) => {
    const y0 = i * rowH + 4, wa = (W - L - Rr) * me[s[0]] / mx, wb = (W - L - Rr) * sh[s[0]] / mx;
    g += '<text class="ink2" x="' + (L - 8) + '" y="' + (y0 + 21) + '" text-anchor="end">' + s[1] + '</text>' +
      '<rect data-tip="你間行 · ' + s[1] + '\n每週 ' + me[s[0]].toFixed(0) + ' 張單" x="' + L + '" y="' + y0 + '" width="' + wa + '" height="14" rx="4" fill="var(--s1)"/>' +
      '<rect data-tip="隔籬行 · ' + s[1] + '\n每週 ' + sh[s[0]].toFixed(0) + ' 張單" x="' + L + '" y="' + (y0 + 16) + '" width="' + wb + '" height="14" rx="4" fill="var(--s2)"/>' +
      '<text class="ink" x="' + (L + wa + 6) + '" y="' + (y0 + 11) + '">' + me[s[0]].toFixed(0) + '</text><text x="' + (L + wb + 6) + '" y="' + (y0 + 27) + '">' + sh[s[0]].toFixed(0) + '</text>';
  });
  return '<svg viewBox="0 0 ' + W + ' ' + (st.length * rowH) + '" role="img" aria-label="訂單漏斗">' + g + '</svg>';
}

function tornadoChart(t) {
  const W = 640, rowH = 30, L = 100, Rr = 16, mid = L + (W - L - Rr) / 2, mx = Math.max.apply(null, t.map(d => d.span)) || 1, half = (W - L - Rr) / 2 - 58;
  let g = '<line x1="' + mid + '" x2="' + mid + '" y1="0" y2="' + (t.length * rowH) + '" stroke="var(--axis)"/>';
  t.forEach((d, i) => {
    const y0 = i * rowH + 6, sm = d.k === 'price' || d.k === 'cogs';
    g += '<text class="ink2" x="' + (L - 10) + '" y="' + (y0 + 13) + '" text-anchor="end">' + d.name + '</text>';
    [['lo', sm ? '少 3%' : '少兩成'], ['hi', sm ? '多 3%' : '多兩成']].forEach(p => {
      const v = d[p[0]], w = half * Math.abs(v) / mx, pos = v >= 0;
      g += '<rect data-tip="' + d.name + p[1] + '\n年尾現金 ' + (pos ? '+' : '') + fmt$(v) + '" x="' + (pos ? mid + 1 : mid - 1 - w) + '" y="' + (p[0] === 'lo' ? y0 : y0 + 9) + '" width="' + Math.max(1, w) + '" height="8" rx="3" fill="var(--' + (pos ? 's1' : 'neg') + ')"/>';
    });
    const big = Math.abs(d.hi) >= Math.abs(d.lo) ? d.hi : d.lo;
    g += '<text class="ink" x="' + (big >= 0 ? mid + half * Math.abs(big) / mx + 7 : mid - half * Math.abs(big) / mx - 7) + '" y="' + (y0 + 13) + '" text-anchor="' + (big >= 0 ? 'start' : 'end') + '">' + (big >= 0 ? '+' : '') + fmtK(big) + '</text>';
  });
  return '<svg class="narrow" viewBox="0 0 ' + W + ' ' + (t.length * rowH + 4) + '" role="img" aria-label="敏感度">' + g + '</svg>';
}

function histChart(mc) {
  const v = mc.map(d => d.cash).sort((a, b) => a - b), W = 640, H = 210, L = 16, Rr = 16, T = 22, B = 26;
  let lo = v[0], hi = v[v.length - 1]; const st = niceStep(hi - lo || 1, 22); lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st + (hi % st === 0 ? st : 0);
  const nb = Math.max(1, Math.round((hi - lo) / st)), bins = new Array(nb).fill(0); v.forEach(c => bins[Math.min(nb - 1, Math.floor((c - lo) / st))]++);
  const mx = Math.max.apply(null, bins), bw = (W - L - Rr) / nb, x = c => L + (W - L - Rr) * (c - lo) / (hi - lo);
  let g = '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + (H - B) + '" y2="' + (H - B) + '" stroke="var(--axis)"/>';
  bins.forEach((c, i) => {
    const h = (H - T - B) * c / mx, a = lo + i * st;
    if (c) g += '<rect data-tip="年尾現金 ' + fmtK(a) + ' 至 ' + fmtK(a + st) + '\n150 次入面有 ' + c + ' 次" x="' + (L + i * bw + 1) + '" y="' + (H - B - h) + '" width="' + Math.max(1, bw - 2) + '" height="' + h + '" rx="4" fill="var(--' + (a + st <= 0 ? 'neg' : 's1') + ')"/>';
  });
  const every = Math.ceil(nb / 7);
  for (let i = 0; i <= nb; i += every) g += '<text x="' + (L + i * bw) + '" y="' + (H - 8) + '" text-anchor="middle">' + fmtK(lo + i * st) + '</text>';
  const q = p => v[Math.floor((v.length - 1) * p)];
  [[0.1, '差嘅一成'], [0.5, '中位'], [0.9, '好嘅一成']].forEach(p => { const xx = x(q(p[0])); g += '<line x1="' + xx + '" x2="' + xx + '" y1="' + (T - 4) + '" y2="' + (H - B) + '" stroke="var(--ink2)" stroke-dasharray="3 3"/><text class="ink2" x="' + xx + '" y="' + (T - 9) + '" text-anchor="' + (p[0] < 0.3 ? 'end' : p[0] > 0.7 ? 'start' : 'middle') + '">' + p[1] + ' ' + fmtK(q(p[0])) + '</text>'; });
  return '<svg class="narrow" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="年尾現金分佈">' + g + '</svg>';
}

const AGE_N = ['0–30 日', '31–60 日', '61–90 日', '90 日以上'], AGE_C = ['age0', 'age1', 'age2', 'age3'];
function agingBar(b, name) {
  const t = b.reduce((x, y) => x + y, 0) || 1;
  return '<div class="agrow"><span class="agn">' + name + '</span><span class="agbar">' + b.map((v, i) => v > 0 ? '<i class="' + AGE_C[i] + '" style="width:' + (v / t * 100).toFixed(2) + '%" data-tip="' + name + ' · ' + AGE_N[i] + '\n' + fmt$(v) + '（' + Math.round(v / t * 100) + '%）">' + (v / t > 0.09 ? Math.round(v / t * 100) + '%' : '') + '</i>' : '').join('') + '</span><b class="num">' + fmtK(t) + '</b></div>';
}

/* ---------- 版面 ---------- */
function avgLast(h, k, n) { const a = h.slice(-n); return a.reduce((s, r) => s + (typeof k === 'function' ? k(r) : r[k]), 0) / a.length; }
function seg(name, val, opts, dis) { return '<span class="seg" role="group">' + opts.map(o => '<button data-set="' + name + '" data-v="' + o[0] + '" aria-pressed="' + (String(val) === String(o[0])) + '"' + (dis ? ' disabled' : '') + '>' + o[1] + '</button>').join('') + '</span>'; }
function delta(v, base, f, goodUp) { const d = v - base; if (Math.abs(d) < 1e-9) return '同隔籬行一樣'; const good = (d > 0) === (goodUp !== false); return '<span class="' + (good ? 'up' : 'down') + '">' + (d > 0 ? '多 ' : '少 ') + f(Math.abs(d)) + '</span>，對比隔籬行'; }
function pct(v) { return (v * 100).toFixed(1) + '%'; }

function sideHTML() {
  let h = '<div class="grp"><h3>開局</h3><div class="scs">' + Object.keys(SCEN).map(k => '<button class="pill" data-set="sc" data-v="' + k + '" aria-pressed="' + (U.sc === k) + '"><b>' + SCEN[k].shop + '</b><br><span class="hint">' + SCEN[k].name + '</span></button>').join('') + '</div></div>';
  h += '<div class="grp"><h3>每個崗位用到邊一級 AI</h3><div class="presets">' + [[0, '全部無'], [1, '全 L1'], [2, '全 L2'], [3, '全 L3']].map(p => '<button class="pill" data-all="' + p[0] + '">' + p[1] + '</button>').join('') + (U.sc !== 'allai' ? '<button class="pill pri" data-smart="1">顧問建議</button>' : '') + '</div>';
  DEPTS.forEach(d => { h += '<div class="row"><span class="seal">' + d.seal + '</span><span class="lab">' + d.name + '<span class="hint who"> · ' + d.who + '</span></span>' + seg('ai.' + d.id, U.ai[d.id] || 0, [[0, '無'], [1, 'L1'], [2, 'L2'], [3, 'L3']]) + '</div>'; });
  h += '<p class="hint">' + (U.sc === 'allai' ? '示範店一開波已經部署好，冇建置費同磨合期。' : '第 1 週落單部署，要等部署週數，上線後磨合四週。顧問建議：' + SMART[U.sc].why) + '</p></div>';
  h += '<div class="grp"><h3>營運選擇</h3>' +
    '<div class="row"><span class="lab">AI 輸出有人審核</span>' + seg('review', U.review, [[true, '有'], [false, '冇']]) + '</div>' +
    '<div class="row"><span class="lab">人手</span>' + seg('staffing', U.staffing, [['keep', '唔變'], ['adjust', '跟工作量']]) + '</div>' +
    '<p class="hint">「跟工作量」：做唔切就請人（司機唔夠車就買車），閒得滯就請走年資最淺嗰個，照計代通知金同遣散費。</p>' +
    '<label class="row" for="pm"><span class="lab">售價水平</span><span class="num">' + Math.round(U.pm * 100) + '%</span></label><input id="pm" type="range" min="94" max="106" step="1" value="' + Math.round(U.pm * 100) + '">' +
    '<p class="hint">加價毛利即刻升，但客會慢慢走；減價相反。</p></div>';
  h += '<div class="grp"><h3>社會背景</h3><div class="scs">' + Object.keys(SOC).map(k => '<button class="pill" data-set="soc" data-v="' + k + '" aria-pressed="' + (U.soc === k) + '">' + SOC[k].name + '</button>').join('') + '</div><p class="hint">' + SOC[U.soc].desc + '隔籬行都係同一個背景。</p></div>';
  h += '<div class="grp"><h3>商業模式</h3><div class="scs">' + Object.keys(MODELS).map(k => '<button class="pill" data-set="model" data-v="' + k + '" aria-pressed="' + (U.model === k) + '">' + MODELS[k].name + '</button>').join('') + '</div><p class="hint">' + MODELS[U.model].desc + '</p></div>';
  h += '<div class="grp"><div class="row"><span class="lab hint">每週客量、執笠、凍房壞機有隨機</span><button class="pill" data-reseed="1">重抽一次</button></div></div>';
  return h;
}

function overviewHTML() {
  const m = OUT.main, s = m.sum, t = m.shSum, sc = SCEN[U.sc], h = m.s.hist, hs = m.sh.hist;
  const me = {}, sh = {}; ['orders', 'captured', 'delivered', 'onTime', 'complete'].forEach(k => { me[k] = avgLast(h, k, 4); sh[k] = avgLast(hs, k, 4); });
  const tile = (k, v, d) => '<div class="tile"><div class="k">' + k + '</div><div class="v num">' + v + '</div><div class="d">' + d + '</div></div>';
  const build = -m.s.log.filter(l => l.amt && /部署/.test(l.t)).reduce((a, l) => a + l.amt, 0);
  let o = '<div class="card story"><b>' + sc.shop + '</b><span>' + sc.name + '</span><span>' + sc.place + '</span><span>現金 ' + fmt$(sc.cash) + (sc.od ? '，銀行透支額 ' + fmt$(sc.od) : '，冇銀行透支') + '</span><p>' + sc.story + '</p><p class="goal">目標：' + sc.goal + '</p></div>';
  o += '<div class="tiles">' +
    tile('年尾現金', (s.dead ? '第 ' + s.dead + ' 週結業' : fmtK(s.cash)), t.dead ? '隔籬行第 ' + t.dead + ' 週結業' : delta(s.cash, t.cash, fmtK)) +
    tile('12 個月利潤', fmtK(s.net), '已扣老闆底薪每月 ' + fmt$(OWNER_PAY) + '、AI 建置費、遣散費同稅') +
    tile('年尾應收帳', fmtK(s.ar), '收數平均 ' + s.dso.toFixed(0) + ' 日；全年壞帳 ' + fmtK(s.bad)) +
    tile('客人體驗分', s.exp.toFixed(0) + '<small> / 100</small>', delta(s.exp, t.exp, v => v.toFixed(0) + ' 分')) +
    tile('準時送到', pct(1 - s.late), '齊貨率 ' + pct(s.fill) + '；隔籬行準時 ' + pct(1 - t.late)) +
    tile('年尾客數', s.cust.toFixed(0) + ' 間', '隔籬行 ' + t.cust.toFixed(0) + ' 間；活躍客＝過去 4 週有落單') +
    tile('每週寫字樓工時', s.office.toFixed(0) + ' 小時', '冇 AI 要 ' + s.office0.toFixed(0) + ' 小時；AI 月費約 ' + fmt$(s.aiMonthly)) +
    tile('老闆每週工時', s.ownerH.toFixed(0) + ' 小時', (sc.owner.mgmt ? '包括管理 ' + sc.owner.mgmt + ' 小時；' : '') + '隔籬行老闆 ' + t.ownerH.toFixed(0) + ' 小時') + '</div>';
  o += '<div class="two"><div class="card"><h2>12 個月現金</h2><p class="sub">隔籬行同你一樣嘅舖位同客，但唔用 AI，做唔切就請人。' + (build ? '你第 1 週畀咗 ' + fmt$(build) + ' AI 建置費。' : '') + '</p>' +
    '<div class="legend"><span><i style="background:var(--s1)"></i>你間行</span><span><i style="background:var(--s2)"></i>隔籬行（唔用 AI）</span></div>' +
    lineChart([{ v: h.map(r => r.cash), col: 's1', name: '你間行' }, { v: hs.map(r => r.cash), col: 's2', name: '隔籬行' }], { label: '12 個月現金走勢', dead: sc.od || h.some(r => r.cash < 0) ? -(sc.od + 30000) : null }) +
    '<details><summary>逐月數字</summary><div class="tw"><table><tr><th>月份</th><th>你：營業額</th><th>你：利潤</th><th>你：現金流</th><th>你：月尾現金</th><th>隔籬：月尾現金</th></tr>' +
    Array.from({ length: 12 }, (_, i) => { const a = Math.round(i * WPM), b = Math.round((i + 1) * WPM), sl = h.slice(a, b); return '<tr><td>第 ' + (i + 1) + ' 月</td><td>' + fmt$(sl.reduce((x, r) => x + r.rev, 0)) + '</td><td>' + fmt$(sl.reduce((x, r) => x + r.profit + (r.oneoff || 0), 0)) + '</td><td>' + fmt$(sl.reduce((x, r) => x + r.cf + (r.oneoff || 0), 0)) + '</td><td>' + fmt$(h[b - 1].cash) + '</td><td>' + fmt$(hs[b - 1].cash) + '</td></tr>'; }).join('') + '</table></div></details></div>' +
    '<div class="card"><h2>訂單漏斗</h2><p class="sub">最後四週平均，每週幾多張單。</p><div class="legend"><span><i style="background:var(--s1)"></i>你間行</span><span><i style="background:var(--s2)"></i>隔籬行</span></div>' + funnelChart(me, sh) +
    '<p class="hint">回覆等候：你 ' + avgLast(h, 'wait', 4).toFixed(1) + ' 小時，隔籬 ' + avgLast(hs, 'wait', 4).toFixed(1) + ' 小時。錯單：你每週 ' + avgLast(h, 'errs', 4).toFixed(1) + ' 張，隔籬 ' + avgLast(hs, 'errs', 4).toFixed(1) + ' 張。年尾人手（唔計老闆）：你 ' + s.staffN + ' 人，隔籬 ' + t.staffN + ' 人。</p></div></div>';
  const grp = {}, lg = [];
  m.s.log.forEach(l => {
    const kind = /部署 L/.test(l.t) ? '落單部署 AI' : /上線/.test(l.t) ? 'AI 上線，開始磨合四週' : null;
    if (!kind) { lg.push({ w: l.w, t: l.t, amt: l.amt }); return; }
    const k = l.w + kind; if (!grp[k]) { grp[k] = { w: l.w, t: kind, n: 0, amt: 0 }; lg.push(grp[k]); }
    grp[k].n++; grp[k].amt += l.amt || 0;
  });
  lg.forEach(l => { if (l.n) l.t += '（' + l.n + ' 個崗位）'; });
  if (lg.length) o += '<div class="card"><h2>呢一年發生咗咩</h2><div class="tw"><table><tr><th>週</th><th style="text-align:left">事件</th><th>金額</th></tr>' + lg.slice(0, 14).map(l => '<tr><td>第 ' + Math.max(1, l.w) + ' 週</td><td class="wrapc">' + esc(l.t) + '</td><td>' + (l.amt ? fmt$(l.amt) : '') + '</td></tr>').join('') + '</table></div>' + (lg.length > 14 ? '<p class="hint">另外仲有 ' + (lg.length - 14) + ' 件。</p>' : '') + '</div>';
  return o;
}

function rolesHTML() {
  const m = OUT.main, h = m.s.hist;
  let o = '<div class="card"><h2>六個崗位</h2><p class="sub">每個崗位對應一個職位。工時係最後四週平均：左邊係同樣工作量冇 AI 要幾耐，右邊係而家。數字唔可以全部歸因於 AI，客量同人手都有變。</p><div class="rolelist">';
  DEPTS.forEach(d => {
    const a = m.s.ai[d.id], b0 = avgLast(h, r => r.need0[d.id], 4), b1 = avgLast(h, r => r.need[d.id], 4);
    o += '<button class="role" data-role="' + d.id + '" aria-pressed="' + (U.role === d.id) + '"><span class="seal">' + d.seal + '</span><span><b>' + d.name + '</b><br><span class="hint who">' + d.who + '</span></span>' +
      '<span class="lvbar" aria-label="L' + a.lvl + '">' + [1, 2, 3].map(i => '<i class="' + (a.lvl >= i ? 'on' : '') + '"></i>').join('') + '</span>' +
      '<span class="hrs">' + b0.toFixed(0) + ' → ' + b1.toFixed(0) + ' 小時／週</span>' +
      '<span class="eff">' + d.effect[a.lvl] + (a.lvl < 3 ? '<br><span class="hint">升下一級：' + d.effect[a.lvl + 1] + '</span>' : '') + '</span><span class="chip">' + (a.lvl ? 'L' + a.lvl : '未用') + '</span></button>';
  });
  o += '</div></div>';
  const d = DEPT[U.role], cur = m.s.ai[d.id].lvl;
  o += '<div class="card"><h2><span class="seal">' + d.seal + '</span> ' + d.name + '</h2><p class="sub">' + d.desc + ' 工作量：' + d.load + '。</p><div class="lvcols">' + d.levels.map((l, i) =>
    '<div class="lvc' + (cur === i + 1 ? ' now' : '') + '"><h4>L' + (i + 1) + ' · ' + l.title + (cur === i + 1 ? ' <span class="chip">而家</span>' : '') + '</h4><dl><dt>流程</dt><dd>' + l.flow + '</dd><dt>工具</dt><dd>' + l.tools.join('、') + '</dd><dt>人把關</dt><dd>' + l.guard + '</dd><dt>對客人</dt><dd>' + d.effect[i + 1] + '</dd><dt>建置</dt><dd class="num">' + fmt$(l.build) + ' · ' + l.wk + ' 週</dd><dt>月費</dt><dd class="num">' + (l.fee ? '約 ' + fmt$(l.fee) + '，跟單量升跌' : d.perVeh && d.perVeh[i + 1] ? '每架車約 ' + fmt$(d.perVeh[i + 1]) : '冇') + '</dd></dl><ol>' + l.steps.map(x => '<li>' + x + '</li>').join('') + '</ol>' +
    '<button class="pill" data-set="ai.' + d.id + '" data-v="' + (i + 1) + '" aria-pressed="' + (U.ai[d.id] === i + 1) + '">' + (U.ai[d.id] === i + 1 ? '已揀呢級' : '改用 L' + (i + 1)) + '</button></div>').join('') + '</div>' +
    '<p class="hint">建置費、月費同部署週數係示範估算。AI 做唔到：搬貨、驗貨、揸車、泊車、去廚房見師傅、同老闆傾數。所有 L2 以上都會出錯，冇人審核出錯多好多。</p></div>';
  return o;
}

function staffHTML() {
  const m = OUT.main, h = m.s.hist, sc = SCEN[U.sc], last = h[h.length - 1];
  let o = '<div class="card"><h2>邊個崗位做唔切</h2><p class="sub">最後四週平均。條棒係要做幾多鐘，豎線係自己職位有幾多鐘（寫字樓四個崗位可以互相頂，慢一成半；再唔夠老闆頂）。紅色＝最後都做唔晒。</p><div class="caps">';
  DEPTS.forEach(d => {
    const nd = avgLast(h, r => r.need[d.id], 4), cp = avgLast(h, r => r.cap[d.id], 4), ff = avgLast(h, r => r.f[d.id], 4), ob = avgLast(h, r => r.ownerBy[d.id] || 0, 4), cv = avgLast(h, r => (r.cov || {})[d.id] || 0, 4);
    const mx = Math.max(nd, cp, 1) * 1.1;
    o += '<div class="caprow"><span class="seal">' + d.seal + '</span><span class="capn">' + d.name + '<br><span class="hint">' + d.who + ' ' + m.s.staff.filter(p => ROLES[p.role].dept === d.id).length + ' 人</span></span>' +
      '<span class="capbar2"><i class="' + (ff < 0.98 ? 'bad' : '') + '" style="width:' + (nd / mx * 100).toFixed(1) + '%"></i><b style="left:' + (cp / mx * 100).toFixed(1) + '%"></b></span>' +
      '<span class="capv num">要 ' + nd.toFixed(0) + ' · 有 ' + cp.toFixed(0) + (cv > 0.5 ? ' · 同事頂 ' + cv.toFixed(0) : '') + (ob > 0.5 ? ' · 老闆頂 ' + ob.toFixed(0) : '') + (ff < 0.98 ? '<br><span class="down">做唔晒 ' + Math.round((1 - ff) * 100) + '%</span>' : '') + '</span></div>';
  });
  o += '</div><p class="hint">老闆每週最多 ' + sc.owner.h + ' 小時' + (sc.owner.drive ? '，識揸車' : '') + (sc.owner.mgmt ? '，其中 ' + sc.owner.mgmt + ' 小時係管理、見大客、傾銀行，唔可以交畀人' : '') + '；而家平均做 ' + avgLast(h, 'ownerH', 4).toFixed(0) + ' 小時。</p></div>';
  o += (m.s.staff.length ? '' : '<div class="card"><h2>年尾人手</h2><p class="sub">冇員工，全部由老闆一個人做。</p></div>') + (!m.s.staff.length ? '' : '<div class="card"><h2>年尾人手</h2><div class="tw"><table><tr><th>名</th><th>職位</th><th>月薪</th><th>年資</th><th>如果請走：遣散費</th></tr>' + m.s.staff.map(p => '<tr><td>' + esc(p.name) + '</td><td>' + ROLES[p.role].name + '</td><td>' + fmt$(p.pay) + '</td><td>' + p.yrs + ' 年</td><td>' + (severance(p) ? fmt$(severance(p)) : '未滿兩年，冇') + '</td></tr>').join('') + '</table></div>' +
    '<p class="hint">遣散費按《僱傭條例》：連續受僱滿兩年，(月薪 × 2/3，月薪上限 $22,500) × 年資，總額上限 $390,000。另加一個月代通知金。沙盒未計長期服務金同強積金對沖嘅細節。</p></div>');
  return o;
}

function cashHTML() {
  const m = OUT.main, h = m.s.hist, hs = m.sh.hist, sc = SCEN[U.sc];
  let cp = 0, cc = 0; const cumP = h.map(r => (cp += r.profit + (r.oneoff || 0))), cumC = h.map(r => (cc += r.cf + (r.oneoff || 0)));
  const last = h[h.length - 1], lastS = hs[hs.length - 1];
  let o = '<div class="card"><h2>賺錢唔等於有錢</h2><p class="sub">利潤係賣咗貨就計；現金要等餐廳找數先有。批發行賣畀餐廳通常月結 30 至 60 日，但入貨好多時要現金或者 7 日找。生意愈大，壓喺應收帳嘅錢愈多。</p>' +
    '<div class="legend"><span><i style="background:var(--s1)"></i>累計現金變化</span><span><i style="background:var(--ink2)"></i>累計利潤（虛線）</span></div>' +
    lineChart([{ v: cumC, col: 's1', name: '現金變化' }, { v: cumP, col: 'ink2', name: '累計利潤', dash: 1 }], { label: '累計利潤同現金變化', narrow: 1 }) +
    '<p class="hint">兩條線之間嘅差，主要係應收帳（第 1 週 ' + fmtK(h[0].ar) + '，年尾 ' + fmtK(last.ar) + '）、存貨同應付帳嘅變化。</p></div>';
  o += '<div class="two"><div class="card"><h2>應收帳帳齡（年尾）</h2><p class="sub">愈長愈難收。90 日以上嘅大部分最後會變壞帳。</p><div class="aglist">' + agingBar(last.aging, '你間行') + agingBar(lastS.aging, '隔籬行') + '</div>' +
    '<div class="legend">' + AGE_N.map((n, i) => '<span><i class="' + AGE_C[i] + '"></i>' + n + '</span>').join('') + '</div>' +
    (sc.oldAR ? '<p class="hint">開局有 ' + fmt$(sc.oldAR) + ' 舊數（90 日以上），每週收返好少；收數 L2 起快啲。</p>' : '') + '</div>' +
    '<div class="card"><h2>收數同壞帳</h2><div class="kcs">' +
    '<div class="kc"><span>平均收數日數</span><b>' + m.sum.dso.toFixed(0) + ' 日</b><i>隔籬 ' + m.shSum.dso.toFixed(0) + ' 日</i></div>' +
    '<div class="kc"><span>全年壞帳</span><b>' + fmtK(m.sum.bad) + '</b><i>隔籬 ' + fmtK(m.shSum.bad) + '</i></div>' +
    '<div class="kc"><span>年尾應付供應商</span><b>' + fmtK(last.ap) + '</b><i>' + Math.round(sc.supCOD * 100) + '% 入貨現金交收</i></div>' +
    '<div class="kc"><span>年尾存貨</span><b>' + fmtK(last.inv) + '</b><i>約 ' + (last.inv / Math.max(1, last.cogs)).toFixed(1) + ' 週用量</i></div>' +
    '<div class="kc"><span>最低現金</span><b>' + fmtK(m.sum.minCash) + '</b><i>' + (sc.od ? '透支額 ' + fmtK(sc.od) : '冇透支') + '</i></div>' +
    '<div class="kc"><span>全年損耗</span><b>' + fmtK(m.sum.spoil) + '</b><i>冰鮮同蔬果為主</i></div></div>' +
    '<p class="hint">壞帳主要嚟自餐廳執笠：佢欠你嘅數通常只收返一成半。收數 L3 嘅信貸風險分可以提早收緊數期，但會冤枉好客。</p></div></div>';
  return o;
}

function riskHTML() {
  const mc = OUT.mc, dead = mc.filter(d => d.dead).length;
  let o = '<div class="card"><h2>幾種做法比較</h2><p class="sub">同一個開局、同一批客量，只改 AI 用法同人手。其他營運選擇跟左邊。</p><div class="tw"><table><tr><th>做法</th><th>年尾現金</th><th>12 個月利潤</th><th>每週單量</th><th>準時率</th><th>體驗分</th><th>寫字樓工時</th><th>錯單</th><th>年尾人手</th></tr>' +
    OUT.plays.map(x => { const r = x.r; return '<tr class="' + (x.me ? 'me' : '') + '"><td>' + x.n + '</td><td>' + (r.dead ? '<span class="chip bad">第 ' + r.dead + ' 週結業</span>' : fmt$(r.cash)) + '</td><td>' + fmt$(r.net) + '</td><td>' + r.orders.toFixed(0) + '</td><td>' + pct(1 - r.late) + '</td><td>' + r.exp.toFixed(0) + '</td><td>' + r.office.toFixed(0) + '</td><td>' + r.errs.toFixed(0) + ' 張</td><td>' + r.staffN + ' 人</td></tr>'; }).join('') + '</table></div>' +
    '<p class="hint">冇人審核慳多啲工時，但 AI 錯單多咗：將「10 斤」讀成「10 箱」、粵語語音聽錯，每次都要退貨補送，扣體驗分。</p></div>';
  o += '<div class="card"><h2>邊個數字最影響年尾現金</h2><p class="sub">每項單獨加減，睇年尾現金變幾多。售價同入貨成本只郁 3%，因為批發毛利薄，郁少少已經好大影響。</p><div class="legend"><span><i style="background:var(--s1)"></i>現金多咗</span><span><i style="background:var(--neg)"></i>現金少咗</span></div>' + tornadoChart(OUT.torn) + '</div>';
  o += '<div class="card"><h2>行 150 次，年尾現金會落喺邊</h2><p class="sub">每次客量、執笠率、收數速度、柴油價、損耗都隨機抽，凍房壞機亦係隨機。' + (dead ? '<span class="chip bad">150 次有 ' + dead + ' 次現金斷流結業</span>' : '150 次都冇結業。') + '</p>' + histChart(mc) + '</div>';
  return o;
}

function socHTML() {
  const m = OUT.main, h = m.s.hist, so = SOC[U.soc];
  const pc = v => v.map(x => x * 100);
  let o = '<div class="card"><h2>社會背景：' + so.name + '</h2><p class="sub">' + so.desc + ' 呢啲係模擬情景，用嚟睇「如果咁樣」對批發行有咩影響，唔係預測。</p>' +
    '<div class="legend"><span><i style="background:var(--s2)"></i>港人北上</span><span><i style="background:var(--s1)"></i>訪港旅客</span><span><i style="background:var(--good)"></i>本地留港餐飲消費</span></div>' +
    lineChart([{ v: pc(h.map(r => r.so.north)), col: 's2', name: '北上' }, { v: pc(h.map(r => r.so.tour)), col: 's1', name: '旅客' }, { v: pc(h.map(r => r.so.local)), col: 'good', name: '本地消費' }], { label: '社會背景指數，相對開局變化百分比', narrow: 1, pct: 1 }) +
    '<p class="hint">縱軸係相對開局（等同 2026 年底）嘅變化百分比。長假週（農曆新年、復活節、暑假、國慶、聖誕）北上影響加倍。另外入貨價一年升 ' + Math.round(so.infl * 100) + '%，大約遲兩個月先加到客身上；餐廳執笠率 × ' + so.haz + '；找數速度 × ' + so.col + '。</p></div>';
  const so4 = socAt(U.soc, 46);
  o += '<div class="two"><div class="card"><h2>第 4 季每類客入貨量變化</h2><p class="sub">只計社會背景，唔計季節同你間行嘅服務。</p><div class="caps">' + CTYPE.map(c => {
    const d = socDem(so4, c.id, 46) - 1, w = Math.min(100, Math.abs(d) * 400);
    return '<div class="sorow"><span>' + c.name + '</span><span class="sobar"><i class="' + (d < 0 ? 'neg' : '') + '" style="width:' + w.toFixed(1) + '%"></i></span><b class="num ' + (d < 0 ? 'down' : 'up') + '">' + (d >= 0 ? '+' : '') + (d * 100).toFixed(1) + '%</b></div>';
  }).join('') + '</div><p class="hint">茶餐廳同酒樓靠街坊，北上影響最大；酒店同旅遊區西餐靠旅客；飯堂幾乎唔受影響。敏感度係估算。</p></div>' +
    '<div class="card"><h2>同一套做法，五個社會背景</h2><p class="sub">AI 同人手設定跟左邊。</p><div class="tw"><table><tr><th>社會背景</th><th>年尾現金</th><th>12 個月利潤</th><th>壞帳</th><th>年尾客數</th></tr>' + OUT.socs.map(x => { const r = x.r.sum; return '<tr class="' + (x.k === U.soc ? 'me' : '') + '"><td>' + SOC[x.k].name + '</td><td>' + (r.dead ? '<span class="chip bad">第 ' + r.dead + ' 週結業</span>' : fmtK(r.cash)) + '</td><td>' + fmtK(r.net) + '</td><td>' + fmtK(r.bad) + '</td><td>' + r.cust.toFixed(0) + '</td></tr>'; }).join('') + '</table></div></div></div>';
  const news = m.s.log.filter(l => l.soc);
  if (news.length) o += '<div class="card"><h2>模擬新聞（遊戲入面會喺嗰週出現）</h2><ul class="src">' + news.map(n => '<li>第 ' + n.w + ' 週：' + esc(n.t.replace('社會：', '')) + '</li>').join('') + '</ul></div>';
  o += '<div class="card"><h2>現實參考（2026）</h2><ul class="src">' +
    '<li>2026 年上半年約 4,571.5 萬人次港人經陸路北上，平均每日約 25.3 萬，係同期內地訪港旅客嘅兩倍：統計處數字，HK01 整理。</li>' +
    '<li>2025 年本地居民境內消費（扣通脹）比 2018 年微跌 1%，境外消費增加 10%：立法會資料，2026 年 8 月報道。</li>' +
    '<li>2026 年第二季食肆收益按年升 0.4%，扣除價格變動跌 0.4%；快餐店連續三季量價齊跌：統計處。</li>' +
    '<li>2026 年第三季食肆收益按年升 3.1%，9 月升 6.9%；食肆購貨額升 5.4%：統計處，2026 年 11 月。</li>' +
    '<li>2026 年上半年訪港旅客約 2,671 萬人次，按年升 13%，內地客升 16%：旅發局。</li>' +
    '<li>中式餐館收益比疫情前 2018 年少超過兩成：HK01 分析統計處數字。</li></ul></div>';
  return o;
}

function modelsHTML() {
  let o = '<div class="card"><h2>四種商業模式</h2><p class="sub">同一個開局、同一班人（自取模式冇咗司機同車），AI 設定跟左邊。全部係示範估算，用嚟比較方向，唔係預測。</p><div class="mcards">';
  OUT.models.forEach(x => {
    const r = x.r, M_ = MODELS[x.k];
    o += '<button class="mcard' + (U.model === x.k ? ' on' : '') + '" data-set="model" data-v="' + x.k + '"><b>' + M_.name + (U.model === x.k ? ' <span class="chip">而家</span>' : '') + '</b><span class="hint">' + M_.desc + '</span>' +
      '<span class="mv">' + (r.dead ? '<span class="chip bad">第 ' + r.dead + ' 週結業</span>' : '年尾現金 <b>' + fmtK(r.cash) + '</b>') + '</span><span class="hint">12 個月利潤 ' + fmtK(r.net) + ' · 每週 ' + r.orders.toFixed(0) + ' 張單 · 年尾 ' + r.cust.toFixed(0) + ' 間客 · 收數 ' + r.dso.toFixed(0) + ' 日</span></button>';
  });
  o += '</div><ul class="src">' +
    '<li>自取現金交收：冇數期就冇壞帳，但客量約剩四成半，價錢要平三個百分點（估）。</li>' +
    '<li>上採購平台：收單工時約剩三成半；平台抽佣 4%、價錢平一個百分點、平台每週找數（全部估，各平台條款唔同）。</li>' +
    '<li>加工增值：三成貨多 12 個百分點毛利；倉務工時多兩成半；開頭要 $6 萬牌照同裝修（估）。切肉醃料要領食物製造廠牌照。</li></ul></div>';
  return o;
}

function srcHTML() {
  return '<div class="card"><h2>數據來源</h2><ul class="src">' +
    '<li>全港食肆約 17,580 間（2025 年）：立法會餐飲處所研究，HK01 報道，2026 年。</li>' +
    '<li>2025 年食肆總收益約 $1,096 億、購貨約 $350 億：政府統計處，2026 年 2 月公布。</li>' +
    '<li>2026 年到 8 月最少 28 間酒樓結業：星島日報，2026 年 8 月。</li>' +
    '<li>食品雜貨分銷商毛利 21.7% 至 23.5%、應收周轉 44 至 50 日、逾 1,100 個客、外判送貨：GEM 上市公司招股書，2015 至 2016 年數字（舊，只作參考）。</li>' +
    '<li>進出口貿易及批發業就業收入中位數 $25,000：政府統計處，2026 年第 3 季。</li>' +
    '<li>法定最低工資每小時 $' + MIN_WAGE + '：勞工處，2026 年 5 月 1 日起。</li>' +
    '<li>強積金僱主供款 5%，入息下限 $7,100，每月上限 $1,500：積金局。</li>' +
    '<li>食物分銷商登記 3 年 $195；冇登記最高罰款 $50,000 及監禁 6 個月：食物安全中心。倉庫冷藏貯存食品要領凍房牌照：食環署。</li>' +
    '<li>違例泊車定額罰款 $' + TICKET + '：2026 年 1 月 1 日起。</li>' +
    '<li>柴油由每公升 $25.75 升到 $31.45：消委會數據，星島報道，2026 年 4 月。遊戲用 $' + DIESEL + '。</li>' +
    '<li>利得稅兩級制：法團首 $200 萬 8.25%、其後 16.5%；非法團 7.5%、15%：稅務局。</li>' +
    '<li>遣散費計算：《僱傭條例》。</li>' +
    '<li>AI 收單工具做法：Choco OrderAgent（廠商聲稱減少約五成人手輸入、24 小時收單），未有香港服務，只作參考。</li></ul></div>' +
    '<div class="card"><h2>示範估算，未有可靠來源</h2><ul class="src">' +
    '<li>每類餐廳每週向一間批發行買幾多、落單次數、每張單行數、落單渠道比例、執笠率。</li>' +
    '<li>每張單人手處理分鐘數（文字 3、語音 5、手寫相 5、電話 6、傳真 4）、執貨每行 0.9 分鐘、每站揸車同落貨各 8 分鐘。</li>' +
    '<li>錯單 1.5%、執錯 1%、缺貨 6%、遲到 7%、冰鮮蔬果損耗 6%、每次錯單成本 $' + ERR_COST + '。</li>' +
    '<li>工廈租金、凍房電費、車價、牌費保險、油耗、告票機率。</li>' +
    '<li>各職位月薪（文員 $16,000、營業 $19,000、採購 $21,000、會計 $20,000、倉務 $17,000、司機 $22,000、跟車 $15,500）。</li>' +
    '<li>所有 AI 建置費、月費、部署週數、慳到嘅工時比例、出錯率、對客人嘅效果。</li>' +
    '<li>體驗分公式、客人流失同新客嘅關係。</li></ul></div>' +
    '<div class="card"><h2>模型點計</h2><ul class="src">' +
    '<li>每週一步：落單 → 收到單 → 送到 → 準時 → 準時又齊貨，每步唔會多過上一步。</li>' +
    '<li>每個崗位對應一個職位；寫字樓四個崗位可以互相頂（慢一成半）；再唔夠老闆頂；司機要有車先揸得。</li>' +
    '<li>利潤同現金分開計：賣出入應收帳，到期之後每週收返一部分；入貨按供應商數期找；存貨跟用量。</li>' +
    '<li>餐廳執笠：佢欠嘅數只收返一成半。凍房壞機：隨機，有溫度警報損失少好多。</li>' +
    '<li>AI 上線頭四週效率由一半升到足額；頭兩週員工學新流程反而慢；資料差效果打折；客人未同意 AI 處理，一半單要人手。</li>' +
    '<li>老闆底薪每月 $' + OWNER_PAY.toLocaleString('en-US') + ' 已計入開支。隔籬行用同一口徑，員工人工同強積金照計。</li>' +
    '<li>現金跌穿透支額再多 $30,000 當結業。年尾扣核數費同利得稅。</li>' +
    '<li>沙盒唔接駁任何外部 AI 服務，全部係模擬。店名、人名全部虛構。</li></ul></div>';
}

function sbRender() {
  compute();
  const s = OUT.main.sum, lv_ = DEPTS.reduce((a, d) => a + OUT.main.s.ai[d.id].lvl, 0), dead = OUT.mc.filter(d => d.dead).length;
  const hot = DEPTS.filter(d => avgLast(OUT.main.s.hist, r => r.f[d.id], 4) < 0.98).length;
  const tabs = [['overview', '總覽', s.dead ? '結業' : fmtK(s.cash)], ['roles', 'AI 崗位', lv_ ? '共 ' + lv_ + ' 級' : '未用'], ['staff', '人手同工時', hot ? hot + ' 個做唔切' : '夠人'], ['cash', '現金同收數', s.dso.toFixed(0) + ' 日'], ['risk', '比較同風險', dead ? dead + ' 次結業' : '穩'], ['soc', '社會背景', SOC[U.soc].name], ['models', '商業模式', MODELS[U.model].name], ['src', '數據同假設', '']];
  const body = { roles: rolesHTML, staff: staffHTML, cash: cashHTML, risk: riskHTML, soc: socHTML, models: modelsHTML, src: srcHTML }[U.tab] || overviewHTML;
  document.getElementById('app').innerHTML =
    '<header class="top"><button class="pill sbback" data-act="toTitle">返主選單</button><h1>AI 重構食材批發 · 沙盒模擬器</h1><span class="ver">v' + VERSION + ' · 香港 · 模擬數字 · hoslab</span><p>一間香港餐飲食材批發行，邊啲工作可以交畀 AI、要幾錢、邊度一定要人做，一年後現金差幾多。唔使玩遊戲，直接試數。</p></header>' +
    '<div class="wrap"><aside class="side">' + sideHTML() + '</aside><main class="main"><nav class="tabs">' + tabs.map(t => '<button class="pill" data-tab="' + t[0] + '" aria-pressed="' + (U.tab === t[0]) + '">' + t[1] + (t[2] ? '<small>' + t[2] + '</small>' : '') + '</button>').join('') + '</nav>' + body() + '</main></div>';
}

/* ---------- 事件：統一一個 handler，用 data-* 分派 ---------- */
document.addEventListener('click', e => {
  if (MODE !== 'sandbox') return; const b = e.target.closest('button'); if (!b || b.disabled || !document.getElementById('app').contains(b) || b.dataset.act) return;
  const d = b.dataset;
  if (d.tab) U.tab = d.tab;
  else if (d.role) U.role = d.role;
  else if (d.all !== undefined) DEPTS.forEach(x => U.ai[x.id] = +d.all);
  else if (d.smart) { DEPTS.forEach(x => U.ai[x.id] = 0); Object.assign(U.ai, SMART[U.sc].ai); U.staffing = SMART[U.sc].staffing; }
  else if (d.reseed) U.seed = U.seed % 97 + 1;
  else if (d.set) {
    const v = d.v;
    if (d.set.indexOf('ai.') === 0) U.ai[d.set.slice(3)] = +v;
    else if (d.set === 'sc') {
      U.sc = v; DEPTS.forEach(x => U.ai[x.id] = 0);
      if (v === 'allai') { Object.assign(U.ai, SCEN.allai.preAI); U.staffing = 'keep'; } else { Object.assign(U.ai, SMART[v].ai); U.staffing = SMART[v].staffing; }
    }
    else if (d.set === 'review') U.review = v === 'true';
    else U[d.set] = v;
  } else return;
  const side = document.querySelector('.side'), st = side ? side.scrollTop : 0, y = window.scrollY;
  sbRender();
  const side2 = document.querySelector('.side'); if (side2) side2.scrollTop = st; window.scrollTo(0, y);
});
document.addEventListener('change', e => {
  if (MODE !== 'sandbox' || e.target.id !== 'pm') return;
  U.pm = +e.target.value / 100;
  const side = document.querySelector('.side'), st = side ? side.scrollTop : 0;
  sbRender(); const side2 = document.querySelector('.side'); if (side2) side2.scrollTop = st;
});
/* 圖表提示 */
document.addEventListener('mousemove', e => {
  const tip = document.getElementById('tip'); if (!tip) return;
  const t = e.target.closest && e.target.closest('[data-tip]');
  if (!t) { tip.style.display = 'none'; return; }
  tip.textContent = t.getAttribute('data-tip'); tip.style.display = 'block';
  const x = Math.min(window.innerWidth - tip.offsetWidth - 8, e.clientX + 12), y = Math.min(window.innerHeight - tip.offsetHeight - 8, e.clientY + 12);
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
});

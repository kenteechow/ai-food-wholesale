/* v0.31.0：AI 模型用邊種（商用大模型／平價模型 API／自建開源模型）、建置費調低、對手減價改合理、隧道費顯示
   用戶：「ai 月費和建制費沒那麽貴吧，簡單的工作交給deepseek 等就好，還有開源的可以建制（付個初始費用和電費就好）。此外，外面的供應商降價，憑什麽。有通貨膨脹的」
   數值喺 p_depts.js（`AI_SRC`、`LLM_SHARE`、建置費 ×0.6），引擎 `aiFeeOf`、`aiFee`、`errE`、`needX.ord` */
function aiSrcFee(k) { const s = G.s, k0 = s.aiSrc, o = (s.hist[s.hist.length - 1] || {}).orders || 0; s.aiSrc = k; const f = aiFee(s, o); s.aiSrc = k0; return f; }
function aiSrcHTML() { const s = G.s, cur = s.aiSrc || 'pro', on = aiOnN(s);
  const D = { pro: { pro: ['最準：手寫單、相片、廣東話語音、夾雜英文貨名都讀得最好', '有供應商保養同更新'], con: ['模型按用量收費，單多就貴', '資料要傳去海外伺服器（要客同意，《私隱條例》）'] },
    cheap: { pro: ['模型部分大約一成價錢（估）', '中文文字、簡單對單、擬訊息夠用'], con: ['手寫相片同廣東話語音差少少：收單錯單多約一成（估）', '資料傳去供應商伺服器（例如 DeepSeek 伺服器喺內地），酒店、機構客可能唔接受，要睇合約'] },
    local: { pro: ['冇用量費；連埋自己裝 n8n、Odoo 社群版，軟件訂閱少約四分一（估）', '資料唔出公司，私隱最穩陣'], con: ['一次過買機約 ' + fmt$(AI_SRC.local.hw) + '（一部有大顯示卡嘅電腦，估），每月電費約 ' + fmt$(AI_SRC.local.elec), '要人睇住：每星期約 ' + AI_SRC.local.maint + ' 個鐘（計入文員）；壞機要自己搞', '開源模型細啲：讀手寫同語音最弱，收單錯單多約兩成半（估）'] } };
  return '<div class="stcard aisrc"><b>AI 模型用邊種</b><p class="hint">月費入面有兩部分：模型用量（讀單、擬訊息、分析）同軟件訂閱（WhatsApp 平台、CRM、庫存、路線軟件）。換模型只改到模型嗰部分；收單錯單會跟模型準唔準變。' + (on ? '' : '而家未有 L2 或以上嘅 AI 崗位，揀咗之後部署先生效。') + '</p><div class="evopts">' +
    ['pro', 'cheap', 'local'].map(k => { const A = AI_SRC[k], d = D[k], f = aiSrcFee(k);
      return '<button class="evopt' + (cur === k ? ' now' : '') + '" data-act="aiSrc" data-v="' + k + '"><b>' + A.n + (cur === k ? '（而家）' : '') + '</b><small>' + A.eg + '</small><span class="num">AI 月費約 ' + fmt$(Math.round(f)) + (k === 'local' && !s.aiHW ? ' ＋ 買機 ' + fmt$(A.hw) : '') + '</span><ul class="pc2">' + d.pro.map(x => '<li class="pro">＋ ' + x + '</li>').join('') + d.con.map(x => '<li class="con">－ ' + x + '</li>').join('') + '</ul></button>'; }).join('') + '</div></div>'; }
const _aiBody31 = PBODY.ai; PBODY.ai = sub => { const h = _aiBody31(sub); return !sub || sub === 'ov' ? aiSrcHTML() + h : h; };
ACT.aiSrc = v => { const s = G.s; if (!AI_SRC[v] || (s.aiSrc || 'pro') === v) return;
  if (v === 'local' && !s.aiHW) { oneOff(s, -AI_SRC.local.hw, '自建 AI 模型電腦（一次過，估）'); s.aiHW = 1; }
  s.aiSrc = v; glog('AI 模型改用' + AI_SRC[v].n + '（' + AI_SRC[v].eg + '）：月費約 ' + fmt$(Math.round(aiSrcFee(v))) + '，下星期一起計', 'ai', { toast: 1 }); renderPanel(); };

/* 對手減價：一成太誇張（批發毛利得一成幾，減一成即係蝕本），改做新客優惠：指定幾類貨平 3–5%，有原因、有期限（估） */
{ const ev = EVN.rival, mk = ev.make; ev.make = function () { const m = mk.apply(this, arguments); if (!m || m.t !== '連鎖批發商減價') return m;
  const r = grng(G.day * 31)(), why = [['凍肉同米油', '佢有自己嘅直接入口貨櫃，量大入貨平，加上總公司貼錢搶市場'], ['凍肉', '佢今季簽咗大批巴西凍雞翼同凍豬，攤落每箱平啲，想快啲出貨騰倉'], ['乾貨同醬料', '佢同大品牌簽咗年度合約有回贈，用回贈做新客優惠']][Math.floor(r * 3)];
  m.t = '連鎖批發商新客優惠'; m.b = '鴻昌連鎖食材喺你嗰區搞新客優惠：' + why[0] + '頭三個月平 3 至 5%（' + why[1] + '）。通脹之下佢唔會長期咁平，但有熟客問你跟唔跟。';
  m.ai = '定價崗位（增加收入）可以按每間客嘅歷史同毛利，建議邊啲客、邊幾類貨值得跟價，唔使全部減。';
  if (m.o && m.o[0]) { m.o[0].l = '嗰幾類貨跟減兩個百分點'; m.o[0].pro = '大部分客留低，三個月後還原'; m.o[0].con = '毛利跌'; const f0 = m.o[0].f; m.o[0].f = () => { G.s.pmBack = { v: G.s.pm, w: G.s.week + 13 }; G.s.pm *= 0.99; tmpAdd('churn', 0.96, 13); return '嗰幾類貨跟減兩個百分點（成間公司平均約一個百分點），三個月後還原。'; }; }
  if (m.o && m.o[1]) m.o[1].l = '唔減，講服務、準時同數期';
  return m; }; }

/* ---------- v0.31.1：兼職 AI 顧問（見引擎 `ADV`）：維護卡寫佢慳咗幾多 ---------- */
function advSaveHTML() { const s = G.s, o = (s.hist[s.hist.length - 1] || {}).orders || 0, m0 = s.aiMaint; s.aiMaint = 'pro'; const f0 = aiFee(s, o); s.aiMaint = m0; const f1 = aiFee(s, o), fee = aimFee(s);
  return '<small>AI 月費由 ' + fmt$(Math.round(f0)) + ' 壓到 ' + fmt$(Math.round(f1)) + '（慳 ' + fmt$(Math.round(f0 - f1)) + '），顧問費 ' + fmt$(fee) + '；' + (f0 - f1 >= fee ? '單計月費已經抵' : '單計月費未抵，要計埋磨合快、部署快同建置費平') + '（估）</small>'; }

/* ---------- v0.31.1：財務 › 預測同建議：未來 26 週現金同收入、近 8 週收支趨勢、務實建議 ----------
   用戶：「加個ui ，加入對未來收入和現金流的預測，評估當下支出和收入趨勢，和務實建議」
   做法：用而家嘅狀態（設定、人手、AI、存貨、應收應付）跑 26 週引擎，五個隨機情況（單量上下 8%），攞中間同最好最差；
   唔包括之後你再做嘅決定同隨機事件（颱風、壞車、執笠潮）。 */
const FC_W = 26, FC_N = 5;
function fcRun() { const base = JSON.stringify(Object.assign({}, G.s, { hist: G.s.hist.slice(-8), log: [] })), runs = [];
  for (let k = 0; k < FC_N; k++) { const s = JSON.parse(base), r1 = RNG(7100 + k * 31), r2 = RNG(9100 + k * 17), row = [];
    for (let w = 0; w < FC_W; w++) { shopStep(s, { d: 0.92 + 0.16 * r1(), r: r2 }); const h = s.hist[s.hist.length - 1]; row.push({ cash: s.cash, rev: h.rev, profit: h.profit, cf: h.cf + (h.oneoff || 0), ar: h.ar, inv: h.inv, dead: !!h.dead, w: s.week }); }
    runs.push(row); }
  const q = (w, f, p) => { const v = runs.map(r => f(r[w])).sort((a, b) => a - b); return v[Math.min(v.length - 1, Math.max(0, Math.round(p * (v.length - 1))))]; };
  const out = []; for (let w = 0; w < FC_W; w++) out.push({ lo: q(w, r => r.cash, 0), mid: q(w, r => r.cash, 0.5), hi: q(w, r => r.cash, 1), rev: q(w, r => r.rev, 0.5), profit: q(w, r => r.profit, 0.5), cf: q(w, r => r.cf, 0.5), week: runs[0][w].w });
  G.fc = { w: G.s.week, day: G.day, out, dead: runs.filter(r => r.some(x => x.dead)).length }; }
function fcChart() { const H = G.s.hist.slice(-12), F = G.fc.out, od = -(G.s.od || 0), n0 = H.length, n = n0 + F.length, W = 640, Hh = 230, L = 58, R = 16, T = 12, B = 26;
  const all = H.map(h => h.cash).concat(F.map(f => f.lo), F.map(f => f.hi), [0, od * 0.6]); let lo = Math.min(...all), hi = Math.max(...all); const st = niceStep(hi - lo || 1, 4); lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st;
  const x = i => L + (W - L - R) * i / Math.max(1, n - 1), y = v => T + (Hh - T - B) * (1 - (v - lo) / (hi - lo)); let g = '';
  for (let v = lo; v <= hi + 1; v += st) g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--' + (Math.abs(v) < 1e-6 ? 'axis' : 'line') + ')"/><text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + fmtK(v) + '</text>';
  if (od < 0 && od >= lo) g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(od) + '" y2="' + y(od) + '" stroke="var(--neg)" stroke-dasharray="4 4"/><text x="' + (L + 4) + '" y="' + (y(od) - 5) + '" fill="var(--neg)">透支用晒（' + fmtK(od) + '）</text>';
  const band = F.map((f, i) => x(n0 + i).toFixed(1) + ',' + y(f.hi).toFixed(1)).join(' ') + ' ' + F.map((f, i) => x(n0 + i).toFixed(1) + ',' + y(f.lo).toFixed(1)).reverse().join(' ');
  g += '<polygon points="' + band + '" fill="var(--s1)" opacity="0.15"><title>五個情況最好同最差（單量上下 8%）</title></polygon>';
  g += '<path d="' + H.map((h, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(h.cash).toFixed(1)).join('') + '" fill="none" stroke="var(--s1)" stroke-width="2.2"/>';
  g += '<path d="M' + x(n0 - 1).toFixed(1) + ' ' + y(H[n0 - 1].cash).toFixed(1) + F.map((f, i) => 'L' + x(n0 + i).toFixed(1) + ' ' + y(f.mid).toFixed(1)).join('') + '" fill="none" stroke="var(--s1)" stroke-width="2.2" stroke-dasharray="6 4"/>';
  g += '<line x1="' + x(n0 - 1) + '" x2="' + x(n0 - 1) + '" y1="' + T + '" y2="' + (Hh - B) + '" stroke="var(--axis)" stroke-dasharray="2 3"/><text x="' + (x(n0 - 1) + 4) + '" y="' + (T + 10) + '">而家</text>';
  [0, Math.round(F.length / 2) - 1, F.length - 1].forEach(i => { g += '<text x="' + x(n0 + i) + '" y="' + (Hh - 6) + '" text-anchor="middle">第 ' + F[i].week + ' 週</text>'; });
  g += '<text x="' + x(0) + '" y="' + (Hh - 6) + '">第 ' + H[0].w + ' 週</text>';
  return '<svg class="fcchart" viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="現金：過去 12 週同未來 26 週預測">' + g + '</svg><p class="hint">實線：過去 12 週現金。虛線：預測中間值。陰影：五個情況最好同最差（單量上下 8%）。</p>'; }
const FC_COST = [['wage', '人工同強積金', ['wage', 'mpf', 'owner', 'hol', 'staffx']], ['ot', '超時補水', ['ot']], ['veh', '車（油、保養、隧道、告票）', ['veh', 'vsvc', 'vrep', 'fuel', 'tick', 'toll', 'vx']], ['ai', 'AI 同軟件', ['ai', 'aim', 'erp']], ['rent', '租、水電、保險', ['rent', 'util', 'ins', 'cold', 'park']], ['out', '外判同租車', ['out']]];
function fcTrend() { const H = G.s.hist; if (H.length < 8) return null; const A = H.slice(-4), Bv = H.slice(-8, -4), av = (L, f) => L.reduce((a, h) => a + f(h), 0) / L.length, ch = (f) => { const a = av(A, f), b = av(Bv, f); return { a, b, p: b ? (a - b) / Math.abs(b) : 0 }; };
  const sumC = (h, ks) => ks.reduce((a, k) => a + ((h.cost || {})[k] || 0), 0);
  const rows = [['營業額', ch(h => h.rev), 1], ['入貨成本', ch(h => h.cogs), -1], ['毛利率', ch(h => h.rev ? (h.rev - h.cogs) / h.rev : 0), 1, 1]]
    .concat(FC_COST.map(c => [c[1], ch(h => sumC(h, c[2])), -1]), [['利潤', ch(h => h.profit), 1], ['現金變動', ch(h => h.cf + (h.oneoff || 0)), 1], ['應收帳', ch(h => h.ar), -1], ['存貨', ch(h => h.inv), -1], ['客數', ch(h => h.cust), 1]]);
  return rows; }
function fcAdvice() { const s = G.s, F = G.fc.out, H = s.hist, h = H[H.length - 1], out = [], add = (lv, t, why, todo, go) => out.push({ lv, t, why, todo, go });
  const minC = Math.min(...F.map(f => f.mid)), minLo = Math.min(...F.map(f => f.lo)), wkMin = F.find(f => f.mid === minC).week, od = s.od || 0;
  if (minLo < -od) add(0, '現金：最差情況會用晒透支', '最差嗰個情況喺第 ' + F.find(f => f.lo === minLo).week + ' 週跌到 ' + fmtK(minLo) + '，透支上限 ' + fmtK(-od) + '。', '而家就收數（追逾期客、縮紅燈客數期）、減唔易壞貨存貨日數；未有把握唔好買車或者一次過部署幾個 L3。', ['money', 'ar', '睇應收帳']);
  else if (minC < 0) add(1, '現金：會開始用透支', '預測第 ' + wkMin + ' 週左右現金最低 ' + fmtK(minC) + '（要用透支，有利息）。', '提早幾週準備：收緊數期、新年前唔好入多過需要嘅貨、大筆開支押後。', ['money', 'cash', '睇現金流']);
  const T = fcTrend(); if (T) { const rv = T[0][1], gm = T[2][1];
    if (rv.p < -0.03) add(1, '營業額跌緊', '近 4 週平均每週 ' + fmtK(rv.a) + '，比之前 4 週少 ' + Math.round(-rv.p * 100) + '%。', '睇客戶 › 分級策略跟高風險客；睇體驗面板邊度扣分（遲到、缺貨、錯單）。', ['cust', 'seg', '睇分級策略']);
    if (gm.p < -0.02) add(1, '毛利率跌緊', '由 ' + (gm.b * 100).toFixed(1) + '% 跌到 ' + (gm.a * 100).toFixed(1) + '%：入貨加價冇轉嫁，或者損耗、錯單多咗。', '睇入貨渠道同存貨日數；加價時揀分段（慢送有折）或者只加入貨加咗嘅類別。', ['stock', '', '睇存貨']);
    const up = T.slice(3, 3 + FC_COST.length).filter(r => r[1].b > 500 && r[1].p > Math.max(0.08, rv.p + 0.05)).sort((a, b) => (b[1].a - b[1].b) - (a[1].a - a[1].b))[0];
    if (up) { const tip = { '人工同強積金': ['人工升得快過生意：睇邊個做唔切同閒住，閒嘅可以改職責或者減鐘。', ['staff', 'hours', '睇邊個做唔切']], '超時補水': ['補水升：睇司機工時同夜更執貨，人手唔夠先請人，夠就提早排班。', ['space', 'drv', '睇司機工時']], '車（油、保養、隧道、告票）': ['車費升：睇路線 AI、遠區外判、跟車派去難泊車區。', ['space', 'fleet', '睇車隊']], 'AI 同軟件': ['AI 月費升：試平價模型或者請兼職 AI 顧問壓月費。', ['ai', 'ov', '睇 AI 總覽']], '租、水電、保險': ['固定開支升：睇存貨保險同凍房用電。', ['space', 'ov', '睇空間']], '外判同租車': ['外判同日租車升：睇時段運力，日租貴過買車就考慮買。', ['space', 'slot', '睇時段運力']] }[up[0]];
      add(2, up[0] + '升得快過生意', '近 4 週每週 ' + fmtK(up[1].a) + '，比之前多 ' + Math.round(up[1].p * 100) + '%（營業額 ' + (rv.p >= 0 ? '+' : '') + Math.round(rv.p * 100) + '%）。', tip[0], tip[1]); } }
  if (h.dso > 50) add(2, '收數慢：平均 ' + Math.round(h.dso) + ' 日先收到錢', '應收帳 ' + fmtK(h.ar) + '；每快 10 日收數，大約放返 ' + fmtK(h.rev / 7 * 10) + ' 現金（估）。', '收數 AI L2 每週標逾期；紅燈客改現金或者 7 日數期。', ['money', 'ar', '睇應收帳']);
  const be = typeof beOf === 'function' && H.length ? beOf(H.slice(-4)) : null; if (be && be.be && isFinite(be.be) && be.rev < be.be) add(1, '未保本：每月要多 ' + fmtK(be.be - be.rev) + ' 生意', '而家每月約 ' + fmtK(be.rev) + '，保本要 ' + fmtK(be.be) + '。', '兩條路：多做生意（新客、加大客單量）或者減固定成本（人手、車、租）；淨係減價唔幫到。', ['money', 'week', '睇保本']);
  hintItems().filter(x => /存貨/.test(x.t)).slice(0, 1).forEach(x => add(2, x.t, x.now, x.fut, x.go));
  const p26 = F.reduce((a, f) => a + f.profit, 0); if (!out.length) add(3, '照而家咁做大致穩定', '未來 26 週預計利潤合共 ' + fmtK(p26) + '、現金由 ' + fmtK(s.cash) + ' 到 ' + fmtK(F[F.length - 1].mid) + '。', '可以考慮下一個最抵嘅 AI 崗位（AI › 顧問）或者開發新客。', ['ai', 'adv', '睇 AI 顧問']);
  return out.sort((a, b) => a.lv - b.lv).slice(0, 5); }
function fcHTML() { if (!G.s.hist.length) return '<p class="empty">玩完第一個星期先有數。</p>';
  if (!G.fc || G.fc.w !== G.s.week) return '<p class="sub">用你而家嘅設定、人手、AI、存貨同應收應付，模擬未來 26 週（五個情況，單量上下 8%）。唔包括你之後再做嘅決定同隨機事件（颱風、壞車、執笠潮），所以係「照而家咁落去」嘅樣。</p><button class="pill pri" data-act="fcGo">開始預測（大約一秒）</button>';
  const F = G.fc.out, T = fcTrend(), A = fcAdvice(), last = F[F.length - 1], p13 = F.slice(0, 13).reduce((a, f) => a + f.profit, 0), r13 = F.slice(0, 13).reduce((a, f) => a + f.rev, 0), minC = Math.min(...F.map(f => f.mid)), lvc = ['red', 'amb', 'info', 'ok'];
  const pct = r => (r.p >= 0 ? '+' : '') + (r.p * 100).toFixed(1) + '%';
  return '<p class="sub">第 ' + G.fc.w + ' 週計。照而家咁落去（唔計之後嘅決定同隨機事件），估。<button class="mini ghost" data-act="fcGo">重新計</button></p>' +
    '<div class="kcs"><div class="kc"><span>未來 13 週營業額</span><b>' + fmtK(r13) + '</b><i>每月約 ' + fmtK(r13 / 3) + '</i></div><div class="kc"><span>未來 13 週利潤</span><b class="' + (p13 < 0 ? 'down' : 'up') + '">' + fmtK(p13) + '</b><i>每月約 ' + fmtK(p13 / 3) + '</i></div><div class="kc"><span>26 週後現金</span><b>' + fmtK(last.mid) + '</b><i>最差 ' + fmtK(last.lo) + '、最好 ' + fmtK(last.hi) + '</i></div><div class="kc"><span>最低現金</span><b class="' + (minC < 0 ? 'down' : '') + '">' + fmtK(minC) + '</b><i>' + (G.fc.dead ? G.fc.dead + '／' + FC_N + ' 個情況結業' : '透支上限 ' + fmtK(G.s.od || 0)) + '</i></div></div>' +
    fcChart() +
    '<h4>務實建議</h4>' + (A.map(x => '<div class="hint1 ' + lvc[x.lv] + '"><b>' + x.t + '</b><p><small>點解</small>' + x.why + '</p><p><small>做乜</small>' + x.todo + '</p>' + (x.go ? '<button class="mini" data-act="hintGo" data-v="' + x.go[0] + '" data-k="' + x.go[1] + '">' + x.go[2] + '</button>' : '') + '</div>').join('')) +
    (T ? '<h4>近 4 週對之前 4 週（每週平均）</h4><div class="fctr">' + T.map(r => { const good = r[3] ? r[1].p >= 0 : (r[1].p >= 0) === (r[2] > 0); return '<div><span>' + r[0] + '</span><b>' + (r[3] ? (r[1].a * 100).toFixed(1) + '%' : r[0] === '客數' ? Math.round(r[1].a) : fmtK(r[1].a)) + '</b><i class="' + (Math.abs(r[1].p) < 0.02 ? '' : good ? 'up' : 'down') + '">' + pct(r[1]) + '</i></div>'; }).join('') + '</div>' : '<p class="hint">玩夠 8 個星期先有收支趨勢。</p>'); }
const _moneySubs31 = PDEF.money.subs; PDEF.money.subs = () => _moneySubs31().concat([['fcst', '預測同建議', G.fc && G.fc.w === G.s.week ? '' : '新']]);
const _moneyBody31 = PBODY.money; PBODY.money = sub => sub === 'fcst' ? fcHTML() : _moneyBody31(sub);
ACT.fcGo = () => { fcRun(); renderPanel(); };

/* ---------- v0.31.2：增長曲線同增長係數（財務 › 預測同建議）
   用戶：「加入增長曲綫…收入支出，運力，客戶口碑，賬期等等因素組成的一個增長係數，基本上貼著那個區間就會變成正現金流和良好經營」
   每個因素計一個「每週最多可以健康增長幾多」，最細嗰個就係上限（增長係數）；下限係保本要嘅增長（或者跟通脹）。全部估：
   - 收入支出＋賬期（現金）：每多 $1 每週生意要先墊 營運資金日數（收數日數＋存貨日數－找數日數）÷ 7 嘅現金；用每週利潤加現金緩衝（保留 4 週開支之外，分 26 週用）去墊。
   - 運力：寫字樓、倉務、司機工時同車隊用量，最緊嗰樣仲有幾多位；當 13 週內填滿，再多就要請人或者買車。
   - 口碑（服務質素）：體驗分 75 以上兼遲到 8% 以下唔限；65–75 每週最多 0.5%；再差就要先改善服務。
   - 市場：近 4 週新客減走咗嘅客（佔客數），加營業或者拓客 AI 可以再多 0.4%。 */
const GR_SAFE_W = 4, GR_SPREAD = 26, GR_FILL = 13, GR_INFL = 0.0004, GR_LO_MAX = 0.01;
function grCalc() { const s = G.s, H = s.hist; if (H.length < 8) return null; const L4 = H.slice(-4), P4 = H.slice(-8, -4), av = (L, f) => L.reduce((a, h) => a + f(h), 0) / L.length, h = H[H.length - 1];
  const rev = av(L4, x => x.rev), prof = av(L4, x => x.profit), cogs = av(L4, x => x.cogs), purch = av(L4, x => x.purch || x.cogs), opex = av(L4, x => x.opex || 0);
  const dso = h.dso || 0, dio = av(L4, x => x.inv) / Math.max(1, cogs / 7), dpo = av(L4, x => x.ap) / Math.max(1, purch / 7), wcd = Math.max(5, dso + dio - dpo);
  const buf = Math.max(0, s.cash - GR_SAFE_W * opex), gCash = clamp((prof + buf / GR_SPREAD) / Math.max(1, rev * wcd / 7), -0.03, 0.03);
  const sum = (o, ks) => ks.reduce((a, k) => a + ((o || {})[k] || 0), 0), OFF = ['ord', 'cs', 'buy', 'ar'];
  const hd = [['寫字樓', sum(h.cap, OFF) / Math.max(1, sum(h.need, OFF)) - 1], ['倉務', (h.cap.wh || 0) / Math.max(1, h.need.wh) - 1], ['司機', (h.cap.drv || 0) / Math.max(1, h.need.drv) - 1], ['車隊', 0.9 / Math.max(0.2, h.utilDrv || 0.9) - 1]].sort((a, b) => a[1] - b[1]);
  const head = hd[0][1], gCap = clamp(head > 0 ? Math.pow(1 + head, 1 / GR_FILL) - 1 : 0, 0, 0.03);   /* 已經超咗（靠超時、老闆或者同事頂）：唔再加得，但唔使縮 */
  const exp = av(L4, x => x.exp), late = av(L4, x => x.lateRate), gQ = exp >= 75 ? 0.03 : exp >= 65 ? 0.005 : 0, gLate = late <= 0.05 ? 0.03 : late <= 0.10 ? 0.005 : late <= 0.15 ? 0.002 : 0;   /* v0.31.2：用戶「遲到率也可加入」，遲到率獨立一個因素 */
  const net = av(L4, x => ((x.newC || 0) - (x.lostC || 0) - (x.closedC || 0)) / Math.max(1, x.cust)), gMkt = clamp(net + 0.004, -0.03, 0.03);
  const L = [{ k: 'cash', n: '收入支出＋賬期（現金）', g: gCash, d: '每週利潤 ' + fmtK(prof) + '；營運資金 ' + Math.round(wcd) + ' 日（收數 ' + Math.round(dso) + '＋存貨 ' + Math.round(dio) + '－找數 ' + Math.round(dpo) + '）；現金緩衝 ' + fmtK(buf), todo: '收數快啲、存貨日數減啲、同供應商傾長啲數期，或者提高毛利', go: ['money', 'ar', '睇應收帳'] },
    { k: 'cap', n: '運力（人手同車）', g: gCap, d: hd.map(x => x[0] + (x[1] >= 0 ? ' 有 ' + Math.round(x[1] * 100) + '% 位' : ' 超咗 ' + Math.round(-x[1] * 100) + '%')).join('、'), todo: '增長之前先請人（下星期一先返工、頭幾週慢）或者加車；最緊係' + hd[0][0], go: hd[0][0] === '車隊' ? ['space', 'fleet', '睇車隊'] : ['staff', 'hours', '睇邊個做唔切'] },
    { k: 'q', n: '口碑（服務質素）', g: gQ, d: '體驗分 ' + exp.toFixed(0) + '（75 以上唔限、65 至 75 每週最多 0.5%）', todo: '先改善缺貨、錯單、回覆慢，口碑好先擴張', go: ['exp', '', '睇體驗'] },
    { k: 'late', n: '準時（遲到率）', g: gLate, d: '近 4 週遲到 ' + (late * 100).toFixed(1) + '%（5% 以下唔限、5–10% 每週最多 0.5%、10–15% 最多 0.2%）', todo: '先解決遲到：時段運力、加車或者日租、送貨 AI 排車、提早裝車', go: ['space', 'slot', '睇時段運力'] },
    { k: 'mkt', n: '市場（新客減流失）', g: gMkt, d: '近 4 週每週淨增 ' + (net * 100).toFixed(2) + '% 客（加營業或者拓客 AI 再多約 0.4%）', todo: '用客戶分級策略留客、拓客 AI 搵新客', go: ['cust', 'seg', '睇分級策略'] }];
  const hi = Math.min(...L.map(x => x.g)), bind = L.find(x => x.g === hi), be = beOf(L4), gBE = be && isFinite(be.be) && be.rev < be.be ? Math.pow(be.be / Math.max(1, be.rev), 1 / GR_SPREAD) - 1 : 0, gLo = gBE > 0 ? Math.min(gBE, GR_LO_MAX) : GR_INFL;   /* 保本要嘅增長最多當每週 1%（每年約 68%）；再多淨靠增長追唔到 */
  const now = Math.pow(Math.max(1, rev) / Math.max(1, av(P4, x => x.rev)), 1 / 4) - 1;
  return { L, hi, lo: gLo, bind, now, rev, wcd, belowBE: gBE > 0, beFar: gBE > GR_LO_MAX, gBE }; }
const pctW = g => (g >= 0 ? '+' : '') + (g * 100).toFixed(2) + '%', pctY = g => (g >= 0 ? '+' : '') + Math.round((Math.pow(1 + g, 52) - 1) * 100) + '%';
function grChart(R) { const H = G.s.hist.slice(-12), F = G.fc.out, n0 = H.length, n = n0 + F.length, W = 640, Hh = 220, Lm = 58, Rm = 16, T = 12, B = 26, r0 = R.rev;
  const lo = t => r0 * Math.pow(1 + Math.min(R.lo, R.hi), t), hi = t => r0 * Math.pow(1 + Math.max(R.lo, R.hi), t);
  const all = H.map(h => h.rev).concat(F.map(f => f.rev), F.map((f, i) => lo(i + 1)), F.map((f, i) => hi(i + 1))); let a = Math.min(...all), b = Math.max(...all); const st = niceStep(b - a || 1, 4); a = Math.floor(a / st) * st; b = Math.ceil(b / st) * st;
  const x = i => Lm + (W - Lm - Rm) * i / Math.max(1, n - 1), y = v => T + (Hh - T - B) * (1 - (v - a) / (b - a)); let g = '';
  for (let v = a; v <= b + 1; v += st) g += '<line x1="' + Lm + '" x2="' + (W - Rm) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--line)"/><text x="' + (Lm - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + fmtK(v) + '</text>';
  const ok = R.hi >= R.lo, band = F.map((f, i) => x(n0 + i).toFixed(1) + ',' + y(hi(i + 1)).toFixed(1)).join(' ') + ' ' + F.map((f, i) => x(n0 + i).toFixed(1) + ',' + y(lo(i + 1)).toFixed(1)).reverse().join(' ');
  g += '<polygon points="' + x(n0 - 1).toFixed(1) + ',' + y(r0).toFixed(1) + ' ' + band + '" fill="var(--' + (ok ? 'pos' : 'neg') + ')" opacity="0.18"><title>' + (ok ? '健康增長區間' : '冇健康增長空間：保本要嘅增長大過做得到嘅') + '</title></polygon>';
  g += '<path d="' + H.map((h, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(h.rev).toFixed(1)).join('') + '" fill="none" stroke="var(--s1)" stroke-width="2.2"/>';
  g += '<path d="M' + x(n0 - 1).toFixed(1) + ' ' + y(H[n0 - 1].rev).toFixed(1) + F.map((f, i) => 'L' + x(n0 + i).toFixed(1) + ' ' + y(f.rev).toFixed(1)).join('') + '" fill="none" stroke="var(--s1)" stroke-width="2" stroke-dasharray="6 4"/>';
  g += '<line x1="' + x(n0 - 1) + '" x2="' + x(n0 - 1) + '" y1="' + T + '" y2="' + (Hh - B) + '" stroke="var(--axis)" stroke-dasharray="2 3"/><text x="' + (x(n0 - 1) + 4) + '" y="' + (T + 10) + '">而家</text>';
  g += '<text x="' + x(0) + '" y="' + (Hh - 6) + '">第 ' + H[0].w + ' 週</text><text x="' + x(n - 1) + '" y="' + (Hh - 6) + '" text-anchor="end">第 ' + F[F.length - 1].week + ' 週</text>';
  return '<svg class="fcchart" viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="每週營業額同健康增長區間">' + g + '</svg><p class="hint">實線：過去 12 週每週營業額。虛線：照而家咁落去嘅預測。' + (ok ? '綠色' : '紅色') + '範圍：健康增長區間（由而家起計）。</p>'; }
function grHTML() { const R = grCalc(); if (!R) return '<h4>增長曲線</h4><p class="hint">玩夠 8 個星期先計到增長係數。</p>';
  const ok = R.hi >= R.lo, where = R.now < R.lo - 0.0005 ? ['down', '慢過區間'] : R.now > R.hi + 0.0005 ? ['down', '快過區間'] : ['up', '喺區間入面'];
  const msg = R.beFar ? '淨靠增長追唔到保本：要每週增長 ' + pctW(R.gBE) + '（每年 ' + pctY(R.gBE) + '）先喺 26 週內保本，冇可能。先減固定成本（人手、車、租，或者用 AI 接手後調人手）同提高毛利，再諗增長；而家最緊嘅係「' + R.bind.n + '」（' + pctW(R.hi) + '）。'
    : !ok ? '冇健康增長空間：' + (R.belowBE ? '要每週增長 ' + pctW(R.lo) + ' 先喺 26 週內保本，' : '') + '但「' + R.bind.n + '」只容許 ' + pctW(R.hi) + '。先' + R.bind.todo + '，或者減固定成本。'
    : where[1] === '快過區間' ? '增長太快：「' + R.bind.n + '」頂唔順（例如現金唔夠墊應收帳、人手車做唔切、服務變差），' + R.bind.todo + '。'
    : where[1] === '慢過區間' ? (R.belowBE ? '增長唔夠保本：要開發新客、加大客單量，或者減固定成本。' : '增長慢過通脹：生意實際縮緊，可以搵多啲客。') : '貼住呢個區間增長，現金流同服務都頂得順。';
  return '<h4>增長曲線</h4><div class="kcs"><div class="kc"><span>增長係數（健康上限）</span><b class="' + (R.hi > 0 ? 'up' : 'down') + '">' + pctW(R.hi) + '／週</b><i>每年約 ' + pctY(R.hi) + '；最緊：' + R.bind.n + '</i></div><div class="kc"><span>健康區間</span><b>' + (ok ? pctW(R.lo) + ' 至 ' + pctW(R.hi) : '冇') + '</b><i>' + (ok ? '每年約 ' + pctY(R.lo) + ' 至 ' + pctY(R.hi) : '下限 ' + pctW(R.lo) + ' 高過上限') + '</i></div><div class="kc"><span>而家增長</span><b class="' + where[0] + '">' + pctW(R.now) + '／週</b><i>' + where[1] + '（近 4 週對之前 4 週）</i></div></div>' +
    '<p class="grmsg ' + (ok && where[1] === '喺區間入面' ? 'ok' : 'warn') + '">' + msg + '</p>' + grChart(R) +
    '<div class="grf">' + R.L.map(x => '<div class="' + (x === R.bind ? 'bind' : '') + '"><b>' + x.n + (x === R.bind ? '<em>最緊</em>' : '') + '</b><span class="num ' + (x.g > 0 ? 'up' : 'down') + '">' + pctW(x.g) + '／週</span><small>' + x.d + '</small>' + (x === R.bind ? '<small>做乜：' + x.todo + '</small><button class="mini" data-act="hintGo" data-v="' + x.go[0] + '" data-k="' + x.go[1] + '">' + x.go[2] + '</button>' : '') + '</div>').join('') + '</div>' +
    '<details class="grhow"><summary>增長係數點計？</summary><p>每個因素計「每週最多可以健康增長幾多」，最細嗰個就係上限。下限係保本要嘅增長（未保本時，26 週內追到保本），已經保本就係跟通脹（每年約 2%）。全部係估算：</p><ul><li>收入支出＋賬期：每多 $1 每週生意要先墊「營運資金日數 ÷ 7」嘅現金；用每週利潤加現金緩衝（保留 4 週開支之外，分 26 週用）去墊。</li><li>運力：寫字樓、倉務、司機工時同車隊最緊嗰樣仲有幾多位，當 13 週內填滿。</li><li>口碑：體驗分 75 以上唔限；65 至 75 每週最多 0.5%；再差要先改善。</li><li>準時：遲到率 5% 以下唔限；5% 至 10% 每週最多 0.5%；10% 至 15% 最多 0.2%；再高要先解決遲到，加客只會令更多單遲。</li><li>市場：近 4 週新客減走咗嘅客，加營業或者拓客 AI 再多約 0.4%。</li></ul><p>而家增長用近 4 週對之前 4 週，新年、中秋前後會因為季節大上大落，睇嘅時候要扣返。</p></details>'; }
const _fcHTML312 = fcHTML; fcHTML = function () { const h = _fcHTML312(); if (!G.fc || G.fc.w !== G.s.week) return h; const k = h.indexOf('<h4>務實建議</h4>'); return k < 0 ? h + grHTML() : h.slice(0, k) + grHTML() + h.slice(k); };
/* v0.31.3：用戶「增長係數還可以加入什麽指標衡量平衡，你就加入吧，可上網找案例」。
   加 7 個「預警指標」，參考 overtrading（過度擴張）同早期財務警號嘅常見清單：
   - 過度擴張：應收帳加存貨相對營業額越嚟越多（有盈利都會現金斷流；opentuition 分銷商例子：營業額翻倍要多墊 $270k）。
   - 透支：長期靠透支、餘額返唔到正數（hardcore overdraft）。
   - 支出增長快過營業額；毛利率下跌（減價搶生意）。
   - 收數質素：壞帳率同逾期帳佔應收帳。
   - 客戶集中：單一客戶超過 10% 營業額要披露（美國上市公司慣例；食品分銷商 AmeriServe 曾經約 21–25% 營業額來自同一集團）。
   - 員工負荷：超時比例、老闆每週工時。
   另外顯示「自籌增長率」（SGR 嘅簡化版：每週利潤 ÷ 營運淨資產），唔借錢可以支持嘅增長。全部門檻係示範估算。 */
const GR_WARN = 1;
const _grCalc313 = grCalc; grCalc = function () { const R = _grCalc313(); if (!R) return R; const s = G.s, H = s.hist, L4 = H.slice(-4), P4 = H.slice(-8, -4), L8 = H.slice(-8), av = (L, f) => L.reduce((a, h) => a + f(h), 0) / L.length, h = H[H.length - 1];
  const step = (v, T) => { for (const t of T) if (v > t[0]) return t[1]; return 0.03; };   /* T：[[門檻, 上限], …] 由嚴到鬆 */
  const revA = av(L4, x => x.rev), revP = av(P4, x => x.rev), rG = revA / Math.max(1, revP) - 1;
  /* 1 過度擴張：每 $1 每週營業額綁住幾多應收加存貨 */
  const tie = L => av(L, x => (x.ar || 0) + (x.inv || 0)) / Math.max(1, av(L, x => x.rev)), tA = tie(L4), tP = tie(P4), tR = tA / Math.max(0.01, tP) - 1;
  /* 2 透支 */
  const neg = L8.filter(x => x.cash < 0).length, minC = Math.min(...L8.map(x => x.cash)), odU = s.od > 0 ? Math.max(0, -minC) / s.od : (minC < 0 ? 1 : 0);
  const gOD = neg >= 8 || odU > 0.8 ? 0 : neg >= 4 || odU > 0.5 ? 0.003 : neg >= 1 ? 0.01 : 0.03;
  /* 3 支出增長 vs 營業額 */
  const oG = av(L4, x => x.opex || 0) / Math.max(1, av(P4, x => x.opex || 0)) - 1, oD = oG - rG;
  /* 4 毛利率 */
  const gm = L => 1 - av(L, x => x.cogs) / Math.max(1, av(L, x => x.rev)), gmA = gm(L4), gmD = gm(P4) - gmA;
  /* 5 收數質素 */
  const badR = av(L4, x => x.bad || 0) / Math.max(1, revA), odR = (h.overdue || 0) / Math.max(1, h.ar || 0);
  const gAR = Math.min(step(badR, [[0.03, 0], [0.02, 0.003], [0.01, 0.01]]), step(odR, [[0.5, 0.002], [0.3, 0.005], [0.2, 0.01]]));
  /* 6 客戶集中：最大單一客戶（用嗰類客嘅平均）同最大客類 */
  let big1 = 0, segN = '', seg = 0; CTYPE.forEach(c => { const n = (h.custBy || s.cust)[c.id] || 0, v = (h.revT || {})[c.id] || 0; if (n > 0.5) big1 = Math.max(big1, v / n / Math.max(1, h.rev)); if (v / Math.max(1, h.rev) > seg) { seg = v / Math.max(1, h.rev); segN = c.name; } });
  const gCon = Math.min(step(big1, [[0.25, 0.002], [0.10, 0.01]]), step(seg, [[0.7, 0.01]]));
  /* 7 員工負荷 */
  const fat = av(L4, x => x.fatigue || 0), oh = av(L4, x => x.ownerH || 0), ohMax = (SCEN[s.sc] && SCEN[s.sc].owner.h) || 60;
  const gLoad = Math.min(step(fat, [[0.2, 0], [0.1, 0.005], [0.05, 0.015]]), oh >= 66 ? 0.002 : oh >= 56 ? 0.008 : 0.03);
  const W = [
    { k: 'otr', w: GR_WARN, n: '過度擴張（應收＋存貨）', g: step(tR, [[0.15, 0.002], [0.08, 0.008], [0.04, 0.015]]), d: '每 $1 週營業額綁住 $' + tA.toFixed(2) + ' 應收同存貨（之前 4 週 $' + tP.toFixed(2) + '，' + (tR >= 0 ? '多咗 ' : '少咗 ') + Math.abs(Math.round(tR * 100)) + '%）', todo: '應收同存貨增長快過營業額係過度擴張嘅典型警號：先收數、減存貨，唔好再放長數期搶客', go: ['money', 'ar', '睇應收帳'] },
    { k: 'od', w: GR_WARN, n: '透支依賴', g: gOD, d: '近 8 週有 ' + neg + ' 週現金係負數' + (s.od > 0 ? '；透支最多用咗 ' + Math.round(odU * 100) + '%（額度 ' + fmtK(s.od) + '）' : '；冇透支額'), todo: '長期透支（餘額返唔到正數）代表生意靠借錢維持：先減存貨、收數、慢啲加客', go: ['money', 'cash', '睇現金流'] },
    { k: 'opx', w: GR_WARN, n: '支出增長對營業額', g: step(oD, [[0.10, 0.003], [0.04, 0.01]]), d: '近 4 週支出 ' + pctW(oG).replace('+', '＋') + '、營業額 ' + pctW(rG).replace('+', '＋') + '（對之前 4 週）', todo: '支出增長快過營業額：如果係為增長預先請人加車就正常，但幾週內營業額要追上；否則檢討人手、車、租', go: ['money', 'month', '睇每月開支'] },
    { k: 'gm', w: GR_WARN, n: '毛利率走勢', g: step(gmD, [[0.015, 0.003], [0.007, 0.01]]), d: '近 4 週毛利率 ' + (gmA * 100).toFixed(1) + '%（' + (gmD > 0 ? '跌咗 ' : '升咗 ') + Math.abs(gmD * 100).toFixed(1) + ' 個百分點）', todo: '毛利跌住增長即係用平價買生意：檢討客戶折扣、入貨價、損耗', go: ['biz', 'strat', '睇經營策略'] },
    { k: 'arq', w: GR_WARN, n: '收數質素（壞帳＋逾期）', g: gAR, d: '壞帳 ' + (badR * 100).toFixed(2) + '% 營業額；逾期佔應收 ' + Math.round(odR * 100) + '%', todo: '收數慢、壞帳多嘅時候加客，新客都會拖數：先追逾期、收緊新客賬期', go: ['money', 'ar', '睇應收帳'] },
    { k: 'con', w: GR_WARN, n: '客戶集中', g: gCon, d: '最大單一客戶約 ' + (big1 * 100).toFixed(1) + '% 營業額；最大客類 ' + segN + ' ' + Math.round(seg * 100) + '%', todo: '大客走咗會即刻傷筋動骨：增長要搵唔同類型嘅客分散風險', go: ['cust', 'list', '睇客戶名單'] },
    { k: 'load', w: GR_WARN, n: '員工同老闆負荷', g: gLoad, d: '超時佔工時 ' + Math.round(fat * 100) + '%；老闆每週做 ' + Math.round(oh) + ' 個鐘（上限 ' + ohMax + '）', todo: '長期超時會出錯、病、辭職：增長前先請人或者用 AI 減老闆工時', go: ['staff', 'hours', '睇邊個做唔切'] }];
  R.W = W; const all = R.L.concat(W); R.hi = Math.min(...all.map(x => x.g)); R.bind = all.find(x => x.g === R.hi);
  const eq = Math.max(1, s.cash + (h.ar || 0) + (h.inv || 0) - (h.ap || 0)), prof = av(L4, x => x.profit); R.sgr = eq > 1 ? prof / eq : 0; R.eq = eq;
  return R; };
const _grHTML313 = grHTML; grHTML = function () { const h = _grHTML313(), R = grCalc(); if (!R || !R.W) return h;
  const sgr = '<div class="kc"><span>自籌增長率（SGR）</span><b class="' + (R.sgr > 0 ? 'up' : 'down') + '">' + pctW(R.sgr) + '／週</b><i>每週利潤 ÷ 營運淨資產 ' + fmtK(R.eq) + '；唔借錢頂得住嘅增長</i></div>';
  const card = x => '<div class="' + (x === R.bind ? 'bind' : '') + '"><b>' + x.n + (x === R.bind ? '<em>最緊</em>' : '') + '</b><span class="num ' + (x.g >= 0.03 ? 'up' : x.g > 0 ? '' : 'down') + '">' + (x.g >= 0.03 ? '唔限' : pctW(x.g) + '／週') + '</span><small>' + x.d + '</small>' + (x === R.bind || x.g < 0.03 ? '<small>做乜：' + x.todo + '</small><button class="mini" data-act="hintGo" data-v="' + x.go[0] + '" data-k="' + x.go[1] + '">' + x.go[2] + '</button>' : '') + '</div>';
  const warn = '<h5 class="grh">預警指標（財務健康）</h5><div class="grf grw">' + R.W.map(card).join('') + '</div>';
  const how = '<li>過度擴張：應收加存貨相對營業額，近 4 週對之前 4 週多咗 4% 以上就開始限（有盈利都會因為墊錢而現金斷流）。</li><li>透支依賴：近 8 週有幾多週現金係負數、透支額用咗幾多；8 週都係負數（返唔到正數）當冇增長空間。</li><li>支出增長對營業額：支出升幅高過營業額 4 個百分點以上就限。</li><li>毛利率走勢：近 4 週毛利率跌 0.7 個百分點以上就限。</li><li>收數質素：壞帳超過營業額 1%，或者逾期帳超過應收帳 20%。</li><li>客戶集中：單一客戶超過營業額 10%（上市公司要披露嘅門檻），或者一類客超過 70%。</li><li>員工同老闆負荷：超時超過工時 5%，或者老闆每週做 56 個鐘以上。</li><li>自籌增長率（SGR）：簡化版「保留利潤 × 股東回報」，用每週利潤 ÷（現金＋應收＋存貨－應付）；只係參考，唔計入上限。</li>';
  return h.replace('</div></div><p class="grmsg', '</div>' + sgr + '</div><p class="grmsg').replace('<details class="grhow">', warn + '<details class="grhow">').replace('</li></ul><p>而家增長', '</li>' + how + '</ul><p>案例同門檻參考：會計教材同英國營商指引對過度擴張（overtrading）嘅警號、美國財政部早期財務警號清單、可持續增長率（SGR）公式、食品分銷商 AmeriServe 嘅客戶集中披露。全部門檻係示範估算。</p><p>而家增長'); };

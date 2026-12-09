/* v0.20.0：營運流程一頁、逐間客分級、AI 營業回覆、同一日有冇 AI 並排、面板第一次開說明
   用戶：「那你全部做了吧」（第二版：展示同介面） */

/* ---------- 生意 › 營運流程：一張單由落單到收錢 ----------
   以前散喺訂單、排程、AI › 流程、生意 › 收入線流程。呢度一頁睇晒：每一步幾點做、邊個做、上星期幾多單、每張單幾多分鐘（冇 AI → 而家）、AI 做咗邊部分、邊度要人把關、而家卡喺邊。
   最尾跟一張真單行一次。 */
const OPS = [
  { k: 'in', n: '客落單', t: '14:00–23:00', who: '餐廳', dept: 'ord', go: 'orders|tonight', d: 'WhatsApp、語音、手寫單相、電話、網上平台' },
  { k: 'ord', n: '收單入系統', t: '14:00–23:00', who: '文員', dept: 'ord', go: 'orders|tonight', st: 0, d: '抄入系統、問清楚貨名同數量' },
  { k: 'chk', n: '對貨、開送貨單', t: '23:00 截單', who: '文員／採購', dept: 'buy', go: 'stock|', st: 1, d: '對存貨，缺貨搵代替品' },
  { k: 'plan', n: '排車', t: '23:00', who: '文員', dept: 'drv', go: 'sched|deliver', d: '分車、排次序、計幾點到' },
  { k: 'pick', n: '夜更執貨', t: '22:00–04:30', who: '倉務', dept: 'wh', go: 'sched|pick', st: 2, d: '按單執貨、磅重、冷鏈' },
  { k: 'load', n: '驗貨上車', t: '04:15–06:00', who: '倉務、司機', dept: 'wh', go: 'space|load', st: 3, d: '上落貨位排隊、驗溫、點數' },
  { k: 'drv', n: '送貨落貨', t: '05:00–17:00', who: '司機、跟車', dept: 'drv', go: 'map|', st: 4, d: '揸車、等開門、落貨、收現金' },
  { k: 'ar', n: '開發票、對數', t: '收工後', who: '會計', dept: 'ar', go: 'money|ar', st: 5, d: '開票、對銀行入數' },
  { k: 'cash', n: '追數收錢', t: '月結 30–60 日', who: '會計、老闆', dept: 'ar', go: 'money|ar', d: '逾期提醒、停貨、入稟' }
];
function opsKpi(k, h, P) { const pct = v => Math.round(v * 100) + '%', lateN = P ? P.trucks.reduce((a, tk) => a + tk.stops.filter(id => { const o = oById(id); return o && o.lateW; }).length, 0) : 0;
  switch (k) {
    case 'in': return ['上星期 ' + Math.round(h.orders || 0) + ' 張單', '收咗 ' + pct(h.captured && h.orders ? h.captured / h.orders : 1)];
    case 'ord': return ['漏單 ' + pct(h.missRate || 0), '文員做 ' + Math.round((h.need && h.need.ord) || 0) + ' 個鐘／週'];
    case 'chk': return ['齊貨 ' + pct(h.fill || 1), '採購做 ' + Math.round((h.need && h.need.buy) || 0) + ' 個鐘／週'];
    case 'plan': return [P ? P.trucks.filter(t => t.stops.length).length + ' 架車出' : '未排', P ? '聽朝預計遲 ' + lateN + ' 站' : ''];
    case 'pick': return ['錯單 ' + pct(h.errRate || 0), '倉務做 ' + Math.round((h.need && h.need.wh) || 0) + ' 個鐘／週'];
    case 'load': { const L = P && P.loads ? P.loads : [], w = L.reduce((a, x) => a + Math.max(0, (x.t0 || 0) - (x.ready || x.t0 || 0)), 0); return [(G.s.bays || 2) + ' 個上落貨位', L.length ? '等位合共 ' + Math.round(w) + ' 分鐘' : '']; }
    case 'drv': return ['準時 ' + pct(1 - (h.lateRate || 0)), Math.round(h.km || 0) + ' 公里／週'];
    case 'ar': return ['會計做 ' + Math.round((h.need && h.need.ar) || 0) + ' 個鐘／週', ''];
    case 'cash': return ['應收 ' + fmtK(h.ar || 0), '收數 ' + Math.round(h.dso || 0) + ' 日'];
  } return ['', '']; }
function opsHTML() { const s = G.s, h = s.hist[s.hist.length - 1] || {}, P = G.plan, day = P ? P.day : G.day - 1, os = G.orders.filter(o => o.day === day && !o.miss);
  const sum = OPS.map(() => ({ m0: 0, m: 0, md: null })); os.forEach(o => { const S = orderSteps(o); OPS.forEach((x, i) => { if (x.st === undefined || !S[x.st]) return; sum[i].m0 += S[x.st].m0; sum[i].m += S[x.st].m; sum[i].md = sum[i].md || S[x.st].md; }); });
  const n = Math.max(1, os.length), card = (x, i) => { const L = lvlOf(s, x.dept), d = DEPT[x.dept] || ALLD.find(y => y.id === x.dept), K = opsKpi(x.k, h, P), m = sum[i];
    const mins = x.st !== undefined && m.m0 ? '<div class="opsm"><span>每張單</span><b>' + (m.m0 / n).toFixed(1) + ' → ' + (m.m / n).toFixed(1) + ' 分鐘</b>' + (m.m < m.m0 - 0.05 ? '<i>慳 ' + Math.round((1 - m.m / m.m0) * 100) + '%</i>' : '') + '</div>' : '';
    const md = m.md ? '<span class="opsmd ' + m.md[1] + '">' + m.md[0] + '</span>' : '';
    return '<div class="opsc"><div class="opsh"><span class="opsn">' + (i + 1) + '</span><b>' + x.n + '</b><small>' + x.t + '</small></div><p class="hint">' + x.who + '：' + x.d + '</p>' + mins +
      '<div class="opsk"><span>' + K[0] + '</span>' + (K[1] ? '<span>' + K[1] + '</span>' : '') + '</div><div class="opsa"><button class="mini ghost" data-act="sub" data-v="' + x.dept + '" data-p="ai" title="睇 AI 崗位">' + (d ? d.seal || '' : '') + ' ' + (d ? d.name : '') + ' L' + L + '</button>' + md + '</div><button class="mini" data-act="finderGo" data-v="' + x.go + '">去睇</button></div>'; };
  const tot0 = sum.reduce((a, x) => a + x.m0, 0), tot = sum.reduce((a, x) => a + x.m, 0);
  return '<h3>營運流程：一張單由落單到收錢</h3><p class="hint">按上星期同 ' + (os.length ? dateStr(day).replace(/^\d+ 年 /, '') + ' 嗰批 ' + os.length + ' 張單' : '最近一批單') + '計。藍色係 AI 做、人覆核；綠色係人＋AI；灰色係人做。撳崗位去 AI 頁，撳「去睇」去相關面板。</p>' +
    '<div class="opsflow">' + OPS.map(card).join('<span class="opsar">›</span>') + '</div>' +
    (tot0 ? '<div class="kcs"><div class="kc"><span>呢批單合共</span><b>' + Math.round(tot0 / 60) + ' → ' + Math.round(tot / 60) + ' 個鐘</b><i>冇 AI → 而家（收單、對貨、執貨、驗貨、送貨、開票）</i></div><div class="kc"><span>每張單</span><b>' + (tot0 / n).toFixed(0) + ' → ' + (tot / n).toFixed(0) + ' 分鐘</b><i>' + (tot < tot0 - 1 ? '慳 ' + Math.round((1 - tot / tot0) * 100) + '%' : '未部署 AI') + '</i></div><div class="kc"><span>一定要人做</span><b>搬貨、揸車、驗貨</b><i>AI 只係幫手排同記錄</i></div></div>' : '') +
    opsTrace(os); }
/* 跟一張真單 */
function opsTrace(os) { const o = os.find(x => x.st === 'done' || x.st === 'late') || os[0]; if (!o) return ''; const c = custOf(o), P = G.plan, tk = P && P.trucks[o.truck], S = orderSteps(o), pay = c ? payTxt(c) : '';
  const row = (t, a, b) => '<li><b>' + t + '</b><span>' + a + '</span><small>' + (b || '') + '</small></li>';
  const L = [row(hm(o.at || 900), '落單：' + (CHAN[o.ch] ? CHAN[o.ch].name : ''), o.lines + ' 行貨，' + fmt$(o.val || 0)),
    row('即刻', '收單入系統：' + S[0].md[0], S[0].m.toFixed(1) + ' 分鐘（冇 AI ' + S[0].m0.toFixed(1) + '）'),
    row('23:00', '截單、排車：' + (tk ? (o.truck + 1) + ' 號車第 ' + (tk.stops.indexOf(o.id) + 1) + ' 站' : '未排'), lvlOf(G.s, 'drv') >= 2 ? '送貨 AI 排' : '人手排'),
    row('夜更', '執貨：' + S[2].md[0], S[2].m.toFixed(1) + ' 分鐘'),
    row(tk ? hm(tk.dep) : '–', '出車', ''),
    row(o.arr ? hm(o.arr) : '–', '送到：' + (STN[o.st] || o.st), c ? '要 ' + c.win + (c.key === 0 && recvOpen(c) ? '，' + hm(recvOpen(c)) + ' 開門' : '') : ''),
    row('收工後', '開發票、對數：' + S[5].md[0], S[5].m.toFixed(1) + ' 分鐘'),
    row(pay, '收錢', c && c.term ? '大約 ' + c.term + ' 日後入數；逾期就要追' : '貨到收現金')];
  return '<h3>跟一張真單：' + (c ? esc(c.name) : '') + '</h3><ol class="opstr">' + L.join('') + '</ol>'; }
const _bizSubs20 = PDEF.biz.subs; PDEF.biz.subs = () => [['ops', '營運流程', '']].concat(_bizSubs20());
const _bizBody20 = PBODY.biz; PBODY.biz = sub => sub === 'ops' ? opsHTML() : _bizBody20(sub);
if (typeof SUB_GROUP === 'object') SUB_GROUP.biz = Object.assign({}, SUB_GROUP.biz, { what: undefined, ops: '認識盤生意' });
if (typeof FKW === 'object') FKW['biz.ops'] = '營運流程 一張單 落單 收錢 全流程 每步 分鐘';
/* 「去睇」掣如果帶 data-p 就開 AI 崗位頁 */
const _actSub20 = ACT.sub; ACT.sub = (v, b) => { if (b && b.dataset.p && (!G.panel || G.panel.id !== b.dataset.p)) { openP(b.dataset.p, v); return; } return _actSub20(v, b); };

/* ---------- 逐間客分級：邊間客走、邊間客留 ----------
   v0.18.0 只係成間公司嘅倍數。而家每間客記住佢收到咩跟進（`c.segA`、`c.segW`），每週揀邊間客轉走時：
   高風險客機會大啲（3：1.5：0.6），有人跟進嘅按效果打折；執笠（生意本身捱唔住）唔受跟進影響。 */
function segMark() { const P = segPol(), w = G.s.week; liveCusts().forEach(c => { const g = segOf(c), a = g.r === '高' ? P.rHi : g.r === '中' ? P.rMid : P.rLo, lo = g.s === 'lo' && P.sLo === 'recover';
  const act = (a && a !== 'none' && a !== 'norm' ? a : '') + (lo ? (a && a !== 'none' && a !== 'norm' ? '+' : '') + 'recover' : ''); if (act) { if (c.segA !== act) { c.segA = act; c.segW = w; } c.segN = (c.segN || 0) + 1; } else { c.segA = ''; } c.segR = g.r; }); }
const SEGN = { call: '每週致電', visit: '上門跟進', less: '少啲跟', recover: '主管補救' };
function segName(a) { return (a || '').split('+').filter(Boolean).map(x => SEGN[x] || x).join('、'); }
function churnW(c, close) { const r = custRisk(c)[0], w = SEG_RW[r] || 1; if (close) return 1 + (c.dis ? 3 : 0); let k = 1; (c.segA || '').split('+').forEach(a => { if (SEG_RED[a] !== undefined) k *= 1 - (a === 'call' && r === '高' ? 0.25 : SEG_RED[a]); }); return w * k; }
function churnPick(have, r, close) { const W = have.map(c => churnW(c, close)), T = W.reduce((a, b) => a + b, 0); let x = r() * T; for (let i = 0; i < have.length; i++) { x -= W[i]; if (x <= 0) return i; } return have.length - 1; }
const _weekHooks20 = weekHooks; weekHooks = function (when) { if (when === 'pre' && G && !G.title) try { segMark(); } catch (e) { } _weekHooks20(when); };
/* 留住咗幾多：曾經高風險、有跟進而又仲喺度嘅客 */
function segKept() { const L = G.custs.filter(c => c.segN >= 2 && c.segR !== '低'); return { kept: L.filter(c => !c.closed).length, lost: L.filter(c => c.closed && c.why !== '執笠').length, n: L.length }; }
const _segHTML20 = segHTML; segHTML = function () { const h = _segHTML20(), k = segKept(), L = liveCusts().filter(c => c.segA).slice(0, 12);
  const box = '<div class="stcard"><b>跟進結果（逐間客）</b><p class="hint">每間客記住收到咩跟進；每週揀邊間客轉走時，有跟進嘅機會按效果打折（執笠唔受影響）。</p>' +
    (k.n ? '<p>跟進過兩週以上嘅中高風險客 ' + k.n + ' 間：仲喺度 <b>' + k.kept + '</b> 間，轉走 <b>' + k.lost + '</b> 間。</p>' : '<p class="hint">未有跟進記錄（下星期一開始照做）。</p>') +
    (L.length ? '<div class="sgl2">' + L.map(c => '<button class="mini ghost" data-act="custOpen" data-v="' + c.id + '">' + esc(c.name) + ' · ' + segName(c.segA) + '</button>').join('') + '</div>' : '') + '</div>';
  const i = h.indexOf('<div class="sgcards">'); return i < 0 ? h + box : h.slice(0, i) + box + h.slice(i); };
/* 客戶檔案寫埋分級同跟進 */
const _custBody20 = PBODY.cust; PBODY.cust = sub => { const h = _custBody20(sub); if (sub !== 'file') return h; const c = G.custs.find(x => x.id === G.cSel); if (!c) return h; const g = segOf(c);
  const line = '<p class="segln"><span class="chip">' + '流失風險' + g.r + '</span><span class="chip">信用' + g.cr + '燈</span>' + (g.st !== null ? '<span class="chip">平均 ' + g.st.toFixed(1) + ' 星</span>' : '') + (c.segA ? '<span class="chip st-ready">跟進：' + segName(c.segA) + '（第 ' + c.segW + ' 週起）</span>' : '') + '<span class="hint">' + recvTxt(c) + '</span></p>';
  const i = h.indexOf('</h3>', h.indexOf('class="cfile"')); return i < 0 ? h : h.slice(0, i + 5) + line + h.slice(i + 5); };

/* ---------- AI 營業回覆客 ----------
   客問「聽朝 7 點前送唔送到」「可唔可以加貨」「新開舖每日 06:30 前要貨」：
   - 有「銷售同客服」AI L2 或以上：AI 即刻按保障運力答，爆咗就提議遲啲嘅時段；冇人覆核會偶然答錯（4%，估）。
   - 冇 AI、開咗「只承諾保障運力」：營業查表先答，每個查詢 5 分鐘。
   - 冇 AI、冇開：營業憑感覺「得，冇問題」，爆咗都答應，聽朝就遲。 */
function inqList() { const C = capPlan(); if (!C) return []; const r = grng(G.day * 59 + 11), cs = liveCusts(), L = [], ai = lvlOf(G.s, 'cs') >= 2, rev = G.s.review !== false && !(G.s.ai.cs && G.s.ai.cs.noRev);
  const head = w => { const row = C.rows.find(x => x.w >= w) || C.rows[C.rows.length - 1]; return row ? row.head : 0; }, later = w => { const x = C.rows.find(y => y.w > w && y.head > 0 && CAP_W.includes(y.w)); return x ? x.w : null; };
  const mk = (who, q, w) => { const ok = head(w) > 0, alt = later(w), wrong = ai && !rev && r() < 0.04;
    let a, tag, bad = 0; if (ai) { a = ok !== wrong ? '得，聽朝 ' + hm(w) + ' 前送到。' : alt ? hm(w) + ' 前嗰批已經滿，' + hm(alt) + ' 前送可以嗎？（慢送有折）' : '聽朝已經爆，後日一早送可以嗎？'; tag = wrong ? 'AI 答錯（冇人覆核）' : 'AI 按保障運力答' + (rev ? '，營業覆核' : ''); bad = wrong && !ok ? 1 : 0; }
    else if (G.s.capGuard) { a = ok ? '得，聽朝 ' + hm(w) + ' 前送到。' : alt ? '睇過車，' + hm(alt) + ' 前送得唔得？' : '聽朝爆咗，後日可以嗎？'; tag = '營業查表先答（5 分鐘）'; }
    else { a = '得，冇問題！'; tag = ok ? '營業憑感覺答' : '答應咗但做唔到（保障運力已滿）'; bad = ok ? 0 : 1; }
    L.push({ who, q, a, tag, bad, ok }); };
  for (let i = 0; i < 4 && cs.length; i++) { const c = cs[Math.floor(r() * cs.length)], k = r(), w = [420, 510, 630][Math.floor(r() * 3)];
    if (k < 0.45) mk(c.name, '聽朝可唔可以 ' + hm(w) + ' 前送到？今日有團', w); else if (k < 0.75) mk(c.name, '聽朝加多 5 箱凍雞翼得唔得？照舊 ' + c.win + '收', winOfC(c)); else mk('新客：' + ['佳記小廚', '旺福茶餐廳', '和風居酒屋', '金豐酒家'][Math.floor(r() * 4)], '新開舖，想每日 ' + hm(w) + ' 前收貨，你哋做唔做到？', w); }
  return L; }
function inqHTML() { const L = inqList(); if (!L.length) return ''; const ai = lvlOf(G.s, 'cs') >= 2;
  return '<h3>今日客嘅查詢（例子）</h3><p class="hint">' + (ai ? '「銷售同客服」AI L' + lvlOf(G.s, 'cs') + ' 會按保障運力即刻覆。' : '冇 AI：' + (G.s.capGuard ? '營業每個查詢要查表 5 分鐘。' : '營業憑感覺答，爆咗都會答應。部署「銷售同客服」AI L2 可以即刻按保障運力答。')) + '</p>' +
    '<div class="inqs">' + L.map(x => '<div class="inq' + (x.bad ? ' bad' : '') + '"><div class="inqq"><b>' + esc(x.who) + '</b><span>' + esc(x.q) + '</span></div><div class="inqa"><span>' + esc(x.a) + '</span><small>' + x.tag + '</small></div></div>').join('') + '</div>'; }
const _promiseHTML20 = promiseHTML; promiseHTML = function () { const h = _promiseHTML20(), i = h.indexOf('<div class="capv'); return i < 0 ? h + inqHTML() : h.slice(0, i) + inqHTML() + h.slice(i); };
/* 冇 AI 而開咗承諾：營業查表要時間（加落營業工作量）；有 AI 就唔使 */
function capCheckWeek() { const s = G.s; s.capH = s.capGuard && lvlOf(s, 'cs') < 2 ? liveCusts().length * 0.05 * 6 * 5 / 60 : 0; s.segH = (s.segH || 0) + s.capH; }
const _weekHooks20b = weekHooks; weekHooks = function (when) { _weekHooks20b(when); if (when === 'pre' && G && !G.title) try { capCheckWeek(); } catch (e) { } };

/* ---------- AI › 同一日比較：冇 AI vs 而家 ----------
   用同一批單，喺遊戲入面排兩次車：一次當冇送貨 AI（人手按區排），一次用你而家嘅 AI（未有送貨 AI 就示範 L2）。
   比較遲到、送唔到、公里、幾點收工；辦公室工時用每張單拆解（冇 AI → 而家）。結果唔會改到你嘅排程。 */
function cmpRun() { const P = G.plan; if (!P || !P.trucks.length) return null; const day = P.day, s = G.s, keepLog = G.log.length, keepT = G.title, keepAi = JSON.parse(JSON.stringify(s.ai.drv || { lvl: 0 })), cur = lvlOf(s, 'drv'), right = Math.max(2, cur);
  const st = () => { const Q = G.plan; let late = 0, und = 0, km = 0, end = 0, out = 0; Q.trucks.forEach(tk => { if (!tk.stops.length) return; out++; km += tk.km || 0; end = Math.max(end, tk.ret); tk.stops.forEach(id => { const o = oById(id); if (!o) return; if (o.undel) und++; else if (o.lateW) late++; }); });
    const cut = (Q.cutIds || []).length; und += cut;   /* v0.35.0：司機做滿 12 個鐘拎走嘅站當冇送到 */
    return { late, und, km: Math.round(km), end, out, n: Q.trucks.reduce((a, t) => a + t.stops.length, 0) + cut, g: Q.trucks.map((tk, i) => ({ i, dep: tk.dep, ret: tk.ret, cls: tk.cls, st: tk.stops.map(id => { const o = oById(id); return o ? { t: o.arr, b: o.undel ? 2 : o.lateW ? 1 : 0 } : null; }).filter(Boolean) })).filter(x => x.st.length) }; };
  const S = planSnap(), keepPlan = G.plan, run = lv => { s.ai.drv = Object.assign({}, keepAi, { lvl: lv, prev: lv, since: -999 }); G.title = 1; buildPlan(day); pickSched(day); const r = st(); return r; };
  let A, B; try { A = run(0); B = run(right); } finally { s.ai.drv = keepAi; G.title = keepT; G.plan = keepPlan; planRestore(S); G.log.length = Math.min(G.log.length, keepLog); }
  const os = G.orders.filter(o => o.day === day && !o.miss); let m0 = 0, m = 0; os.forEach(o => { orderSteps(o).forEach(x => { m0 += x.m0; m += x.m; }); });
  return G.cmp = { day, A, B, right, cur, m0, m, n: os.length }; }
function gantt(R) { const t0 = 240, t1 = 1200, X = t => ((Math.min(t1, Math.max(t0, t)) - t0) / (t1 - t0) * 100).toFixed(2) + '%';
  return '<div class="cgnt">' + R.g.map(r => '<div class="cgr"><span>' + (r.i + 1) + '</span><div class="cgb"><i style="left:' + X(r.dep) + ';width:calc(' + X(r.ret) + ' - ' + X(r.dep) + ')"></i>' + r.st.map(x => '<b class="g' + x.b + '" style="left:' + X(x.t) + '"></b>').join('') + '</div></div>').join('') +
    '<div class="cgr cgx"><span></span><div class="cgb">' + [300, 480, 660, 840, 1020, 1200].map(t => '<em style="left:' + X(t) + '">' + hm(t) + '</em>').join('') + '</div></div></div>'; }
function cmpHTML() { const C = G.cmp && G.plan && G.cmp.day === G.plan.day ? G.cmp : null;
  const btn = '<button class="pill" data-act="cmpGo">' + (C ? '用聽朝張單再比較' : '用聽朝張單比較') + '</button>';
  if (!C) return '<h3>同一日：冇 AI vs 而家</h3><p class="hint">用聽朝同一批單喺遊戲入面排兩次車：左邊當冇送貨 AI（文員按區排），右邊用你而家嘅 AI（未有送貨 AI 就示範 L2）。唔會改到你嘅排程。中型分銷商要計幾秒。</p>' + (G.plan ? btn : '<p class="empty">今晚截單（23:00）排完車先比較到。</p>');
  const A = C.A, B = C.B, row = (n, a, b, unit, lowGood) => { const better = lowGood ? b < a : b > a, w = Math.max(a, b, 1); return '<tr><td>' + n + '</td><td class="num">' + a + unit + '</td><td class="num ' + (b === a ? '' : better ? 'good' : 'bad') + '">' + b + unit + '</td><td><span class="cbar"><i style="width:' + (a / w * 100).toFixed(0) + '%"></i><i class="r" style="width:' + (b / w * 100).toFixed(0) + '%"></i></span></td></tr>'; };
  const rn = C.cur >= 2 ? '而家（送貨 AI L' + C.cur + '）' : '如果有送貨 AI L2（示範）';
  return '<h3>同一日：冇 AI vs ' + rn + '</h3><p class="hint">' + dateStr(C.day + 1).replace(/^\d+ 年 /, '') + ' 嗰批 ' + A.n + ' 站，同一批車同司機。' + btn + '</p>' +
    '<div class="tw"><table class="cmpt"><tr><th></th><th>冇 AI</th><th>' + rn + '</th><th></th></tr>' + row('會遲', A.late, B.late, ' 站', 1) + row('送唔到', A.und, B.und, ' 站', 1) + row('公里', A.km, B.km, '', 1) + row('出車', A.out, B.out, ' 架', 1) +
    '<tr><td>最後一架返倉</td><td class="num">' + hm(A.end) + '</td><td class="num ' + (B.end < A.end ? 'good' : B.end > A.end ? 'bad' : '') + '">' + hm(B.end) + '</td><td></td></tr>' +
    (C.m0 ? row('辦公室同倉務工時（全部單）', Math.round(C.m0 / 60), Math.round(C.m / 60), ' 個鐘', 1) : '') + '</table></div>' +
    '<div class="cmpg"><div><h4>冇 AI</h4>' + gantt(A) + '</div><div><h4>' + rn + '</h4>' + gantt(B) + '</div></div>' +
    '<p class="hint">每行一架車：藍條＝出車到返倉；綠點準時、橙點遲、紅點送唔到。工時用每張單拆解（收單、對貨、執貨、驗貨、送貨、開票）計，' + (C.m < C.m0 - 1 ? '右邊用你而家嘅 AI 等級' : '你未部署其他 AI，兩邊一樣') + '。拍片可以直接截呢版。</p>'; }
ACT.cmpGo = () => { toast('計緊…'); setTimeout(() => { try { cmpRun(); } catch (e) { console.warn('cmp', e); toast('比較唔到：' + e.message); } renderPanel(); }, 30); };
const _aiSubs20 = PDEF.ai.subs; PDEF.ai.subs = () => _aiSubs20().concat([['cmp', '同一日比較', '']]);
const _aiBody20 = PBODY.ai; PBODY.ai = sub => sub === 'cmp' ? cmpHTML() : _aiBody20(sub);
if (typeof SUB_ORDER === 'object' && SUB_ORDER.ai) SUB_ORDER.ai.splice(SUB_ORDER.ai.indexOf('rep') + 1, 0, 'cmp');
if (typeof FKW === 'object') FKW['ai.cmp'] = '比較 有冇 AI 同一日 前後 並排 拍片';

/* ---------- 每個面板第一次打開：一句「呢度做乜、AI 幫到乜」 ---------- */
const PHELP = {
  orders: ['今晚收咗咩單、今朝送緊咩、出咗咩問題（漏單、錯單、遲到）。', '「收單同開單」AI 讀 WhatsApp、語音、相片自動開單，文員只係覆核。'],
  sched: ['聽朝每架車送邊幾間、幾點到；夜更幾點執完貨。可以拖站改車。', '「送貨路線」AI 用真實路程同收貨時間排車，出事即時改路線（L3）。'],
  map: ['全港地圖：每架車而家喺邊、去緊邊、邊區有幾多客。撳區放大、撳車號跟車；WASD 移地圖。', '送貨 AI 排嘅路線會少兜路、少遲到。'],
  stock: ['每類貨存幾多日、喺邊度入貨、凍房夠唔夠位。', '「採購同存貨」AI 按落單同節日預計用量，自動補貨。'],
  space: ['倉有幾大、上落貨位、車隊、外判、時段運力（聽朝做唔做到）。', 'AI 幫你計要幾多架車、邊個時段爆。'],
  cust: ['每間客嘅資料、信用風險、分級策略、客人心理。', '「銷售同客服」AI 提早標出落單減少、信用變差嘅客。'],
  biz: ['做咩生意、客點解揀你、營業可以承諾幾多、營運流程、經營策略。', '營運流程一頁睇晒每一步邊個做、AI 做咗邊部分。'],
  exp: ['客人體驗分點計、邊度扣分。', 'AI 回覆快啲、錯單少啲，體驗分會升；AI 答錯會扣分。'],
  staff: ['員工名單、請人、士氣、邊個做唔切、管理心理。', 'AI 慳出嚟嘅時間唔會自動變錢：要決定轉崗、減鐘定請少人。'],
  money: ['今週同每月帳目、保本、應收帳、現金流、年度總結。', '「收數同對數」AI 自動開票、對銀行入數、標出逾期客。'],
  ai: ['AI 部署：每個崗位 L1–L3 做乜、要幾錢、幾耐上線、邊度要人把關。', '「同一日比較」可以用同一批單比較冇 AI 同有 AI。'],
  log: ['所有日誌：訂單、送貨、客、員工、錢、事件、AI。', '撳篩選掣只睇某類。']
};
function helpSeen(id) { G.helpSeen = G.helpSeen || {}; return G.helpSeen[id]; }
const _renderPanel20 = renderPanel; renderPanel = function () { _renderPanel20.apply(this, arguments); try { const el = document.getElementById('panel'); if (!G.panel || !el) return; const id = G.panel.id, H = PHELP[id]; if (!H) return;
  const ph = el.querySelector('.phead'); if (ph && !ph.querySelector('.phq')) { const b = document.createElement('button'); b.className = 'pill phq'; b.dataset.act = 'helpShow'; b.title = '呢度做乜'; b.textContent = '？'; ph.insertBefore(b, ph.lastElementChild); }
  const body = el.querySelector('.pbody'); if (!body) return; const has = body.querySelector('.phelp');
  if ((!helpSeen(id) || G.helpOpen === id) && !has) { const d = document.createElement('div'); d.className = 'phelp'; d.innerHTML = '<div><b>呢度做乜</b><span>' + H[0] + '</span></div><div><b>AI 幫到乜</b><span>' + H[1] + '</span></div><button class="mini" data-act="helpOk" data-v="' + id + '">知道</button>'; body.insertBefore(d, body.firstChild); }
  else if (has && helpSeen(id) && G.helpOpen !== id) has.remove(); } catch (e) { } };
Object.assign(ACT, { helpOk: v => { G.helpSeen = G.helpSeen || {}; G.helpSeen[v] = 1; G.helpOpen = null; const h = document.querySelector('#panel .phelp'); if (h) h.remove(); },
  helpShow: () => { if (!G.panel) return; G.helpOpen = G.helpOpen === G.panel.id ? null : G.panel.id; if (!G.helpOpen) { const h = document.querySelector('#panel .phelp'); if (h) h.remove(); } else renderPanel(); } });

/* ---------- 上落貨位：租咗未生效都睇到效果 ----------
   用戶：「我租的車位怎麽不顯示？」：多租嘅上落貨位要下星期一先生效（改裝、同引擎每週結算一齊），以前時間表完全冇提，好似冇租到。
   而家：時間表多一行虛線「7 號位（下星期一起）」；卡入面用聽朝張單試排一次，講多咗個位等位、最後出車、遲到會變幾多（估）。 */
function nextMonTxt() { for (let d = G.day + 1; d <= G.day + 7; d++) { const s = dateStr(d); if (s.indexOf('星期一') >= 0) return s.replace(/^\d+ 年 /, '').replace(/（星期一）/, ''); } return ''; }
function bayWhatIf(B2) { const P = G.plan; if (!P || !P.loads || !P.loads.length) return null; const keepB = bayN, keep = { loads: P.loads, bays: P.bays, tk: P.trucks.map(t => ({ dep: t.dep, load: t.load })) }, S = planSnap();
  const met = () => { const W = P.loads.filter(j => j.wait > 0); return { wait: W.reduce((a, j) => a + j.wait, 0), maxW: W.length ? Math.max.apply(null, W.map(j => j.wait)) : 0, last: Math.max.apply(null, P.trucks.filter(t => t.stops.length).map(t => t.dep)), late: aheadStats(-1).late + aheadStats(-1).und }; };
  const now = met(); let after; try { bayN = () => B2; loadSched(P); planEta(); after = met(); } finally { bayN = keepB; P.loads = keep.loads; P.bays = keep.bays; P.trucks.forEach((t, i) => { t.dep = keep.tk[i].dep; t.load = keep.tk[i].load; }); planRestore(S); }
  return { now, after }; }
const _loadHTML20 = loadHTML; loadHTML = function () { let h = _loadHTML20(); const s = G.s, sp = spaceOf(s), q = n9(), B = bayN(s), B2 = Math.min(sp.bayMax, sp.bays + (q.baysAdd || 0)); if (B2 === B) return h;
  const W = G.plan && G.plan.loads ? bayWhatIf(B2) : null, d = B2 - B;
  const card = '<div class="baypend"><b>' + (d > 0 ? '多租咗 ' + d + ' 個位' : '退咗 ' + (-d) + ' 個位') + '，下星期一（' + nextMonTxt() + '）先生效</b><span>要先改裝上落貨台，同其他車隊設定一樣喺星期一同引擎一齊計；今晚同聽朝仲係 ' + B + ' 個位。</span>' +
    (W ? '<span>用聽朝張單試排（估）：等位合共 ' + W.now.wait + ' → <b>' + W.after.wait + '</b> 分鐘，最耐等 ' + W.now.maxW + ' → ' + W.after.maxW + ' 分鐘，最後一架 ' + hm(W.now.last) + ' → <b>' + hm(W.after.last) + '</b> 出車，遲到或者送唔到 ' + W.now.late + ' → <b>' + W.after.late + '</b> 站。' + (W.after.wait >= W.now.wait - 5 ? '等位主要係等執貨，加位幫唔到幾多，可以考慮多請夜更倉務。' : '') + '</span>' : '') + '</div>';
  const i = h.indexOf('<div class="prow">', h.indexOf('上落貨位：')); h = i < 0 ? h : h.slice(0, i) + card + h.slice(i);
  if (d > 0) { const j = h.lastIndexOf('<div class="gr ax">'); if (j > 0) { let rows = ''; for (let b = B; b < B2; b++) rows += '<div class="gr bayfut"><span class="gl">' + (b + 1) + ' 號位</span><div class="gt"><div class="gb fut" style="left:0;width:100%">下星期一起有呢個位</div></div></div>'; h = h.slice(0, j) + rows + h.slice(j); } }
  return h; };

/* ---------- 經營策略：路上突發同所有事件加「按上次做」 ----------
   用戶：「突發事件都加入“按上次做”的預設營業策略項」。
   - 路上突發（塞車、壞車、急單）入「生意 › 經營策略」：每次問我／按上次做／指定做法（AI 做法冇送貨 AI L3 會自動改用人手做法）。突發彈窗都有「以後都咁做」。
   - 原本嘅事件策略（供應商加價、錯單等）都加「按上次做」：用你上一次喺彈窗或者自動揀嘅做法；未揀過就照問。 */
const INCS = {
  jam: { n: '路上塞車', d: '送貨途中隧道或者大路塞車', o: [['wait', '照行'], ['man', '司機自己兜路'], ['ai', 'AI 即時改路線兼通知客']], fx: { wait: '遲成段塞車時間', man: '遲大約一半，多 6 公里油', ai: '遲大約三分一，被通知嘅客唔扣星；要送貨 AI L3' } },
  brk: { n: '貨車壞喺路中', d: '死火、水箱過熱、電池冇電', o: [['wait', '等維修'], ['man', '調度員叫最近嘅車接貨'], ['ai', 'AI 試晒揀最少遲']], fx: { wait: '停 90–130 分鐘，後面全部遲', man: '30 分鐘後會合，接貨嗰架車自己啲站會遲', ai: '10 分鐘安排好，試晒等維修、一架或者兩架車接貨；要送貨 AI L3' } },
  add: { n: '客臨時加單', d: '客打嚟要即日加貨，3 個鐘內要', o: [['no', '唔接'], ['man', '等最早返倉嗰架車送'], ['ai', 'AI 揀最好嘅車同時間']], fx: { no: '客唔開心（2 粒星）', man: '穩陣但可能趕唔切', ai: '試晒每架車即刻返倉或者送完先返；要送貨 AI L3' } }
};
function incStrat(k) { G.incSt = G.incSt || {}; return G.incSt[k] || 'ask'; }
function incAutoPick(m) { const st = incStrat(m.k); if (st === 'ask') return null; const want = st === 'last' ? (G.incLast || {})[m.k] : st; if (!want) return null;
  let o = m.o.find(x => x.id === want && !x.dis); if (!o && want === 'ai') o = m.o.find(x => x.id === 'man' && !x.dis); return o ? { o, why: st === 'last' ? '按上次做' : '按經營策略' } : null; }
const _incFire20 = incFire; incFire = function () { const I = G.incToday; if (!I || G.title || G.autoEv || window.NOPOP) return _incFire20();
  /* 有預設就唔彈窗：先照原本計好每個做法，再自動揀 */
  const keepPop = popQ; let built = null; popQ = () => { built = G.incCur; }; try { _incFire20(); } finally { popQ = keepPop; }
  const m = built || G.incCur; if (!m) return; const a = incAutoPick(m);
  if (a) { incApply(m, a.o, 1); const L = G.incLog[G.incLog.length - 1]; if (L) L.auto = a.why; toast('路上突發：' + m.t + ' → ' + a.why + '「' + a.o.l + '」'); return; }
  m.html = m.html.replace('<p class="hint"><button class="mini ghost" data-act="incMap">', '<label class="evkeep"><input type="checkbox" id="inckeep"> 以後都咁做（喺「生意 › 經營策略」改返）</label><p class="hint"><button class="mini ghost" data-act="incMap">'); popQ(m.html); };
const _incApply20 = incApply; incApply = function (m, o, auto) { (G.incLast = G.incLast || {})[m.k] = o.id; if (!auto && G.incKeep) { G.incKeep = 0; (G.incSt = G.incSt || {})[m.k] = o.id; glog('經營策略：' + INCS[m.k].n + ' 以後都「' + o.l + '」', 'event'); } return _incApply20(m, o, auto); };
/* 原本事件：加「按上次做」（-2） */
const _evFire20 = evFire; evFire = function (id) { if (G && STRATS[id] && stratOf(id) === -2) { const last = (G.stLast || {})[id]; if (last !== undefined) { G.strat[id] = last; try { return _evFire20(id); } finally { G.strat[id] = -2; } } G.strat[id] = -1; try { return _evFire20(id); } finally { G.strat[id] = -2; } } return _evFire20(id); };
const _evPick20 = ACT.evPick; ACT.evPick = (v, b) => { const id = G.evCurId; if (id && STRATS[id]) (G.stLast = G.stLast || {})[id] = +v; const keep = document.getElementById('evkeep'), was = id && stratOf(id) === -2; _evPick20(v, b); if (was && !(keep && keep.checked)) G.strat[id] = -2; };
const _stLog20 = stLog; stLog = function (id, i, m) { if (STRATS[id] && i >= 0) (G.stLast = G.stLast || {})[id] = i; return _stLog20(id, i, m); };
/* 經營策略頁 */
const _bizBody20b = PBODY.biz; PBODY.biz = sub => { let h = _bizBody20b(sub); if (sub !== 'strat') return h;
  /* 原本卡：喺「每次問我」後面加「按上次做」 */
  Object.keys(STRATS).forEach(id => { const k = stratOf(id), last = (G.stLast || {})[id], btn = '<button data-act="strat" data-k="' + id + '" data-v="-2" aria-pressed="' + (k === -2) + '">按上次做' + (last !== undefined ? '（上次：' + STRATS[id].o[last] + '）' : '') + (k === -2 ? '（而家）' : '') + '</button>';
    const key = 'data-k="' + id + '" data-v="-1"', i = h.indexOf(key); if (i < 0) return; const j = h.indexOf('</button>', i) + 9; h = h.slice(0, j) + btn + h.slice(j);
  });
  h = h.split('<div class="stcard">').map(seg => { const m = seg.match(/data-act="strat" data-k="(\w+)"/); if (!m || stratOf(m[1]) !== -2) return seg; const last = (G.stLast || {})[m[1]];
    return seg.replace('每次彈窗問你', last !== undefined ? '按上次做：下次照「' + STRATS[m[1]].o[last] + '」（預計：' + STRATS[m[1]].fx[last] + '）' : '按上次做：未揀過，第一次照問'); }).join('<div class="stcard">');
  const L4 = (G.incLog || []).filter(x => x.day > G.day - 28), ai3 = lvlOf(G.s, 'drv') >= 3;
  const inc = '<h3>路上突發</h3><p class="hint">送貨途中出事嘅預設做法。揀咗就唔彈窗、自動照做；「按上次做」用你上一次揀嘅做法。AI 做法要送貨 AI L3，未有就改用人手做法。' + (ai3 ? '' : '你而家未有送貨 AI L3。') + '</p><div class="stcards">' + Object.keys(INCS).map(k => { const S = INCS[k], cur = incStrat(k), last = (G.incLast || {})[k], lo = last && S.o.find(x => x[0] === last), l = L4.filter(x => x.k === k);
    const B = [['ask', '每次問我'], ['last', '按上次做' + (lo ? '（上次：' + lo[1] + '）' : '')]].concat(S.o).map(x => '<button data-act="incSt" data-k="' + k + '" data-v="' + x[0] + '" aria-pressed="' + (cur === x[0]) + '"' + (x[0] === 'ai' && !ai3 ? ' title="未有送貨 AI L3：會改用人手做法"' : '') + '>' + x[1] + (cur === x[0] ? '（而家）' : '') + '</button>').join('');
    const fx = cur === 'ask' ? '每次彈窗問你，見到每個做法預計遲幾多' : cur === 'last' ? (lo ? '下次照「' + lo[1] + '」' : '未揀過，第一次照問') : S.fx[cur] + (cur === 'ai' && !ai3 ? '（而家會改用人手做法）' : '');
    return '<div class="stcard"><b>' + S.n + '</b><small>' + S.d + '</small><div class="seg wrap">' + B + '</div><p class="hint">' + fx + ' · 近四週 ' + l.length + ' 次' + (l.length ? '，後面平均遲 ' + Math.round(l.reduce((a, x) => a + x.st.late, 0) / l.length) + ' 站' : '') + '</p></div>'; }).join('') + '</div>';
  return h + inc; };
ACT.incSt = (v, b) => { const k = b.dataset.k; (G.incSt = G.incSt || {})[k] = v; const o = INCS[k].o.find(x => x[0] === v); glog('經營策略：' + INCS[k].n + ' → ' + (v === 'ask' ? '每次問我' : v === 'last' ? '按上次做' : o ? o[1] : v), 'event'); };
const _actStrat20 = ACT.strat; ACT.strat = (v, b) => { if (+v === -2) { const id = b.dataset.k; G.strat = G.strat || {}; G.strat[id] = -2; glog('經營策略：' + STRATS[id].n + ' → 按上次做', 'event'); return; } return _actStrat20(v, b); };
const _incPick20 = ACT.incPick; ACT.incPick = (v, b) => { const kp = document.getElementById('inckeep'); G.incKeep = !!(kp && kp.checked); return _incPick20(v, b); };
const _bizSubs20b = PDEF.biz.subs; PDEF.biz.subs = () => _bizSubs20b().map(s => s[0] === 'strat' ? [s[0], s[1], (Object.keys(G.strat || {}).length + (G.dunAuto ? 1 : 0) + Object.values(G.incSt || {}).filter(v => v !== 'ask').length) || ''] : s);

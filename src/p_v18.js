/* v0.18.0：地圖撳車號去嗰架車所在嘅區、WASD 移地圖；時段運力「做唔做到」；上限運力同保障運力（營業承諾）；客戶分級策略 */

/* ---------- 地圖：撳車號 → 嗰架車而家喺邊區，地圖轉去嗰區 ----------
   用戶：「要求按一下那個圖表可以顯示當前那輛車在哪個區，而且地圖變成當前那個區的顯示」。
   出咗車：按車而家位置；未出車或者返咗倉：按佢下一個未送嘅站；都冇就按個倉。 */
function truckDistNow(i) { const P = G.plan, tk = P && P.trucks[i]; if (!tk) return { d: -1 };
  const r = truckPos(tk, i), moving = planLive() && G.t >= tk.dep && G.t < tk.ret;
  if (moving) { const d = distAt(r.p); if (d >= 0) return { d, why: '而家喺', st: r.st }; }
  const nx = tk.stops.map(oById).find(o => o && !/done|late|undel/.test(o.st)), c = nx && custOf(nx);
  if (c) { const d = custDist(c); if (d >= 0) return { d, why: moving ? '而家喺' : '下一站喺', st: r.st }; }
  return { d: distAt(nodeXY(depotNode())), why: '喺倉（', st: r.st }; }
ACT.mapSel = v => { const i = +v, P = G.plan; if (!P || !P.trucks[i]) return;
  if (MAP.sel === i && MAP.dist !== null) { MAP.sel = -1; mapDirty(); mapBaseDirty(); return; }   /* 再撳一次收返 */
  const w = truckDistNow(i); MAP.show[i] = 1;
  if (w.d >= 0) { MAP.dist = w.d; MAP.dline = distTrucks(w.d); MAP.dline[i] = 1; mapZoomDist(w.d); }
  MAP.sel = i; MAP.selW = w; mapDirty(); mapBaseDirty(); };
/* 分區側欄：揀咗車就喺頂寫佢喺邊區、列晒佢嘅站（呢區嘅站加粗）；佢唔係送呢區都照列喺「送呢區嘅車」頂 */
function selTruckHTML() { const P = G.plan, i = MAP.sel; if (!P || i < 0 || !P.trucks[i]) return ''; const tk = P.trucks[i], O = osmInit(), w = truckDistNow(i), nm = w.d >= 0 ? O.dist[w.d].nm : '–';
  return '<div class="mselt" style="--lc:' + LCOL[i % LCOL.length] + '"><div class="mselh"><button class="mlb" data-act="mapSel" data-v="' + i + '" style="--lc:' + LCOL[i % LCOL.length] + '" title="再撳收返"><b>' + (i + 1) + '</b></button><div><b>' + (i + 1) + ' 號車' + (w.why === '喺倉（' ? '喺倉（' + nm + '）' : w.why + nm) + '</b><small class="mpos" data-pos="' + i + '">' + (w.st || '') + '</small></div></div>' +
    (function () { const away = tk.stops.filter(id => { const c = custOf(oById(id)); return c && custDist(c) !== MAP.dist; }).length; return away ? '<p class="hint">' + (tk.stops.length - away) + ' 站喺呢區、' + away + ' 站喺其他區 <button class="mini ghost" data-act="mapSelAll">' + (MAP.selAll ? '只睇呢區' : '睇晒全部站') + '</button></p>' : ''; })() + '<ol class="mstops">' + tk.stops.map(id => { const o = oById(id), c = custOf(o); if (!c) return ''; const here = custDist(c) === MAP.dist; if (!here && !MAP.selAll) return '';
      return '<li draggable="' + (!truckLocked(i)) + '" data-oid="' + id + '" class="' + (o.lateW ? 'late' : '') + (/done|late|undel/.test(o.st) || stopDone(G.plan.trucks[i], id) ? ' done' : '') + (here ? ' here' : ' away') + '"><b>' + hm(o.eta) + '</b> ' + esc(c.name) + '<small>' + c.dist + ' · ' + winTxt(o, c) + ' · ' + STN[o.st] + '</small></li>'; }).join('') + '<li class="add" data-drop="' + i + '">＋ 拖站過嚟（放喺最尾）</li></ol></div>'; }
ACT.mapSelAll = () => { MAP.selAll = !MAP.selAll; mapDirty(); };
const _distSide18 = distSide; distSide = function () { const h = _distSide18(); if (MAP.dist === null || MAP.sel < 0) return h; const k = h.indexOf('<div class="mkpi">'); return k < 0 ? h : h.slice(0, k) + selTruckHTML() + h.slice(k); };

/* ---------- 地圖 WASD（同 3D 一樣）：撳住就郁，Shift 快啲；Q／E 縮放 ---------- */
MAP.keys = MAP.keys || {};
document.addEventListener('keydown', e => { if (!G || !G.mapOn) return; const tg = e.target; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)) return; if (document.getElementById('modal').classList.contains('show')) return;
  const k = e.key.toLowerCase(); if (!'wasdqe'.includes(k) || k.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return; MAP.keys[k] = 1; MAP.keyShift = e.shiftKey; e.preventDefault(); e.stopImmediatePropagation(); }, true);
document.addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (MAP.keys && MAP.keys[k]) { delete MAP.keys[k]; if (G && G.mapOn) e.stopImmediatePropagation(); } }, true);
addEventListener('blur', () => { MAP.keys = {}; });
function mapKeyStep(dt) { const K = MAP.keys; if (!K || !G || !G.mapOn) { MAP.keys = {}; return; } const vx = (K.d ? 1 : 0) - (K.a ? 1 : 0), vy = (K.s ? 1 : 0) - (K.w ? 1 : 0), z = (K.e ? 1 : 0) - (K.q ? 1 : 0); if (!vx && !vy && !z) return;
  const vb = MAP.vb, sp = (MAP.keyShift ? 1.6 : 0.8) * dt;   /* 每秒移大約 0.8 個畫面闊 */
  let x = vb[0] + vx * vb[2] * sp, y = vb[1] + vy * vb[3] * sp, w = vb[2], h = vb[3];
  if (z) { const f = Math.pow(z > 0 ? 0.35 : 2.8, dt), nw = clamp(w * f, 0.6, 90), kk = nw / w, cx = x + w / 2, cy = y + h / 2; w = nw; h = h * kk; x = cx - w / 2; y = cy - h / 2; }
  MAP.vb = [x, y, w, h]; MAP.settle = performance.now(); }
(function mapKeyLoop() { let last = performance.now(); (function f() { const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; try { mapKeyStep(dt); } catch (err) { } requestAnimationFrame(f); })(); })();

/* ---------- 上限運力、保障運力 ----------
   用戶：「我想知道目前的車隊能不能在該時間前完成運輸目標」「加入上限運力和保障運力，方便銷售明白企業能做到多少，而不會出現銷售説的話達成不了的情況」。
   一個收貨時限 w 之前（加 15 分鐘寬限）：
   - 上限運力：聽朝出得嘅每架車，由佢出車時間行到 w，按每站平均分鐘計最多送幾多站（一切順利）。
   - 保障運力：預咗一成車（最少一架）出唔到（病假、壞車），其餘遲 15 分鐘出、每站慢兩成（塞車、等收貨）。營業應該只承諾呢個數。
   - 要送（累計）：w 或之前要收貨嘅站。可以再接幾多＝之後每個時限「保障 − 要送」最細嗰個（早嘅站會食埋後面嘅時間）。全部係估算。 */
const CAP_W = [390, 420, 510, 630, 660, 840, 1020];   /* 06:30 07:00 08:30 10:30 11:00 14:00 17:00 */
const CAP_DROP = 0.1, CAP_SLOW = 1.2, CAP_LATE = 15;
function capPlan() { const P = G.plan; if (!P || !P.trucks || !P.trucks.length) return null;
  const key = P.day + '|' + P.trucks.map(k => k.stops.length + ':' + k.dep).join(',') + '|' + G.orders.length; if (G.capInfo && G.capInfo.key === key) return G.capInfo;
  const N = truckNeed(P.day), m = minPerStop(), dep0 = N.dep0, T = P.trucks.map(k => k.stops.length ? k.dep : dep0).sort((a, b) => a - b), nT = T.length, drop = nT > 1 ? Math.max(1, Math.round(nT * CAP_DROP)) : 0, TG = T.slice(drop);
  const capAt = (L, t, mm, add) => L.reduce((a, d) => a + Math.max(0, Math.floor((t - d - add) / mm)), 0);
  const stops = []; P.trucks.forEach(k => k.stops.forEach(id => { const o = oById(id); if (o) stops.push(o); }));
  const ws = [...new Set(CAP_W.concat(stops.map(winOf)))].sort((a, b) => a - b);
  const rows = ws.map(w => { const n = stops.filter(o => winOf(o) === w).length, D = stops.filter(o => winOf(o) <= w).length, late = stops.filter(o => winOf(o) === w && o.lateW).length;
    return { w, n, D, late, max: capAt(T, w + CAP_LATE, m, 0), g: Math.max(0, capAt(TG, w + CAP_LATE, m * CAP_SLOW, 15) - (nT === 1 ? Math.ceil(capAt(T, w + CAP_LATE, m, 0) * 0.1) : 0)) }; });
  for (let i = rows.length - 1; i >= 0; i--) { const r = rows[i], own = r.g - r.D; r.head = i === rows.length - 1 ? own : Math.min(own, rows[i + 1].head); r.headMax = Math.min(r.max - r.D, i === rows.length - 1 ? 1e9 : rows[i + 1].headMax); r.v = r.D <= r.g ? 'ok' : r.D <= r.max ? 'tight' : 'no'; }
  const cn = Math.max(1, liveCusts().length), perC = stops.length / cn;   /* 平均每間客每日幾多站 */
  return G.capInfo = { key, rows, m, nT, drop, dep0, T, perC, day: P.day, total: stops.length }; }
const CAPV = { ok: ['穩陣', 'st-ready'], tight: ['好緊', 'warn'], no: ['做唔到', 'bad'] };
function capChart(C) { const W = 660, H = 230, L = 40, R = 12, Tp = 14, B = 26, t0 = 240, t1 = 1080, last = C.rows[C.rows.length - 1], raw = Math.max(10, C.total * 1.3, Math.min(last.g * 1.05, C.total * 2)), stp = [5, 10, 20, 25, 50, 100, 200, 250, 500].find(x => raw / x <= 5) || 1000, ymax = Math.ceil(raw / stp) * stp;
  const X = t => L + (t - t0) / (t1 - t0) * (W - L - R), Y = v => Tp + (1 - Math.min(v, ymax) / ymax) * (H - Tp - B), m = C.m, cap = (L2, add, mm, t) => L2.reduce((a, d) => a + Math.max(0, Math.floor((t + CAP_LATE - d - add) / mm)), 0);
  const line = (L2, add, mm) => { let p = ''; for (let t = t0; t <= t1; t += 10) p += (p ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(cap(L2, add, mm, t)).toFixed(1); return p; };
  let dm = 'M' + X(t0) + ' ' + Y(0); C.rows.forEach(r => { if (!r.n) return; dm += 'L' + X(r.w).toFixed(1) + ' ' + Y(r.D - r.n).toFixed(1) + 'L' + X(r.w).toFixed(1) + ' ' + Y(r.D).toFixed(1); }); dm += 'L' + X(t1) + ' ' + Y(C.total);
  let g = ''; for (let v = 0; v <= ymax; v += stp) g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" class="cg"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" class="cy">' + Math.round(v) + '</text>';
  for (let t = 300; t <= t1; t += 120) g += '<text x="' + X(t) + '" y="' + (H - 8) + '" class="cx">' + hm(t) + '</text>';
  const pts = C.rows.filter(r => r.n).map(r => '<g class="cpt ' + r.v + '"><circle cx="' + X(r.w).toFixed(1) + '" cy="' + Y(r.D).toFixed(1) + '" r="5"/><title>' + hm(r.w) + ' 前：要送晒 ' + r.D + ' 站；保障 ' + r.g + '、上限 ' + r.max + ' → ' + CAPV[r.v][0] + '</title></g>').join('');
  return '<svg class="capc" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="累計要送嘅站同車隊運力">' + g + '<path d="' + line(C.T, 0, m) + '" class="cmax"/><path d="' + line(C.T.slice(C.drop), 15, m * CAP_SLOW) + '" class="cgd"/><path d="' + dm + '" class="cdm"/>' + pts + '</svg>' +
    '<div class="belg"><span><i style="background:#e8833a"></i>累計要送嘅站（要喺嗰個時間前送到）</span><span><i style="background:#4f8ff7"></i>上限運力</span><span><i class="dash" style="border-color:#3fb68b"></i>保障運力</span></div>'; }
function capTable(C, sales) { return '<div class="tw"><table class="capt"><tr><th>收貨時限</th><th>呢批</th><th>要送晒（累計）</th><th>保障運力</th><th>上限運力</th><th>做唔做到</th>' + (sales ? '<th>營業仲可以接</th>' : '<th>按排程會遲</th>') + '</tr>' +
  C.rows.filter(r => r.n || CAP_W.includes(r.w)).map(r => '<tr><td>' + hm(r.w) + ' 前</td><td class="num">' + r.n + '</td><td class="num"><b>' + r.D + '</b></td><td class="num">' + r.g + '</td><td class="num">' + r.max + '</td><td><span class="chip ' + CAPV[r.v][1] + '">' + CAPV[r.v][0] + '</span>' + (r.v === 'no' ? ' <small class="bad">差 ' + (r.D - r.max) + ' 站</small>' : '') + '</td>' +
    (sales ? '<td class="num ' + (r.head > 0 ? 'good' : 'bad') + '">' + (r.head > 0 ? r.head + ' 站（約 ' + Math.max(0, Math.floor(r.head / Math.max(0.2, C.perC))) + ' 間）' : '唔好再接') + '</td>' : '<td class="num' + (r.late ? ' bad' : '') + '">' + r.late + '</td>') + '</tr>').join('') + '</table></div>'; }
function capVerdict(C) { const bad = C.rows.filter(r => r.n && r.v === 'no'), tight = C.rows.filter(r => r.n && r.v === 'tight');
  if (bad.length) return '<div class="capv no"><b>做唔到：' + bad.map(r => hm(r.w) + ' 前差 ' + (r.D - r.max) + ' 站').join('、') + '</b><span>就算一切順利，聽朝 ' + C.nT + ' 架車都送唔晒。要加車、提早出車，或者請部分客改遲啲收貨。</span></div>';
  if (tight.length) return '<div class="capv tight"><b>做得到，但好緊：' + tight.map(r => hm(r.w) + ' 前').join('、') + '</b><span>一切順利先送得晒；有一架車出唔到或者塞車就會遲。保障運力以內先穩陣。</span></div>';
  return '<div class="capv ok"><b>聽朝每個時限都做得到（保障運力以內）</b><span>就算一成車出唔到、每站慢兩成，都送得晒。' + (C.rows.some(r => r.late) ? '排程仍然有站遲，係路線安排問題，唔係車唔夠。' : '') + '</span></div>'; }
function capHTML(sales) { const C = capPlan(); if (!C) return '<p class="empty">今晚截單（23:00）排完車先計到。</p>';
  return capVerdict(C) + (sales ? capTable(C, sales) + capChart(C) : capChart(C) + capTable(C, sales)) + '<p class="hint">上限運力：聽朝 ' + C.nT + ' 架車由出車時間行到時限（加 15 分鐘寬限），每站平均 ' + Math.round(C.m) + ' 分鐘（行車加落貨），一切順利最多送幾多站。保障運力：預咗 ' + C.drop + ' 架車出唔到、其餘遲 15 分鐘出、每站慢兩成。冇計車種、載貨量同路線遠近（估）。營業答應客之前睇「保障運力」，唔好用上限。</p>'; }
/* 時段運力：頂加「做唔做到」；舊嘅半個鐘柱狀圖收埋 */
const _slotHTML18 = slotHTML; slotHTML = function () { const h = _slotHTML18(), C = capPlan(); if (!C) return h;
  /* 次序：做唔做到 → 改善建議 → 兩個設定 → （收埋）每半個鐘柱狀圖同要幾多架車表 */
  const iS = h.indexOf('<h3>聽朝每個時段'), iA = h.indexOf('<h3>改善建議</h3>'), iB = h.indexOf('<div class="slotc">'); if (iS < 0 || iB < 0) return h;
  const cards = h.slice(0, iS), sum = h.slice(iS, iA > iS ? iA : iB), adv = iA > iS ? h.slice(iA, iB) : '', rest = h.slice(iB);
  return '<h3>聽朝車隊做唔做到（' + dateStr(C.day + 1).replace(/^\d+ 年 /, '') + '）</h3>' + capHTML(false) + adv + cards + '<details class="capmore"><summary>每半個鐘幾多架車喺路上、每個時限要幾多架車</summary>' + sum + rest + '</details>'; };
/* 生意 › 營業承諾 */
function promiseHTML() { const s = G.s, C = capPlan();
  const pol = '<div class="stcard"><b>營業只承諾保障運力</b> ' + seg2('capGuard', s.capGuard ? 1 : 0, [[1, '開'], [0, '關']]) +
    '<p class="hint">開咗：新客想要嘅收貨時間已經爆（超過保障運力），營業會提議佢改遲啲嘅時段（例如 10:30 前）。肯改嘅照做客（大約兩至四成，跟客類型），唔肯嘅就唔接。少咗新客，但答應咗嘅做得到。關咗：營業照接，車唔夠就遲，遲多咗客走得多、口碑跌。</p>' +
    (s.capFull ? '<p>上星期新客想要嘅時段有 <b>' + Math.round(s.capFull * 100) + '%</b> 已經超過保障運力' + (s.capGuard ? '，預計新客少 <b>' + Math.round((1 - (s.capLeadK || 1)) * 100) + '%</b>（估）' : '') + '。</p>' : '') + '</div>';
  return '<h3>營業承諾：企業做到幾多</h3><p class="hint">營業同客講「聽朝幾點前送到」之前，要知道車隊做唔做到。下面按聽朝張排程計：每個收貨時限之前，保障運力（穩陣做到）、上限運力（一切順利先做到），同埋而家已經答應咗幾多站。「仲可以接」已經計埋後面嘅時限（早嘅客會食埋後面嘅車時間）。</p>' + pol + (C ? capHTML(true) : '<p class="empty">今晚截單（23:00）排完車先計到。</p>'); }
const _bizSubs18 = PDEF.biz.subs; PDEF.biz.subs = () => { const L = _bizSubs18(), i = L.findIndex(x => x[0] === 'why'), C = G.plan ? capPlan() : null, b = C && C.rows.some(r => r.n && r.v === 'no') ? '做唔到' : C && C.rows.some(r => r.head <= 0 && r.n) ? '爆' : ''; L.splice(i + 1, 0, ['promise', '營業承諾', b]); return L; };
const _bizBody18 = PBODY.biz; PBODY.biz = sub => sub === 'promise' ? promiseHTML() : _bizBody18(sub);
/* 每週：新客想要嘅時段有幾多已經爆，引擎按「肯唔肯改時段」減新客（開咗先減） */
function capWeek() { const s = G.s, C = capPlan(), sc = SCEN[G.sc]; if (!C || !sc) { s.capFull = 0; s.capLeadK = 1; return; } let full = 0, keep = 0;
  for (const t in sc.newMix) { const w = winOfC({ win: CT[t] ? CT[t].win : '10:30' }), r = C.rows.find(x => x.w >= w) || C.rows[C.rows.length - 1]; if (r && r.head <= 0) { full += sc.newMix[t]; keep += sc.newMix[t] * Math.min(0.9, (TFLEX[t] || 0.2) * 1.4 + 0.1); } }
  s.capFull = full; s.capLeadK = s.capGuard ? 1 - (full - keep) : 1; }
const _weekHooks18 = weekHooks; weekHooks = function (when) { if (when === 'pre' && G && !G.title) try { capWeek(); } catch (e) { } _weekHooks18(when); };
/* 開咗：新客想要嘅時段爆咗，就改去最早仲有位嘅時段 */
const _makeCust18 = makeCust; makeCust = function (t, i, r) { const c = _makeCust18(t, i, r);
  try { if (G.s.capGuard && G.capInfo && !G.title && G.custs && G.custs.length) { const C = G.capInfo, w = winOfC(c), row = C.rows.find(x => x.w >= w);
    if (row && row.head <= 0) { const alt = C.rows.find(x => x.w > w && x.head > 0 && CAP_W.includes(x.w)); if (alt) { c.win = hm(alt.w) + ' 前'; c.moved = w; c.story = c.story || []; c.story.push({ day: G.day, t: Math.floor(G.t), txt: '營業按保障運力，傾咗由 ' + hm(w) + ' 前改做 ' + hm(alt.w) + ' 前收貨' }); } } } } catch (e) { }
  return c; };

/* ---------- 客戶分級策略 ----------
   用戶：「流失風險/信用和評分不同等級你看要不要給不同經營策略等等」。
   三條軸：流失風險（高中低，`custRisk`）、信用燈（紅黃綠，`credRisk`）、評分（平均星數）。每級揀一個做法，每星期自動照做：
   - 流失風險高：營業每週致電（15 分鐘）或者上門（45 分鐘、車費 $40）；中：致電；低：照常或者少啲跟（每間慳 6 分鐘，但走得多啲）。
   - 信用紅燈：沿用「紅燈自動做」；黃燈：信貸上限或者縮數期。
   - 評分低（平均 3.5 星以下）：主管致電補救（每月一次 20 分鐘、$100 補償）；評分高（4.5 星或以上）：請佢介紹新客（每間每週約 1.2% 機會介紹到一間，成功獎 $300）。
   效果（估）：致電少走 20%（高風險 25%）、上門 45%、補救 30%、少跟多走 15%。高風險客本身走嘅機會當中風險兩倍、低風險嘅五分一，引擎嘅流失率按呢個權重打折。
   營業時間加落引擎營業工作量：營業做唔切，跟客效果會被做唔切抵銷。 */
const SEGO = {
  rHi: { n: '流失風險高', opts: [['none', '照常'], ['call', '每週致電'], ['visit', '上門跟進']], rec: 'visit' },
  rMid: { n: '流失風險中', opts: [['none', '照常'], ['call', '每週致電']], rec: 'call' },
  rLo: { n: '流失風險低', opts: [['norm', '照常'], ['less', '少啲跟']], rec: 'norm' },
  cYel: { n: '信用黃燈', opts: [['none', '照常'], ['limit', '信貸上限'], ['tight', '縮數期']], rec: 'limit' },
  sLo: { n: '評分低（3.5 星以下）', opts: [['none', '照常'], ['recover', '主管致電補救']], rec: 'recover' },
  sHi: { n: '評分高（4.5 星或以上）', opts: [['none', '照常'], ['refer', '請佢介紹新客']], rec: 'refer' }
};
const SEG_MIN = { call: 15, visit: 45, less: -6, recover: 5 }, SEG_RED = { call: 0.2, visit: 0.45, less: -0.15, recover: 0.3 }, SEG_RW = { 高: 3, 中: 1.5, 低: 0.6 };
function segOf(c) { const st = c.stars && c.stars.length ? c.stars.reduce((a, b) => a + b, 0) / c.stars.length : null;
  return { r: custRisk(c)[0], cr: typeof credRisk === 'function' ? credLight(credRisk(c))[0] : '綠', st, s: st === null ? '' : st < 3.5 ? 'lo' : st >= 4.5 ? 'hi' : 'mid' }; }
function segPol() { return G.s.seg = G.s.seg || {}; }
function segCalc() { const P = segPol(), cs = liveCusts(); let W = 0, Wk = 0, min = 0, cost = 0, nHi = 0; const cnt = {};
  cs.forEach(c => { const g = segOf(c), w = SEG_RW[g.r] || 1, rk = g.r === '高' ? P.rHi : g.r === '中' ? P.rMid : P.rLo; let k = 1;
    if (rk && SEG_RED[rk] !== undefined) { k *= 1 - (rk === 'call' && g.r === '高' ? 0.25 : SEG_RED[rk]); min += SEG_MIN[rk]; if (rk === 'visit') cost += 40; }
    if (g.s === 'lo' && P.sLo === 'recover') { k *= 1 - SEG_RED.recover; min += SEG_MIN.recover; cost += 25; }
    if (g.s === 'hi') nHi++; W += w; Wk += w * k; });
  const lead = P.sHi === 'refer' ? nHi * 0.012 : 0; cost += lead * 300;
  return { churnK: W ? Wk / W : 1, h: min / 60, cost, lead, nHi, n: cs.length }; }
function segWeek() { const s = G.s, x = segCalc(); s.segChurnK = x.churnK; s.segH = Math.max(0, x.h); s.segLead = x.lead; if (x.cost > 1) oneOff(s, -Math.round(x.cost), '客戶分級策略：上門車費、補償、介紹獎賞'); }
const _weekHooks18b = weekHooks; weekHooks = function (when) { if (when === 'pre' && G && !G.title) try { segWeek(); } catch (e) { } _weekHooks18b(when);
  if (when === 'post' && G && !G.title) { const k = segPol().cYel; if (k === 'limit' || k === 'tight') { const ys = liveCusts().filter(c => !c.cred && credRisk(c) >= 32 && credRisk(c) < 60); ys.forEach(c => credDo(c, k)); if (ys.length) glog('分級策略：' + ys.length + ' 間信用黃燈客自動' + CRED_ACT[k].n, 'money'); } } };
function segHTML() { const P = segPol(), cs = liveCusts(), h = G.wk || {}, tot = cs.reduce((a, c) => a + (c.spend || 0), 0) || 1, x = segCalc();
  const grp = (f) => { const L = cs.filter(f); return { n: L.length, sh: L.reduce((a, c) => a + (c.spend || 0), 0) / tot }; };
  const row = (key, f, eff) => { const o = SEGO[key], g = grp(f), v = P[key] || o.opts[0][0];
    return '<div class="sgrow"><div class="sgl"><b>' + o.n + '</b><small>' + g.n + ' 間 · 佔營業額 ' + Math.round(g.sh * 100) + '%</small></div><div class="sgo">' + seg2('seg_' + key, v, o.opts.map(q => [q[0], q[1] + (q[0] === o.rec ? '（建議）' : '')])) + '</div><p class="hint">' + eff(v, g) + '</p></div>'; };
  const R = c => segOf(c);
  const risk = '<div class="sgcard"><h4>流失風險</h4><p class="hint">按錯單、遲到、星數同客類型執笠率計（客戶名單「流失風險」欄）。</p>' +
    row('rHi', c => R(c).r === '高', (v, g) => v === 'call' ? '營業每週打一次電話：問用得點、有冇問題。每週 ' + Math.round(g.n * 15 / 60) + ' 個鐘，呢班客走嘅機會少約四分一（估）。' : v === 'visit' ? '營業每週上門：見主廚、睇貨、即場處理投訴。每週 ' + Math.round(g.n * 45 / 60) + ' 個鐘、車費約 ' + fmt$(g.n * 40) + '，走嘅機會少約四成半（估）。最值得做：佢哋走嘅機會係低風險客五倍。' : '冇特別跟。呢班客最易走，通常係遲到、錯單多或者本身易執笠。') +
    row('rMid', c => R(c).r === '中', (v, g) => v === 'call' ? '每週致電，' + Math.round(g.n * 15 / 60) + ' 個鐘，走嘅機會少兩成（估）。' : '照常跟。') +
    row('rLo', c => R(c).r === '低', (v, g) => v === 'less' ? '每間每週少跟 6 分鐘，慳 ' + Math.round(g.n * 6 / 60) + ' 個鐘去搵新客；但呢班客走嘅機會多一成半（估）。' : '照常跟，佢哋係你嘅基本盤。') + '</div>';
  const cred = '<div class="sgcard"><h4>信用</h4><p class="hint">紅燈：好大機會出事（拖數、單量跌、要求延期）；黃燈：有少少訊號；綠燈：正常。</p>' +
    '<div class="sgrow"><div class="sgl"><b>信用紅燈</b><small>' + grp(c => R(c).cr === '紅').n + ' 間</small></div><div class="sgo">' + seg2('credAuto', G.credAuto || 0, [[0, '每次我決定'], [1, '縮數期（建議）'], [2, '改現金']]) + '</div><p class="hint">同「信用風險」分頁嘅「紅燈自動做」係同一個設定。縮數期欠款慢慢少一半；改現金最安全，但健康嘅客三成半會走。</p></div>' +
    row('cYel', c => R(c).cr === '黃', (v, g) => v === 'limit' ? '欠到上限就停貨；健康嘅客只有 5% 會唔開心（估）。黃燈好多係假訊號，用上限最溫和。' : v === 'tight' ? '數期縮到 7 日，欠款少一半；但健康嘅客一成二會轉第二間（估）。' : '照常，等變紅燈先做。') +
    '<div class="sgrow"><div class="sgl"><b>信用綠燈</b><small>' + grp(c => R(c).cr === '綠').n + ' 間</small></div><p class="hint">照常數期。唔建議為咗搶客放長數期：餐廳執笠潮，欠得耐壞帳風險高。</p></div></div>';
  const rate = '<div class="sgcard"><h4>評分</h4><p class="hint">每次送貨之後客人畀嘅星數平均；未評過分嘅唔計。</p>' +
    row('sLo', c => R(c).s === 'lo', (v, g) => v === 'recover' ? '主管每月打一次電話道歉、了解問題，送 $100 補償券（每週約 ' + Math.round(g.n * 5 / 60 * 10) / 10 + ' 個鐘、' + fmt$(g.n * 25) + '）。走嘅機會少三成（估）；配合「服務補救」開關更好。' : '冇特別處理，佢哋會記住最差嗰次（峰終定律）。') +
    row('sHi', c => R(c).s === 'hi', (v, g) => v === 'refer' ? '請滿意嘅客介紹同行：每間每週約 1.2% 機會介紹到一間新客（估），成功每間獎 $300。預計每週多 ' + (g.n * 0.012).toFixed(1) + ' 間新客。' : '照常。滿意嘅客係最好嘅宣傳，可以考慮請佢哋介紹。') + '</div>';
  const spare = h.cap && h.need ? Math.max(0, h.cap.cs - h.need.cs + (G.s.segH || 0)) : null, over = spare !== null && x.h > spare + 0.5;
  const sum = '<div class="kcs"><div class="kc"><span>營業每週要多</span><b>' + Math.round(x.h * 10) / 10 + ' 個鐘</b><i>' + (spare !== null ? '上星期營業有 ' + Math.round(spare) + ' 個鐘空' : '') + '</i></div><div class="kc"><span>每週開支</span><b>' + fmt$(Math.round(x.cost)) + '</b><i>車費、補償、介紹獎賞</i></div><div class="kc"><span>流失率</span><b>' + (Math.abs(1 - x.churnK) < 0.005 ? '冇變' : (x.churnK < 1 ? '少 ' : '多 ') + Math.abs(Math.round((1 - x.churnK) * 100)) + '%') + '</b><i>同全部照常比（估）</i></div><div class="kc"><span>介紹新客</span><b>' + x.lead.toFixed(1) + ' 間</b><i>每週（估）</i></div></div>' +
    (over ? '<p class="warn">營業時間唔夠：要多 ' + Math.round(x.h) + ' 個鐘，但上星期得 ' + Math.round(spare) + ' 個鐘空。做唔切嘅部分會由老闆頂或者跟唔到，效果打折。可以請營業、部署「銷售同客服」AI，或者高風險改致電。</p>' : '');
  return '<h3>客戶分級策略</h3><p class="hint">唔同等級嘅客用唔同做法，每星期一自動照做（下星期一生效）。數字係估算，引擎按每級客走嘅機會打折，營業時間計入營業工作量。</p>' + sum + '<div class="sgcards">' + risk + cred + rate + '</div>'; }
const _custSubs18 = PDEF.cust.subs; PDEF.cust.subs = () => { const L = _custSubs18(), i = L.findIndex(x => x[0] === 'cred'), P = segPol(), n = Object.keys(SEGO).filter(k => P[k] && P[k] !== SEGO[k].opts[0][0]).length; L.splice(i, 0, ['seg', '分級策略', n ? n + ' 項' : '']); return L; };
const _custBody18 = PBODY.cust; PBODY.cust = sub => sub === 'seg' ? segHTML() : _custBody18(sub);
const _set18 = ACT.set; ACT.set = (v, b) => { const k = b && b.dataset.k;
  if (k === 'capGuard') { G.s.capGuard = +v ? 1 : 0; glog('營業只承諾保障運力：' + (+v ? '開（爆咗嘅時段會提議新客改時間）' : '關'), 'cust', { toast: 1 }); return; }
  if (k && k.indexOf('seg_') === 0) { const kk = k.slice(4); if (!SEGO[kk]) return; segPol()[kk] = v; const o = SEGO[kk].opts.find(q => q[0] === v); glog('客戶分級策略：' + SEGO[kk].n + ' → ' + (o ? o[1] : v) + '（下星期一生效）', 'cust'); return; }
  return _set18(v, b); };
if (typeof SUB_GROUP === 'object') { SUB_GROUP.cust = { list: '客', seg: '風險同策略' }; }   /* 分級策略排喺信用風險前面，組名由佢開始 */
if (typeof FKW === 'object') { FKW['cust.seg'] = '分級 策略 流失風險 信用 評分 上門 致電 介紹 補救'; FKW['biz.promise'] = '營業 承諾 保障運力 上限運力 做唔做到 接幾多'; FKW['space.slot'] += ' 保障運力 上限運力 做唔做到'; }

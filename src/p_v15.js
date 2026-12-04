/* v0.16.0：每日按單量自動調車、時段運力、分段送貨收費。
   用戶 12-04：「每天收到的訂單都不一樣，能不能每天都自動排，而且你替我新增功能，讓我看到每個時間段被調動的運力和所需的車輛，
   同時加入二段/三段式收費表，如果運力需求高的時候要求送貨就是原價，如果晚一點就是95折/9折之類的，替我看市場上有沒有這樣做的，或者你提出改善方案」 */

/* 收貨時限嘅字：乾貨部分、慢送（打折）、正常 */
winTxt = function (o, c) { if (!o) return '要 ' + (c ? c.win : ''); const src = o.part ? G.orders.find(x => x.id === o.of) : o, T = TIERS[(G.s && G.s.tier) || 'flat'];
  if (o.part === 'dry') return '乾貨 ' + hm(winOf(o)) + ' 前';
  if (src && src.slot) { const x = Object.values(TIERS).map(t => t.slots).flat().find(s => s.k === src.slot && s.t === src.winT) || { n: '慢送', d: src.disc || 0 }; return x.n.replace(/ \d\d:\d\d 前$/, '') + ' ' + hm(src.winT) + ' 前（' + (10 - Math.round((src.disc || 0) * 100) / 10) + ' 折）'; }
  return '要 ' + (c ? c.win : ''); };

/* 平均每站用幾多分鐘（行車＋落貨），用上一次排車計；未有就當 14 分鐘（估） */
function minPerStop() { const P = G.plan; if (!P || !P.trucks) return 14; let m = 0, n = 0; P.trucks.forEach(t => { if (t.stops.length >= 5 && t.ret > t.dep) { m += t.ret - t.dep; n += t.stops.length; } }); return n ? clamp(m / n, 8, 25) : 14; }
/* 聽朝每個收貨時限要幾多架車：喺時限之前要送完嘅站 × 每站分鐘 ÷（時限 − 出車時間） */
function truckNeed(day) { const os = G.orders.filter(o => o.day === day && !o.miss && !(typeof outOrder === 'function' && outOrder(o)));
  const m = minPerStop(), dep0 = loadStart() + 35, ws = os.map(o => winOf(o) + 15).sort((a, b) => a - b), byW = []; let need = 0;
  ws.forEach((w, i) => { const n = (i + 1) * m / Math.max(20, w - dep0); need = Math.max(need, n); const last = byW[byW.length - 1]; if (last && last[0] === w) { last[1]++; last[2] = i + 1; last[3] = n; } else byW.push([w, 1, i + 1, n]); });
  return { need: Math.ceil(need - 0.05), byW, m, dep0, n: os.length }; }
function ownCold(day) { const dv = driversFor(day), cold = G.s.veh.filter(k => (VCLS[k] || 'frz') !== 'dry').length; return Math.max(0, Math.min(dv.n - G.s.veh.filter(k => VCLS[k] === 'dry').length, cold, G.s.useV || 99)); }
/* 每日自動調車：截單排車之前，按聽朝單量決定日租幾多架車連司機（0 至 8 架） */
function autoHire(day) { const N = truckNeed(day), own = ownCold(day), n = clamp(N.need - own, 0, 8); G.dayHire = { day, n, need: N.need, own };
  const L = G.dayHireLog = G.dayHireLog && !Array.isArray(G.dayHireLog) ? G.dayHireLog : {}, prev = L[day]; L[day] = n; Object.keys(L).map(Number).sort((x, y) => x - y).slice(0, -14).forEach(k => delete L[k]);
  if (prev === n) return n;   /* 同一晚重新排、租車數冇變就唔再寫日誌 */
  glog('每日自動調車：聽朝要大約 ' + N.need + ' 架車（' + N.n + ' 站），自己有 ' + own + ' 架' + (n ? '，日租 ' + n + ' 架連司機（' + fmt$(n * HIRE_DAY) + '）' : '，唔使租車'), 'order'); return n; }
const _buildPlan16 = buildPlan; buildPlan = function (day) { if (G.s.dayAuto && !G._fleetN && !(G.dayHire && G.dayHire.day === day && G.dayHire.lock)) autoHire(day); return _buildPlan16.apply(this, arguments); };
/* 引擎每星期計錢：用上星期每日自動租車嘅平均 */
const _weekHooks16 = weekHooks; weekHooks = function (when) { _weekHooks16(when); if (when === 'pre' && G.s.dayAuto) { const L = Object.values(G.dayHireLog || {}).slice(-6); G.s.hireV = L.length ? L.reduce((a, b) => a + b, 0) / L.length : 0; } };
const _shadowSync16 = shadowSync; shadowSync = function () { _shadowSync16(); if (G.sh) { G.sh.tier = G.s.tier || 'flat'; } };

/* ---------- 空間 › 時段運力 ---------- */
function slotHTML() {
  const P = G.plan, s = G.s, day = P ? P.day : G.day, N = truckNeed(day), tst = tierStats(s), h = G.wk || {}, T0 = 240, T1 = 1080, step = 30;
  const tier = s.tier || 'flat', revM = (h.rev || 0) * WPM;
  const autoCard = '<div class="stcard"><b>每日自動調車</b> ' + seg2('dayAuto', s.dayAuto ? 1 : 0, [[1, '開'], [0, '關']]) +
    '<p class="hint">開咗：每晚截單排車之前，按聽朝張單嘅數量同收貨時限計要幾多架車；自己車唔夠就日租凍車連司機（每架每日 ' + fmt$(HIRE_DAY) + '，估），單少就唔租。關咗就用「車隊」嗰度每星期定嘅租車數。</p>' +
    (s.dayAuto && G.dayHire ? '<p>今晚：要大約 <b>' + G.dayHire.need + '</b> 架，自己有 <b>' + G.dayHire.own + '</b> 架，租 <b>' + G.dayHire.n + '</b> 架。</p>' : '') + '</div>';
  const tierCard = '<div class="stcard"><b>分段送貨收費</b> ' + seg2('tier', tier, Object.keys(TIERS).map(k => [k, TIERS[k].n])) +
    '<p class="hint">' + TIERS[tier].d + '。聽日收單起生效；客自己揀，趕住用嘅（酒樓、酒店朝早要貨）好少會轉。</p>' +
    (TIERS[tier].slots.length ? '<p>預計：每星期約 <b>' + Math.round(tst.shift * 100) + '%</b> 單轉去慢送；營業額少 <b>' + (tst.disc * 100).toFixed(1) + '%</b>（每月約 ' + fmtK(revM * tst.disc / Math.max(0.001, 1 - tst.disc)) + '）；繁忙時段遲到估計少 <b>' + Math.round(Math.min(0.9, tst.shift * 1.2) * 100) + '%</b>。每類客肯唔肯轉係估算。</p>' : '<p class="hint">試吓「兩段」或者「三段」：繁忙時段嘅車唔夠，10:30 之後啲車又閒住。</p>') + '</div>';
  if (!P || !P.trucks.length) return autoCard + tierCard + '<p class="empty">今晚截單（23:00）排完車先有時段圖。</p>';
  /* 每 30 分鐘：喺路上嘅車、呢段時間要送到嘅站 */
  const slots = []; for (let t = T0; t < T1; t += step) { const on = P.trucks.filter(k => k.stops.length && k.dep <= t + step / 2 && k.ret > t + step / 2).length, due = P.trucks.reduce((a, k) => a + k.stops.filter(id => { const o = oById(id); if (!o) return false; const w = winOf(o); return w > t && w <= t + step; }).length, 0), done = P.trucks.reduce((a, k) => a + k.stops.filter(id => { const o = oById(id); return o && o.eta > t && o.eta <= t + step; }).length, 0); slots.push({ t, on, due, done }); }
  const mxOn = Math.max(1, ...slots.map(x => x.on), N.need), mxS = Math.max(1, ...slots.map(x => Math.max(x.due, x.done)));
  const chart = '<div class="slotc">' + slots.map(x => '<div class="sc" title="' + hm(x.t) + '–' + hm(x.t + step) + '：' + x.on + ' 架車喺路上；' + x.done + ' 站送到；' + x.due + ' 站要喺呢段前送到"><div class="bars"><i class="on" style="height:' + (x.on / mxOn * 100).toFixed(0) + '%"></i><i class="dn" style="height:' + (x.done / mxS * 100).toFixed(0) + '%"></i><i class="du" style="height:' + (x.due / mxS * 100).toFixed(0) + '%"></i></div>' + (x.t % 60 === 0 ? '<span>' + hm(x.t).slice(0, 2) + '</span>' : '<span></span>') + '</div>').join('') + '<em class="need" style="bottom:calc(18px + ' + (N.need / mxOn * 100 * 0.86).toFixed(1) + '%)" title="要 ' + N.need + ' 架車先送得切"></em></div>' +
    '<div class="belg"><span><i style="background:#4f8ff7"></i>喺路上嘅車</span><span><i style="background:#3fb68b"></i>送到嘅站</span><span><i style="background:#e8833a"></i>要喺呢段前送到嘅站</span><span><i style="background:#f0c36a"></i>要幾多架車（虛線）</span></div>';
  /* 每個收貨時限 */
  const byTk = w => P.trucks.filter(k => k.stops.some(id => { const o = oById(id); return o && winOf(o) + 15 === w; })).length, lateW = w => P.trucks.reduce((a, k) => a + k.stops.filter(id => { const o = oById(id); return o && o.lateW && winOf(o) + 15 === w; }).length, 0);
  const rows = N.byW.map(r => '<tr><td>' + hm(r[0] - 15) + ' 前</td><td class="num">' + r[1] + '</td><td class="num">' + r[2] + '</td><td class="num"><b>' + Math.ceil(r[3] - 0.05) + '</b></td><td class="num">' + byTk(r[0]) + '</td><td class="num' + (lateW(r[0]) ? ' bad' : '') + '">' + lateW(r[0]) + '</td></tr>').join('');
  const peak = N.byW.reduce((a, r) => r[3] > a[3] ? r : a, N.byW[0] || [0, 0, 0, 0]), have = P.trucks.filter(k => k.stops.length).length, after = slots.filter(x => x.t >= 630 && x.t < 900), avgAfter = after.length ? after.reduce((a, x) => a + x.on, 0) / after.length : 0;
  const sum = '<div class="kcs"><div class="kc"><span>要幾多架車</span><b>' + N.need + '</b><i>最緊係 ' + hm(peak[0] - 15) + ' 前嗰批</i></div><div class="kc"><span>聽朝出車</span><b>' + have + '</b><i>' + (P.trucks.filter(k => k.hire).length ? '包括日租 ' + P.trucks.filter(k => k.hire).length + ' 架' : '自己車') + '</i></div><div class="kc"><span>10:30 至 15:00 平均</span><b>' + avgAfter.toFixed(1) + ' 架</b><i>喺路上；其餘閒住</i></div><div class="kc"><span>每站平均</span><b>' + Math.round(N.m) + ' 分鐘</b><i>行車加落貨</i></div></div>';
  return autoCard + tierCard + '<h3>聽朝每個時段（' + dateStr(day + 1).replace(/^\d+ 年 /, '') + '）</h3>' + sum + chart +
    '<h3>每個收貨時限要幾多架車</h3><div class="tw"><table><tr><th>收貨時限</th><th>站數</th><th>累計</th><th>要幾多架車</th><th>有幾多架車送呢批</th><th>會遲</th></tr>' + rows + '</table></div>' +
    '<p class="hint">「要幾多架車」＝喺呢個時限之前要送完嘅站 × 每站平均 ' + Math.round(N.m) + ' 分鐘 ÷（時限 − 大約 ' + hm(N.dep0) + ' 出車）。最大嗰個就係聽朝要幾多架車先唔遲（估）；未計路線、車種同上落貨位。' + (N.need > have ? '<b class="warn">車唔夠：可以開「每日自動調車」、外判、提早裝車，或者用分段收費將啲單移去 10:30 之後。</b>' : '') + '</p>'; }
const _spaceSubs16 = PDEF.space.subs; PDEF.space.subs = () => { const L = _spaceSubs16(), i = L.findIndex(x => x[0] === 'load'); L.splice(i + 1, 0, ['slot', '時段運力', G.s.tier && G.s.tier !== 'flat' ? TIERS[G.s.tier].n + '收費' : G.s.dayAuto ? '自動' : '']); return L; };
const _spaceBody16 = PBODY.space; PBODY.space = sub => sub === 'slot' ? (typeof n9 === 'function' ? '' : '') + slotHTML() : _spaceBody16(sub);
const _set16 = ACT.set; ACT.set = (v, b) => { const k = b && b.dataset.k;
  if (k === 'dayAuto') { G.s.dayAuto = +v ? 1 : 0; G.dayHire = null; glog(+v ? '開咗每日自動調車：每晚按聽朝單量決定租幾多架車' : '關咗每日自動調車，用返每星期定嘅租車數', 'order', { toast: 1 }); if (typeof replanIf === 'function') replanIf('改咗自動調車'); return; }
  if (k === 'tier') { G.s.tier = v; glog('送貨收費改做「' + TIERS[v].n + '」：' + TIERS[v].d + '（聽日收單起）', 'money', { toast: 1 }); return; }
  return _set16(v, b); };
if (typeof SUB_GROUP === 'object') SUB_GROUP.space = { ov: '倉', fleet: '車', slot: '時段' };
if (typeof FKW === 'object') FKW['space.slot'] = '時段 運力 要幾多架車 自動調車 日租 分段收費 95折 9折 慢送 高峰';

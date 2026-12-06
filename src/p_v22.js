/* v0.22.0：營運真實（畫面同錢對得上、司機工時同疲勞、隧道費、回程提貨入存貨、冇收到貨改聽日、對照店同步）
   用戶：「全部做」（上一輪我建議：畫面同錢對得上、司機每日工時上限同疲勞、按時段收隧道費、回程提貨入存貨、冇收到貨改聽日、對照店跟第二轉同提貨、平衡） */

/* ---------- 司機每日工時 ----------
   運輸署《非專營公共巴士司機工作及休息時間指引》：每日當值最長 14 小時、駕駛最長 11 小時；專營巴士更次 12 小時。
   貨車司機冇法定上限，遊戲用 12 個鐘做預設（由開始裝車計，估），玩家可以揀 10–14。
   超過上限唔會再排第二轉或者回程提貨；朝早嗰轉本身已經超過就標紅（要加車或者加人）。
   做咗 8.25 個鐘之後按 1.5 倍補水；做咗 10 個鐘之後嘅站叫「攰站」：錯單機會多 5%，泊車刮花機會 0.15%（每次 $3,000–8,000）。全部估算。 */
const DRV_OPT = [10, 11, 12, 13, 14], FAT_H = 10, FAT_ERR = 0.05, FAT_ACC = 0.0015, OT_K = 1.5;
function drvMax() { return (G && G.s && G.s.drvMax) || 12; }
function drvStart() { return loadStart(); }
function drvEnd(tk) { return drvStart() + drvMax() * 60; }
function drvPay(tk) { const p = tk && tk.drv && G.s.staff.find(x => x.name === tk.drv); return p ? p.pay : 22000; }
function drvShift(tk) { if (!tk || !tk.stops.length || !tk.tl || !tk.tl.length) return null; const s0 = drvStart(), end = tk.ret || tk.tl[tk.tl.length - 1].t1; let toll = 0, tq = 0; const tun = [];
  tk.tl.forEach(x => { if (x.k !== 'd') return; const r = routeN(x.a, x.b); toll += r.toll || 0; (r.tun || []).forEach(n => tun.push(n)); tq += x.tq || 0; });
  const os = tk.stops.map(oById).filter(Boolean), fat = os.filter(o => !o.undel && o.arr - s0 > FAT_H * 60).length, otH = tk.hire ? 0 : Math.max(0, end - s0 - BH_SHIFT) / 60;
  return { s0, end, h: (end - s0) / 60, toll, tun, tq, fat, otH, ot$: otH * drvPay(tk) / 26 / 8.25 * OT_K, over: end > drvEnd(tk) + 1, hire: !!tk.hire }; }

/* ---------- 隧道：繁忙時段過海排隊 ----------
   貨車隧道費全日劃一（見 p_map TOLL_GV），所以冇得靠時段慳錢；但繁忙時段（星期一至六 07:30–10:15、16:30–19:00）過海要排隊（估：紅隧 15、東隧 10、西隧 5 分鐘；獅子山 8、大老山 5、城門 3）。 */
const TUNQ = { '海底隧道': 15, '東區海底隧道': 10, '西區海底隧道': 5, '獅子山隧道': 8, '大老山隧道': 5, '城門隧道': 3 };
function peakAt(t) { return (t >= 450 && t < 615) || (t >= 990 && t < 1140); }
function tunQ(p, q, t) { if (!peakAt(t)) return 0; const r = routeN(p, q); if (!r.tun || !r.tun.length) return 0; return r.tun.reduce((a, n) => Math.max(a, TUNQ[n] || 0), 0); }

/* ---------- 攰站：送到前一刻先決定（固定種子） ---------- */
function fatTick() { if (!delivDay(G.day)) return; const P = G.plan; if (!P || P.day !== G.day - 1) return; const s0 = drvStart();
  G.orders.forEach(o => { if (o.day !== G.day - 1 || o.st !== 'out' || o.fatC || !o.eta || G.t < o.eta - 20) return; o.fatC = 1; const tk = P.trucks[o.truck]; if (o.undel || !tk || tk.hire || o.eta - s0 <= FAT_H * 60) return;
    if (grng(o.id * 41 + 9)() < FAT_ERR && !o.err) { o.err = true; o.fatE = 1; const c = custOf(o); glog((o.truck + 1) + ' 號車司機做咗 ' + ((o.eta - s0) / 60).toFixed(1) + ' 個鐘，攰到點錯貨：' + (c ? c.name : '') + ' 要補送', 'order'); }
    if (grng(o.id * 43 + 1)() < FAT_ACC) { const amt = 3000 + Math.round(grng(o.id * 47 + 3)() * 50) * 100; oneOff(G.s, -amt, '車：司機攰泊車刮花（估）'); G.fatAcc = (G.fatAcc || 0) + 1; glog((o.truck + 1) + ' 號車司機做咗 ' + ((o.eta - s0) / 60).toFixed(1) + ' 個鐘，泊車刮花，維修 ' + fmt$(amt), 'money', { toast: 1 }); } }); }

/* ---------- 每日 21:00 結算：地圖實際結果、工時、隧道費、冇收到貨改聽日 ---------- */
const REDO_CX = 0.15;   /* 冇收到貨嘅客有幾多唔再要（估） */
/* 同一間客聽日本身有單：併入嗰張（同一個站，加行數同金額），唔會多一個站；冇先開新單 */
function redoOrder(o) { const day = delivDay(G.day + 1) ? G.day : G.day + 1, at = day === G.day ? Math.max(Math.ceil(G.t), 840) + 1 : 840;
  const x = G.orders.find(y => y.day === day && y.cid === o.cid && !y.miss && y.st !== 'miss' && !y.out); if (x) { x.val += o.val; x.lines += o.lines; x.redoM = (x.redoM || 0) + 1; return x; }
  if (day !== G.day) { (G.redoQ = G.redoQ || []).push({ day, o: { id: o.id, cid: o.cid, ch: o.ch, lines: o.lines, val: o.val, slot: o.slot, winT: o.winT, disc: o.disc } }); return null; }   /* 聽日唔送貨：等嗰日收單先併 */
  const n = { id: G.oid++, day, cid: o.cid, at, ch: o.ch, lines: o.lines, val: o.val, st: 'wait', proc: at + 5, by: '你', redo: o.id, miss: false, err: false, short: false, late: false, undel: false };
  ['slot', 'winT', 'disc'].forEach(k => { if (o[k] !== undefined) n[k] = o[k]; }); G.orders.push(n); return n; }
const _genOrders22 = genOrders; genOrders = function (day) { const L = _genOrders22.apply(this, arguments); if (!G.redoQ || !G.redoQ.length) return L; const keep = [];
  G.redoQ.forEach(q => { if (q.day !== day) { if (q.day > day) keep.push(q); return; } const o = q.o, x = L.find(y => y.cid === o.cid && !y.miss);
    if (x) { x.val += o.val; x.lines += o.lines; x.redoM = (x.redoM || 0) + 1; return; } const n = { id: G.oid++, day, cid: o.cid, at: 841, ch: o.ch, lines: o.lines, val: o.val, st: 'wait', proc: 846, by: '你', redo: o.id, miss: false, err: false, short: false, late: false, undel: false };
    ['slot', 'winT', 'disc'].forEach(k => { if (o[k] !== undefined) n[k] = o[k]; }); L.unshift(n); }); G.redoQ = keep; return L; };
function dayLog22(day) { if (!delivDay(day) || G.dLog22 === day) return; const P = G.plan; if (!P || P.day !== day - 1) return; G.dLog22 = day;
  const O = G.obs = G.obs || { n: 0, late: 0, und: 0, re: 0, cx: 0, inc: 0, fat: 0, days: 0 }; let re = 0, cx = 0;
  G.orders.forEach(o => { if (o.day !== day - 1 || o.miss || o.out || o.redo2) return; if (!['done', 'late', 'undel'].includes(o.st)) return; O.n++; if (o.st === 'late') O.late++; if (o.fatE) O.fat++;
    if (o.st === 'undel') { O.und++; o.redo2 = 1; const c = custOf(o); if (grng(o.id * 53 + 11)() < REDO_CX) { cx++; O.cx++; if (c) custStory(c, '冇收到貨，改咗搵第二間（呢張單冇咗）'); } else { re++; O.re++; redoOrder(o); if (c) custStory(c, '冇收到貨，已經改咗聽日再送（今晚截單一齊執）'); } } });
  O.days++; O.inc += G.incTodayN || 0; G.incTodayN = 0;
  if (re + cx) glog('今日冇送到 ' + (re + cx) + ' 張：' + re + ' 張改咗聽日再送（今晚截單一齊執）' + (cx ? '，' + cx + ' 間客唔要咗' : ''), 'order', { toast: 1 });
  const L = P.trucks.map(drvShift).filter(Boolean), sum = f => L.reduce((a, x) => a + f(x), 0), tun = {};
  L.forEach(x => x.tun.forEach(n => tun[n] = (tun[n] || 0) + 1));
  G.drvLog = G.drvLog || {}; G.drvLog[day] = { toll: sum(x => x.toll), ot$: sum(x => x.ot$), otH: sum(x => x.otH), fat: sum(x => x.fat), over: L.filter(x => x.over).length, tq: sum(x => x.tq), stops: P.trucks.reduce((a, tk) => a + tk.stops.length, 0), tun }; }

/* 回程提貨返到倉：計入存貨（嗰類貨喺途嘅少咗） */
function bhArrive() { const P = G.plan; if (!P || !P.bh || P.day !== G.day - 1 || !delivDay(G.day)) return; G.bhIn = G.bhIn || {}; G.bhInK = G.bhInK || {};
  P.bh.trips.forEach(tr => { const tk = P.trucks[tr.i], key = P.day + '|' + tr.i + '|' + tr.site; if (!tk || G.bhInK[key] || !(G.t >= (tk.ret || 1e9))) return; G.bhInK[key] = 1; const x = BH_SITES.find(y => y.id === tr.site); if (!x) return;
    x.cat.forEach(c => G.bhIn[c] = (G.bhIn[c] || 0) + tr.val / x.cat.length); (G.bhInL = G.bhInL || []).unshift({ day: G.day, t: tk.ret, i: tr.i, n: x.n, box: tr.box, val: tr.val }); if (G.bhInL.length > 20) G.bhInL.pop();
    glog((tr.i + 1) + ' 號車提貨返到倉：' + x.n + ' ' + tr.box + ' 箱（' + fmtK(tr.val) + '）入咗存貨', 'order'); }); }

const _tick22 = tick; tick = function (dt) { const t0 = G.t, d0 = G.day; try { if (!G.title) fatTick(); } catch (e) { console.warn('fat', e); } _tick22.apply(this, arguments);
  try { if (G.title) return; if ((G.day === d0 && t0 < 1260 && G.t >= 1260) || (G.day !== d0 && t0 < 1260)) dayLog22(d0); bhArrive(); } catch (e) { console.warn('v22', e); } };
const _incApply22 = incApply; incApply = function () { G.incTodayN = (G.incTodayN || 0) + 1; return _incApply22.apply(this, arguments); };

/* ---------- 每星期：撈入引擎、對照店同步 ---------- */
function week22() { const s = G.s, O = G.obs, L = Object.values(G.drvLog || {}), h = s.hist[s.hist.length - 1] || {};
  G.obsLast = null;
  /* 用最近兩個星期一齊計，一日爆咗（例如連環突發）唔會令成個星期嘅錢大起大落 */
  const Q = O ? [O].concat(G.obsPrev && G.obsPrev.n ? [G.obsPrev] : []) : [], qn = Q.reduce((a, x) => a + x.n, 0), qs = f => Q.reduce((a, x) => a + f(x), 0); G.obsPrev = O && O.n ? Object.assign({}, O) : G.obsPrev;
  if (O && O.n >= 12 && !G.noObs) { s.obsLate = Math.min(0.6, qs(x => x.late + x.re) / qn); s.obsUnd = Math.min(0.5, qs(x => x.cx) / qn); s.playAdj = 0;
    G.obsLast = { n: O.n, late: O.late, re: O.re, cx: O.cx, und: O.und, inc: O.inc, fat: O.fat, days: O.days, obsLate: s.obsLate, obsUnd: s.obsUnd, eng: s.lateEng === undefined ? h.lateRate : s.lateEng, engU: h.f ? 1 - h.f.drv : 0, w: s.week }; }
  G.obs = { n: 0, late: 0, und: 0, re: 0, cx: 0, inc: 0, fat: 0, days: 0 };
  if (L.length) { const days = G.days7 ? 7 : 6, k = days / L.length, st = L.reduce((a, x) => a + x.stops, 0), sm = f => L.reduce((a, x) => a + f(x), 0);
    s.tollPer = st ? sm(x => x.toll) / st : 0; s.xOT = Math.round(sm(x => x.ot$) * k); s.fatX = st ? sm(x => x.fat) / st * 0.5 : 0;
    G.drvWk = { toll: Math.round(sm(x => x.toll) * k), ot: s.xOT, otH: sm(x => x.otH) * k, fat: sm(x => x.fat), over: sm(x => x.over), tq: sm(x => x.tq), days: L.length, acc: G.fatAcc || 0, w: s.week }; G.fatAcc = 0; }
  s.xVeh = (s.t2Fuel || 0) + (s.bhFuel || 0);
  G.drvLog = {}; G.bhIn = {}; G.bhInK = {};
  /* 對照店：第二轉、回程提貨（人手約，每日最多兩轉）、隧道費、補水、攰站都跟；冇計路上突發同地圖實際結果 */
  const S = G.sh; if (S) { const ho = (S.hist[S.hist.length - 1] || {}).orders, mo = h.orders, r = ho && mo ? clamp(ho / mo, 0.3, 3) : 1, man = s.bhTrips ? Math.min(1, 2 / s.bhTrips) : 1;
    S.trip2Gain = trip2On() ? s.trip2Gain || 0 : 0; S.bhCogs = (s.bhCogs || 0) * man; S.bhH = bhOn() && s.bhTrips ? Math.min(s.bhTrips, 2) * (G.days7 ? 7 : 6) * 15 / 60 : 0;
    S.tollPer = s.tollPer || 0; S.xOT = Math.round((s.xOT || 0) * r); S.xVeh = Math.round(((s.t2Fuel || 0) + (s.bhFuel || 0) * man) * r); S.fatX = s.fatX || 0; S.drvMax = s.drvMax; } }
const _wh22 = weekHooks; weekHooks = function (when) { _wh22(when); if (when !== 'pre' || !G || G.title) return; try { week22(); } catch (e) { console.warn('week22', e); } };

/* ---------- 面板：空間同車隊 › 司機工時 ---------- */
function drvBar(x) { const A = 240, B = 1260, W = B - A, pc = t => clamp((t - A) / W * 100, 0, 100), s0 = x.s0, e = x.end, ot = s0 + BH_SHIFT, ft = s0 + FAT_H * 60, mx = drvEnd();
  const seg = (a, b, c) => b > a ? '<i class="' + c + '" style="left:' + pc(a) + '%;width:' + (pc(b) - pc(a)) + '%"></i>' : '';
  return '<span class="dhb">' + seg(s0, Math.min(e, ot), 'n') + seg(ot, Math.min(e, ft), 'o') + seg(ft, Math.min(e, mx), 'f') + seg(mx, e, 'x') + '<b style="left:' + pc(mx) + '%" title="上限 ' + hm(mx) + '"></b></span>'; }
function drvHTML() { const P = G.plan, mx = drvMax(), W = G.drvWk, s0 = drvStart();
  let h = '<h3>司機每日工時同隧道費</h3><p class="hint">由開始裝車（' + hm(s0) + '）計到返倉。運輸署畀非專營巴士司機嘅指引係每日當值最長 14 小時、駕駛最長 11 小時；貨車司機冇法定上限，遊戲預設 12 個鐘（估）。超過上限唔會再排第二轉同回程提貨；做咗 8.25 個鐘之後 1.5 倍補水；做咗 ' + FAT_H + ' 個鐘之後嘅站叫「攰站」，錯單同刮車機會高啲（估）。</p>' +
    '<div class="stcard"><b>每日上限</b> ' + seg2('drvMax', mx, DRV_OPT.map(x => [x, x + ' 個鐘'])) + '<p class="hint">' + hm(s0) + ' 開工 → 最遲 ' + hm(s0 + mx * 60) + ' 收工。改咗今晚排車起生效。</p></div>';
  if (P) { const L = P.trucks.map((tk, i) => ({ i, tk, x: drvShift(tk) })).filter(r => r.x);
    h += '<div class="dhleg"><span><i class="n"></i>正常</span><span><i class="o"></i>補水</span><span><i class="f"></i>攰（' + FAT_H + ' 個鐘後）</span><span><i class="x"></i>超過上限</span></div><div class="dhl">' + (L.length ? L.map(({ i, tk, x }) =>
      '<div class="dhr' + (x.over ? ' bad' : '') + '"><b>' + (i + 1) + ' 號車' + (tk.drv ? ' · ' + esc(tk.drv) : tk.hire ? ' · 租車連司機' : '') + '</b><small>' + hm(x.s0) + '–' + hm(x.end) + ' · ' + x.h.toFixed(1) + ' 個鐘' + (x.otH ? ' · 補水 ' + x.otH.toFixed(1) + ' 個鐘（' + fmt$(x.ot$) + '）' : '') + (x.fat ? ' · 攰站 ' + x.fat : '') + (x.over ? ' · 超過上限' : '') + '</small>' + drvBar(x) +
      '<small>' + (x.tun.length ? '隧道：' + [...new Set(x.tun)].map(n => n + ' ×' + x.tun.filter(m => m === n).length).join('、') + ' · ' + fmt$(x.toll) + (x.tq ? ' · 排隊 ' + Math.round(x.tq) + ' 分鐘' : '') : '冇過收費隧道') + '</small></div>').join('') : '<p class="empty">聽朝冇車出。</p>') + '</div>';
    const ov = L.filter(r => r.x.over).length; if (ov) h += '<p class="warn">' + ov + ' 架車朝早嗰轉本身已經超過 ' + mx + ' 個鐘：要加車、請多個司機，或者「時段運力」轉部分單做慢送。</p>'; }
  if (W) h += '<div class="kcs"><div class="kc"><span>上星期隧道費</span><b>' + fmt$(W.toll) + '</b><i>入引擎「車：隧道費」</i></div><div class="kc"><span>上星期補水</span><b>' + fmt$(W.ot) + '</b><i>' + W.otH.toFixed(0) + ' 個鐘</i></div><div class="kc"><span>攰站</span><b>' + W.fat + '</b><i>刮車 ' + W.acc + ' 次</i></div><div class="kc"><span>過海排隊</span><b>' + Math.round(W.tq) + ' 分鐘</b><i>繁忙時段</i></div></div>';
  h += '<details><summary>貨車隧道費同繁忙時段排隊</summary><p class="hint">運輸署收費表（2025–26）：三條過海隧道貨車全日劃一 $50（私家車先有分時段收費，所以貨車揀幾點過海都係同一個價）；大欖隧道 $43；大老山隧道輕型貨車 $24；獅子山、城門、香港仔、尖山、沙田嶺 $8；將軍澳隧道免費。排路線時隧道費當每分鐘 $3 計（司機同車嘅時間值，估）：細隧道繞路唔多就會避。</p><p class="hint">繁忙時段（星期一至六 07:30–10:15、16:30–19:00）過海要排隊（估）：紅隧 15 分鐘、東隧 10、西隧 5；獅子山 8、大老山 5、城門 3。地圖時間線已經計埋。</p></details>';
  return h; }
const _spaceSubs22 = PDEF.space.subs; PDEF.space.subs = () => { const L = _spaceSubs22(), i = L.findIndex(x => x[0] === 'bh'), P = G.plan, ov = P ? P.trucks.filter(tk => { const x = drvShift(tk); return x && x.over; }).length : 0; L.splice(i + 1, 0, ['drvh', '司機工時', ov ? ov + ' 架超時' : '']); return L; };
const _spaceBody22 = PBODY.space; PBODY.space = sub => sub === 'drvh' ? drvHTML() : _spaceBody22(sub);
if (typeof FKW === 'object') FKW['space.drvh'] = '司機 工時 超時 補水 攰 疲勞 隧道費 過海 紅隧 排隊';
const _set22 = ACT.set; ACT.set = (v, b) => { const k = b && b.dataset.k; if (k === 'drvMax') { G.s.drvMax = +v; glog('司機每日工時上限改做 ' + v + ' 個鐘（今晚排車起生效）', 'order', { toast: 1 }); if (G.plan && canReplan()) replanIf('改咗司機工時上限'); return; } return _set22(v, b); };

/* ---------- 面板：生意 › 營運流程 加「畫面同錢」 ---------- */
function obsCard() { const O = G.obsLast, C = G.obs || { n: 0, late: 0, re: 0, cx: 0 }, pc = x => (x * 100).toFixed(1) + '%';
  return '<div class="stcard obsc"><b>畫面同錢對唔對得上</b><p class="hint">每個星期一，最近兩個星期地圖上真係遲到、冇送到嘅比例會撈埋入引擎（實際佔 ' + Math.round(OBS_W * 100) + '%，估），再計營業額、投訴同流失。你喺地圖排得好、處理突發處理得好，錢都會好。改咗聽日送嘅單當遲到計；客唔要咗嘅當冇送到（少咗營業額）。</p>' +
    (O ? '<div class="obsg"><span>地圖實際（兩星期）<b>遲到 ' + pc(O.obsLate) + '</b><i>' + '上星期 ' + O.n + ' 張單：遲 ' + O.late + '、改聽日 ' + O.re + '、客唔要 ' + O.cx + '；突發 ' + O.inc + ' 次</i></span><span>引擎原本估<b>遲到 ' + pc(O.eng || 0) + '</b><i>冇送到 ' + pc(O.engU || 0) + '</i></span><span>今個星期用<b>遲到 ' + pc((G.wk || {}).lateRate || 0) + '</b><i>冇送到（客唔要）' + pc(O.obsUnd) + '</i></span></div>'
      : '<p class="hint">上星期地圖送咗唔夠 12 張單，今個星期淨係用引擎估算。</p>') +
    '<small>今個星期到而家：' + C.n + ' 張，遲 ' + C.late + '，改聽日 ' + C.re + '，客唔要 ' + C.cx + '</small></div>'; }
const _ops22 = opsHTML; opsHTML = function () { return obsCard() + _ops22.apply(this, arguments); };

/* ---------- 面板：存貨 › 回程提貨到倉 ---------- */
const _invByCat22 = invByCat; invByCat = function () { const L = _invByCat22(), B = G.bhIn || {}; return L.map(x => { const got = B[x.c.id] || 0, add = Math.min(x.tr, got); return Object.assign({}, x, { have: x.have + add, tr: x.tr - add, bh: got }); }); };
function bhInCard() { const P = G.plan, B = G.bhIn || {}, tot = Object.values(B).reduce((a, v) => a + v, 0), live = P && P.bh && P.day === G.day - 1 && delivDay(G.day) ? P.bh.trips : [];
  if (!bhOn() && !tot) return ''; const done = k => G.bhInK && G.bhInK[P.day + '|' + k.i + '|' + k.site];
  return '<div class="stcard bhin"><b>回程提貨到倉</b><p class="hint">車送完去供應商提貨，返到倉嗰下計入存貨，嗰類貨「在途」少咗。今個星期已到 ' + fmtK(tot) + '。</p>' + (live.length ? '<div class="bhil">' + live.map(k => { const tk = P.trucks[k.i], x = BH_SITES.find(y => y.id === k.site); return '<span class="' + (done(k) ? 'ok' : '') + '">' + (k.i + 1) + ' 號車 · ' + (x ? x.n : '') + ' · ' + k.box + ' 箱 ' + fmtK(k.val) + ' · ' + (done(k) ? '已到倉 ' : '預計 ') + hm(tk && tk.ret || 0) + '</span>'; }).join('') + '</div>' : '<small>今日冇車去提貨。</small>') + '</div>'; }
const _stockBody22 = PBODY.stock; PBODY.stock = sub => { const h = _stockBody22(sub); if (sub && sub !== 'plan') return h; const i = h.indexOf('<p class="sub">每類貨想存幾多日'); return i < 0 ? bhInCard() + h : h.slice(0, i) + bhInCard() + h.slice(i); };

/* ---------- 對照店：講清楚有咩計、有咩冇計 ---------- */
const SH_NOTE = '<p class="hint">對照店跟你嘅非 AI 決定：第二轉、回程提貨（人手約，每日最多兩轉）、隧道費、司機補水同攰站都計。冇計：路上突發（塞車、壞車、急單）同遊戲地圖實際結果嘅校正；呢兩樣淨係計你間行。</p>';
const _yearHTML22 = yearHTML; yearHTML = function () { const h = _yearHTML22.apply(this, arguments); return /<table/.test(h) ? h + SH_NOTE : h; };

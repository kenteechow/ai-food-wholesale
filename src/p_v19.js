/* v0.19.0：下晝第二轉、餐廳收貨開門時間、運力分凍冷同乾貨、司機即日病假遲到、路上突發事件
   用戶：「那你全部做了吧」（上一輪我建議：下晝第二轉、地圖即時處理突發、收貨時間有開始、運力分格、司機即日病假） */

/* ---------- 餐廳幾點先收貨 ----------
   茶餐廳、酒樓、飯堂朝早有人開門或者畀咗後巷鎖匙；日本餐廳、西餐廳多數 9 點後先有人。午市（大約 11:30–14:30）唔收貨，18:00 之後收工唔收（酒店收貨區例外）。
   未開門：有鎖匙就放低，冇就等開門。午市：收貨時限喺午市之後（例如乾貨 17:00 前）就等午市完；本身已經遲咗嘅照收，但廚房忙，落貨慢 10 分鐘、客人少一粒星。
   收咗工（18:00 後，酒店 22:00）就收唔到，今日冇送到。全部估算。 */
const RECV = { cha: { open: 360, key: 0.7, lunch: [690, 870] }, jau: { open: 330, key: 0.5, lunch: [690, 870] }, jp: { open: 570, key: 0.3, lunch: [690, 870] }, west: { open: 540, key: 0.3, lunch: [720, 870] },
  fast: { open: 480, key: 0.4, lunch: [690, 840] }, canteen: { open: 360, key: 0.6, lunch: [660, 810] }, hotel: { open: 0, key: 1, lunch: null, close: 1320 } };
const RECV_CLOSE = 1080;
function recvOf(c) { if (!c) return null; const R = RECV[c.t] || RECV.cha; if (c.key === undefined) c.key = grng(c.id * 7 + 3)() < R.key ? 1 : 0; return R; }
function recvOpen(c) { const R = recvOf(c); if (!R || c.key) return 0; return R.open; }
/* 排車會call 好多次：開門時間記喺張單度（客嘅鎖匙唔會變） */
function opnOf(o) { if (o._op === undefined) o._op = recvOpen(custOf(o)); return o._op; }
function recvShut(c, t, o) { const R = recvOf(c); if (!R) return ''; if (t >= (R.close || RECV_CLOSE)) return '收咗工'; return ''; }
/* 午市先到、收貨時限又喺午市之後（例如乾貨 17:00 前）：等午市完先落 */
function recvLunch(c, o, t) { const R = recvOf(c); if (!R || !R.lunch || !o) return 0; return t >= R.lunch[0] && t < R.lunch[1] && winOf(o) >= R.lunch[1] ? R.lunch[1] : 0; }
function recvBusy(c, o, t) { const R = recvOf(c); return !!(R && R.lunch && o && t >= R.lunch[0] && t < R.lunch[1] && winOf(o) < R.lunch[1]); }   /* 午市先到又已經遲咗：照收但慢 */
function recvTxt(c) { const R = recvOf(c); if (!R) return ''; return (c.key ? '有鎖匙／後巷收貨' : hm(R.open) + ' 開門') + (R.lunch ? '，' + hm(R.lunch[0]) + '–' + hm(R.lunch[1]) + ' 午市唔收' : '') + '，' + hm(R.close || RECV_CLOSE) + ' 後唔收'; }
const _winTxt19 = winTxt; winTxt = function (o, c) { const h = _winTxt19(o, c); return h + (o && o.wOpen ? '（等 ' + hm(o.wOpen) + ' 開門）' : ''); };   /* 只係真係要等先寫，唔好令地圖啲字太長 */

/* ---------- 下晝第二轉 ----------
   朝早送完（大約 13:00 前返倉）嘅車返倉再裝一轉，送下晝先要嘅站（14:00、17:00 前，包括乾貨分單、慢送單）。
   凍車、冷車第二轉可以裝乾貨：同朝早嗰轉分開，唔算混裝（凍櫃機關咗、車廂抹乾淨，估）。返倉裝貨 20 分鐘加每箱 0.3 分鐘。
   用估算車程揀邊張單搬去邊架車；搬完用真實路線計一次，遲到同送唔到多咗就還原。 */
const T2_RET = 13 * 60, T2_END = 19 * 60, T2_LOAD = 20, T2_WIN = 13 * 60;
function trip2On() { return G.s && G.s.trip2 !== 0; }
function planBad(P) { let n = 0, m = 0; P.trucks.forEach(tk => tk.stops.forEach(id => { const o = oById(id); if (!o) return; if (o.undel) n += 2; else if (o.lateW) { n++; m += o.eta - winOf(o) - 15; } })); return { n, m }; }
function boxesOf(L) { return L.reduce((a, o) => { const z = stopLoad(o); a.box += z.box; a.kg += z.kg; return a; }, { box: 0, kg: 0 }); }
function trip2Assign(P) { if (!P || P.auto === 0 || !osmInit()) return; const day = P.day; let had = 0;
  P.trucks.forEach(tk => { if (tk.t2 !== undefined || (tk.ev || []).some(e => e.t2)) { tk.ev = (tk.ev || []).filter(e => !e.t2); delete tk.t2; had = 1; } }); if (!trip2On()) { if (had) planEta(); return; } planEta();
  const before = planBad(P), keep = P.trucks.map(tk => ({ s: tk.stops.slice(), ev: (tk.ev || []).slice() })), d0 = depotNode();
  const host = P.trucks.map((tk, i) => ({ i, r1: tk.stops.length ? tk.ret : (tk.dep || loadStart() + 35), L: [] })).filter(h => h.r1 <= T2_RET);
  if (!host.length) return; const moved = [];
  const cands = []; P.trucks.forEach((tk, si) => tk.stops.forEach(id => { const o = oById(id); if (o && winOf(o) >= T2_WIN && (o.lateW || tk.ret > 16 * 60 || o.undel)) cands.push({ o, si }); }));
  cands.sort((a, b) => (b.o.lateW - a.o.lateW) || (winOf(a.o) - winOf(b.o)));
  cands.forEach(({ o, si }) => { const S = P.trucks[si], TS = seqTools(si, S.dep), Ls = S.stops.map(oById).filter(Boolean), Ls2 = Ls.filter(x => x !== o);
    const gainS = TS.lateCost(Ls, S.dep + 6, d0) - TS.lateCost(Ls2, S.dep + 6, d0) + 2 * (TS.kmOf(Ls) - TS.kmOf(Ls2)); let best = null;
    host.forEach(h => { if (h.i === si) return; const H = P.trucks[h.i], cap = capOf(H), bx = boxesOf(h.L.concat([o])); if (bx.box > cap.box || bx.kg > cap.kg) return; if (typeof t2Fits === 'function' && !t2Fits(o, H)) return;   /* v0.33.1：凍冷貨要有啱嘅格 */ if (typeof t2CapOK === 'function' && !t2CapOK(H, h.L.concat([o]))) return;
      const TH = seqTools(h.i, H.dep, d0, h.r1 + T2_LOAD + bx.box * 0.3); for (let k = 0; k <= h.L.length; k++) { const L2 = h.L.slice(0, k).concat([o], h.L.slice(k));
        const c0 = TH.lateCost(h.L, TH.t0, d0) + 2 * (h.L.length ? TH.kmOf(h.L) : 0), c1 = TH.lateCost(L2, TH.t0, d0) + 2 * TH.kmOf(L2); let tt = TH.t0, cur = d0; L2.forEach(x => { tt += TH.tt(cur, TH.nd(x)) + TH.u * stopUnK(x); cur = TH.nd(x); });
        if (tt + TH.tt(cur, d0) > (typeof drvEnd === 'function' ? Math.min(T2_END, drvEnd(H)) : T2_END)) continue;   /* v0.22.0：司機每日工時上限 */ const net = gainS - (c1 - c0); if (net > 3 && (!best || net > best.net)) best = { h, L2, net }; } });
    if (best) { best.h.L = best.L2; S.stops = S.stops.filter(id => id !== o.id); moved.push(o); } });
  if (!moved.length) return;
  host.forEach(h => { if (!h.L.length) return; const H = P.trucks[h.i], bx = boxesOf(h.L); H.t2 = H.stops.length; (H.ev = H.ev || []).push({ k: 'load', idx: H.t2, min: Math.round(T2_LOAD + bx.box * 0.3), lab: '返倉裝第二轉', t2: 1 }); H.stops = H.stops.concat(h.L.map(x => x.id)); });
  planEta(); const after = planBad(P);
  if (after.n > before.n || (after.n === before.n && after.m > before.m)) { P.trucks.forEach((tk, i) => { tk.stops = keep[i].s; tk.ev = keep[i].ev; delete tk.t2; }); planEta(); G.t2Log = G.t2Log || {}; G.t2Log[day] = { n: 0, moved: 0, gain: 0, tried: moved.length }; return; }
  const nH = P.trucks.filter(t => t.t2 !== undefined).length; G.t2Log = G.t2Log || {}; G.t2Log[day] = { n: nH, moved: moved.length, gain: before.n - after.n, b0: before.n };
  if (!G.title) glog('下晝第二轉：' + nH + ' 架車朝早送完返倉再裝，接咗 ' + moved.length + ' 站下晝單（會遲或者送唔到由 ' + before.n + ' 減到 ' + after.n + '）', 'order'); }
const _reseq19 = resequence; resequence = function (P) { _reseq19.apply(this, arguments); try { if (P && P.auto !== 0) { trip2Assign(P); drvLateApply(P); } } catch (e) { console.warn('trip2', e); } };
/* 排程表：第二轉嘅站標「第二轉」 */
const _stopInfo19 = typeof stopInfoHTML === 'function' ? stopInfoHTML : null;
if (_stopInfo19) stopInfoHTML = function (o) { const h = _stopInfo19.apply(this, arguments), P = G.plan; if (!o || !P) return h; const tk = P.trucks[o.truck]; if (tk && tk.t2 !== undefined && tk.stops.indexOf(o.id) >= tk.t2) return '<span class="chip t2">第二轉</span> ' + h; return h; };
/* 引擎：每星期按遊戲實際「第二轉令遲到少幾多」計（`s.trip2Gain`），加油錢 */
function trip2Week() { const s = G.s, L = Object.values(G.t2Log || {}).slice(-6); if (!trip2On() || !L.length) { s.trip2Gain = 0; s.t2Fuel = 0; return; }
  const g = L.reduce((a, x) => a + Math.max(0, x.gain || 0), 0), b = L.reduce((a, x) => a + (x.b0 || 0), 0), n = L.reduce((a, x) => a + (x.n || 0), 0);
  s.trip2Gain = b > 0 ? Math.min(0.4, g / b) : 0; s.t2Fuel = Math.round(n / L.length * (delivDays7() || 6) * T2_FUEL); G.t2Log = {}; }   /* v0.22.0：改入引擎每週開支（對照店都計）；隧道費、補水另計 */
const T2_FUEL = 100;   /* 第二轉每轉約 25 公里柴油（估） */
function delivDays7() { return G.days7 ? 7 : 6; }

/* ---------- 運力分凍冷同乾貨 ----------
   凍冷貨只可以上凍車、冷車、雙溫車、van；乾貨上常溫車、van，開咗第二轉凍冷車都可以送。每組各自計上限同保障運力，再計車廂箱數夠唔夠（一轉）。 */
function grpOf(o) { const tk = o.take || ['frz', 'chl', 'dry', 'amb']; return tk.some(x => x === 'frz' || x === 'chl') ? 'cold' : 'dry'; }
function capGroups() { const P = G.plan, C = capPlan(); if (!P || !C) return null; const m = C.m, out = {};
  ['cold', 'dry'].forEach(g => { const L = P.trucks.map((tk, i) => ({ tk, i })).filter(({ tk }) => g === 'cold' ? (COLD_CLS.includes(tk.cls) || tk.cls === 'van') : (tk.cls === 'dry' || tk.cls === 'van'));
    const T = L.map(({ tk }) => ({ d: tk.stops.length ? tk.dep : C.dep0, k: tk.cls === 'van' ? 0.5 : 1 })), t2At = tk => { const x = tk.t2 !== undefined && (tk.tl || []).find(y => y.lab === '返倉裝第二轉'); return x ? x.t1 : tk.ret + T2_LOAD; }, T2 = g === 'dry' && trip2On() ? P.trucks.filter(tk => COLD_CLS.includes(tk.cls) && tk.stops.length && (tk.t2 !== undefined || tk.ret <= T2_RET)).map(tk => ({ d: t2At(tk), k: 1 })) : [];
    const st = []; P.trucks.forEach(tk => tk.stops.forEach(id => { const o = oById(id); if (o && grpOf(o) === g) st.push(o); }));
    const capAt = (A, t, mm, add) => A.reduce((a, x) => a + x.k * Math.max(0, Math.floor((t - x.d - add) / mm)), 0), nDrop = T.length > 1 ? Math.max(1, Math.round(T.length * CAP_DROP)) : 0, TG = T.slice().sort((a, b) => a.d - b.d).slice(nDrop);
    const rows = C.rows.map(r => { const D = st.filter(o => winOf(o) <= r.w).length, n = st.filter(o => winOf(o) === r.w).length, mx = Math.round(capAt(T.concat(T2), r.w + CAP_LATE, m, 0)), gg = Math.round(capAt(TG.concat(T2), r.w + CAP_LATE, m * CAP_SLOW, 15)); return { w: r.w, n, D, max: mx, g: Math.min(gg, mx), v: D <= gg ? 'ok' : D <= mx ? 'tight' : 'no' }; }).filter(r => r.n);
    const bx = boxesOf(st), cb = L.reduce((a, { tk }) => a + (g === 'cold' ? (capOf(tk).frz || 0) + (capOf(tk).chl || 0) : (capOf(tk).amb || 0)) * (tk.cls === 'van' ? 0.6 : 1), 0);
    out[g] = { rows, n: st.length, trucks: L.length, t2: T2.length, box: Math.round(bx.box), cbox: Math.round(cb) }; });
  return out; }
function capGroupHTML() { const G2 = capGroups(); if (!G2) return ''; const nm = { cold: '凍冷貨（凍肉、冰鮮、蔬果、奶）', dry: '乾貨同常溫貨（米油、醬料、蛋、用品）' };
  return '<div class="capg">' + ['cold', 'dry'].map(g => { const x = G2[g]; if (!x || !x.n) return ''; const worst = x.rows.find(r => r.v === 'no') || x.rows.find(r => r.v === 'tight'), v = worst ? worst.v : 'ok';
    return '<div class="capgc ' + v + '"><b>' + nm[g] + '</b><span>' + x.n + ' 站 · ' + x.trucks + ' 架車' + (x.t2 ? '（加最多 ' + x.t2 + ' 架凍冷車第二轉）' : '') + '</span><span class="chip ' + CAPV[v][1] + '">' + CAPV[v][0] + '</span>' +
      '<small>' + x.rows.map(r => hm(r.w) + ' 前 ' + r.D + '／保障 ' + r.g + '／上限 ' + r.max).join('；') + '</small>' +
      '<small' + (x.box > x.cbox ? ' class="bad"' : '') + '>車廂：' + x.box + ' 箱／一轉裝得 ' + x.cbox + ' 箱' + (x.box > x.cbox ? '，裝唔晒，要第二轉、加車或者外判' : '') + '</small></div>'; }).join('') + '</div>'; }
const _capHTML19 = capHTML; capHTML = function (sales) { const h = _capHTML19(sales), i = h.indexOf('<p class="hint">上限運力'); const add = '<h4>按貨類分開計</h4><p class="hint">凍冷貨只可以上凍車、冷車、雙溫車同 van；常溫車幫唔到手，所以分開計會嚴格過上面。乾貨開咗第二轉可以由朝早送完嘅凍冷車幫手。</p>' + capGroupHTML() + trip2Card();
  return i < 0 ? h + add : h.slice(0, i) + add + h.slice(i); };
function trip2Card() { const L = G.t2Log && G.plan ? G.t2Log[G.plan.day] : null, on = trip2On();
  return '<div class="stcard"><b>下晝第二轉</b> ' + seg2('trip2', on ? 1 : 0, [[1, '開'], [0, '關']]) + '<p class="hint">朝早 13:00 前送完嘅車返倉再裝一轉，送 14:00、17:00 前嘅站（乾貨分單、慢送單）。凍冷車第二轉可以裝乾貨（同朝早分開，唔算混裝）。每架車每轉油錢同隧道費約 $140（估）；司機做到 17:00–18:00。' +
    (on && L ? (L.n ? '聽朝 ' + L.n + ' 架車行第二轉、接 ' + L.moved + ' 站，會遲或者送唔到少 ' + L.gain + ' 個。' : '聽朝冇需要第二轉（試過 ' + (L.tried || 0) + ' 站，搬咗唔會好啲）。') : '') + '</p></div>'; }

/* ---------- 司機即日病假、遲到 ----------
   00:00 決定今日邊個病假、遲到（`staffDay`）。聽朝啲車未裝車：有司機病假就重新排（少一架車，或者老闆頂）；遲到嘅司機嗰架車遲啲出。 */
const _driversFor19 = driversFor; driversFor = function (day) { const r = _driversFor19(day); if (G.absToday && day + 1 === G.day) { const sick = G.s.staff.filter(p => p.role === 'driver' && G.absToday[p.name] && r.rest.indexOf(p.name) < 0).map(p => p.name); if (sick.length) { r.n = Math.max(0, r.n - sick.length); r.sick = sick; r.rest = r.rest.concat(sick); } } return r; };
const _assignDrivers19 = assignDrivers; assignDrivers = function (trucks) { const keep = G.restToday, P = G.plan; if (G.absToday && P && P.day + 1 === G.day) { G.restToday = Object.assign({}, keep || {}); for (const n in G.absToday) G.restToday[n] = 1; } try { return _assignDrivers19(trucks); } finally { G.restToday = keep; } };
function drvLateApply(P) { if (!P || !G.lateToday || P.day + 1 !== G.day) return; let n = 0; P.trucks.forEach(tk => { const m = G.lateToday[tk.drv]; if (!m || tk.lateApplied) return; const arr = loadStart() + m + 10; if (tk.dep < arr) { tk.dep = arr; tk.lateApplied = m; n++; } }); if (n) planEta(); }
const _dayStart19 = dayStart; dayStart = function () { _dayStart19(); if (!G || G.title || !G.plan) return; const P = G.plan, sick = G.s.staff.filter(p => p.role === 'driver' && G.absToday && G.absToday[p.name]);
  const used = new Set(P.trucks.map(t => t.drv)); const hit = sick.filter(p => used.has(p.name));
  if (hit.length && P.day + 1 === G.day) { if (!replanIf(hit.map(p => p.name).join('、') + ' 今日病假')) glog(hit.map(p => p.name).join('、') + ' 今日病假，但已經開始裝車，嗰架車今日冇人揸', 'staff', { toast: 1 }); }
  const lt = P.trucks.filter(t => G.lateToday && G.lateToday[t.drv]); if (lt.length && P.day + 1 === G.day) { drvLateApply(P); lt.forEach(t => glog(t.drv + ' 遲咗 ' + G.lateToday[t.drv] + ' 分鐘返工，' + (P.trucks.indexOf(t) + 1) + ' 號車 ' + hm(t.dep) + ' 先出', 'staff')); } };

/* 設定 */
const _set19 = ACT.set; ACT.set = (v, b) => { const k = b && b.dataset.k; if (k === 'trip2') { G.s.trip2 = +v ? 1 : 0; glog('下晝第二轉：' + (+v ? '開' : '關') + '（今晚排車起生效）', 'order', { toast: 1 }); if (G.plan && canReplan()) replanIf('改咗第二轉'); return; } return _set19(v, b); };
const _weekHooks19 = weekHooks; weekHooks = function (when) { if (when === 'pre' && G && !G.title) try { trip2Week(); } catch (e) { } _weekHooks19(when); };

/* ---------- 路上突發：塞車、壞車、急單 ----------
   送貨日 05:45–10:15 之間，大約四成半日子有一單（估）：塞車四成、壞車兩成半（壞先整、車舊多啲）、急單三成半。
   彈窗暫停時間，每個做法都用真實路線試計一次「後面會遲幾多站」，人手做法同 AI 做法並排；冇送貨 AI L3 嘅做法灰咗，但照寫預計數字。
   揀完即刻改車嘅時間線，地圖見到車停喺路上（塞車、壞車）、支援車去接貨、急單返倉裝貨。 */
const INC_P = 0.45, INC_T0 = 345, INC_T1 = 615, INC_ARR = { man: 30, ai: 10 }, INC_X = { man: 15, ai: 10 };
function incPlanDay() { if (!G || G.title || !delivDay(G.day)) return; const r = grng(G.day * 977 + 5), s = G.s; if (r() > INC_P) { G.incToday = null; return; }
  const old = (s.vAge || []).length ? s.vAge.reduce((a, b) => a + b, 0) / s.vAge.length : 6, wb = 0.25 * (s.vPol === 'cheap' ? 1.8 : 1) * (old > 9 ? 1.3 : 1), x = r() * (0.4 + wb + 0.35);
  G.incToday = { t: Math.round(INC_T0 + r() * (INC_T1 - INC_T0)), k: x < 0.4 ? 'jam' : x < 0.4 + wb ? 'brk' : 'add', seed: G.day * 31 + 7, day: G.day }; }
const _dayStart19b = dayStart; dayStart = function () { _dayStart19b(); try { incPlanDay(); } catch (e) { } };
/* 試計：改完計後面會遲幾多站，再還原 */
const SNAP_F = ['eta', 'arr', 'truck', 'lateW', 'leave', 'undel', 'rej', 'busy', 'from'];
function planSnap() { const P = G.plan, os = G.orders.filter(o => o.day === P.day).concat(Object.values(P.parts || {}));
  return { tk: P.trucks.map(t => ({ s: t.stops.slice(), ev: JSON.parse(JSON.stringify(t.ev || [])), hold: JSON.parse(JSON.stringify(t.hold || [])) })), pk: Object.keys(P.parts || {}), os: os.map(o => [o, SNAP_F.map(k => o[k])]) }; }
function planRestore(S) { const P = G.plan; P.trucks.forEach((t, i) => { t.stops = S.tk[i].s; t.ev = S.tk[i].ev; t.hold = S.tk[i].hold; }); Object.keys(P.parts || {}).forEach(k => { if (!S.pk.includes(k)) delete P.parts[k]; }); S.os.forEach(([o, v]) => SNAP_F.forEach((k, i) => o[k] = v[i])); planEta(); }
function aheadStats(T) { const P = G.plan; let late = 0, und = 0, n = 0; P.trucks.forEach(tk => tk.stops.forEach(id => { const o = oById(id); if (!o || o.arr <= T) return; n++; if (o.undel) und++; else if (o.lateW) late++; })); return { late, und, n }; }
function incTry(fn) { const S = planSnap(); let st; try { fn(); planEta(); st = aheadStats(G.t); const u = Object.values(G.plan.parts || {}).find(x => x.urgent && x.at === G.t && x.eta); if (u) st.urg = { eta: u.eta, ok: u.eta <= winOf(u) + 15 }; } finally { planRestore(S); } return st; }
function nextIdx(tk, T) { const k = tk.stops.findIndex(id => { const o = oById(id); return o && o.arr > T; }); return k < 0 ? tk.stops.length : k; }
function incTrucks(T) { const P = G.plan; return P.trucks.map((tk, i) => i).filter(i => { const tk = P.trucks[i]; return T > tk.dep + 5 && T < tk.ret - 20 && tk.stops.filter(id => { const o = oById(id); return o && o.arr > T; }).length >= 3; }); }
/* 壞車／塞車：喺而家行緊嗰段路停低 */
function incHold(i, min, lab, km) { const tk = G.plan.trucks[i], T = G.t, k = nextIdx(tk, T); (tk.hold = tk.hold || []).push({ k, at: T, min: Math.round(min), lab, km: km || 0 }); }
/* 壞車：將佢未送嘅站交俾 H（一架或者兩架），喺佢上一站會合過貨 */
function incXfer(bi, helpers, arrange, xfer, R) { const P = G.plan, B = P.trucks[bi], T = G.t, k = nextIdx(B, T), d0 = depotNode(), fitAll = o => helpers.some(h => stopFits(o, P.trucks[h.hi]));
  const all = B.stops.slice(k).map(oById).filter(Boolean), X = all.filter(fitAll), left = all.filter(o => !fitAll(o));
  const mn = k > 0 ? custNode(custOf(oById(B.stops[k - 1]))) : d0, meetT = T + arrange; B.stops = B.stops.slice(0, k).concat(left.map(o => o.id)); (B.ev = B.ev || []).push({ k: 'hold', idx: k, meetT, min: xfer, who: helpers[0].hi });
  if (left.length) (B.hold = B.hold || []).push({ k, at: meetT + xfer, min: R || 100, lab: '壞車等維修（啲貨其他車裝唔到）' });
  helpers.forEach(h => { const H = P.trucks[h.hi], kh = nextIdx(H, T), prev = kh > 0 ? custNode(custOf(oById(H.stops[kh - 1]))) : d0, rest = H.stops.slice(kh).map(oById).filter(Boolean), mine = (h.part ? X.slice(h.part[0], h.part[1]) : X).filter(o => stopFits(o, H));
    const seq = seqNoLate(rest.concat(mine), h.hi, H.dep, mn, meetT + xfer); (H.ev = H.ev || []).push({ k: 'meet', idx: kh, node: mn, meetT, min: xfer, who: bi, fromNode: prev, fromT: T }); H.stops = H.stops.slice(0, kh).concat(seq.map(o => o.id)); mine.forEach(o => { o.from = bi; }); }); }
function incOkHelper(bi, hi, X) { const H = G.plan.trucks[hi]; return hi !== bi && G.t >= H.dep && X.every(o => stopFits(o, H)); }
/* 急單：一架車返倉裝貨，再送 */
function incAddPart(c, src, win) { const P = G.plan, pid = 900000 + (G.day % 1000) * 10 + Object.keys(P.parts || {}).filter(k => +k >= 900000).length; P.parts = P.parts || {};
  const take = ordTmp(src) === 'D' ? ['dry', 'amb'] : ['chl']; P.parts[pid] = { id: -pid, part: take[0] === 'chl' ? 'chl' : 'dry', of: src.id, take, day: src.day, cid: c.id, lines: 2, val: 0, st: 'ok', late: 0, undel: false, winT: win, urgent: 1, ch: src.ch, at: G.t }; return P.parts[pid]; }
function incAddTo(i, part, atEnd) { const P = G.plan, H = P.trucks[i], T = G.t, k = atEnd ? H.stops.length : nextIdx(H, T); (H.ev = H.ev || []).push({ k: 'load', idx: k, min: 15, fromT: T + 30, lab: '返倉裝急單' }); H.stops = H.stops.slice(0, k).concat([part.id], H.stops.slice(k)); part.truck = i; }
function incBuild() { const I = G.incToday, P = G.plan, T = G.t, r = grng(I.seed), ai3 = lvlOf(G.s, 'drv') >= 3; const TR = incTrucks(T); if (!TR.length) return null;
  const i = TR[Math.floor(r() * TR.length)], tk = P.trucks[i], nx = oById(tk.stops[nextIdx(tk, T)]), here = nx && custOf(nx), area = here ? here.dist : '路上', base = aheadStats(T);
  if (I.k === 'jam') { const min = 25 + Math.round(r() * 20), road = ['東區海底隧道', '獅子山隧道', '大老山隧道', '紅磡海底隧道', '吐露港公路', '觀塘道', '彌敦道', '荔枝角道'][Math.floor(r() * 8)];
    const o = [{ id: 'wait', l: '照行，等交通回復', d: '架車停 ' + min + ' 分鐘', f: () => incHold(i, min, '塞車（' + road + '）') },
      { id: 'man', l: '司機自己兜路', d: '司機憑經驗改行第二條路：遲大約一半，但多行 6 公里', f: () => incHold(i, min * 0.55, '兜路避塞車', 6) },
      { id: 'ai', l: 'AI 即時改路線兼通知客', d: '按實時路況揀路，大約只遲三分一；自動 WhatsApp 通知後面會遲嘅客，佢哋唔會扣星', f: () => { incHold(i, min * 0.35, 'AI 改路避塞車', 3); G.incNotify = { i, day: G.day }; }, ai: 1 }];
    return { i, k: 'jam', t: (i + 1) + ' 號車喺' + road + '塞車', b: (i + 1) + ' 號車去緊 ' + (here ? here.name + '（' + area + '）' : '下一站') + '，' + road + '有意外，估計塞 ' + min + ' 分鐘。後面仲有 ' + tk.stops.filter(id => oById(id).arr > T).length + ' 站。', o, base }; }
  if (I.k === 'brk') { const R = 90 + Math.round(r() * 40), k = nextIdx(tk, T), X = tk.stops.slice(k).map(oById).filter(Boolean), pos = nearNode(truckPos(tk, i).p);
    const near = P.trucks.map((t, j) => j).filter(j => j !== i && G.t >= P.trucks[j].dep && X.filter(o => stopFits(o, P.trucks[j])).length >= X.length / 2).sort((a, b) => legMin(nearNode(truckPos(P.trucks[a], a).p), pos) - legMin(nearNode(truckPos(P.trucks[b], b).p), pos));
    const o = [{ id: 'wait', l: '等維修', d: '叫師傅嚟整，架車停 ' + R + ' 分鐘（估），之後繼續送', f: () => incHold(i, R, '壞車等維修') }];
    if (near.length) o.push({ id: 'man', l: '調度員叫最近嘅車去接貨', d: '打電話搵最近嗰架（' + (near[0] + 1) + ' 號車），大約 ' + INC_ARR.man + ' 分鐘後會合、過貨 ' + INC_X.man + ' 分鐘，接晒 ' + X.length + ' 站', f: () => incXfer(i, [{ hi: near[0] }], INC_ARR.man, INC_X.man, R) });
    { let best = { hs: null, st: incTry(() => incHold(i, R, '壞車等維修')) }; const tryH = hs => { const st = incTry(() => incXfer(i, hs, INC_ARR.ai, INC_X.ai, R)); if (!best || st.late + 2 * st.und < best.st.late + 2 * best.st.und) best = { hs, st }; };
      near.forEach(j => tryH([{ hi: j }])); const half = Math.ceil(X.length / 2); for (let a = 0; a < Math.min(3, near.length); a++) for (let b = 0; b < Math.min(3, near.length); b++) if (a !== b) tryH([{ hi: near[a], part: [0, half] }, { hi: near[b], part: [half, X.length] }]);
      o.push({ id: 'ai', l: 'AI 即時重新分站', d: '試晒等維修、每架車接貨同「兩架車分一半」，揀遲到最少：' + (best.hs ? best.hs.map(h => (h.hi + 1) + ' 號車').join('、') + ' 接貨；' + INC_ARR.ai + ' 分鐘內安排好' : '計過其他車都滿，等維修反而最少遲'), f: () => best.hs ? incXfer(i, best.hs, INC_ARR.ai, INC_X.ai, R) : incHold(i, R, '壞車等維修'), ai: 1 }); }
    return { i, k: 'brk', t: (i + 1) + ' 號車壞咗', b: (i + 1) + ' 號車喺' + area + '附近死火（' + (r() < 0.5 ? '水箱過熱' : '電池冇電') + '），車上仲有 ' + X.length + ' 站嘅貨，凍櫃機靠電池撐得一陣。', o, base }; }
  /* 急單 */
  const os = G.orders.filter(o => o.day === P.day && !o.miss && custOf(o)), src = os[Math.floor(r() * os.length)]; if (!src) return null; const c = custOf(src), win = Math.min(1020, Math.ceil((T + 180) / 30) * 30), part = { cid: c.id };
  const ret = P.trucks.map((t, j) => j).filter(j => P.trucks[j].ret < 1080).sort((a, b) => P.trucks[a].ret - P.trucks[b].ret), pk = () => incAddPart(c, src, win);
  const o = [{ id: 'no', l: '唔接', d: '同客講今日做唔到，聽日先送；客唔開心（呢次評分得 2 粒星）', f: () => { c.stars.push(2); custStory(c, '臨時加單我哋接唔到，佢唔開心'); } }];
  if (ret.length) o.push({ id: 'man', l: '等最早返倉嗰架車送', d: (ret[0] + 1) + ' 號車' + (P.trucks[ret[0]].ret <= T ? '已經返咗倉（' + hm(P.trucks[ret[0]].ret) + '），執好貨即刻送' : '大約 ' + hm(P.trucks[ret[0]].ret) + ' 返倉，再裝貨送去'), f: () => incAddTo(ret[0], pk(), true) });
  let best = null; P.trucks.forEach((t, j) => { if (G.t < t.dep) return; [false, true].forEach(end => { const st = incTry(() => incAddTo(j, pk(), end)); if (!best || st.late + 2 * st.und < best.st.late + 2 * best.st.und) best = { j, end, st }; }); });
  if (best) o.push({ id: 'ai', l: 'AI 揀最好嘅車同時間', d: '試晒每架車「而家返倉裝」同「送完先返倉裝」：' + (best.j + 1) + ' 號車' + (best.end ? '送完先返倉裝' : '送完呢站即刻返倉裝'), f: () => incAddTo(best.j, pk(), best.end), ai: 1 });
  return { i: -1, k: 'add', t: c.name + ' 臨時加單', b: c.name + '（' + c.dist + '）打嚟話今日多咗一圍酒席，要加' + (ordTmp(src) === 'D' ? '一批乾貨' : '幾箱冰鮮同蔬菜') + '，' + hm(win) + ' 前要。倉務要 30 分鐘執貨。', o, base }; }
const dlt = v => v > 0 ? '多 ' + v : v < 0 ? '少 ' + (-v) : '冇變';
function incFire() { const I = G.incToday; I.done = 1; const m = incBuild(); if (!m) return; const ai3 = lvlOf(G.s, 'drv') >= 3;
  m.o.forEach(o => { o.st = incTry(o.f); if (o.ai && !ai3) o.dis = '要送貨 AI L3（即時改路線）'; });
  G.incCur = m; G.incLog = G.incLog || []; const pick = (G.autoEv || G.title || window.NOPOP) ? (m.o.find(o => o.id === (ai3 ? 'ai' : 'man') && !o.dis) || m.o[0]) : null;
  if (pick) { incApply(m, pick, 1); return; }
  if (typeof sfx === 'function') sfx('alert');
  const row = o => '<button class="evopt' + (o.ai ? ' aiopt' : '') + '" data-act="incPick" data-v="' + o.id + '"' + (o.dis ? ' disabled' : '') + '><b>' + o.l + '</b><span>' + o.d + '</span><span class="' + (o.st.late + o.st.und > m.base.late + m.base.und ? 'con' : 'pro') + '">預計後面遲 ' + o.st.late + ' 站（' + dlt(o.st.late - m.base.late) + '）' + (o.st.und || m.base.und ? '、送唔到 ' + o.st.und + ' 站（' + dlt(o.st.und - m.base.und) + '）' : '') + (o.st.urg ? '；急單 ' + hm(o.st.urg.eta) + ' 到（' + (o.st.urg.ok ? '趕得切' : '遲咗') + '）' : '') + '</span>' + (o.dis ? '<em>' + o.dis + '（照計俾你睇）</em>' : '') + '</button>';
  m.html = ('<p class="evtag">路上突發 · ' + hm(G.t) + '</p><h2>' + m.t + '</h2><p>' + esc(m.b) + '</p><p class="hint">未發生之前：全部車仲未送嘅 ' + m.base.n + ' 站預計遲 ' + m.base.late + ' 站' + (m.base.und ? '、送唔到 ' + m.base.und + ' 站' : '') + '。每個做法都用真實路線試計過。</p><div class="evopts">' + m.o.map(row).join('') + '</div><p class="hint"><button class="mini ghost" data-act="incMap">揀之前喺地圖睇吓</button></p>'); popQ(m.html);
  glog('路上突發：' + m.t, 'order', { toast: 1 }); }
function incApply(m, o, auto) { o.f(); planEta(); mapDirty && mapDirty(); const st = aheadStats(G.t), man = m.o.find(x => x.id === 'man'), ai = m.o.find(x => x.id === 'ai');
  G.incLog.push({ day: G.day, t: Math.floor(G.t), k: m.k, title: m.t, pick: o.l, st, man: man && man.st, ai: ai && ai.st });
  glog('路上突發：' + m.t + ' → ' + o.l + (auto ? '（自動）' : '') + '。後面 ' + st.n + ' 站遲 ' + st.late + ' 站' + (man && ai && o.id !== 'ai' ? '（AI 做法預計遲 ' + ai.st.late + ' 站）' : man && o.id === 'ai' ? '（人手做法預計遲 ' + man.st.late + ' 站）' : ''), 'order', { toast: auto ? 0 : 1 });
  if (o.id === 'ai') G.aiDay.push({ day: G.day, t: Math.floor(G.t), k: 'drv', txt: '路上突發（' + m.t + '）：' + o.l + '，後面遲 ' + st.late + ' 站' + (man ? '（人手做法預計 ' + man.st.late + ' 站）' : '') });
  if (m.k === 'jam' && o.id === 'ai') G.plan.trucks[m.i].stops.forEach(id => { const x = oById(id); if (x && x.arr > G.t && x.lateW) { x.notified = 1; const c = custOf(x); if (c) custStory(c, 'AI 預早 WhatsApp 通知：塞車，大約 ' + hm(x.eta) + ' 到'); } });
  G.incCur = null; G.incPend = 0; }
Object.assign(ACT, { incPick: v => { const m = G.incCur, o = m && m.o.find(x => x.id === v); if (!o || o.dis) return; closeModal(); incApply(m, o); if (G.mq && G.mq.length) { const h = G.mq.shift(); modal(h); } },
  incMap: () => { const m = G.incCur; if (!m) return; closeModal(); G.incPend = 1; ACT.openP('map'); if (m.i >= 0) ACT.mapSel(m.i); toast('睇完撳右上「返突發」揀做法'); } });
const _tick19 = tick; tick = function (dt) { if (G.incCur && G.incPend) return; _tick19.apply(this, arguments); const I = G.incToday;
  if (I && !I.done && I.day === G.day && planLive() && G.t >= I.t && !G.hands && !G.visit) { try { incFire(); } catch (e) { I.done = 1; console.warn('inc', e); } }
  /* AI 通知過嘅客：遲咗唔扣星（送到嗰下補返） */
  const P = G.plan; if (P && P.parts) for (const k in P.parts) { const o = P.parts[k]; if (o.undel && (o.st === 'late' || o.st === 'done')) o.st = 'undel'; } };
ACT.incBack = () => { const m = G.incCur; if (!m) return; G.mapOn = 0; G.incPend = 0; modal(m.html); };
const _winTxt19b = winTxt; winTxt = function (o, c) { if (o && o.urgent) return '急單 ' + hm(winOf(o)) + ' 前'; return _winTxt19b(o, c); };
/* 地圖側欄：今日突發 */
const _mapSide19 = mapSide; mapSide = function () { const h = _mapSide19(); const L = (G.incLog || []).filter(x => x.day === G.day), cur = G.incCur && G.incPend;
  if (!L.length && !cur) return h; const i = h.indexOf('</div>', h.indexOf('class="mtabs"')); if (i < 0) return h;
  const box = '<div class="minc">' + (cur ? '<div class="mincc"><b>路上突發：' + esc(G.incCur.t) + '</b><button class="mini" data-act="incBack">返突發揀做法</button></div>' : '') + L.map(x => '<div><b>' + hm(x.t) + ' ' + esc(x.title) + '</b><small>' + esc(x.pick) + '：後面遲 ' + x.st.late + ' 站' + (x.man && x.ai ? '（人手 ' + x.man.late + '／AI ' + x.ai.late + '）' : '') + '</small></div>').join('') + '</div>';
  return h.slice(0, i + 6) + box + h.slice(i + 6); };
/* 快取：排車要 call custOf 幾十萬次，原本每次喺成個客戶名單度搵（v0.19.0 加咗收貨時間之後慢咗，順手加快） */
const _custOf19 = custOf; custOf = function (o) { if (!o) return undefined; let m = G._cm; if (!m || m.ref !== G.custs || m.n !== G.custs.length) m = G._cm = { ref: G.custs, n: G.custs.length, map: new Map(G.custs.map(c => [c.id, c])) };
  const c = m.map.get(o.cid); if (c) return c; const f = _custOf19(o); if (f) { m.map.set(f.id, f); } return f; };

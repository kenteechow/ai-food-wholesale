/* p_v09：外判送貨、日租凍車、賣車、出車上限、上落貨位（同時間裝車有限）、空間頁、估算要幾多架車
   用戶 12-03：「我有那麽多車，放在這裏利用率不高，你替我看能不能新增外包選項，讓我不用養那麽多司機和車，而且你替我加入空間這個ui頁面 ，讓我可以瞭解有多少空間可利用，而且同時間裝車應該有限制」
   「此外，你加入一個估計我需要多少車就可以完成全部運輸任務，這一項。要求盡可能不遲到下送到就好」
   - 設定喺 G.n9（下星期一生效），weekHooks('pre') 抄去 G.s：outD 外判嘅區、outKeep 早送客自己送、hireV 每日租幾多架、useV 出車上限（0＝全部）、baysAdd 多租幾多個上落貨位
   - 引擎讀 G.s.outF（外判份單比例）、outLate（外判估計遲到率）、hireV、useV、baysAdd（見 p_engine shopStep、bayPen） */

/* ---------- 外判邊啲單 ---------- */
function n9() { const s = G.s; if (!G.n9) G.n9 = { outD: (s.outD || []).slice(), outKeep: s.outKeep === undefined ? 1 : s.outKeep, hireV: s.hireV || 0, useV: s.useV || 0, baysAdd: s.baysAdd || 0 }; return G.n9; }
function keepCust(c) { return winMin(c) < 540; }   /* 09:00 前要到嘅客（酒店、酒樓、飯堂） */
function winMin(c) { const m = /(\d\d):(\d\d)/.exec(c ? c.win : '10:30'); return m ? +m[1] * 60 + +m[2] : 630; }
function outCust(c, cfg) { cfg = cfg || G.s; return !!(c && (cfg.outD || []).includes(c.dist) && !((cfg.outKeep === undefined ? 1 : cfg.outKeep) && keepCust(c))); }
function outOrder(o) { const c = G.custs.find(x => x.id === o.cid); return outCust(c); }
/* 外判嘅單：冷鏈公司收貨後 1 至 5.5 個鐘之內送到（佢哋要同其他貨主拼車，唔可以指定準時間，估） */
const OUT_W0 = 60, OUT_W1 = 330, OUT_PK_EST = 335;
function outLateP(c, pick) { const w = winMin(c) + 15, a = (pick || OUT_PK_EST) + OUT_W0, b = (pick || OUT_PK_EST) + OUT_W1; return clamp((b - w) / (b - a), 0, 1); }
function outCalc(cfg) { const cs = liveCusts(); let all = 0, out = 0, lw = 0, n = 0; cs.forEach(c => { const w = CT[c.t].freq; all += w; if (outCust(c, cfg)) { out += w; lw += w * outLateP(c); n++; } });
  return { f: all ? out / all : 0, late: out ? lw / out : 0.15, n }; }
function n9Apply() { const q = n9(), s = G.s, add = Math.max(0, q.baysAdd - (s.baysAdd || 0));
  if (add) oneOff(s, -add * BAY_WORK, '改裝：加上落貨位');
  ['outD', 'outKeep', 'hireV', 'useV', 'baysAdd'].forEach(k => { s[k] = Array.isArray(q[k]) ? q[k].slice() : q[k]; });
  const r = outCalc(s); s.outF = r.f; s.outLate = r.late; }
function n9Diff() { const q = n9(), s = G.s; return JSON.stringify([q.outD.slice().sort(), q.outKeep, q.hireV, q.useV, q.baysAdd]) !== JSON.stringify([(s.outD || []).slice().sort(), s.outKeep === undefined ? 1 : s.outKeep, s.hireV || 0, s.useV || 0, s.baysAdd || 0]); }

/* ---------- 裝車：上落貨位有限，一轉轉咁裝；外判公司 05:00 嚟收貨都要佔位 ---------- */
function loadSched(p) {
  const B = bayN(G.s), LT = loadStart(), bays = new Array(B).fill(LT), jobs = [];
  p.trucks.forEach((tk, i) => { tk.load = null; if (!tk.stops.length) { tk.dep = LT + LOAD_FIX; return; }
    jobs.push({ i, ready: Math.max(tk.hire ? LT + 15 : LT, typeof pickReady === 'function' ? pickReady(tk, i) : 0), dur: LOAD_FIX + (typeof truckLoad === 'function' ? truckLoad(tk).box * LOAD_BOX : tk.stops.length * LOAD_STOP), pri: Math.min.apply(null, tk.stops.map(id => { const o = oById(id); return o ? winOf(o) : 999; })) }); });
  const ids = p.outIds || [], nJ = Math.ceil(ids.length / OUT_CAP);
  for (let k = 0; k < nJ; k++) { const sl = ids.slice(k * OUT_CAP, (k + 1) * OUT_CAP); jobs.push({ out: k, ids: sl, ready: Math.max(OUT_PICK, typeof pickReadyIds === 'function' ? pickReadyIds(sl) : 0), dur: LOAD_FIX + (typeof stopLoad === 'function' ? sl.reduce((a, id) => a + stopLoad(oById(id)).box, 0) * LOAD_BOX : sl.length * LOAD_STOP), pri: 9999 }); }
  const left = jobs.slice(), done = [];
  while (left.length) { const bf = Math.min.apply(null, bays), bi = bays.indexOf(bf); let c = left.filter(j => j.ready <= bf);
    if (!c.length) { const r = Math.min.apply(null, left.map(j => j.ready)); c = left.filter(j => j.ready === r); }
    c.sort((a, b) => a.pri - b.pri); const j = c[0]; left.splice(left.indexOf(j), 1);
    j.t0 = Math.round(Math.max(bf, j.ready)); j.t1 = Math.round(j.t0 + j.dur); j.bay = bi; bays[bi] = j.t1; done.push(j);
    if (j.out === undefined) { const tk = p.trucks[j.i]; tk.dep = j.t1; tk.load = { bay: bi, t0: j.t0, t1: j.t1, wait: j.t0 - j.ready }; } }
  p.bays = B; p.loads = done.map(j => ({ bay: j.bay, t0: j.t0, t1: j.t1, i: j.i, out: j.out, ready: Math.round(j.ready), lt: LT, n: j.ids ? j.ids.length : p.trucks[j.i].stops.length, wait: j.t0 - j.ready }));
  done.filter(j => j.out !== undefined).forEach(j => j.ids.forEach(id => { const o = oById(id); if (!o) return; const r = grng(id * 13 + 7)();
    o.out = 1; o.truck = undefined; o.undel = false; o.outPick = j.t1; o.eta = o.arr = Math.round(j.t1 + OUT_W0 + r * (OUT_W1 - OUT_W0)); o.leave = o.eta; o.lateW = o.eta > winOf(o) + 15; o.lw0 = 0; }));
  p.trucks.forEach(tk => tk.stops.forEach(id => { const o = oById(id); if (o) o.out = 0; }));
}
const _buildPlan9 = buildPlan; buildPlan = function (day) { const p = _buildPlan9(day); if (!p) return p; loadSched(p); const a = G.planAuto; G.planAuto = 1; planEta(); G.planAuto = a; return p; };

/* 車停喺倉嘅說明（取代 v0.8.11 版本）：返工司機唔夠、出車上限 */
drvNoteHTML = function () { const n = G.drvNote, P = G.plan; if (!n || !P || n.day !== P.day || n.veh <= n.own) return '';
  const idle = n.veh - n.own, byCap = n.useV && n.useV < Math.min(n.veh, n.n);
  return '<div class="pmode warn"><b>' + idle + ' 架車停喺倉</b>：' + (byCap ? '你設咗出車上限 ' + n.useV + ' 架（空間 › 車隊）。' : '有 ' + n.veh + ' 架車，但聽朝得 ' + (n.n - n.owner) + ' 個司機返工' + (n.owner ? '（加你自己揸一架）' : '') + (n.rest.length ? '，' + n.rest.join('、') + ' 放假' : '') + '。' + (n.q ? '新請嘅 ' + n.q + ' 個司機下星期一先返工，' : '')) + '停喺倉嘅車牌費、保險、保養、車位照計。<button class="lnk" data-act="openP" data-v="space">睇車隊同外判</button></div>'; };

/* ---------- 估算：要幾多架車先唔遲到（用你而家嘅排法，逐個車數試排一次） ---------- */
function fleetDay() { const P = G.plan; if (P && G.orders.some(o => o.day === P.day && !o.miss)) return P.day; return G.day; }
/* 估算主要試邊類車：凍格車（雙溫車、凍車、冷車）入面最多嗰類 */
function mainCls() { const c = {}; G.s.veh.forEach(v => { const k = VCLS[v] || 'frz'; if (COLD_CLS.includes(k)) c[k] = (c[k] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || 'frz'; }
function fleetEval(day, n, cls) {
  const keep = [G.plan, G.drvNote, G.planAuto, glog], os = G.orders.filter(o => o.day === day && !o.miss), F = ['eta', 'arr', 'truck', 'lateW', 'lw0', 'leave', 'out', 'undel', 'outPick', 'split', 'viol', 'mixd'], snap = os.map(o => F.map(k => o[k]));
  glog = function () {}; G._fleetN = { cls: cls || mainCls(), n }; let r = null;
  try { const p = buildPlan(day), sc = planScore(p.trucks), T = p.trucks.filter(t => t.cls === (cls || mainCls())), isD = o => o.part === 'dry' || ordTmp(o) === 'D', lateC = cls === 'dry' ? p.trucks.reduce((a, t) => a + t.stops.filter(id => { const o = oById(id); return o && o.lateW && isD(o); }).length, 0) : T.reduce((a, t) => a + t.stops.filter(id => { const o = oById(id); return o && o.lateW; }).length, 0);
    r = { n, cls: cls || mainCls(), late: lateC, lateAll: sc.late, out: (p.outIds || []).length, stops: T.reduce((a, t) => a + t.stops.length, 0), km: sc.km, dep: Math.max.apply(null, T.map(t => t.dep).concat([0])), ret: Math.max.apply(null, T.map(t => t.ret || 0).concat([0])) }; }
  finally { G._fleetN = null; G.plan = keep[0]; G.drvNote = keep[1]; G.planAuto = keep[2]; glog = keep[3]; os.forEach((o, i) => F.forEach((k, j) => { o[k] = snap[i][j]; })); }
  return r; }
/* 逐類車試：凍車由少到多（常溫車同 van 用你自己嘅數）；有乾貨分出嚟就再試常溫車 */
function fleetRun() { const day = fleetDay(), os = G.orders.filter(o => o.day === day && !o.miss); if (!os.length || !osmInit()) { toast('仲未有單，收單之後再計'); return; }
  const own = os.filter(o => !outOrder(o)).length, cnt = k => G.s.veh.filter(v => (VCLS[v] || 'frz') === k).length, MC = mainCls(), P = G.plan && G.plan.day === day ? G.plan : null;
  const haveC = P ? P.trucks.filter(t => t.cls === MC).length : cnt(MC), haveD = P ? P.trucks.filter(t => t.cls === 'dry').length : cnt('dry');
  const E = G.fleetEst = { day, cls: MC, rows: [], rowsD: [], todo: [], busy: 1, own, have: haveC, haveD, out: os.length - own, mode: aiPlanOn() ? 'AI' : '人手', dryN: P ? Object.keys(P.parts || {}).length + P.trucks.filter(t => t.cls === 'dry').reduce((a, t) => a + t.stops.filter(id => id > 0).length, 0) : 0 };
  const lo = Math.max(1, Math.ceil(own / 60)); for (let n = lo; n <= Math.min(lo + 24, 30); n++) E.todo.push([MC, n]);
  const step = () => { if (G.fleetEst !== E) return; const t = E.todo.shift(); if (!t) { E.busy = 0; fleetPick(E); PFORCE = 1; return; }
    const r = fleetEval(day, t[1], t[0]); if (r) (t[0] !== 'dry' ? E.rows : E.rowsD).push(r); PFORCE = 1;
    if (t[0] !== 'dry') { const best = Math.min.apply(null, E.rows.map(x => x.late)), bi = E.rows.findIndex(x => x.late === best); if (best === 0 || E.rows.length - 1 - bi >= 3) { E.todo = E.todo.filter(x => x[0] === 'dry'); if (!E.todo.length && (cnt('dry') || E.dryN)) for (let n = 1; n <= Math.max(4, cnt('dry') + 2); n++) E.todo.push(['dry', n]); } }
    else { const best = Math.min.apply(null, E.rowsD.map(x => x.late)), bi = E.rowsD.findIndex(x => x.late === best); if (E.rowsD.length - 1 - bi >= 2) E.todo = []; }
    if (!E.todo.length && t[0] !== 'dry' && (cnt('dry') || E.dryN) && !E.rowsD.length) for (let n = 1; n <= Math.max(4, cnt('dry') + 2); n++) E.todo.push(['dry', n]);
    setTimeout(step, 30); };
  setTimeout(step, 30); }
function fleetPick(E) { const pk = (R, k) => { if (!R.length) return; const m = Math.min.apply(null, R.map(r => r.late)); E['best' + k] = R.find(r => r.late === m); E['min' + k] = R.find(r => r.late <= m + Math.max(1, Math.round(E.own * 0.01))); }; pk(E.rows, ''); E.min0 = E.min; pk(E.rowsD, 'D'); }

/* ---------- 空間用量 ---------- */
function spaceUse() { const sp = spaceOf(G.s), s = G.s, out = {};
  if (typeof invInit === 'function') { invInit(); const r = invCalc(s, G.inv, s.week + 1), k0 = SCEN[G.sc].invWk / 2.16;
    out.cold = { use: r.coldW, cap: r.coldCap, txt: '計劃放 ' + (r.coldW * 7).toFixed(1) + ' 日要冷藏嘅貨，最多 ' + (r.coldCap * 7).toFixed(1) + ' 日' + (r.over > 0 ? '；爆咗，多出嘅要租外判凍倉（每週約 ' + fmt$(r.extCold) + '）' : '') };
    const dryW = CAT.reduce((a, c) => a + c.share * (1 - (INV_COLD[c.id] || 0)) * G.inv.days[c.id], 0) / 7, dryCap = CAT.reduce((a, c) => a + c.share * (1 - (INV_COLD[c.id] || 0)) * INV_D0[c.id] * k0, 0) / 7 * 1.8;
    out.dry = { use: dryW, cap: dryCap, txt: '計劃放 ' + (dryW * 7).toFixed(1) + ' 日乾貨、糧油、醬料，最多約 ' + (dryCap * 7).toFixed(1) + ' 日（估）' }; }
  const pk = s.staff.filter(p => p.role === 'picker').length + (G.sc === 'solo' ? 1 : 0);
  out.pick = { use: pk, cap: sp.pick, txt: pk + ' 個人夜更執貨，執貨同分車位 ' + sp.pick + ' 個' + (pk > sp.pick ? '：位唔夠，會撞埋一齊慢咗（估）' : '') };
  const off = s.staff.filter(p => ROLES[p.role].pool === 'office').length + 1;
  out.office = { use: off, cap: sp.seats, txt: off + ' 個人（連你）用 ' + sp.seats + ' 個寫字樓位' + (off > sp.seats ? '：坐唔落，要輪住用或者租多個單位' : '') };
  const P = G.plan, B = bayN(s); let peak = 0, wait = 0, t0 = 0, t1 = 0;
  if (P && P.loads && P.loads.length) { P.loads.forEach(j => { const k = P.loads.filter(x => x.t0 < j.t1 && x.t1 > j.t0).length; peak = Math.max(peak, Math.min(k, B)); wait = Math.max(wait, j.wait); }); t0 = Math.min.apply(null, P.loads.map(j => j.t0)); t1 = Math.max.apply(null, P.loads.map(j => j.t1)); }
  out.bay = { use: P && P.loads ? peak : 0, cap: B, wait, txt: B + ' 個上落貨位（' + sp.bayNote + '）' + (t1 ? '；' + (P.day === G.day ? '聽朝' : '今朝') + ' ' + hm(t0) + '–' + hm(t1) + ' 裝車，' + (wait > 0 ? '最耐要等 ' + wait + ' 分鐘先埋到位' : '冇車要等位') : '') };
  const nv = s.veh.length; out.park = { use: nv, cap: sp.park, txt: nv + ' 架車、' + sp.park + ' 個自己車位（' + sp.parkNote + '）' + (nv > sp.park ? '；多咗 ' + (nv - sp.park) + ' 架要租附近停車場，每月 ' + fmt$((nv - sp.park) * PARK_M) + '（估），收工泊喺停車場，倉前唔見' : '') };
  return out; }

/* ---------- 空間面板 ---------- */
const SPK = { cold: '凍房同冷房', dry: '乾貨', pick: '執貨同分車', office: '寫字樓', bay: '上落貨位', park: '車位' };
function barCls(p) { return p >= 1 ? 'red' : p >= 0.85 ? 'yel' : ''; }
PDEF.space = { t: '空間同車隊', wide: 1, subs: () => { const u = spaceUse(), full = Object.keys(u).filter(k => k !== 'bay' && u[k].use > u[k].cap + 1e-6).length, P = G.plan, w = P && P.loads ? Math.max.apply(null, P.loads.map(j => j.wait).concat([0])) : 0, q = n9();
  return [['ov', '總覽', full ? full + ' 樣唔夠' : ''], ['load', '上落貨位', w > 0 ? '等位 ' + w + ' 分' : ''], ['fleet', '車隊', G.s.veh.length > (G.drvNote ? G.drvNote.own : 99) ? (G.s.veh.length - G.drvNote.own) + ' 架閒' : ''], ['out', '外判送貨', (G.s.outD || []).length ? (G.s.outD || []).length + ' 區' : q.outD.length ? '下週' : '']]; } };
PBODY.space = sub => { n9(); const s = G.s, sp = spaceOf(s), u = spaceUse(), pend = n9Diff() ? '<div class="pmode"><b>下星期一生效</b>：你改咗嘅外判、租車、出車上限或者上落貨位，下星期一先開始；排程同引擎到時一齊跟。<button class="mini" data-act="n9Undo">還原</button></div>' : '';
  if (sub === 'load') return pend + loadHTML();
  if (sub === 'fleet') return pend + fleetHTML();
  if (sub === 'out') return pend + outHTML();
  /* 總覽：平面比例圖（闊度跟呎數，深色係用咗幾多）＋ 每樣用量 */
  const K = { cold: 'cold', dry: 'dry', pick: 'pick', office: 'office', bay: 'bay' };
  const plan = '<div class="fplan">' + sp.rooms.map(r => { const x = r[2] && u[K[r[2]]], pc = x ? Math.min(1.2, x.use / Math.max(1e-6, x.cap)) : 0; return '<div class="fr ' + (r[2] || 'pass') + '" style="flex:' + r[1] + '" title="' + r[0] + ' ' + r[1].toLocaleString() + ' 呎' + (x ? ' · 用咗 ' + Math.round(pc * 100) + '%' : '') + '"><i class="' + (r[2] === 'bay' ? (x.wait > 20 ? 'red' : x.wait > 0 ? 'yel' : '') : r[2] === 'pick' || r[2] === 'office' ? (x.use > x.cap ? 'red' : '') : barCls(pc)) + '" style="height:' + Math.min(100, Math.round(pc * 100)) + '%"></i><b>' + r[0] + '</b><small>' + r[1].toLocaleString() + ' 呎' + (x ? ' · ' + Math.round(pc * 100) + '%' : '') + '</small></div>'; }).join('') + '</div>';
  const rent = SCEN[G.sc].rent;
  const top = '<div class="kcs"><div class="kc"><span>倉面積</span><b>' + sp.ft.toLocaleString() + ' 呎</b><i>' + SCEN[G.sc].place.split(' · ')[0] + '</i></div><div class="kc"><span>月租</span><b>' + fmtK(rent) + '</b><i>每呎約 $' + (rent / sp.ft).toFixed(0) + '</i></div><div class="kc"><span>上落貨位</span><b>' + bayN(s) + ' 個</b><i>同一時間最多 ' + bayN(s) + ' 架車裝貨</i></div><div class="kc"><span>車位</span><b>' + s.veh.length + '／' + sp.park + '</b><i>' + (s.veh.length > sp.park ? '要租 ' + (s.veh.length - sp.park) + ' 個' : '夠') + '</i></div></div>';
  const cards = '<div class="spcards">' + Object.keys(SPK).map(k => { const x = u[k]; if (!x) return ''; const pc = x.use / Math.max(1e-6, x.cap), pct = k === 'cold' || k === 'dry', cls = pct ? barCls(pc) : k === 'bay' ? (x.wait > 20 ? 'red' : x.wait > 0 ? 'yel' : '') : x.use > x.cap ? 'red' : x.use === x.cap ? 'yel' : '';
    return '<div class="spc"><div class="sh"><b>' + SPK[k] + '</b><span class="num">' + (pct ? Math.round(pc * 100) + '%' : (Math.round(x.use * 10) / 10) + '／' + x.cap) + '</span></div><span class="pb"><i class="' + cls + '" style="width:' + Math.min(100, Math.round(pc * 100)) + '%"></i></span><p class="hint">' + x.txt + '</p>' +
      (k === 'bay' ? '<button class="mini" data-act="sub" data-v="load">睇裝車時間表</button>' : k === 'park' ? '<button class="mini" data-act="sub" data-v="fleet">睇車隊</button>' : k === 'cold' || k === 'dry' ? '<button class="mini" data-act="openP" data-v="stock">調存貨</button>' : '') + '</div>'; }).join('') + '</div>';
  return pend + top + '<p class="sub">倉嘅平面比例（每格闊度跟面積，顏色高度係用咗幾多）。面積同容量按開局估算。</p>' + plan + cards; };

function pkNote(P, gaps, LT0) { if (!gaps.length) return '';
  const os = G.orders.filter(o => o.day === P.day && o.pickAt !== undefined), end = os.length ? Math.max.apply(null, os.map(o => o.pickAt >= 1440 ? o.pickAt - 1440 : 0)) : 0, idle = Math.round(gaps.reduce((a, g) => a + g.b - g.a, 0)), nT = new Set(gaps.map(g => g.i)).size, pk = G.s.staff.filter(p => p.role === 'picker').length;
  return '<b class="warn">' + nT + ' 架車要等啲貨執晒先裝得：夜更 ' + pk + ' 個倉務，' + (end > LT0 ? hm(end) + ' 先執晒全部貨' : '執貨慢') + '，上落貨位合共空咗 ' + idle + ' 分鐘。</b>想收窄：多請倉務、部署「倉務同冷鏈」AI、或者喺「排程 › 夜更執貨」睇邊個做唔切。提早裝車幫唔到，貨未執好。'; }
function loadHTML() { const P = G.plan, s = G.s, B = bayN(s), sp = spaceOf(s), q = n9();
  const ctl = '<div class="stcard"><b>上落貨位：' + B + ' 個</b>' + (q.baysAdd !== (s.baysAdd || 0) ? '<small>下星期一改做 ' + Math.min(sp.bayMax, sp.bays + q.baysAdd) + ' 個</small>' : '') + '<p class="hint">' + sp.bayNote + '。同一時間最多 ' + B + ' 架車埋位裝貨，其餘要等。每架車裝貨約 ' + LOAD_FIX + ' 分鐘加每箱 ' + LOAD_BOX + ' 分鐘（估），' + hm(loadStart()) + ' 司機返工開始裝，要等嗰架車啲貨執晒；冷鏈外判公司 05:00 嚟收貨都要佔位。</p>' +
    (sp.bayMax > sp.bays ? '<div class="prow"><button class="mini" data-act="bayAdd" data-v="-1"' + (q.baysAdd <= 0 ? ' disabled' : '') + '>少一個</button><b class="num">多租 ' + q.baysAdd + ' 個</b><button class="mini" data-act="bayAdd" data-v="1"' + (sp.bays + q.baysAdd >= sp.bayMax ? ' disabled title="棟大廈最多得 ' + sp.bayMax + ' 個位"' : '') + '>多一個</button><span class="hint">每個每月 ' + fmt$(BAY_M) + '，改裝一次過 ' + fmt$(BAY_WORK) + '（估）；最多 ' + sp.bayMax + ' 個</span></div>' : '<p class="hint">呢度冇得加位（' + sp.bayNote + '），要搬倉先得。</p>') + '</div>';
  if (!P || !P.loads || !P.loads.length) return ctl + '<p class="empty">截單（23:00）之後排好車，就見到裝車時間表。</p>';
  const T0 = Math.min.apply(null, P.loads.map(j => j.t0)) - 5, T1 = Math.max.apply(null, P.loads.map(j => j.t1)) + 5, X = t => ((t - T0) / (T1 - T0) * 100).toFixed(2) + '%', ticks = []; for (let t = Math.ceil(T0 / 15) * 15; t < T1; t += 15) ticks.push(t);
  /* v0.13.2：位空住係因為等執貨（斜紋），唔係冇車；以前冇畫，睇落好似啲車無啦啦拉遠咗 */
  const LT0 = P.loads[0].lt !== undefined ? P.loads[0].lt : loadStart(), pkGaps = [];
  P.loads.slice().sort((a, b) => a.t0 - b.t0).reduce((m, j) => { const pv = m[j.bay] !== undefined ? m[j.bay] : LT0, rd = j.ready !== undefined ? j.ready : j.t0 - j.wait; if (j.t0 - pv >= 3 && rd > pv) pkGaps.push({ bay: j.bay, a: pv, b: j.t0, i: j.i, out: j.out }); m[j.bay] = j.t1; return m; }, {});
  const gapHTML = b => pkGaps.filter(g => g.bay === b).map(g => { const w = (g.b - g.a) / (T1 - T0) * 100, who = g.out !== undefined ? '外判嗰批' : (g.i + 1) + ' 號車';
    return '<div class="gb pk" style="left:' + X(g.a) + ';width:' + w.toFixed(2) + '%" title="' + hm(g.a) + '–' + hm(g.b) + ' 位空住 ' + Math.round(g.b - g.a) + ' 分鐘：等' + who + '啲貨執晒">' + (w > 9 ? '等執貨' : '') + '</div>'; }).join('');
  const rows = []; for (let b = 0; b < P.bays; b++) rows.push('<div class="gr"><span class="gl">' + (b + 1) + ' 號位</span><div class="gt">' + ticks.map(t => '<em style="left:' + X(t) + '"></em>').join('') + gapHTML(b) + P.loads.filter(j => j.bay === b).map(j => { const tk = j.out === undefined ? P.trucks[j.i] : null, rd = j.ready !== undefined ? j.ready : j.t0 - j.wait;
    return '<div class="gb' + (j.out !== undefined ? ' out' : tk.hire ? ' hire' : '') + (j.wait > 0 ? ' wait' : '') + '" style="left:' + X(j.t0) + ';width:' + ((j.t1 - j.t0) / (T1 - T0) * 100).toFixed(2) + '%" title="' + (tk ? (j.i + 1) + ' 號車' : '外判收貨') + ' ' + hm(j.t0) + '–' + hm(j.t1) + ' · ' + j.n + ' 站' + (rd > LT0 ? ' · 貨 ' + hm(rd) + ' 執晒' : '') + (j.wait > 0 ? ' · 等咗 ' + j.wait + ' 分鐘位' : '') + '">' + (tk ? (j.i + 1) + (tk.hire ? '租' : '') : '外判') + '</div>'; }).join('') + '</div></div>');
  const axis = '<div class="gr ax"><span class="gl"></span><div class="gt">' + ticks.filter((t, k) => k % 2 === 0).map(t => '<small style="left:' + X(t) + '">' + hm(t) + '</small>').join('') + '</div></div>';
  const waits = P.loads.filter(j => j.wait > 0), lateNow = P.trucks.reduce((a, t) => a + t.stops.filter(id => { const o = oById(id); return o && o.lateW; }).length, 0);
  return ctl + '<h3>' + (P.day === G.day ? '聽朝' : '今朝') + '裝車時間表</h3><p class="hint">每行一個上落貨位；格仔係邊架車幾時裝貨，裝完即刻出車。紅框＝貨執好咗但冇位、要等位；斜紋＝位空住，等緊下一架車啲貨執晒。' + pkNote(P, pkGaps, LT0) + (waits.length ? waits.length + ' 架車要等位，最耐 ' + Math.max.apply(null, waits.map(j => j.wait)) + ' 分鐘；最後一架 ' + hm(Math.max.apply(null, P.trucks.map(t => t.dep))) + ' 先出車。' : '冇車要等位。') + '而家排程 ' + lateNow + ' 站會遲。</p><div class="gantt">' + rows.join('') + axis + '</div>'; }

function vehMonthly(k, i) { return vehFixY(k, i === undefined ? 6 : vAgeOf(G.s, i), G.s.vPol) / 12; }
const VNAME = { truck: '5.5 噸凍車', chill: '5.5 噸冷車', dual: '5.5 噸雙溫車', dry: '5.5 噸常溫貨車', van: '客貨 van（分格保溫箱）' }, CNAME = { frz: '凍車', chl: '冷車', dual: '雙溫車', dry: '常溫車', van: 'van', cold: '凍車' };
function estRows(R, best, have) { const mx = Math.max.apply(null, R.map(r => r.late).concat([1]));
  return '<div class="fest">' + R.map(r => '<div class="fe' + (best && r.n === best.n ? ' best' : '') + (r.n === have ? ' now' : '') + '"><b>' + r.n + ' 架</b><span class="pb"><i class="' + (r.late ? 'red' : '') + '" style="width:' + Math.round(r.late / mx * 100) + '%"></i></span><span class="num">' + r.late + ' 站遲</span><small>' + r.stops + ' 站 · ' + r.km.toFixed(0) + ' 公里 · 最後 ' + hm(r.dep) + ' 出、' + hm(r.ret) + ' 返</small>' + (r.n === have ? '<em>而家</em>' : '') + '</div>').join('') + '</div>'; }
function fleetHTML() { const s = G.s, q = n9(), P = G.plan, sp = spaceOf(s), dv = driversFor(P ? P.day : G.day), nd = s.staff.filter(p => p.role === 'driver').length, cnt = k => s.veh.filter(v => v === k).length;
  const used = P ? P.trucks.filter(t => !t.hire && t.vi >= 0 && t.stops.length).length : 0, fixM = s.veh.reduce((a, k, i) => a + vehMonthly(k, i), 0) + Math.max(0, s.veh.length - sp.park) * PARK_M;
  const top = '<div class="kcs"><div class="kc"><span>自己車</span><b>' + s.veh.length + ' 架</b><i>' + ['dual', 'truck', 'chill', 'dry', 'van'].filter(k => cnt(k)).map(k => CNAME[VCLS[k]] + ' ' + cnt(k)).join(' · ') + '</i></div><div class="kc"><span>司機</span><b>' + nd + ' 個</b><i>' + (SCEN[G.sc].owner.drive ? '另加你自己揸' : '聽朝返工 ' + (dv.n - dv.owner)) + '</i></div><div class="kc"><span>' + (P && P.day === G.day ? '聽朝' : '今朝') + '出車</span><b>' + used + (s.hireV ? ' + ' + s.hireV + ' 租' : '') + '</b><i>' + (s.veh.length - used > 0 ? (s.veh.length - used) + ' 架停喺倉' : '全部出') + '</i></div><div class="kc"><span>養車每月</span><b>' + fmtK(fixM) + '</b><i>牌費保險保養車位，未計油</i></div></div>';
  /* 裝貨規則同車種比例（v0.12：每個溫度一格，唔混裝） */
  const st = P && P.trucks ? P.trucks.reduce((a, t) => { a[t.cls] = (a[t.cls] || 0) + t.stops.length; return a; }, {}) : {}, nSplit = P ? Object.keys(P.parts || {}).length : 0, nViol = P ? G.orders.filter(o => o.day === P.day && o.viol).length + Object.values(P.parts || {}).filter(o => o.viol).length : 0;
  const rows = [['dual', '雙溫車', '凍格 −18°C（凍肉、魚、海鮮）＋冷格 0–4°C（蔬果、冰鮮、奶），中間隔熱板、兩部冷氣，一張單凍冷一齊送'], ['frz', '凍車', '淨係凍貨 −18°C'], ['chl', '冷車', '淨係冷貨 0–4°C：蔬果、冰鮮、奶類'], ['dry', '常溫車', '乾貨（米油、雞蛋、玻璃樽醬料，易碎唔疊重嘢）同常溫貨（調味粉、用品），17:00 前收'], ['van', 'van', '細單（' + VAN_LINES + ' 行或以下），凍、冷、常溫各用分開嘅保溫箱，每日最多 ' + VAN_CAP + ' 站']];
  const rule = '<div class="stcard"><b>車種同裝貨規則：每個溫度一格，唔混裝</b><div class="vrule">' + rows.map(r => '<div><span class="vt ' + r[0] + '">' + r[1] + '</span><small>' + r[2] + '</small></div>').join('') + '</div>' +
    '<p class="hint">一張單有凍有冷有乾：有雙溫車就凍冷一齊上雙溫車，乾貨由常溫車另外送；冇雙溫車就凍、冷、乾分三架車送（多兩個站）。冇啱嘅車就照塞，記做違規混裝（蔬果凍壞、凍貨解凍、乾貨受潮），錯單退換多。</p>' +
    (P ? '<p class="hint">' + (P.day === G.day ? '聽朝' : '今朝') + '：' + CLSS.filter(k => st[k]).map(k => CNAME[k] + ' ' + st[k] + ' 站').join('、') + '；' + nSplit + ' 份貨分開另一架車送' + (nViol ? '，<span class="bad">' + nViol + ' 份違規混裝</span>' : '') + '。</p>' : '') +
    '<div class="prow">' + ['dual', 'truck', 'chill', 'dry', 'van'].map(k => '<button class="mini" data-act="buyVeh" data-v="' + k + '">買二手' + VNAME[k] + '（' + fmtK(BUY[k]) + '）</button>').join('') + '</div></div>';
  /* 估算 */
  const E = G.fleetEst && G.fleetEst.day === fleetDay() ? G.fleetEst : null;
  let est = '<div class="stcard est"><b>要幾多架車先唔遲到？</b><p class="hint">用' + (aiPlanOn() ? '送貨 AI' : '人手') + '排法，' + (fleetDay() === G.day && !(P && P.day === G.day) ? '今日收到嘅單' : (P && P.day === G.day ? '聽朝' : '今朝') + '嗰批單') + '，先逐個「' + CNAME[mainCls()] + '」數試排（其他車用你而家嘅數），再試常溫車要幾多架；計埋上落貨位要等。外判嘅單唔計。每日單量唔同，節日前會多。</p>';
  if (!E) est += '<button class="pill" data-act="fleetRun">計一計</button>';
  else { est += '<h4>' + CNAME[E.cls || 'frz'] + '</h4>' + estRows(E.rows, E.min0, E.have) + (E.rowsD.length ? '<h4>常溫貨車</h4>' + estRows(E.rowsD, E.minD, E.haveD) : '') + (E.busy ? '<p class="hint">計緊… ' + (E.todo[0] ? CNAME[E.todo[0][0]] + ' ' + E.todo[0][1] + ' 架' : '') + '</p>' : '');
    if (!E.busy && E.min0) { const b = E.min0, need = b.n, mk = { dual: 'dual', frz: 'truck', chl: 'chill' }[E.cls] || 'truck', ownC = Math.min(cnt(mk), dv.n), d = E.minD, CN = CNAME[E.cls || 'frz'];
      est += '<p class="hint"><b>結論：' + CN + ' ' + need + ' 架' + (d ? '、常溫車 ' + d.n + ' 架' : '') + '</b>（' + b.late + ' 站遲' + (E.best.late < b.late ? '；' + CN + '加到 ' + E.best.n + ' 架先少到 ' + E.best.late + ' 站' : '') + '）。' + (b.late > 0 ? '剩低遲嘅多數係要求好早（酒店 06:30、酒樓 07:00）或者好遠嘅站，加車救唔到，要靠提早裝車、外判或者改收貨時間。' : '') +
        (need < E.have ? CN + '多咗 ' + (E.have - need) + ' 架，可以賣或者設出車上限。' : need > E.have ? CN + '差 ' + (need - E.have) + ' 架：可以日租凍車連司機、買車請司機，或者外判遠區。' : '') + (d ? (d.n < cnt('dry') ? '常溫車多咗 ' + (cnt('dry') - d.n) + ' 架。' : d.n > cnt('dry') ? '常溫車差 ' + (d.n - cnt('dry')) + ' 架，可以買或者改准混裝。' : '') : '') + '</p>' +
        '<div class="prow"><button class="mini" data-act="fleetUse" data-v="' + need + '" data-k="' + (d ? d.n : cnt('dry')) + '" data-c="' + mk + '">照估算安排：' + CN + ' ' + Math.min(need, ownC) + ' 架' + (need > ownC ? ' ＋ 租 ' + (need - ownC) + ' 架' : '') + (d ? '、常溫車 ' + Math.min(d.n, cnt('dry')) + ' 架' : '') + '（下星期一）</button><button class="mini ghost" data-act="fleetRun">再計</button></div>'; } }
  est += '</div>';
  /* 每架車 */
  const vrows = s.veh.map((k, i) => { const tk = P ? P.trucks.find(t => t.vi === i && !t.hire) : null, h = tk && tk.stops.length ? Math.max(0, (tk.ret || tk.dep) - tk.dep) / 60 : 0, pc = h / 8.5, busy = tk && planLive() && tk.stops.length && G.t < tk.ret;
    return '<div class="vr"><b>' + (i + 1) + '</b><span><span class="vt ' + (VCLS[k] || 'cold') + '">' + CNAME[VCLS[k] || 'cold'] + '</span> ' + (k === 'van' ? 'van' : '5.5 噸') + '</span><span class="pb"><i class="' + (pc > 1 ? 'red' : '') + '" style="width:' + Math.min(100, Math.round(pc * 100)) + '%"></i></span><small>' + (tk && tk.stops.length ? hm(tk.dep) + '–' + hm(tk.ret) + ' · ' + tk.stops.length + ' 站 · 用 ' + h.toFixed(1) + '／8.5 個鐘' : '停喺倉') + '</small><small>' + vAgeOf(s, i) + ' 年車 · 固定每月約 ' + fmtK(vehMonthly(k, i)) + '</small><button class="mini ghost" data-act="sellVeh" data-v="' + i + '"' + (busy ? ' disabled title="今日要用，收工先賣"' : '') + '>賣（' + fmtK(SELL[k]) + '）</button></div>'; }).join('');
  const useCtl = '<div class="stcard"><b>出車上限</b><p class="hint">每日最多出幾多架自己車（所有車種計埋）。設少咗，啲站會集中落少啲車；閒咗嘅車同司機照樣要錢，想真係慳就要賣車或者減司機。</p><div class="prow"><button class="mini" data-act="useSet" data-v="' + Math.max(0, (q.useV || s.veh.length) - 1) + '">－</button><b class="num">' + (q.useV ? q.useV + ' 架' : '全部（' + s.veh.length + '）') + '</b><button class="mini" data-act="useSet" data-v="' + ((q.useV || s.veh.length) + 1 > s.veh.length ? 0 : (q.useV || s.veh.length) + 1) + '">＋</button><button class="mini ghost" data-act="useSet" data-v="0">全部</button></div></div>';
  const hireCtl = typeof hireAutoCard === 'function' && G.s.dayAuto ? hireAutoCard() : '<div class="stcard"><b>日租' + (typeof hireClsName === 'function' ? hireClsName() : '凍車') + '連司機</b><p class="hint">按日租 5.5 噸車連司機（跟你主要嘅車種），每架每個送貨日 ' + fmt$(HIRE_DAY) + '（估，包油）。唔使養車同請人，單多先租；司機唔熟你啲客，落貨慢一成半。佢哋自己泊車，唔佔你車位，但裝貨要佔上落貨位。</p><div class="prow"><button class="mini" data-act="hireSet" data-v="' + Math.max(0, q.hireV - 1) + '">－</button><b class="num">每日 ' + q.hireV + ' 架</b><button class="mini" data-act="hireSet" data-v="' + Math.min(8, q.hireV + 1) + '">＋</button><span class="hint">每月約 ' + fmtK(q.hireV * HIRE_DAY * 26) + '</span></div></div>';
  return top + rule + est + '<div class="stcards">' + useCtl + hireCtl + '</div><h3>每架車' + (P ? '（' + (P.day === G.day ? '聽朝' : '今朝') + '）' : '') + '</h3><p class="hint">條棒係一日用咗幾多個鐘（8.5 個鐘算滿）。賣車即刻收錢（二手價，估）；賣咗嘅司機要自己決定留唔留（員工 › 名單）。</p><div class="vrows">' + vrows + '</div>'; }

function outHTML() { const q = n9(), s = G.s, cs = liveCusts(), ds = DIST[G.sc], cur = outCalc(s), nxt = outCalc(q), wk = G.wk ? G.wk.orders : 0;
  const head = '<div class="stcard"><b>冷鏈物流公司外判送貨</b><p class="hint">揀邊幾區交畀冷鏈物流公司送。佢哋 05:00 嚟你倉收貨，同其他貨主拼車，收貨後 1 至 5.5 個鐘之內送到（估），唔可以指定準時間。按站收費 ' + fmt$(OUT_DROP) + '，每月最低 ' + fmt$(OUT_MIN) + '（估）。</p><ul class="pc"><li class="pro">＋ 唔使養車、請司機；單少嗰日唔使付車錢</li><li class="pro">＋ 遠區、零散嘅站交出去，自己車隊集中送近區同大客</li><li class="con">－ 早過 09:00 要嘅客（酒店、酒樓、飯堂）好大機會遲</li><li class="con">－ 司機唔係你嘅人：唔收現金、唔會幫你傾新單、退貨同投訴要另外跟</li><li class="con">－ 合約按月計，最低消費；下星期一先生效</li></ul>' +
    '<div class="prow"><span>早送客（09:00 前）</span>' + seg2('outKeep', q.outKeep ? 1 : 0, [[1, '自己送'], [0, '一齊外判']]) + '</div></div>';
  const rows = ds.map(d => { const L = cs.filter(c => c.dist === d), on = q.outD.includes(d), el = L.filter(c => !(q.outKeep && keepCust(c))), w = L.reduce((a, c) => a + CT[c.t].freq, 0), all = cs.reduce((a, c) => a + CT[c.t].freq, 0) || 1, lp = el.length ? el.reduce((a, c) => a + outLateP(c) * CT[c.t].freq, 0) / Math.max(1e-6, el.reduce((a, c) => a + CT[c.t].freq, 0)) : 0;
    return '<div class="odr' + (on ? ' on' : '') + '"><b>' + d + '</b><small>' + L.length + ' 間客 · 約 ' + Math.round(w / all * 100) + '% 單' + (q.outKeep && el.length < L.length ? ' · ' + (L.length - el.length) + ' 間早送自己送' : '') + '</small><small class="' + (lp > 0.25 ? 'bad' : '') + '">外判估計遲 ' + Math.round(lp * 100) + '%</small><button class="mini' + (on ? '' : ' ghost') + '" data-act="outTog" data-v="' + d + '"' + (!el.length ? ' disabled title="呢區全部係早送客"' : '') + '>' + (on ? '外判緊（撳返自己送）' : '外判呢區') + '</button></div>'; }).join('');
  const wkOut = wk * nxt.f, cost = nxt.f > 0 ? Math.max(OUT_MIN / WPM, wkOut * OUT_DROP) : 0;
  const sum = '<div class="pmode"><b>' + (n9Diff() ? '下星期一起' : '而家') + '</b>：外判約 ' + Math.round(nxt.f * 100) + '% 單（每週約 ' + Math.round(wkOut) + ' 站，' + nxt.n + ' 間客），費用每週約 ' + fmt$(cost) + '；外判嗰啲站估計遲 ' + Math.round(nxt.late * 100) + '%。' + (cur.f !== nxt.f ? '（而家 ' + Math.round(cur.f * 100) + '%）' : '') + '自己車隊少咗呢啲站，可以去「車隊」再計要幾多架車。</div>';
  return head + sum + '<div class="odrs">' + rows + '</div><p class="hint">外判價錢、送達時間、遲到率都係估算；香港冷鏈公司一般按站、按板或者按車收費，要逐間問價。</p>'; }

/* ---------- 動作 ---------- */
Object.assign(ACT, {
  n9Undo: () => { G.n9 = null; n9(); glog('取消咗下星期一嘅車隊同外判改動', 'order', { toast: 1 }); },
  bayAdd: v => { const q = n9(), sp = spaceOf(G.s); q.baysAdd = clamp(q.baysAdd + +v, 0, sp.bayMax - sp.bays); glog('上落貨位下星期一改做 ' + (sp.bays + q.baysAdd) + ' 個' + (+v > 0 ? '（每個每月 ' + fmt$(BAY_M) + '，改裝 ' + fmt$(BAY_WORK) + '）' : ''), 'order', { toast: 1 }); },
  useSet: v => { const q = n9(); q.useV = clamp(+v, 0, G.s.veh.length); if (q.useV === G.s.veh.length) q.useV = 0; glog('出車上限下星期一改做 ' + (q.useV ? q.useV + ' 架' : '全部'), 'order', { toast: 1 }); },
  hireSet: v => { const q = n9(); q.hireV = clamp(+v, 0, 8); glog('下星期一起每個送貨日租 ' + q.hireV + ' 架凍車連司機', 'order', { toast: 1 }); },
  outTog: v => { const q = n9(), i = q.outD.indexOf(v); if (i >= 0) q.outD.splice(i, 1); else q.outD.push(v); glog((i >= 0 ? v + ' 下星期一起改返自己送' : v + ' 下星期一起交冷鏈公司送'), 'order', { toast: 1 }); },
  fleetRun: () => fleetRun(),
  fleetUse: (v, b) => { const q = n9(), n = +v, dN = +(b && b.dataset.k || 0), mk = (b && b.dataset.c) || 'truck', cnt = k => G.s.veh.filter(x => x === k).length, ownC = cnt(mk), tot = Math.min(n, ownC) + Math.min(dN, cnt('dry')) + G.s.veh.filter(x => x !== mk && x !== 'dry').length; q.useV = tot >= G.s.veh.length ? 0 : tot; q.hireV = Math.max(0, n - ownC); glog('下星期一起：自己車最多出 ' + tot + ' 架（凍車 ' + Math.min(n, ownC) + '、常溫 ' + Math.min(dN, cnt('dry')) + '、van ' + cnt('van') + '）' + (q.hireV ? '，每日租 ' + q.hireV + ' 架凍車' : '，唔租車'), 'order', { toast: 1 }); },
  sellVeh: v => { const i = +v, k = G.s.veh[i]; if (!k) return; const tk = G.plan && G.plan.trucks[i]; if (tk && !tk.hire && planLive() && G.t >= tk.dep && G.t < tk.ret) { toast('呢架車出緊車，返嚟先賣'); return; }
    G.s.veh.splice(i, 1); if (G.s.vAge) G.s.vAge.splice(i, 1); oneOff(G.s, SELL[k], '賣車：二手' + VEH[k].name); glog('賣咗一架二手' + VEH[k].name + '，收 ' + fmt$(SELL[k]) + '（估）', 'money', { toast: 1 });
    if (G.plan && G.plan.day >= G.day - 0 && !planLive()) buildPlan(G.plan.day); G.fleetEst = null; if (G.n9 && G.n9.useV > G.s.veh.length) G.n9.useV = 0; }
});
const _setV9 = ACT.set; ACT.set = (v, b) => { if (b.dataset.k === 'outKeep') { n9().outKeep = +v; return; } if (b.dataset.k === 'dryRule') { G.s.dryRule = v; glog(v === 'mix' ? '乾貨准放凍車前格一齊送（今晚排車起）' : '乾貨唔入凍車，有冷有乾嘅單分開送（今晚排車起）', 'order', { toast: 1 }); if (G.plan && G.plan.day === G.day && !planLive()) buildPlan(G.day); G.fleetEst = null; return; } _setV9(v, b); };

/* 每週一：設定生效 */
const _weekHooks9 = weekHooks; weekHooks = function (when) { if (G && when === 'pre' && G.s) { n9Apply(); G.n9 = null; } _weekHooks9(when); };
/* 對照店：跟玩家嘅外判、租車、上落貨位（非 AI 決定） */
const _shadowSync9 = shadowSync; shadowSync = function () { _shadowSync9(); const s = G.s, h = G.sh; if (!h) return; ['outF', 'outLate', 'hireV', 'baysAdd'].forEach(k => { h[k] = s[k]; }); };

/* 排程面板：日租車同外判 */
const _schedBody9 = PBODY.sched; PBODY.sched = sub => { let h = _schedBody9(sub); const P = G.plan; if (sub === 'pick' || !P) return h;
  const ids = P.outIds || []; if (ids.length) { const L = ids.map(oById).filter(Boolean).sort((a, b) => a.eta - b.eta), late = L.filter(o => o.lateW).length;
    h += '<h3>外判（冷鏈公司）</h3><p class="hint">' + L.length + ' 站，' + hm(L[0].outPick || OUT_PICK) + ' 收貨，' + late + ' 站估計會遲。佢哋自己排路線，改唔到。<button class="lnk" data-act="openP" data-v="space">外判設定</button></p><div class="truck out"><ol>' + L.map(o => { const c = custOf(o); return c ? '<li class="' + (o.lateW ? 'late' : '') + '"><b>' + hm(o.eta) + '</b> ' + esc(c.name) + '<small>' + c.dist + ' · ' + c.win + (o.lateW ? ' · 會遲' : '') + '</small></li>' : ''; }).join('') + '</ol></div>'; }
  return h; };
/* 地圖右邊：外判站數 */
const _mapSide9 = mapSide; mapSide = function () { let h = _mapSide9.apply(this, arguments); const P = G.plan; if (!P || !(P.outIds || []).length) return h; const L = P.outIds.map(oById).filter(Boolean), late = L.filter(o => o.lateW).length;
  return h.replace('<div class="mside glass">', '<div class="mside glass"><p class="hint mout">另外 ' + L.length + ' 站外判畀冷鏈公司（' + late + ' 站估計會遲），地圖冇畫。</p>'); };

DOCK.splice(DOCK.findIndex(d => d[0] === 'stock') + 1, 0, ['space', '空間']);

/* ---------- v0.9.1 AI 顧問：部署完唔再彈返去「開始比較」，自動重計同推下一步 ----------
   用戶 12-03：「那個顧問不要每次我一按完就彈回去，應該自動推送下一個能改善的事項」 */
const _advHTML9 = advHTML; advHTML = function () {
  if ((!G.adv || G.adv.w !== G.s.week) && G.advAuto) advRun();   /* 撳過一次之後，部署、降級、改審核都會自動重計（約 0.1 秒） */
  let h = _advHTML9(); if (!G.adv || G.adv.w !== G.s.week) return h;
  const r = G.adv.res.slice().sort((a, b) => b.d52 - a.d52), nx = r.find(x => x.d52 > 0), nx2 = r.filter(x => x.d52 > 0 && x.id !== (nx && nx.id)).slice(0, 2), L = G.advLast, done = (G.advDone || []).filter(x => x.w >= G.s.week - 8);
  const money = v => '<b class="' + (v < 0 ? 'down' : 'up') + '">' + (v >= 0 ? '+' : '−') + fmtK(Math.abs(v)) + '</b>';
  const cost = x => fmtK(buildCost(x.id, curLv(x.id), x.l));
  let top = '<div class="advnext">';
  if (L && L.w === G.s.week) top += '<p class="advdone">啱啱部署咗 <b>' + DEPT[L.id].name + ' L' + L.l + '</b>' + (G.s.ai[L.id].p ? '，' + Math.max(0, G.s.ai[L.id].p.ready - G.s.week) + ' 週後上線' : '') + '。已經用新狀態重新比較。</p>';
  top += nx ? '<div class="advn1"><small>下一步建議（一年計最抵）</small><b>' + DEPT[nx.id].name + ' 升 L' + nx.l + '</b><span>一年 ' + money(nx.d52) + '，12 週 ' + money(nx.d12) + '，體驗 ' + (nx.exp >= 0 ? '+' : '') + nx.exp.toFixed(1) + '</span><button class="pill pri" data-act="aiDo" data-k="' + nx.id + '" data-v="' + nx.l + '">部署 · ' + cost(nx) + '</button></div>' +
      (nx2.length ? '<div class="advn2"><small>之後可以考慮</small>' + nx2.map(x => '<button class="mini" data-act="aiDo" data-k="' + x.id + '" data-v="' + x.l + '">' + DEPT[x.id].name + ' L' + x.l + ' · 一年 ' + (x.d52 >= 0 ? '+' : '−') + fmtK(Math.abs(x.d52)) + '</button>').join('') + '</div>' : '')
    : '<div class="advn1"><small>下一步建議</small><b>而家冇一樣 AI 再部署會好過唔郁</b><span class="hint">節省時間嘅崗位要減人、減鐘或者接多啲客先見到錢（員工 › 名單）；或者睇「空間 › 車隊」減車。</span></div>';
  if (done.length) top += '<p class="hint">最近跟住顧問做咗：' + done.map(x => DEPT[x.id].name + ' L' + x.l).join('、') + '</p>';
  top += '</div>';
  return top + h.replace('<button class="mini" data-act="advGo">再計一次</button>', '');
};
const _aiDo9 = ACT.aiDo; ACT.aiDo = (v, b) => { const id = b.dataset.k, l = +v, before = G.s.ai[id] && G.s.ai[id].p; _aiDo9(v, b);
  if (G.s.ai[id] && G.s.ai[id].p && G.s.ai[id].p !== before && G.s.ai[id].p.lvl === l) { G.advLast = { id, l, w: G.s.week }; (G.advDone = G.advDone || []).push({ id, l, w: G.s.week }); if (G.advAuto) advRun(); } };
ACT.advGo = () => { G.advAuto = 1; advRun(); };

/* ---------- v0.9.1 客戶名單改做試算表式列表 ----------
   用戶 12-03：「這個客戶變成像 excel 的列表吧，這樣滑看著不費勁」
   每間客一行，表頭固定喺頂；撳表頭排序（再撳反轉），撳一行開檔案 */
const CCOL = [
  ['name', '客名', c => c.name, 'l'], ['t', '類型', c => CT[c.t].name, 'l'], ['dist', '區', c => c.dist, 'l'], ['win', '收貨', c => winMin(c), 'c'],
  ['term', '數期', c => c.term || 0, 'r'], ['ar', '欠款', c => custAR(c), 'r'], ['n', '送咗', c => c.n, 'r'], ['spend', '金額', c => c.spend, 'r'],
  ['el', '錯／遲', c => c.err * 2 + c.late, 'c'], ['star', '評分', c => c.stars.length ? c.stars.reduce((a, b) => a + b, 0) / c.stars.length : -1, 'r'],
  ['risk', '流失', c => ({ 低: 0, 中: 1, 高: 2 })[custRisk(c)[0]], 'c'], ['cred', '信用', c => typeof credRisk === 'function' ? credRisk(c) : 0, 'c'], ['out', '送貨', c => outCust(c) ? 1 : 0, 'c']];
const _custBody9 = PBODY.cust; PBODY.cust = sub => {
  if (sub && sub !== 'list') return _custBody9(sub);
  const cs = liveCusts(), f = G.cFilt || 'all', sort = G.cSort || { k: 'ar', d: -1 }, col = CCOL.find(x => x[0] === sort.k) || CCOL[5];
  const list = cs.filter(c => f === 'all' || c.t === f).map(c => [c, col[2](c)]).sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0) * sort.d).map(x => x[0]);
  const tot = list.reduce((a, c) => a + custAR(c), 0), redN = typeof credRisk === 'function' ? list.filter(c => credRisk(c) >= 60).length : 0;
  const head = '<div class="prow"><span>接新客</span>' + seg2('noNew', G.s.noNew ? 0 : 1, [[1, '接'], [0, '暫停']]) + '<span class="hint">' + (G.sc === 'solo' ? '一人公司 AI 慳出嚟嘅時間，唔接新客就可以早啲收工。' : '人手唔夠時暫停接新客，避免做爛現有客。') + '</span></div>' +
    '<div class="prow cfilt">' + [['all', '全部', cs.length]].concat(CTYPE.filter(t => cs.some(c => c.t === t.id)).map(t => [t.id, t.name, cs.filter(c => c.t === t.id).length])).map(x => '<button class="mini" data-act="cFilt" data-v="' + x[0] + '" aria-pressed="' + (f === x[0]) + '">' + x[1] + ' <small>' + x[2] + '</small></button>').join('') + '</div>' +
    '<p class="hint">' + list.length + ' 間 · 合共欠 ' + fmtK(tot) + (redN ? ' · <span class="bad">' + redN + ' 間信用紅燈</span>' : '') + '。撳表頭排序，撳一行睇檔案。欠款按同類客總數分攤（估）。</p>';
  const th = '<tr>' + CCOL.map(x => '<th class="' + x[3] + ' c-' + x[0] + '"><button class="thb" data-act="cSort" data-v="' + x[0] + '">' + x[1] + (sort.k === x[0] ? (sort.d > 0 ? ' ▲' : ' ▼') : '') + '</button></th>').join('') + '</tr>';
  const rows = list.map(c => { const rk = custRisk(c), cr = typeof credRisk === 'function' ? credLight(credRisk(c)) : null, sv = c.stars.length ? (c.stars.reduce((a, b) => a + b, 0) / c.stars.length) : 0;
    return '<tr data-act="custOpen" data-v="' + c.id + '"><td class="l c-name"><b>' + esc(c.name) + '</b></td><td class="l c-t">' + CT[c.t].name + '</td><td class="l c-dist">' + c.dist + '</td><td class="c c-win">' + c.win.replace(' 前', '') + '</td><td class="r c-term">' + (c.term ? c.term + ' 日' : '現金') + '</td><td class="r num c-ar">' + fmtK(custAR(c)) + '</td><td class="r num c-n">' + c.n + '</td><td class="r num c-spend">' + fmtK(c.spend) + '</td><td class="c num c-el">' + (c.err || c.late ? c.err + '／' + c.late : '–') + '</td><td class="r c-star">' + (sv ? '<span class="stars">★</span> ' + sv.toFixed(1) : '<span class="hint">–</span>') + '</td><td class="c c-risk"><span class="dot ' + rk[1] + '"></span>' + rk[0] + '</td><td class="c c-cred">' + (cr ? '<span class="dot ' + cr[1] + '"></span>' + cr[0] : '') + '</td><td class="c c-out">' + (outCust(c) ? '外判' : '自己') + '</td></tr>'; }).join('');
  return head + '<div class="xtab"><table class="xls"><thead>' + th + '</thead><tbody>' + rows + '</tbody></table></div>'; };
Object.assign(ACT, { cSort: v => { const s = G.cSort || { k: 'ar', d: -1 }; G.cSort = s.k === v ? { k: v, d: -s.d } : { k: v, d: v === 'name' || v === 't' || v === 'dist' || v === 'win' ? 1 : -1 }; } });

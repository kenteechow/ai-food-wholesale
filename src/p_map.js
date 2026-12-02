/* p_map：2D 送貨路線圖（參考《城市天際線 2》公交路線規劃）。用戶 12-02：
   「把地圖做進游戲，仿造《城市天際綫2》公交綫路規劃，讓玩家實時看到車輛的送貨，不用做3d ,2d 平面就好」
   「能結合現實街道佈局嗎，例如谷歌地圖那種風格」（v0.8.2：改用 OpenStreetMap 真實街道，畫成谷歌地圖咁嘅淺色風格）
   - 每架車一條路線（顏色、號碼牌），沿真實街道行（A* 最短時間，跟單程路），站點係客嘅舖頭（擺喺嗰區真實街道上）。
   - 右邊路線列表：每條線幾多站、幾點出幾點返、會遲幾多站；揀一條線睇站，拖站重新排或者拖去第二條線。
   - 地圖上可以直接拖站點去另一條線（放喺邊段就插喺邊個位）。車出咗之後就鎖住。
   - 行車時間按路程同道路等級計（高速 55、快速 40、主幹 25、次幹 20、支路 17、街道 12 公里／小時，估），加泊車 3 分鐘。 */

/* ---------- 地理：真實經緯度換算成公里（x 向東、y 向南） ---------- */
const HKGEO = { '葵涌': [114.130, 22.363], '葵芳': [114.131, 22.357], '荃灣': [114.113, 22.371], '青衣': [114.106, 22.355], '長沙灣': [114.153, 22.336], '深水埗': [114.162, 22.330], '荔枝角': [114.148, 22.338], '旺角': [114.169, 22.319], '油麻地': [114.171, 22.313], '美孚': [114.139, 22.338], '觀塘': [114.226, 22.312], '尖沙咀': [114.172, 22.298], '九龍灣': [114.209, 22.323], '黃大仙': [114.193, 22.342], '沙田': [114.188, 22.383] };
const DEPOT = { solo: '葵涌', family: '長沙灣', mid: '葵涌', allai: '葵涌' };
const DEPOT_LL = { '葵涌': [114.1335, 22.3655], '長沙灣': [114.1505, 22.3365] };   /* 葵涌、長沙灣工廈區 */
function ll2km(lon, lat) { return [(lon - 114.05) * 102.7, (22.42 - lat) * 110.6]; }
const KM = {}; Object.keys(HKGEO).forEach(d => KM[d] = ll2km(HKGEO[d][0], HKGEO[d][1]));
function dkm(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]) * 1.35; }   /* 直線距離 × 1.35，只用嚟揀邊間近啲 */

/* ---------- 真實街道（OpenStreetMap）：解碼、單程路、最短時間路線 ---------- */
const RSPD = [0, 55, 40, 25, 20, 17, 12];   /* 每級道路平均車速（公里／小時，估，已計紅綠燈） */
let OSM = null;
function osmInit() {
  if (OSM) return OSM; if (typeof OSMD === 'undefined') return null;
  const D = OSMD, b0 = D.base[0], b1 = D.base[1], kx = x => (b0 + x * 1e-5 - 114.05) * 102.7, ky = y => (22.42 - (b1 + y * 1e-5)) * 110.6;
  const nN = D.N.length / 2, nx = new Float64Array(nN), ny = new Float64Array(nN), qx = new Int32Array(nN), qy = new Int32Array(nN);
  let x = 0, y = 0; for (let i = 0; i < nN; i++) { x += D.N[2 * i]; y += D.N[2 * i + 1]; qx[i] = x; qy[i] = y; nx[i] = kx(x); ny[i] = ky(y); }
  const nE = D.E.length, ea = new Int32Array(nE), eb = new Int32Array(nE), erk = new Uint8Array(nE), eow = new Uint8Array(nE), enm = new Int16Array(nE), elen = new Float64Array(nE), ept = new Array(nE), nmin = new Uint8Array(nN).fill(9);
  D.E.forEach((e, i) => { ea[i] = e[0]; eb[i] = e[1]; erk[i] = e[2] >> 1; eow[i] = e[2] & 1; enm[i] = e[3];
    const p = [nx[e[0]], ny[e[0]]]; let px = qx[e[0]], py = qy[e[0]]; for (let k = 4; k < e.length; k += 2) { px += e[k]; py += e[k + 1]; p.push(kx(px), ky(py)); } p.push(nx[e[1]], ny[e[1]]);
    let L = 0; for (let k = 2; k < p.length; k += 2) L += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); elen[i] = L; ept[i] = p;
    nmin[e[0]] = Math.min(nmin[e[0]], erk[i]); nmin[e[1]] = Math.min(nmin[e[1]], erk[i]); });
  /* 有向圖（CSR）：to、邊號（反方向用 ~邊號） */
  const csr = rev => { const off = new Int32Array(nN + 1); for (let i = 0; i < nE; i++) { off[(rev ? eb : ea)[i] + 1]++; if (!eow[i]) off[(rev ? ea : eb)[i] + 1]++; } for (let i = 0; i < nN; i++) off[i + 1] += off[i];
    const to = new Int32Array(off[nN]), ed = new Int32Array(off[nN]), fill = off.slice(0, nN);
    for (let i = 0; i < nE; i++) { let a = ea[i], b = eb[i]; if (rev) { const t = a; a = b; b = t; } to[fill[a]] = b; ed[fill[a]++] = i; if (!eow[i]) { to[fill[b]] = a; ed[fill[b]++] = ~i; } } return { off, to, ed }; };
  const F = csr(0), R = csr(1);
  /* 最大強連通部分（Kosaraju）：客同倉只擺喺入得去又出得返嘅路口 */
  const order = [], seen = new Uint8Array(nN), it = new Int32Array(nN);
  for (let s = 0; s < nN; s++) { if (seen[s]) continue; const st = [s]; seen[s] = 1; it[s] = F.off[s];
    while (st.length) { const v = st[st.length - 1]; if (it[v] < F.off[v + 1]) { const w = F.to[it[v]++]; if (!seen[w]) { seen[w] = 1; it[w] = F.off[w]; st.push(w); } } else { order.push(v); st.pop(); } } }
  const comp = new Int32Array(nN).fill(-1), csz = []; for (let k = order.length - 1; k >= 0; k--) { const s = order[k]; if (comp[s] >= 0) continue; const c = csz.length; let n = 0; const st = [s]; comp[s] = c;
    while (st.length) { const v = st.pop(); n++; for (let j = R.off[v]; j < R.off[v + 1]; j++) { const w = R.to[j]; if (comp[w] < 0) { comp[w] = c; st.push(w); } } } csz.push(n); }
  const main = csz.indexOf(Math.max(...csz)), ok = new Uint8Array(nN); for (let i = 0; i < nN; i++) ok[i] = comp[i] === main ? 1 : 0;
  const poly = a => { let x = a[0], y = a[1]; const p = [kx(x), ky(y)]; for (let i = 2; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; p.push(kx(x), ky(y)); } return p; };
  OSM = { nx, ny, nN, nE, ea, eb, erk, eow, enm, elen, ept, nmin, F, ok, names: D.names, land: D.L.map(poly), green: D.G.map(poly), water: D.W.map(poly), box: [kx(0), ky(D.box[1]), kx(D.box[0]), ky(0)], cn: new Map(), dc: {}, rc: new Map(), g: new Float64Array(nN), pe: new Int32Array(nN), stamp: new Int32Array(nN), run: 0 };
  return OSM;
}
function nearNode(p, filt) { const O = osmInit(); let b = -1, bd = 1e9; for (let i = 0; i < O.nN; i++) { if (!O.ok[i] || (filt && !filt(i))) continue; const d = (O.nx[i] - p[0]) ** 2 + (O.ny[i] - p[1]) ** 2; if (d < bd) { bd = d; b = i; } } return b; }
/* 每區可以擺舖頭嘅路口：嗰區中心 0.9 公里內、唔係高速或者快速公路 */
function distCand(d) { const O = osmInit(); if (O.dc[d]) return O.dc[d]; const c = KM[d] || [12, 8]; let L = [];
  for (const r of [0.9, 1.5, 2.5]) { L = []; for (let i = 0; i < O.nN; i++) if (O.ok[i] && O.nmin[i] >= 3 && Math.hypot(O.nx[i] - c[0], O.ny[i] - c[1]) < r) L.push(i); if (L.length >= 12) break; }
  return (O.dc[d] = L.length ? L : [nearNode(c)]); }
function custNode(c) { const O = osmInit(), key = c.id + '|' + c.dist; if (O.cn.has(key)) return O.cn.get(key); const L = distCand(c.dist), n = L[Math.floor(((c.id * 0.6180339887 + 0.137) % 1) * L.length)]; O.cn.set(key, n); return n; }
function depotNode() { const O = osmInit(), k = 'D' + G.sc; if (O.cn.has(k)) return O.cn.get(k); const d = DEPOT[G.sc] || '葵涌', ll = DEPOT_LL[d] || HKGEO[d], n = nearNode(ll2km(ll[0], ll[1]), i => osmInit().nmin[i] >= 3); O.cn.set(k, n); return n; }
function nodeXY(n) { const O = osmInit(); return [O.nx[n], O.ny[n]]; }
function custXY(c) { return nodeXY(custNode(c)); }
function depotXY() { return nodeXY(depotNode()); }
/* A*：最短時間（分鐘），回傳 {min, km, pts}；結果快取 */
function routeN(a, b) {
  const O = osmInit(); if (a === b) return { min: 0, km: 0, pts: [O.nx[a], O.ny[a]] }; const key = a * 65536 + b; let r = O.rc.get(key); if (r) return r;
  const run = ++O.run, g = O.g, pe = O.pe, stp = O.stamp, F = O.F, tx = O.nx[b], ty = O.ny[b], vm = 60 / RSPD[1], hq = [], hk = [];
  const push = (f, v) => { hq.push(f); hk.push(v); let i = hq.length - 1; while (i) { const p = (i - 1) >> 1; if (hq[p] <= hq[i]) break; [hq[p], hq[i]] = [hq[i], hq[p]]; [hk[p], hk[i]] = [hk[i], hk[p]]; i = p; } };
  const pop = () => { const v = hk[0], lf = hq.pop(), lk = hk.pop(); if (hq.length) { hq[0] = lf; hk[0] = lk; let i = 0; for (;;) { const l = 2 * i + 1, rr = l + 1; let m = i; if (l < hq.length && hq[l] < hq[m]) m = l; if (rr < hq.length && hq[rr] < hq[m]) m = rr; if (m === i) break; [hq[m], hq[i]] = [hq[i], hq[m]]; [hk[m], hk[i]] = [hk[i], hk[m]]; i = m; } } return v; };
  stp[a] = run; g[a] = 0; pe[a] = -1; push(0, a); let found = false;
  while (hq.length) { const v = pop(); if (v === b) { found = true; break; } const gv = g[v];
    for (let j = F.off[v]; j < F.off[v + 1]; j++) { const w = F.to[j], e = F.ed[j], ei = e < 0 ? ~e : e, nd = gv + O.elen[ei] / RSPD[O.erk[ei]] * 60;
      if (stp[w] !== run || nd < g[w]) { stp[w] = run; g[w] = nd; pe[w] = e; push(nd + Math.hypot(O.nx[w] - tx, O.ny[w] - ty) * vm, w); } } }
  if (!found) { const km = Math.hypot(O.nx[a] - tx, O.ny[a] - ty) * 1.35; r = { min: km / 15 * 60, km, pts: [O.nx[a], O.ny[a], tx, ty] }; }
  else { const es = []; let v = b; while (v !== a) { const e = pe[v]; es.push(e); v = e < 0 ? O.eb[~e] : O.ea[e]; } es.reverse(); const pts = [O.nx[a], O.ny[a]]; let km = 0;
    es.forEach(e => { const ei = e < 0 ? ~e : e, p = O.ept[ei]; km += O.elen[ei]; if (e >= 0) for (let k = 2; k < p.length; k += 2) pts.push(p[k], p[k + 1]); else for (let k = p.length - 4; k >= 0; k -= 2) pts.push(p[k], p[k + 1]); });
    r = { min: g[b], km, pts }; }
  if (O.rc.size > 30000) O.rc.clear(); O.rc.set(key, r); return r;
}
function custOf(o) { return o && G.custs.find(x => x.id === o.cid); }
/* 一段路幾多分鐘：泊車 3 分鐘 + 行車；送貨 AI 排路線會快啲 */
function legMin(a, b) { return (3 + routeN(a, b).min) * lv(G.s, 'drv', DEPT.drv.keep); }
function travelMin(p, q) { return legMin(nearNode(p), nearNode(q)); }   /* 舊介面：座標 → 最近路口 */

/* ---------- 按路程計到達時間（取代每站固定 8 分鐘） ---------- */
planEta = function () {
  if (!G.plan || !osmInit()) return; const helpers = G.s.staff.filter(p => p.role === 'helper').length, d0 = depotNode();
  G.plan.trucks.forEach((tk, i) => {
    const un = 8 * (1 - (i < helpers ? 0.3 : 0)); let t = tk.dep + 6, p = d0, km = 0;
    tk.stops.forEach(id => { const o = oById(id); if (!o) return; const c = custOf(o), q = c ? custNode(c) : p;
      t += legMin(p, q); km += routeN(p, q).km; o.arr = Math.round(t); o.eta = o.arr; t += un + (o.late ? 20 : 0); o.leave = Math.round(t); p = q;
      o.truck = i; o.lateW = o.eta > winOf(o) + 15; if (G.planAuto) o.lw0 = o.lateW; });
    km += routeN(p, d0).km; tk.km = km; tk.ret = Math.round(t + legMin(p, d0)); tk.over = tk.stops.some(id => { const o = oById(id); return o && o.lateW; });
  });
  G.planAuto = 0;
};
/* 自動排程：同一個收貨時間入面，由最近嗰間行起（以前只係按時間排） */
const _buildPlan = buildPlan; buildPlan = function (day) {
  const p = _buildPlan(day); if (!osmInit()) return p; const d0 = depotXY();
  p.trucks.forEach(tk => { const L = tk.stops.map(oById).filter(Boolean), out = []; let cur = d0;
    while (L.length) { const w0 = Math.min(...L.map(winOf)); const cand = L.filter(o => winOf(o) <= w0 + 30); let best = cand[0], bd = 1e9; cand.forEach(o => { const c = custOf(o), d = c ? dkm(cur, custXY(c)) : 0; if (d < bd) { bd = d; best = o; } });
      out.push(best.id); L.splice(L.indexOf(best), 1); const c = custOf(best); if (c) cur = custXY(c); }
    tk.stops = out; });
  G.planAuto = 1; planEta(); return p;
};

/* ---------- 改站：車出咗就鎖住；可以插喺指定位置 ---------- */
function planLive() { return G.plan && G.plan.day === G.day - 1; }
function truckLocked(i) { const tk = G.plan && G.plan.trucks[i]; return !!(tk && planLive() && G.t >= tk.dep); }
function moveStopTo(oid, ti, idx) {
  const p = G.plan; if (!p) return false; let from = -1, k0 = -1; p.trucks.forEach((tk, i) => { const k = tk.stops.indexOf(oid); if (k >= 0) { from = i; k0 = k; } });
  if (from < 0) return false;
  if (truckLocked(from) || truckLocked(ti)) { toast((truckLocked(from) ? (from + 1) : (ti + 1)) + ' 號車已經出咗車，改唔到；今晚截單之後再排'); return false; }
  p.trucks[from].stops.splice(k0, 1); const tk = p.trucks[ti]; if (from === ti && idx > k0) idx--; tk.stops.splice(clamp(idx === undefined ? tk.stops.length : idx, 0, tk.stops.length), 0, oid);
  p.auto = 0; planEta(); const o = oById(oid), c = G.custs.find(x => x.id === o.cid);
  glog(from === ti ? '你將 ' + c.name + ' 改做 ' + (ti + 1) + ' 號車第 ' + (tk.stops.indexOf(oid) + 1) + ' 站 · 預計 ' + hm(o.eta) + (o.lateW ? '（會遲過 ' + c.win + '）' : '') : '你將 ' + c.name + ' 由 ' + (from + 1) + ' 號車調去 ' + (ti + 1) + ' 號車第 ' + (tk.stops.indexOf(oid) + 1) + ' 站 · 預計 ' + hm(o.eta) + (o.lateW ? '（會遲過 ' + c.win + '）' : ''), 'order');
  mapDirty(); return true;
}
/* 舊嘅排程面板拖放：拖完即刻重畫（以前 PDOWN 冇清、滑鼠停喺可拖嘅站上面，所以要再撳一下先見到） */
const _moveStop = moveStop; moveStop = function (oid, ti, before) {
  let from = -1; G.plan.trucks.forEach((tk, i) => { if (tk.stops.indexOf(oid) >= 0) from = i; });
  if (truckLocked(from) || truckLocked(ti)) { toast(((truckLocked(from) ? from : ti) + 1) + ' 號車已經出咗車，改唔到'); return; }
  if (before !== undefined && before !== null) { const j = G.plan.trucks[ti].stops.indexOf(before); moveStopTo(oid, ti, j < 0 ? undefined : j); } else moveStopTo(oid, ti);
};
let PFORCE = 0;
const _renderPanel = renderPanel; renderPanel = function () { if (PFORCE) { PFORCE = 0; PDOWN = 0; G.drag = 0; const el = document.getElementById('panel'); UIC.panel = ''; const hv = el.querySelector(':hover'); if (hv && hv.closest('[draggable]')) { el.innerHTML = ''; } } return _renderPanel(); };
document.addEventListener('drop', () => { PFORCE = 1; PDOWN = 0; setTimeout(() => { if (G && G.panel) { PFORCE = 1; renderPanel(); } }, 0); }, true);
document.addEventListener('dragend', () => { PDOWN = 0; document.querySelectorAll('.dragover').forEach(e => e.classList.remove('dragover')); }, true);
document.addEventListener('dragover', e => { const t = e.target.closest && (e.target.closest('[data-oid]') || e.target.closest('[data-drop]')); document.querySelectorAll('.dragover').forEach(x => { if (x !== t) x.classList.remove('dragover'); }); if (t) t.classList.add('dragover'); }, true);
/* 排程面板：站可以拖去同一架車另一個位重排；車出咗就灰；加「睇地圖」掣 */
const _schedBody = PBODY.sched; PBODY.sched = sub => { let h = _schedBody(sub); if (sub === 'pick' || !G.plan) return h;
  h = h.replace('拖一個站去另一架車＝調；拖去另一個站＝互換。手動改過會關自動。', '拖一個站去另一架車＝調；拖去某個站上面＝插喺佢前面（同一架車就係重新排）。手動改過會關自動。車出咗就改唔到。</span><button class="mini" data-act="mapOpen">睇地圖</button><span class="hint">');
  G.plan.trucks.forEach((tk, i) => { if (truckLocked(i)) h = h.replace('<div class="truck' + (tk.over ? ' over' : '') + '" data-drop="' + i + '">', '<div class="truck locked' + (tk.over ? ' over' : '') + '" data-drop="' + i + '" title="已經出咗車，改唔到">'); h = h.replace('<span>' + tk.stops.length + ' 個站</span>', '<span>' + tk.stops.length + ' 個站 · ' + (tk.km || 0).toFixed(1) + ' 公里</span>'); });
  return h; };

/* ---------- 地圖畫面（谷歌地圖式淺色底圖 + 城市天際線式彩色路線） ---------- */
const LCOL = ['#e8483f', '#2f8fe8', '#21a776', '#f2a516', '#a65be0', '#e0559b', '#14a6b8', '#8a6d3b', '#6e7f0f', '#d4561b', '#3a55c9', '#7a7a7a'];
const MAP = { vb: null, sel: -1, hide: {}, drag: null, key: '', zk: '', raf: 0 };
function mapDirty() { MAP.key = ''; }
/* 每個 SVG 單位（公里）等於幾多像素嘅倒數：令線、點、字喺畫面上係固定像素大細 */
function mapSW() { const s = document.getElementById('mapsvg'), r = s ? s.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight }, vb = MAP.vb || [0, 0, 10, 8]; return Math.max(vb[2] / Math.max(300, r.width || innerWidth), vb[3] / Math.max(200, r.height || innerHeight)); }
function liveCustsXY() { return liveCusts().map(custXY); }
function mapFit() { const D = depotXY(), pts = [D].concat(liveCustsXY()); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); const x0 = Math.min(...xs) - 0.4, x1 = Math.max(...xs) + 0.4, y0 = Math.min(...ys) - 0.4, y1 = Math.max(...ys) + 0.4, cw = Math.max(2.5, x1 - x0), ch = Math.max(2, y1 - y0);
  /* 只用冇被面板遮住嗰塊畫面嚟擺路線（闊畫面：右邊列表左面；窄畫面：左上卡下面、列表上面） */
  const W = innerWidth, H = innerHeight, tl = document.getElementById('hud-tl'), tlb = tl ? tl.getBoundingClientRect().bottom : 120, wide = W > 860;
  const f = wide ? [Math.min(320, W * 0.25), 110, W - 340 - Math.min(320, W * 0.25), H - 190] : [10, tlb + 8, W - 20, Math.max(120, H * 0.48 - tlb)];
  const k = Math.min(f[2] / cw, f[3] / ch), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; MAP.vb = [cx - (f[0] + f[2] / 2) / k, cy - (f[1] + f[3] / 2) / k, W / k, H / k]; }
/* 視窗唔好拉出數據範圍 */
function mapClamp() { const O = osmInit(), vb = MAP.vb; if (!O || !vb) return; const b = O.box, cx = clamp(vb[0] + vb[2] / 2, b[0], b[2]), cy = clamp(vb[1] + vb[3] / 2, b[1], b[3]); vb[0] = cx - vb[2] / 2; vb[1] = cy - vb[3] / 2; }

/* 底圖：陸地、水、綠地、道路（分級、有邊線），只砌一次 */
const f3 = v => v.toFixed(3);
function polyD(p) { let d = 'M' + f3(p[0]) + ' ' + f3(p[1]); for (let i = 2; i < p.length; i += 2) d += 'L' + f3(p[i]) + ' ' + f3(p[i + 1]); return d + 'Z'; }
function lineD(p) { let d = 'M' + f3(p[0]) + ' ' + f3(p[1]); for (let i = 2; i < p.length; i += 2) d += 'L' + f3(p[i]) + ' ' + f3(p[i + 1]); return d; }
function osmBase() {
  const O = osmInit(); if (O.base) return O.base;
  let h = '<rect x="-20" y="-20" width="60" height="50" class="mwater"/>';
  h += O.land.map(p => '<path class="mland" d="' + polyD(p) + '"/>').join('');
  h += O.green.map(p => '<path class="mgreen" d="' + polyD(p) + '"/>').join('');
  h += O.water.map(p => '<path class="mwat2" d="' + polyD(p) + '"/>').join('');
  const byRk = [[], [], [], [], [], [], []]; for (let i = 0; i < O.nE; i++) byRk[O.erk[i]].push(lineD(O.ept[i]));
  const d = byRk.map(a => a.join(''));
  /* 先畫晒邊線再畫路面，路口先唔會有間斷 */
  h += '<g class="mroads"><path class="rc6" d="' + d[6] + '"/><path class="rc5" d="' + d[5] + '"/><path class="rc4" d="' + d[4] + '"/><path class="rc3" d="' + d[3] + '"/><path class="rc2" d="' + d[2] + '"/><path class="rc1" d="' + d[1] + '"/>' +
    '<path class="rf6" d="' + d[6] + '"/><path class="rf5" d="' + d[5] + '"/><path class="rf4" d="' + d[4] + '"/><path class="rf3" d="' + d[3] + '"/><path class="rf2" d="' + d[2] + '"/><path class="rf1" d="' + d[1] + '"/></g>';
  /* 路名：每個名揀最長嗰段，擺喺中間，跟路嘅方向 */
  const cand = []; for (let i = 0; i < O.nE; i++) if (O.enm[i] >= 0 && O.elen[i] > 0.06) cand.push(i);
  O.labels = cand.map(i => { const n = O.enm[i], p = O.ept[i]; let half = O.elen[i] / 2, k = 2; for (; k < p.length; k += 2) { const s = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); if (half <= s) break; half -= s; }
    k = Math.min(k, p.length - 2); const a = [p[k - 2], p[k - 1]], b = [p[k], p[k + 1]], s = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = half / s; let ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, ang, nm: O.names[n], rk: O.erk[i], len: O.elen[i] }; }).filter(l => l.len > 0.12).sort((a, b) => a.rk - b.rk || b.len - a.len);
  return (O.base = h);
}
/* 路名同區名：按縮放揀顯示邊啲，避開重疊 */
function mapLabels(sw) {
  const O = osmInit(), boxes = [], hit = (x, y, w, hh) => boxes.some(b => Math.abs(b[0] - x) < (b[2] + w) / 2 && Math.abs(b[1] - y) < (b[3] + hh) / 2);
  let h = ''; const fs = sw * 15; Object.keys(KM).forEach(d => { const p = KM[d]; boxes.push([p[0], p[1], fs * d.length * 1.1, fs * 1.4]); h += '<text class="mdist" x="' + f3(p[0]) + '" y="' + f3(p[1]) + '" style="font-size:' + f3(fs) + 'px">' + d + '</text>'; });
  const lim = sw < 0.006 ? 5 : sw < 0.012 ? 4 : sw < 0.022 ? 3 : sw < 0.04 ? 2 : 0, vb = MAP.vb, seen = {}, gapN = Math.max(0.35, sw * 260); let n = 0;
  (O.labels || []).forEach(l => { if (l.rk > lim || n > 160 || l.x < vb[0] || l.y < vb[1] || l.x > vb[0] + vb[2] || l.y > vb[1] + vb[3]) return; const f = sw * (l.rk <= 2 ? 11 : 10.5), w = f * l.nm.length * 1.05, ca = Math.abs(Math.cos(l.ang * Math.PI / 180)), sa = Math.abs(Math.sin(l.ang * Math.PI / 180)), bw = w * ca + f * sa, bh = w * sa + f * ca;
    if (l.len < w * 1.1 || hit(l.x, l.y, bw, bh) || (seen[l.nm] || []).some(q => Math.hypot(q[0] - l.x, q[1] - l.y) < gapN)) return; boxes.push([l.x, l.y, bw, bh]); (seen[l.nm] = seen[l.nm] || []).push([l.x, l.y]); n++;
    h += '<text class="mroad" transform="translate(' + f3(l.x) + ' ' + f3(l.y) + ') rotate(' + l.ang.toFixed(1) + ')" y="' + f3(f * 0.35) + '" style="font-size:' + f3(f) + 'px">' + esc(l.nm) + '</text>'; });
  return h;
}
/* 一架車成條路線（倉 → 各站 → 倉）沿街道嘅點，同每段喺邊度開始 */
function truckLegs(tk, skip) { const d0 = depotNode(), ns = [d0]; tk.stops.forEach(id => { if (id === skip) return; const c = custOf(oById(id)); if (c) ns.push(custNode(c)); }); ns.push(d0); const legs = []; for (let k = 0; k < ns.length - 1; k++) legs.push(routeN(ns[k], ns[k + 1]).pts); return legs; }
/* 路線向側邊推開少少，幾條線行同一條街都分得開（好似城市天際線） */
function offsetPts(p, off) { if (!off) return p; const n = p.length / 2, o = []; for (let i = 0; i < n; i++) { const a = i ? i - 1 : i, b = i < n - 1 ? i + 1 : i, dx = p[2 * b] - p[2 * a], dy = p[2 * b + 1] - p[2 * a + 1], L = Math.hypot(dx, dy) || 1; o.push(p[2 * i] - dy / L * off, p[2 * i + 1] + dx / L * off); } return o; }
function routeD(tk, off) { const pts = []; truckLegs(tk).forEach(l => { for (let k = pts.length ? 2 : 0; k < l.length; k++) pts.push(l[k]); }); return pts.length > 2 ? lineD(offsetPts(pts, off)) : ''; }
function alongPts(p, f) { let L = 0; for (let k = 2; k < p.length; k += 2) L += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); let d = clamp(f, 0, 1) * L; for (let k = 2; k < p.length; k += 2) { const s = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); if (d <= s) { const t = s ? d / s : 0; return [p[k - 2] + (p[k] - p[k - 2]) * t, p[k - 1] + (p[k + 1] - p[k - 1]) * t]; } d -= s; } return [p[p.length - 2], p[p.length - 1]]; }
/* 車而家喺邊：按排程時間，沿街道行 */
function truckPos(tk, i) {
  const d0 = depotNode(), D = nodeXY(d0); if (!planLive()) return { p: D, st: G.plan.day === G.day ? '聽朝 ' + hm(tk.dep) + ' 出車' : '喺倉' };
  const t = G.t; if (t < tk.dep) return { p: D, st: hm(tk.dep) + ' 出車' }; if (t >= tk.ret) return { p: D, st: hm(tk.ret) + ' 返咗倉' };
  let prev = d0, pt = tk.dep + 6;
  for (const id of tk.stops) { const o = oById(id), c = custOf(o); if (!c) continue; const q = custNode(c);
    if (t < o.arr) { const f = clamp((t - pt) / Math.max(1, o.arr - pt), 0, 1); return { p: alongPts(routeN(prev, q).pts, f), st: '去緊 ' + c.name + '（預計 ' + hm(o.arr) + '）' }; }
    if (t < o.leave) return { p: nodeXY(q), st: '落緊貨：' + c.name, unload: 1 };
    prev = q; pt = o.leave; }
  const f = clamp((t - pt) / Math.max(1, tk.ret - pt), 0, 1); return { p: alongPts(routeN(prev, d0).pts, f), st: '返緊倉（' + hm(tk.ret) + '）' };
}
function mapKey() { if (!G.plan) return 'none'; return G.plan.day + '|' + G.plan.trucks.map(t => t.stops.join(',') + ':' + t.ret).join('/') + '|' + MAP.sel + '|' + JSON.stringify(MAP.hide) + '|' + planLive() + '|' + G.plan.trucks.map((t, i) => truckLocked(i)).join('') + '|' + G.orders.filter(o => o.day === G.plan.day).map(o => o.st[0]).join(''); }
/* 會變嘅一層：路線、站、冇單嘅客、倉 */
function mapDyn(sw) {
  const P = G.plan, D = depotXY(); let h = '';
  const onRoute = new Set(); if (P) P.trucks.forEach(t => t.stops.forEach(id => { const o = oById(id); if (o) onRoute.add(o.cid); }));
  liveCusts().forEach(c => { if (onRoute.has(c.id)) return; const p = custXY(c); h += '<circle class="mcust" cx="' + f3(p[0]) + '" cy="' + f3(p[1]) + '" r="' + f3(sw * 3) + '"><title>' + esc(c.name) + '（今轉冇單）</title></circle>'; });
  if (P) { const order = P.trucks.map((t, i) => i).filter(i => !MAP.hide[i]).sort((a, b) => (a === MAP.sel) - (b === MAP.sel));
    order.forEach(i => { const tk = P.trucks[i], col = LCOL[i % LCOL.length], dim = MAP.sel >= 0 && MAP.sel !== i, off = (i - (P.trucks.length - 1) / 2) * sw * 3.4;
      const rd = routeD(tk, off); h += '<path class="mlcase' + (dim ? ' dim' : '') + '" d="' + rd + '" stroke-width="' + f3(sw * (MAP.sel === i ? 9 : 6.5)) + '"/><path class="mline' + (dim ? ' dim' : '') + '" data-line="' + i + '" d="' + rd + '" stroke="' + col + '" stroke-width="' + f3(sw * (MAP.sel === i ? 6 : 4)) + '"/>'; });
    order.forEach(i => { const tk = P.trucks[i], col = LCOL[i % LCOL.length], dim = MAP.sel >= 0 && MAP.sel !== i;
      tk.stops.forEach((id, k) => { const o = oById(id), c = custOf(o); if (!c) return; const p = custXY(c), done = /done|late|undel/.test(o.st);
        h += '<g class="mstop' + (dim ? ' dim' : '') + (o.lateW ? ' late' : '') + (done ? ' done' : '') + '" data-moid="' + id + '" data-line="' + i + '"><circle cx="' + f3(p[0]) + '" cy="' + f3(p[1]) + '" r="' + f3(sw * 6.5) + '" fill="#fff" stroke="' + (o.lateW ? 'var(--crit)' : col) + '" stroke-width="' + f3(sw * 2.6) + '"/><text x="' + f3(p[0]) + '" y="' + f3(p[1] + sw * 3.3) + '" style="font-size:' + f3(sw * 8.5) + 'px" fill="#222">' + (k + 1) + '</text>' +
          (MAP.sel === i ? '<text class="meta" x="' + f3(p[0] + sw * 9) + '" y="' + f3(p[1] + sw * 3.5) + '" style="font-size:' + f3(sw * 10) + 'px">' + hm(o.eta) + ' ' + esc(c.name) + '</text>' : '') + '<title>' + (i + 1) + ' 號車第 ' + (k + 1) + ' 站：' + esc(c.name) + '（' + c.dist + '）\n預計 ' + hm(o.eta) + '，要 ' + c.win + (o.lateW ? '（會遲）' : '') + '\n狀態：' + STN[o.st] + '</title></g>'; }); }); }
  h += '<g class="mdepot"><rect x="' + f3(D[0] - sw * 10) + '" y="' + f3(D[1] - sw * 10) + '" width="' + f3(sw * 20) + '" height="' + f3(sw * 20) + '" rx="' + f3(sw * 4) + '"/><text x="' + f3(D[0]) + '" y="' + f3(D[1] + sw * 4.5) + '" style="font-size:' + f3(sw * 12) + 'px">倉</text><title>你個倉（' + (DEPOT[G.sc] || '') + '）</title></g>';
  return h;
}
function mapSide() {
  const P = G.plan; if (!P) return '<div class="mside glass"><div class="msh"><h3>送貨路線</h3><button class="mini" data-act="mapClose">返 3D</button></div><p class="empty">23:00 截單之後先有送貨排程。</p></div>';
  const lab = P.day === G.day ? '聽朝送（' + dateStr(G.day + 1).slice(5) + '）' : planLive() ? '今朝送緊' : '今朝已經送完';
  let h = '<div class="mside glass"><div class="msh"><h3>送貨路線</h3><button class="mini" data-act="mapClose">返 3D</button></div><p class="hint">' + lab + ' · 自動排程 ' + seg2('autoPlan', P.auto, [[1, '開'], [0, '關']]) + '</p><p class="hint">撳一條線睇站；拖站點（地圖或者列表）去另一條線，放喺邊段就插喺邊個位。車沿真實街道行，跟單程路（行車時間係估算）。車出咗就改唔到。</p><div class="mlines">';
  P.trucks.forEach((tk, i) => { const col = LCOL[i % LCOL.length], late = tk.stops.filter(id => { const o = oById(id); return o && o.lateW; }).length, pos = truckPos(tk, i);
    h += '<div class="mlr' + (MAP.sel === i ? ' sel' : '') + (truckLocked(i) ? ' locked' : '') + '" data-drop="' + i + '"><button class="mlb" data-act="mapSel" data-v="' + i + '" style="--lc:' + col + '"><b>' + (i + 1) + '</b></button><div class="mli"><b>' + (i + 1) + ' 號車 · ' + (G.s.veh[i] === 'van' ? 'van' : '凍車') + '</b><small>' + tk.stops.length + ' 站 · ' + (tk.km || 0).toFixed(1) + ' 公里 · ' + hm(tk.dep) + '–' + hm(tk.ret) + (late ? ' · <span class="bad">' + late + ' 站會遲</span>' : '') + '</small><small class="mpos" data-pos="' + i + '">' + pos.st + '</small></div><button class="mini ghost" data-act="mapHide" data-v="' + i + '">' + (MAP.hide[i] ? '顯示' : '收埋') + '</button></div>';
    if (MAP.sel === i) h += '<ol class="mstops">' + tk.stops.map((id, k) => { const o = oById(id), c = custOf(o); if (!c) return ''; return '<li draggable="' + (!truckLocked(i)) + '" data-oid="' + id + '" class="' + (o.lateW ? 'late' : '') + '"><b>' + hm(o.eta) + '</b> ' + esc(c.name) + '<small>' + c.dist + ' · 要 ' + c.win + ' · ' + STN[o.st] + '</small></li>'; }).join('') + '<li class="add" data-drop="' + i + '">＋ 拖站過嚟（放喺最尾）</li></ol>'; });
  return h + '</div><button class="mini" data-act="replan">重新自動排</button> <button class="mini" data-act="mapFitB">睇晒全部</button></div>';
}
/* 縮放改咗：道路粗幼、細街顯示唔顯示、路名、路線粗幼 */
function mapView(svg) {
  mapClamp(); const vs = MAP.vb.map(v => v.toFixed(4)).join(' '); if (svg.getAttribute('viewBox') !== vs) svg.setAttribute('viewBox', vs); const sw = mapSW(), zs = clamp(Math.pow(0.015 / sw, 0.6), 0.35, 2.4).toFixed(3);
  if (svg.style.getPropertyValue('--z') !== zs) { svg.style.setProperty('--z', zs); svg.classList.toggle('far', sw > 0.028); svg.classList.toggle('mid', sw > 0.014); }
  const zk = sw.toPrecision(3) + (MAP.drag && MAP.drag.kind === 'pan' ? '' : '|' + MAP.vb.map(v => v.toFixed(2)).join(',')); if (zk !== MAP.zk && !(MAP.drag && MAP.drag.kind === 'pan')) { MAP.zk = zk; document.getElementById('mlabels').innerHTML = mapLabels(sw); return true; } return false;
}
function mapRender(force) {
  const el = document.getElementById('map'); if (!el) return; const on = G && G.mapOn && MODE === 'game' && !G.title && !G.visit && !G.hands;
  el.classList.toggle('show', !!on); document.body.classList.toggle('mapon', !!on); if (!on || !osmInit()) return;
  let svg = document.getElementById('mapsvg');
  if (!svg) { if (!MAP.vb) mapFit(); el.innerHTML = '<div class="mwrap"><svg id="mapsvg" preserveAspectRatio="xMidYMid meet">' + osmBase() + '<g id="mlabels"></g><g id="mdyn"></g><g id="mtrucks"></g><g id="mghost"></g></svg><div class="mattr" title="地圖數據 © OpenStreetMap 貢獻者，ODbL 授權；路線同行車時間係遊戲估算">© OpenStreetMap 貢獻者</div></div><div id="msidew"></div>'; svg = document.getElementById('mapsvg'); MAP.zk = ''; MAP.key = ''; force = 1; }
  const zc = mapView(svg), sw = mapSW();
  const k = mapKey() + '|' + MAP.zk; if (force || zc || k !== MAP.key) { MAP.key = k; if (!MAP.drag || MAP.drag.kind === 'pan') { document.getElementById('mdyn').innerHTML = mapDyn(sw); document.getElementById('msidew').innerHTML = mapSide(); } }
  const ms = el.querySelector('.mside'), tr = document.getElementById('hud-tr'); if (ms && tr && innerWidth > 860) { const tp = Math.round(tr.getBoundingClientRect().bottom + 10) + 'px'; if (ms.style.top !== tp) ms.style.top = tp; }   /* KPI 摺兩行時唔好遮住 */
  const P = G.plan, g = document.getElementById('mtrucks'); if (!P || !g) { if (g) g.innerHTML = ''; return; }
  const D0 = depotXY(); let park = 0;
  g.innerHTML = P.trucks.map((tk, i) => { if (MAP.hide[i]) return ''; const r = truckPos(tk, i), col = LCOL[i % LCOL.length]; let p = r.p;
    if (p[0] === D0[0] && p[1] === D0[1]) { p = [D0[0] + sw * (16 + 25 * (park % 5)), D0[1] + sw * (-8 + 17 * Math.floor(park / 5))]; park++; }   /* 喺倉嘅車排喺倉旁邊，唔好疊埋 */
    return '<g class="mtruck' + (r.unload ? ' un' : '') + '" transform="translate(' + f3(p[0]) + ' ' + f3(p[1]) + ')"><rect x="' + f3(-sw * 11) + '" y="' + f3(-sw * 7) + '" width="' + f3(sw * 22) + '" height="' + f3(sw * 14) + '" rx="' + f3(sw * 3) + '" fill="' + col + '"/><text y="' + f3(sw * 3.5) + '" style="font-size:' + f3(sw * 10) + 'px">' + (i + 1) + '</text><title>' + (i + 1) + ' 號車：' + r.st + '</title></g>'; }).join('');
  document.querySelectorAll('#map .mpos').forEach(e => { const i = +e.dataset.pos; if (P.trucks[i]) { const s = truckPos(P.trucks[i], i).st; if (e.textContent !== s) e.textContent = s; } });
}
/* 地圖：拖鏡頭、滾輪縮放、拖站點 */
function svgPt(e) { const s = document.getElementById('mapsvg'); if (!s) return [0, 0]; const r = s.getBoundingClientRect(), vb = MAP.vb, k = Math.max(vb[2] / r.width, vb[3] / r.height), ox = (r.width - vb[2] / k) / 2, oy = (r.height - vb[3] / k) / 2; return [vb[0] + (e.clientX - r.left - ox) * k, vb[1] + (e.clientY - r.top - oy) * k]; }
function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L, 0, 1); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
/* 搵最近嘅路線段（沿街道）：回傳 [第幾架車, 插喺第幾個位] */
function nearestSeg(p, skipOid) {
  const P = G.plan; let best = null, bd = mapSW() * 16;
  P.trucks.forEach((tk, i) => { if (MAP.hide[i]) return; truckLegs(tk, skipOid).forEach((l, k) => { for (let j = 2; j < l.length; j += 2) { const d = segDist(p, [l[j - 2], l[j - 1]], [l[j], l[j + 1]]); if (d < bd) { bd = d; best = [i, k]; } } }); });
  return best;
}
document.addEventListener('pointerdown', e => {
  if (!G || !G.mapOn) return; const svg = e.target.closest && e.target.closest('#mapsvg'); if (!svg) return;
  const st = e.target.closest('.mstop'); if (st && e.button === 0) { const oid = +st.dataset.moid, li = +st.dataset.line; if (truckLocked(li)) { toast((li + 1) + ' 號車已經出咗車，改唔到'); return; } MAP.drag = { kind: 'stop', oid: oid, from: li }; e.preventDefault(); return; }
  MAP.drag = { kind: 'pan', x: e.clientX, y: e.clientY, vb: MAP.vb.slice(), moved: 0 }; svg.setPointerCapture && svg.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove', e => {
  if (!MAP.drag) return; const svg = document.getElementById('mapsvg'); if (!svg) return;
  if (MAP.drag.kind === 'pan') { const r = svg.getBoundingClientRect(), k = Math.max(MAP.drag.vb[2] / r.width, MAP.drag.vb[3] / r.height), dx = (e.clientX - MAP.drag.x) * k, dy = (e.clientY - MAP.drag.y) * k; if (Math.abs(e.clientX - MAP.drag.x) + Math.abs(e.clientY - MAP.drag.y) > 3) MAP.drag.moved = 1; MAP.vb = [MAP.drag.vb[0] - dx, MAP.drag.vb[1] - dy, MAP.drag.vb[2], MAP.drag.vb[3]]; mapClamp(); svg.setAttribute('viewBox', MAP.vb.map(v => v.toFixed(4)).join(' ')); return; }
  const p = svgPt(e), ns = nearestSeg(p, MAP.drag.oid), sw = mapSW(), g = document.getElementById('mghost'); MAP.drag.to = ns;
  if (g) g.innerHTML = '<circle cx="' + f3(p[0]) + '" cy="' + f3(p[1]) + '" r="' + f3(sw * 7) + '" class="mgh" fill="' + (ns ? LCOL[ns[0] % LCOL.length] : '#999') + '"/><text x="' + f3(p[0] + sw * 10) + '" y="' + f3(p[1] - sw * 8) + '" style="font-size:' + f3(sw * 11) + 'px" class="mght">' + (ns ? '放去 ' + (ns[0] + 1) + ' 號車第 ' + (ns[1] + 1) + ' 站' : '放喺路線上面') + '</text>';
});
document.addEventListener('pointerup', e => {
  const d = MAP.drag; if (!d) return; MAP.drag = null; const g = document.getElementById('mghost'); if (g) g.innerHTML = '';
  if (d.kind === 'stop' && d.to) { moveStopTo(d.oid, d.to[0], d.to[1]); MAP.sel = d.to[0]; }
  else if (d.kind === 'pan' && !d.moved) { const ln = e.target.closest && e.target.closest('[data-line]'); MAP.sel = ln ? +ln.dataset.line : -1; }
  mapDirty(); mapRender(1);
});
document.addEventListener('wheel', e => { if (!G || !G.mapOn || !(e.target.closest && e.target.closest('#mapsvg'))) return; e.preventDefault(); const p = svgPt(e), f = e.deltaY > 0 ? 1.18 : 1 / 1.18, vb = MAP.vb, w = clamp(vb[2] * f, 0.8, 40), k = w / vb[2]; MAP.vb = [p[0] - (p[0] - vb[0]) * k, p[1] - (p[1] - vb[1]) * k, w, vb[3] * k]; mapRender(); }, { passive: false });
Object.assign(ACT, {
  mapOpen: () => { G.mapOn = 1; G.panel = null; mapFit(); mapDirty(); },
  mapClose: () => { G.mapOn = 0; },
  mapSel: v => { MAP.sel = MAP.sel === +v ? -1 : +v; mapDirty(); },
  mapHide: v => { MAP.hide[+v] = !MAP.hide[+v]; mapDirty(); },
  mapFitB: () => { mapFit(); mapDirty(); }
});
const _openP = ACT.openP; ACT.openP = (v, b) => { if (v === 'map') { G.mapOn = G.mapOn ? 0 : 1; if (G.mapOn) { G.panel = null; mapFit(); } mapDirty(); return; } G.mapOn = 0; _openP(v, b); };   /* 開其他面板就收地圖 */
DOCK.splice(DOCK.findIndex(d => d[0] === 'sched') + 1, 0, ['map', '地圖']);
/* 每幀更新車位置；切畫面時收地圖；換開局要重新擺倉 */
(function mapLoop() { try { if (G && G.mapOn) mapRender(); else { const el = document.getElementById('map'); if (el && el.classList.contains('show')) mapRender(); } } catch (err) { if (!MAP.err) { MAP.err = 1; console.warn('map', err); } } MAP.raf = requestAnimationFrame(mapLoop); })();
document.addEventListener('keydown', e => { if (e.key === 'Escape' && G && G.mapOn && !G.modal && !document.getElementById('modal').classList.contains('show')) { G.mapOn = 0; e.stopImmediatePropagation(); } }, true);

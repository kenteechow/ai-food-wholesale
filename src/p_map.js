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
  if (OSM) return OSM; if (typeof OSMD === 'undefined' || !OSMD) return null;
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
  /* 畫圖用：每個多邊形同每段路嘅範圍、區界、路名位置 */
  const bbOf = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } return [a, b, c, d]; };
  OSM.landBB = OSM.land.map(bbOf); OSM.greenBB = OSM.green.map(bbOf); OSM.waterBB = OSM.water.map(bbOf);
  const ebb = new Float32Array(4 * nE); for (let i = 0; i < nE; i++) { const b = bbOf(ept[i]); ebb.set(b, 4 * i); } OSM.ebb = ebb;
  OSM.dist = (D.D || []).map(d => { const rings = d.r.map(poly), bb = bbOf([].concat(...rings)), ll = DIST_LL[d.n]; return { nm: d.n, rings, bb, lab: ll ? ll2km(ll[0], ll[1]) : [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2] }; });
  OSM.labels = []; for (let i = 0; i < nE; i++) { if (enm[i] < 0 || elen[i] < 0.06) continue; const p = ept[i]; let half = elen[i] / 2, k = 2; for (; k < p.length; k += 2) { const s = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); if (half <= s) break; half -= s; }
    k = Math.min(k, p.length - 2); const s = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]) || 1, t = half / s; let ang = Math.atan2(p[k + 1] - p[k - 1], p[k] - p[k - 2]) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
    OSM.labels.push({ x: p[k - 2] + (p[k] - p[k - 2]) * t, y: p[k - 1] + (p[k + 1] - p[k - 1]) * t, ang, nm: D.names[enm[i]], rk: erk[i], len: elen[i] }); }
  OSM.labels.sort((a, b) => a.rk - b.rk || b.len - a.len);
  return OSM;
}
function nearNode(p, filt) { const O = osmInit(); let b = -1, bd = 1e9; for (let i = 0; i < O.nN; i++) { if (!O.ok[i] || (filt && !filt(i))) continue; const d = (O.nx[i] - p[0]) ** 2 + (O.ny[i] - p[1]) ** 2; if (d < bd) { bd = d; b = i; } } return b; }
/* 每區可以擺舖頭嘅路口：嗰區中心 0.9 公里內、唔係高速或者快速公路 */
/* v0.14.1：客嘅位置唔擺喺高速、快速公路（深黃色）上面或者天橋底（45 米內），亦唔擺喺淨係單程路嘅路口（車要兜大圈先到）。
   用戶 12-04：「你不要把送貨點放深黃色高速上」 */
function custOK(i) { const O = osmInit(); if (!O.hw) { const G2 = new Map(), C = 0.1, add = (x, y, s) => { const k = Math.floor(x / C) * 100000 + Math.floor(y / C); let a = G2.get(k); if (!a) G2.set(k, a = []); a.push(s); };
    for (let e = 0; e < O.ea.length; e++) { if (O.erk[e] > 1) continue; const p = O.ept[e]; for (let k = 2; k < p.length; k += 2) { const s = [p[k - 2], p[k - 1], p[k], p[k + 1]]; const n = Math.max(1, Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / C)); for (let m = 0; m <= n; m++) add(s[0] + (s[2] - s[0]) * m / n, s[1] + (s[3] - s[1]) * m / n, s); } }
    const tw = new Uint8Array(O.nN); for (let e = 0; e < O.ea.length; e++) if (!O.eow[e]) { tw[O.ea[e]] = 1; tw[O.eb[e]] = 1; } O.hw = G2; O.tw = tw; }
  if (!O.tw[i]) return false; const x = O.nx[i], y = O.ny[i], C = 0.1, gx = Math.floor(x / C), gy = Math.floor(y / C);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = O.hw.get((gx + a) * 100000 + gy + b); if (!L) continue;
    for (const s of L) { const dx = s[2] - s[0], dy = s[3] - s[1], l2 = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy) / l2)); if (Math.hypot(x - s[0] - t * dx, y - s[1] - t * dy) < 0.045) return false; } }
  return true; }
function distCand(d) { const O = osmInit(); if (O.dc[d]) return O.dc[d]; const c = KM[d] || [12, 8], di = O.dist && O.dist.length ? distAt(c) : -1; let L = [];
  /* 只揀同嗰個地區中心同一個區（十八區）嘅路口，例如旺角嘅客唔會擺咗過深水埗區 */
  for (const r of [0.9, 1.5, 2.5]) { L = []; for (let i = 0; i < O.nN; i++) if (O.ok[i] && O.nmin[i] >= 3 && Math.hypot(O.nx[i] - c[0], O.ny[i] - c[1]) < r && custOK(i) && (di < 0 || distAt([O.nx[i], O.ny[i]]) === di)) L.push(i); if (L.length >= 12) break; }
  return (O.dc[d] = L.length ? L : [nearNode(c)]); }
function custNode(c) { const O = osmInit(), key = c.id + '|' + c.dist; if (O.cn.has(key)) return O.cn.get(key); const L = distCand(c.dist), n = L[Math.floor(((c.id * 0.6180339887 + 0.137) % 1) * L.length)]; O.cn.set(key, n); return n; }
function depotNode() { const O = osmInit(), k = 'D' + G.sc; if (O.cn.has(k)) return O.cn.get(k); const d = DEPOT[G.sc] || '葵涌', ll = DEPOT_LL[d] || HKGEO[d], n = nearNode(ll2km(ll[0], ll[1]), i => osmInit().nmin[i] >= 3); O.cn.set(k, n); return n; }
function nodeXY(n) { const O = osmInit(); return [O.nx[n], O.ny[n]]; }
function custXY(c) { return nodeXY(custNode(c)); }
function depotXY() { return nodeXY(depotNode()); }
/* A*：最短時間（分鐘），回傳 {min, km, pts}；結果快取 */
/* v0.22.0：貨車隧道費（運輸署收費表，2025–26）：三條過海隧道全日劃一 $50；大欖 $43（2025-05-31 起）；大老山輕型貨車 $24；獅子山、城門、香港仔、尖山、沙田嶺、大圍 $8。
   貨車冇分時段收費。將軍澳隧道 2022 年起免費。每次入隧道收一次（兩個方向都收，估）。 */
/* v0.30.9 對返運輸署 2026 年收費（輕型貨車）：三條過海 $50、大欖 $43、大老山 $24、獅子山 $8、城門 $5、香港仔 $5；
   尖山、沙田嶺、大圍三條隧道屬「青沙管制區」，經過一次只收 $8（以前逐條收，最多收 $24）。兩個方向都收，每段路經過一次收一次（去同返各收） */
const TOLL_GV = { '海底隧道': 50, '東區海底隧道': 50, '西區海底隧道': 50, '大欖隧道': 43, '大老山隧道': 24, '獅子山隧道': 8, '城門隧道': 5, '香港仔隧道': 5, '尖山隧道': 8, '沙田嶺隧道': 8, '大圍隧道': 8 }, TOLL_VOT = 3,
  TOLL_ZONE = { '尖山隧道': '青沙管制區', '沙田嶺隧道': '青沙管制區', '大圍隧道': '青沙管制區' };
function tollE() { const O = osmInit(); if (O.te) return O.te; const te = new Float32Array(O.nE), byN = O.names.map(n => TOLL_GV[n] || 0); for (let i = 0; i < O.nE; i++) te[i] = byN[O.enm[i]] || 0; return (O.te = te); }
/* v0.25.0：跟車由 `helperAssign` 逐架派（`tk.help`）；未派過就照舊頭幾架 */
function tkHelp(tk, i, n) { return tk && tk.help !== undefined ? !!tk.help : i < n; }
function routeN(a, b) {
  const O = osmInit(); if (a === b) return { min: 0, km: 0, pts: [O.nx[a], O.ny[a]] }; const key = a * 65536 + b; let r = O.rc.get(key); if (r) return r;
  const TE = tollE(), run = ++O.run, g = O.g, pe = O.pe, stp = O.stamp, F = O.F, tx = O.nx[b], ty = O.ny[b], vm = 60 / RSPD[1], hq = [], hk = [];
  const push = (f, v) => { hq.push(f); hk.push(v); let i = hq.length - 1; while (i) { const p = (i - 1) >> 1; if (hq[p] <= hq[i]) break; [hq[p], hq[i]] = [hq[i], hq[p]]; [hk[p], hk[i]] = [hk[i], hk[p]]; i = p; } };
  const pop = () => { const v = hk[0], lf = hq.pop(), lk = hk.pop(); if (hq.length) { hq[0] = lf; hk[0] = lk; let i = 0; for (;;) { const l = 2 * i + 1, rr = l + 1; let m = i; if (l < hq.length && hq[l] < hq[m]) m = l; if (rr < hq.length && hq[rr] < hq[m]) m = rr; if (m === i) break; [hq[m], hq[i]] = [hq[i], hq[m]]; [hk[m], hk[i]] = [hk[i], hk[m]]; i = m; } } return v; };
  stp[a] = run; g[a] = 0; pe[a] = -1; push(0, a); let found = false;
  while (hq.length) { const v = pop(); if (v === b) { found = true; break; } const gv = g[v];
    const pnm = v === a ? -1 : O.enm[pe[v] < 0 ? ~pe[v] : pe[v]];   /* v0.22.0：入收費隧道當幾分鐘計（$3 一分鐘，估），細隧道繞路唔多就會避 */
    for (let j = F.off[v]; j < F.off[v + 1]; j++) { const w = F.to[j], e = F.ed[j], ei = e < 0 ? ~e : e, tl$ = TE[ei], nd = gv + O.elen[ei] / RSPD[O.erk[ei]] * 60 + (tl$ && O.enm[ei] !== pnm ? tl$ / TOLL_VOT : 0);
      if (stp[w] !== run || nd < g[w]) { stp[w] = run; g[w] = nd; pe[w] = e; push(nd + Math.hypot(O.nx[w] - tx, O.ny[w] - ty) * vm, w); } } }
  if (!found) { const km = Math.hypot(O.nx[a] - tx, O.ny[a] - ty) * 1.35; r = { min: km / 15 * 60, km, pts: [O.nx[a], O.ny[a], tx, ty] }; }
  else { const es = []; let v = b; while (v !== a) { const e = pe[v]; es.push(e); v = e < 0 ? O.eb[~e] : O.ea[e]; } es.reverse(); const pts = [O.nx[a], O.ny[a]]; let km = 0;
    let tm = 0, toll = 0, pn = -1; const tun = [], zs = new Set();   /* 一段路入面同一條收費隧道（或者同一個管制區）只收一次 */
    es.forEach(e => { const ei = e < 0 ? ~e : e, p = O.ept[ei]; km += O.elen[ei]; tm += O.elen[ei] / RSPD[O.erk[ei]] * 60; if (TE[ei] && O.enm[ei] !== pn) { const nm = O.names[O.enm[ei]], zn = TOLL_ZONE[nm] || nm; if (!zs.has(zn)) { zs.add(zn); toll += TE[ei]; tun.push(TOLL_ZONE[nm] ? zn : nm); } } pn = O.enm[ei]; if (e >= 0) for (let k = 2; k < p.length; k += 2) pts.push(p[k], p[k + 1]); else for (let k = p.length - 4; k >= 0; k -= 2) pts.push(p[k], p[k + 1]); });
    r = { min: tm, km, pts: Float32Array.from(pts), toll, tun }; }   /* v0.23.0：Float32 慳一半記憶體，快取可以大啲 */
  if (O.rc.size > 80000) O.rc.clear(); O.rc.set(key, r); return r;   /* v0.23.0：由 3 萬加到 8 萬，中型分銷商玩耐咗唔會成日清快取再計過 */
}
function custOf(o) { return o && G.custs.find(x => x.id === o.cid); }
/* 一段路幾多分鐘：泊車 3 分鐘 + 行車；送貨 AI 排路線會快啲 */
function legMin(a, b) { return (3 + routeN(a, b).min) * lv(G.s, 'drv', DEPT.drv.keep); }
function travelMin(p, q) { return legMin(nearNode(p), nearNode(q)); }   /* 舊介面：座標 → 最近路口 */

/* ---------- 按路程計到達時間（取代每站固定 8 分鐘） ---------- */
planEta = function () {
  if (!G.plan || !osmInit()) return; const helpers = G.s.staff.filter(p => p.role === 'helper').length, d0 = depotNode();
  G.plan.trucks.forEach((tk, i) => {
    /* tk.tl：成日嘅時間線（d 揸車、s 落貨、x 過貨、w 喺倉等），畫車位置同路線用；tk.ev：支援事件（v0.8.10） */
    const un = 8 * (1 - (tkHelp(tk, i, helpers) ? 0.3 : 0)) * (tk.hire ? 1.15 : 1) * (tk.drvK || 1), ev = tk.ev || [], tl = []; let t = tk.dep + 6, p = d0, km = 0, ate = 0;
    const drive = (q, lab, h) => { if (q === p) { if (h) { tl.push({ k: 'w', n: p, t0: t, t1: t + h.min, lab: h.lab }); t += h.min; } if (lab !== '返倉') t += legMin(p, p); return; } const tq = typeof tunQ === 'function' ? tunQ(p, q, t) : 0, m = legMin(p, q) + tq;   /* v0.22.0：繁忙時段過海排隊 */   /* 同一個路口兩間客：唔使揸車，但照計泊車 3 分鐘 */
      const leg = { k: 'd', a: p, b: q, t0: t, t1: t + m, lab }; if (tq) { leg.tq = tq; leg.lab = (lab || '') + '（隧道排隊 ' + Math.round(tq) + ' 分鐘）'; } if (h) { leg.stall = { at: clamp(h.at, t, t + m), min: h.min, lab: h.lab }; leg.t1 += h.min; }   /* v0.19.0：路上突發（塞車、壞車）喺呢段路停低 */ tl.push(leg); km += routeN(p, q).km + (h && h.km || 0); t = leg.t1; p = q; };
    const doEv = k => ev.filter(e => e.idx === k).forEach(e => {
      if (e.k === 'bh') { drive(e.node, '去 ' + e.site + ' 提貨'); if (t < e.open) { tl.push({ k: 'w', n: e.node, t0: t, t1: e.open, lab: '等 ' + e.site + ' 開門' }); t = e.open; } tl.push({ k: 'w', n: e.node, t0: t, t1: t + e.min, lab: '喺 ' + e.site + ' 提貨' }); t += e.min; e.done = t; return; }   /* v0.21.0：回程提貨 */
      if (e.k === 'load') { drive(d0, '返倉'); const t0 = Math.max(t, e.fromT || 0); if (t0 > t) tl.push({ k: 'w', n: d0, t0: t, t1: t0, lab: '喺倉等' }); tl.push({ k: 'w', n: d0, t0, t1: t0 + e.min, lab: e.lab || '返倉裝貨' }); t = t0 + e.min; return; }   /* v0.19.0：第二轉、急單返倉裝貨 */
      if (e.k === 'meet') { if (e.fromNode === d0) { drive(d0, '返倉'); if (e.fromT > t) { tl.push({ k: 'w', n: d0, t0: t, t1: e.fromT }); t = e.fromT; } }
        else if (e.fromNode !== p) { const m = legMin(p, e.fromNode), t1 = Math.max(t + m, e.fromT); tl.push({ k: 'd', a: p, b: e.fromNode, t0: t, t1, lab: '返倉' }); km += routeN(p, e.fromNode).km; t = t1; p = e.fromNode; }
        drive(e.node, '去支援 ' + (e.who + 1) + ' 號車'); }
      const t0 = t; t = Math.max(t, e.meetT) + e.min; tl.push({ k: 'x', n: p, t0, t1: t, lab: e.k === 'meet' ? '幫 ' + (e.who + 1) + ' 號車過貨' : (e.who + 1) + ' 號車嚟支援，過緊貨' }); });
    tk.stops.forEach((id, k) => { doEv(k); const o = oById(id); if (!o) return; const c = custOf(o), q = c ? custNode(c) : p;
      if (!ate && !tk.hire && typeof mealGap === 'function') { const mm = mealGap(tk, t, k); if (mm) { ate = 1; tl.push({ k: 'w', n: p, t0: t, t1: t + mm, lab: '司機食飯休息' }); t += mm; } }   /* v0.26.0 */
      drive(q, c ? c.name : '', (tk.hold || []).find(h => h.k === k));
      if (o.late && !o.out) { const D = 10 + Math.floor(grng(o.id * 29 + 5)() * 26); tl.push({ k: 'w', n: q, t0: t, t1: t + D, lab: '附近塞車／搵唔到位泊（' + D + ' 分鐘）' }); t += D; o.jam = D; }   /* v0.27.2：排程以外嘅遲（塞車、泊位）真係令到達時間遲，唔再到咗都當遲 */
      /* v0.19.0：未開門要等（有後巷鎖匙／收貨位就唔使）；午市同收工之後唔收 → 今日冇送到 */
      if (typeof recvOpen === 'function' && c) { const op = recvOpen(c); o.wOpen = 0; if (t < op) { tl.push({ k: 'w', n: q, t0: t, t1: op, lab: '等 ' + c.name + ' 開門' }); o.wOpen = op; t = op; } const ln = recvLunch(c, o, t); if (ln) { tl.push({ k: 'w', n: q, t0: t, t1: ln, lab: '等 ' + c.name + ' 午市完' }); t = ln; } const why = recvShut(c, t, o), wasRej = o.rej; o.rej = why || null; if (why) { o.arr = Math.round(t); o.eta = o.arr; o.leave = o.arr; o.truck = i; o.undel = 1; o.lateW = true; tl.push({ k: 's', n: q, t0: t, t1: t + 2, id, lab: c.name + '（' + why + '，冇收）' }); t += 2; return; } else if (wasRej) o.undel = 0; }
      o.arr = Math.round(t); o.eta = o.arr; o.busy = typeof recvBusy === 'function' && c ? recvBusy(c, o, t) : false; const uT = un * stopUnK(o) + (o.busy ? 10 : 0) + (typeof stopXtra === 'function' ? stopXtra(o, c, t, tk) : 0);   /* v0.26.0：禁區時段泊遠啲搬 */ tl.push({ k: 's', n: q, t0: t, t1: t + uT, id, lab: c ? c.name + (o.busy ? '（午市忙，落貨慢）' : '') : '' }); t += uT; o.leave = Math.round(t);
      o.truck = i; o.lateW = o.eta > winOf(o) + 15; if (G.planAuto) o.lw0 = o.lateW; });
    doEv(tk.stops.length); drive(d0, '返倉');
    tk.km = km; tk.ret = Math.round(t); tk.tl = tl; tk.over = tk.stops.some(id => { const o = oById(id); return o && o.lateW; });
  });
  G.planAuto = 0;
};
/* ---------- 自動排程 ----------
   用戶 12-02：「當前送貨順序是如何，是按最近距離和要求時間前送達2個條件送貨的？」→「按你說的做吧」
   - 冇 AI／L1（人手、Google 地圖）：文員按區分車（`_buildPlan`），每架車按要求時間排；要求時間相差 30 分鐘內嘅一批，揀最近嗰間先去（直線距離估）。
   - 送貨 AI L2 或以上（路線優化）：用行車時間（有計過嘅真實路線就用真實，未計過就用直線 × 校準系數估），
     逐張單插入「令總成本加得最少」嘅車同位置（成本＝遲到分鐘 × 12 ＋ 車用時 ＋ 13:00 後加班），之後再試搬站去第二個位，平啲就搬。
   - 兩種排法都會用真實路線計一次遲幾多站、行幾多公里，排程表同地圖寫出嚟比較。 */
/* v0.8.7 用戶：「排程優先以不要遲到，然後是距離排」
   每架車入面：喺「唔會令遲到站多過最早到期先送」嘅前提下，揀最近嗰間先去；排完再做 2-opt（掉轉一段）拉直兜路，只要遲到站唔多過之前、路程短咗就接受。
   人手排同 AI 排都用呢套次序；分別係人手排按地區分車、用估算時間，AI 排會跨車調站、用真實路線核對。 */
/* v0.37.0：排車識避禁區時段、計司機食飯、唔排餐廳收咗工先到嘅站（以前排車只係事後計時間，唔會避）。
   用戶 12-11：「1，2，3，4可以開始做了，在相應面板加小字説明」（第 4 項：排車未識避開禁區同食飯、晚市唔收貨）。
   每個站到達時間 t：喺禁區時段（`RESTR`）＝ 多 4 分鐘搬貨 ＋ 成本 12（告票機會，估）；過咗收貨時間（`RECV` close，預設 18:00）＝ 成本 240（等於送唔到，要改聽日）。
   出車 6 個鐘後下一站之前停 30 分鐘食飯（同 `planEta` 嘅 `mealGap` 一樣），排車計時間時一齊計。 */
const RULE_PEN = { restr: 12, shut: 240 };
function ruleAt(o, t) { const c = custOf(o); if (!c) return [0, 0]; let add = 0, pen = 0;
  if (typeof inRestr === 'function' && inRestr(c, t)) { add += RESTR_MIN; pen += RULE_PEN.restr; }
  if (typeof recvOf === 'function') { const R = recvOf(c); if (R && t >= (R.close || RECV_CLOSE) && !(o.pre && o.winT && t <= o.winT)) pen += RULE_PEN.shut; }   /* v0.37.1：隔日貨夜啲送（有鎖匙、後巷收貨）唔當收咗工 */
  return [add, pen]; }
function mealIn(t, dep, ate) { return !ate && typeof MEAL_AFTER === 'number' && dep !== undefined && t - dep >= MEAL_AFTER ? MEAL_MIN : 0; }
function seqTools(ti, dep, start, t0) {
  const d0 = depotNode(), drv = lv(G.s, 'drv', DEPT.drv.keep), helpers = G.s.staff.filter(x => x.role === 'helper').length, u = 8 * (1 - (tkHelp(G.plan && G.plan.trucks[ti], ti, helpers) ? 0.3 : 0)) * ((G.plan && G.plan.trucks[ti] && G.plan.trucks[ti].drvK) || 1), O = osmInit();
  const nd = o => custNode(custOf(o)), dl = o => winOf(o) + 15, opn = o => typeof opnOf === 'function' ? opnOf(o) : 0, tt = (a, b) => (3 + ttEst(a, b)) * drv, km = kmQ;
  /* 由 (t, cur) 出發照 L 次序送，幾多站遲 */
  const lateOf = (L, t, cur) => { let n = 0, ate = 0; for (const o of L) { const q = nd(o), m = mealIn(t, dep, ate); if (m) { t += m; ate = 1; } t = Math.max(t + tt(cur, q), o._op ?? opn(o)); const R = ruleAt(o, t); if (t > dl(o) || R[1] >= RULE_PEN.shut) n++; t += R[0] + u * stopUnK(o) + (o.late ? 20 : 0); cur = q; } return n; };
  /* v0.13.3：遲到成本＝每個遲到站 30 ＋ 遲幾多分鐘；「反正都遲」嘅單唔會再留到收工先送（遲 5 個鐘差過遲半個鐘）；v0.37.0 加禁區、食飯、收咗工 */
  const lateCost = (L, t, cur) => { let c = 0, ate = 0; for (const o of L) { const q = nd(o), m = mealIn(t, dep, ate); if (m) { t += m; ate = 1; } t = Math.max(t + tt(cur, q), o._op ?? opn(o)); const R = ruleAt(o, t); if (t > dl(o)) c += 30 + (t - dl(o)); c += R[1]; t += R[0] + u * stopUnK(o) + (o.late ? 20 : 0); cur = q; } return c; };
  const kmOf = L => { let q = start === undefined ? d0 : start, d = 0; L.forEach(o => { d += km(q, nd(o)); q = nd(o); }); return d + km(q, d0); };
  return { d0, s0: start === undefined ? d0 : start, u, nd, dl, opn, tt, lateOf, lateCost, kmOf, drv, dep, t0: t0 === undefined ? dep + 6 : t0 };
}
function seqNoLate(L, ti, dep, start, t0) {
  const T = seqTools(ti, dep, start, t0), rem = L.slice(), out = []; let t = T.t0, cur = T.s0;
  const edd = R => R.slice().sort((a, b) => T.dl(a) - T.dl(b));
  while (rem.length) { const base = T.lateOf(edd(rem), t, cur), cand = rem.slice().sort((a, b) => T.tt(cur, T.nd(a)) - T.tt(cur, T.nd(b))).slice(0, 8); let pick = null;   /* 只試最近八間，夠用又快 */
    for (const c of cand) { const rest = edd(rem.filter(o => o !== c)), q = T.nd(c), t1 = Math.max(t + T.tt(cur, q), T.opn(c)); if ((t1 > T.dl(c) ? 1 : 0) + T.lateOf(rest, t1 + T.u * stopUnK(c) + (c.late ? 20 : 0), q) <= base) { pick = c; break; } }
    if (!pick) pick = edd(rem)[0]; out.push(pick); rem.splice(rem.indexOf(pick), 1); const q = T.nd(pick); t = Math.max(t + T.tt(cur, q), T.opn(pick)); t += T.u * stopUnK(pick) + (pick.late ? 20 : 0); cur = q; }   /* v0.14.1：落貨時間跟箱數（以前呢度當每站一樣，大單會低估） */
  const A = twoOpt(out, T), B = orOpt(A, T);
  /* 估算車程同真實有差：用真實路線核對，Or-opt 後真係唔差先用 */
  const real = Lx => { let t = T.t0, q = T.s0, late = 0, d = 0, ate = 0; Lx.forEach(o => { const nd = T.nd(o), r = routeN(q, nd), m = mealIn(t, dep, ate); if (m) { t += m; ate = 1; } t = Math.max(t + (3 + r.min) * T.drv, o._op ?? (T.opn ? T.opn(o) : 0)); d += r.km; const R = ruleAt(o, t); if (t > T.dl(o)) late += 30 + (t - T.dl(o)); late += R[1]; t += R[0] + T.u * stopUnK(o) + (o.late ? 20 : 0); q = nd; }); d += routeN(q, T.d0).km; return late + d * 2; };
  return real(B) <= real(A) + 0.01 ? B : A;
}
/* v0.14.1：用真實路線再執一次：早要嘅站（例如 07:00 前）遲咗，而前面有遲啲先要（10:30 前）嘅站，就試將佢搬去嗰啲站前面；
   遲到成本（每站 30 ＋ 遲幾多分鐘）加路程（每公里 2）真係少咗先搬。用戶 12-04：「有的餐廳要求送到的時間晚，但我卻提前送了，導致後面有些餐廳遲到」 */
/* v0.37.0：排車由「時間上限」改做「固定計算次數」（`PLAN_EV`）：同一局喺快機慢機、忙唔忙，排出嚟都一樣，測試唔再偶然失敗。
   每毫秒當幾多次計算（`rr`、`oo`、`ai`）用一部普通手提電腦量過；`safe` 係保險：計算次數本身有上限，呢個只防極端情況（超過原本時間 60 倍先停），第一次計路線慢都唔會觸發。 */
const PLAN_EV = { rr: 12, oo: 10, ai: 300, safe: 60, n: { rr: 0, oo: 0, ai: 0 }, hit: 0 };
function evStop(t0, ms, k) { if (performance.now() - t0 > ms * PLAN_EV.safe) { PLAN_EV.hit++; PLAN_EV.hk = PLAN_EV.hk || {}; PLAN_EV.hk[k] = (PLAN_EV.hk[k] || 0) + 1; return true; } return false; }
function realRepair(L, T, ms) { if (L.length < 2) return L; const t00 = performance.now(), lim = ms || 120, evLim = Math.round(lim * PLAN_EV.rr), O = osmInit(), km = kmQ;
  let nEv = 0;
  const dep0 = T.dep !== undefined ? T.dep : T.t0 - 6;
  const sched = Lx => { nEv++; PLAN_EV.n.rr++; let t = T.t0, q = T.s0, c = 0, d = 0, ate = 0; const late = []; Lx.forEach((o, i) => { const nd = T.nd(o), r = routeN(q, nd), m = mealIn(t, dep0, ate); if (m) { t += m; ate = 1; } t = Math.max(t + (3 + r.min) * T.drv, o._op ?? (T.opn ? T.opn(o) : 0)); d += r.km; const dl = T.dl(o), R = ruleAt(o, t); if (t > dl || R[1] >= RULE_PEN.shut) { c += t > dl ? 30 + (t - dl) : 0; late.push(i); } c += R[1]; t += R[0] + T.u * stopUnK(o) + (o.late ? 20 : 0); q = nd; }); d += routeN(q, T.d0).km; return { c: c + d * 2, late }; };
  let best = L.slice(), S = sched(best);
  for (let it = 0; it < L.length * 3 && S.late.length && nEv < evLim && !evStop(t00, lim, 'rr'); it++) { let bc = null;
    for (const j of S.late) { const o = best[j], dj = T.dl(o);
      for (let p = 0; p < j; p++) { if (T.dl(best[p]) <= dj) continue; const C = best.slice(0, j).concat(best.slice(j + 1)); C.splice(p, 0, o); const s2 = sched(C); if (!bc || s2.c < bc.s.c) bc = { C, s: s2 }; }
      /* 反過嚟：將前面遲啲先要嘅站押後，放去路線後面最順路嘅三個位（例如回程經過嗰區先送） */
      for (let p = 0; p < j; p++) { const x = best[p]; if (T.dl(x) <= dj) continue; const R = best.slice(0, p).concat(best.slice(p + 1)), nx = T.nd(x), N = [T.s0].concat(R.map(T.nd), [T.d0]), det = [];
        for (let q = j; q <= R.length; q++) det.push([q, km(N[q], nx) + km(nx, N[q + 1]) - km(N[q], N[q + 1])]);
        det.sort((a, b) => a[1] - b[1]).slice(0, 3).forEach(([q]) => { const C = R.slice(); C.splice(q, 0, x); const s2 = sched(C); if (!bc || s2.c < bc.s.c) bc = { C, s: s2 }; }); } }
    if (!bc || bc.s.c >= S.c - 0.5) break; best = bc.C; S = bc.s; }
  return best; }
function twoOpt(L, T) { const O = osmInit(), P = [T.s0].concat(L.map(T.nd), [T.d0]), dd = (a, b) => Math.hypot(O.nx[a] - O.nx[b], O.ny[a] - O.ny[b]); let best = L.slice(), bl = T.lateOf(best, T.t0, T.s0), imp = true, guard = 0;
  /* 先用直線距離計「掉轉 a..b 呢段」會唔會短啲（O(1)），短先再計遲到站，唔多過先接受 */
  while (imp && guard++ < 4) { imp = false; for (let a = 1; a < P.length - 2; a++) for (let b = a + 1; b < P.length - 1; b++) { const g = dd(P[a - 1], P[b]) + dd(P[a], P[b + 1]) - dd(P[a - 1], P[a]) - dd(P[b], P[b + 1]); if (g > -0.05) continue;
      const C = best.slice(0, a - 1).concat(best.slice(a - 1, b).reverse(), best.slice(b)), cl = T.lateOf(C, T.t0, T.s0); if (cl > bl) continue;
      best = C; bl = cl; P.splice(a, b - a + 1, ...P.slice(a, b + 1).reverse()); imp = true; } }
  return best; }
/* v0.13.3：Or-opt：逐個站（或者連住兩三個站）拎出嚟試插去第二個位；遲到站唔多過、路程短咗就接受。
   用戶 12-03：「感覺當前路綫規劃在地圖上跟不上，車輛會莫名其妙走奇怪的路綫」：以前一架車做完一區先發覺有單會遲，會將「反正都遲」嘅單留到最尾，兜返轉頭；而家經過嗰陣順手送（唔令其他站多遲先得）。 */
function orOpt(L, T, ms) { const O = osmInit(), n = L.length; if (n < 3) return L.slice();
  const km = kmQ, t0 = performance.now(), lim = ms || 25, evLim = Math.round(lim * PLAN_EV.oo);
  let nEv = 0; const LC = (C, a, b) => { nEv++; PLAN_EV.n.oo++; return T.lateCost(C, a, b); }, out = () => nEv >= evLim || evStop(t0, lim, 'oo');   /* v0.37.0：固定次數 */
  let best = L.slice(), bl = LC(best, T.t0, T.s0), guard = 0;
  /* 路程變幾多用 O(1) 計（拎走嗰段慳返幾多、插入新位加幾多），短咗先計遲到站 */
  for (let imp = true; imp && guard++ < 60 && !out();) { imp = false; const N = [T.s0].concat(best.map(T.nd), [T.d0]);
    outer: for (let seg = 1; seg <= 3; seg++) for (let i = 0; i + seg <= n; i++) { const a0 = N[i], s0 = N[i + 1], s1 = N[i + seg], b0 = N[i + seg + 1], gain = km(a0, s0) + km(s1, b0) - km(a0, b0);
      for (let j = 0; j < N.length - 1; j++) { if (j >= i && j <= i + seg) continue; const a = N[j], b = N[j + 1];
        for (const rev of [0, 1]) { if (rev && seg === 1) continue; const x = rev ? s1 : s0, y = rev ? s0 : s1, d = km(a, x) + km(y, b) - km(a, b) - gain; if (d > -0.05) continue;
          const S = best.slice(i, i + seg); if (rev) S.reverse(); const R = best.slice(0, i).concat(best.slice(i + seg)), at = j < i ? j : j - seg, C = R.slice(0, at).concat(S, R.slice(at)), cl = LC(C, T.t0, T.s0); if (cl > bl + 0.01) continue;
          best = C; bl = cl; imp = true; break outer; } }
      if (out()) break outer; }
    /* 再試：將遲到嘅站搬早（路程多少少都得），遲到成本減得多過多出嚟嘅路（每公里當 2）先接受 */
    if (!imp && bl > 0) { const N2 = [T.s0].concat(best.map(T.nd), [T.d0]); late: for (let i = 0; i < n; i++) { const S = best[i], R = best.slice(0, i).concat(best.slice(i + 1)), k0 = T.kmOf(best);
        for (let at = 0; at < i; at++) { const C = R.slice(0, at).concat([S], R.slice(at)), cl = LC(C, T.t0, T.s0); if (cl >= bl - 1) continue; if (cl + T.kmOf(C) * 2 >= bl + k0 * 2) continue; best = C; bl = cl; imp = true; break late; }
        if (out()) break; } } }
  return best; }
function manualOrder(p) { p.trucks.forEach((tk, ti) => { const L = tk.stops.map(oById).filter(o => o && custOf(o)); tk.stops = seqNoLate(L, ti, tk.dep).map(o => o.id); }); }
/* 行車分鐘估算：計過真實路線就用真實；否則直線公里 × 系數（用一批真實路線校準） */
function ttRatio() { const O = osmInit(), key = G ? G.sc + '|' + G.seed : ''; if (O.ttr && O.ttrK === key) return O.ttr; O.ttrK = key;   /* v0.37.0：每局自己計（以前全頁只計一次，主選單背景嗰局計咗就一直用，令同一局喺唔同時候開結果唔同） */
  /* 用今日啲客做樣本：每間客配隨機一間同最近一間，計真實路線，擬合「分鐘 = a + b × 直線公里」（短途多單程路兜路，所以要有 a） */
  const ns = [...new Set(liveCusts().map(custNode))], d0 = depotNode(), X = [], Y = [], D = (a, b) => Math.hypot(O.nx[a] - O.nx[b], O.ny[a] - O.ny[b]);
  for (let i = 0; i < Math.min(40, ns.length); i++) { const a = ns[(i * 37) % ns.length]; let nb = -1, bd = 1e9; ns.forEach(b => { if (b !== a) { const d = D(a, b); if (d < bd) { bd = d; nb = b; } } });
    [nb, ns[(i * 13 + 5) % ns.length], i % 3 ? -1 : d0].forEach(b => { if (b < 0 || b === a) return; X.push(D(a, b)); Y.push(routeN(a, b).min); }); }
  const n = X.length; if (n < 5) return (O.ttr = [1, 4]); const mx = X.reduce((s, v) => s + v, 0) / n, my = Y.reduce((s, v) => s + v, 0) / n; let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += (X[i] - mx) * (Y[i] - my); sxx += (X[i] - mx) ** 2; }
  const b = sxx ? Math.max(1.5, sxy / sxx) : 4, a = Math.max(0, my - b * mx); return (O.ttr = [a, b]); }
/* v0.37.0：估算一律用公式，唔再睇路線快取（快取喺背景慢慢填，以前令同一局每次排出嚟唔同）；真實路線只喺最後核對（outeN）用 */
function ttEst(a, b) { if (a === b) return 0; const O = osmInit(), f = ttRatio(); return f[0] + Math.hypot(O.nx[a] - O.nx[b], O.ny[a] - O.ny[b]) * f[1]; }
function kmQ(a, b) { if (a === b) return 0; const O = osmInit(); return Math.hypot(O.nx[a] - O.nx[b], O.ny[a] - O.ny[b]) * 1.4; }

let KMW = 5;
function aiPlan(p) {
  const all = [].concat(...p.trucks.map(t => t.stops)).map(oById).filter(o => o && custOf(o)); if (!all.length) return;
  const d0 = depotNode(), drv = lv(G.s, 'drv', DEPT.drv.keep), helpers = G.s.staff.filter(x => x.role === 'helper').length, nV = p.trucks.length, cap = Math.ceil(all.length / nV) + 4;
  const node = {}, dl = {}, un = o => (o.late ? 20 : 0); all.forEach(o => { node[o.id] = custNode(custOf(o)); dl[o.id] = winOf(o) + 15; });
  const O = osmInit(), tt = (a, b) => (3 + ttEst(a, b)) * drv, km = kmQ;
  /* 成本：每個遲到站 40 ＋ 遲幾多分鐘 × 6，加車用時（分鐘），加公里 × KMW（油錢、路費、司機），13:00 後加班再加 */
  let nEv = 0;
  const cost = (L, ti) => { nEv++; PLAN_EV.n.ai++; let t = p.trucks[ti].dep + 6, q = d0, late = 0, dist = 0; const u = 8 * (1 - (tkHelp(p.trucks[ti], ti, helpers) ? 0.3 : 0)) * (p.trucks[ti].drvK || 1);
    let ate = 0; for (let k = 0; k < L.length; k++) { const o = L[k], n = node[o.id], m = mealIn(t, p.trucks[ti].dep, ate); if (m) { t += m; ate = 1; } t = Math.max(t + tt(q, n), o._op ?? (typeof opnOf === 'function' ? opnOf(o) : 0)); dist += km(q, n); if (t > dl[o.id]) late += 40 + (t - dl[o.id]) * 6; const R = ruleAt(o, t); late += R[1]; t += R[0] + u * stopUnK(o) + un(o); q = n; }   /* v0.37.0：禁區、食飯、收咗工 */
    const ret = t + tt(q, d0); dist += km(q, d0); return late + (ret - p.trucks[ti].dep) + dist * KMW + Math.max(0, ret - 780); };
  const distOf = L => { let q = d0, d = 0; L.forEach(o => { d += km(q, node[o.id]); q = node[o.id]; }); return d + km(q, d0); };
  let R = p.trucks.map(() => []), C = R.map((L, i) => cost(L, i));
  const bestIns = (o, only, maxKm, noCap) => { let b = null; R.forEach((L, ti) => { if (only !== undefined && ti !== only) return; if (only === undefined && typeof stopFits === 'function' && !stopFits(o, p.trucks[ti])) return; if (only === undefined && !noCap && typeof loadOK === 'function' && !loadOK(p.trucks[ti], L.concat([o]).reduce((z, x) => { const l = stopLoad(x); for (const k in z) z[k] += l[k]; return z; }, { frz: 0, chl: 0, amb: 0, box: 0, kg: 0 }))) return; if (L.length >= cap && only === undefined && !noCap) return; const d0k = maxKm !== undefined ? distOf(L) : 0;
    for (let k = 0; k <= L.length; k++) { const L2 = L.slice(0, k).concat([o], L.slice(k)), d = cost(L2, ti) - C[ti]; if (b && d >= b.d) continue; if (maxKm !== undefined && distOf(L2) - d0k > maxKm) continue; b = { ti, k, d }; } }); return b; };
  const D = nodeXY(d0), order = L => L.slice().sort((a, b) => dl[a.id] - dl[b.id] || dkm(D, custXY(custOf(b))) - dkm(D, custXY(custOf(a))));
  const total = () => C.reduce((x, y) => x + y, 0), cands = [];
  /* 方案甲：保留按區分車（司機熟路），每架車入面用插入法重新排次序 */
  const A = p.trucks.map(t => t.stops.map(oById).filter(o => o && custOf(o)));
  R = A.map(() => []); C = R.map((L, i) => cost(L, i)); A.forEach((L, ti) => order(L).forEach(o => { const b = bestIns(o, ti); R[ti].splice(b.k, 0, o); C[ti] = cost(R[ti], ti); })); cands.push([total(), R.map(L => L.slice())]);
  /* 方案乙：唔理地區，每張單（早要收貨、離倉遠嘅先）插入成本加得最少嘅車同位置 */
  R = p.trucks.map(() => []); C = R.map((L, i) => cost(L, i)); order(all).forEach(o => { const b = bestIns(o) || bestIns(o, undefined, undefined, 1) || { ti: Math.max(0, A.findIndex(L => L.includes(o))), k: 0 }; R[b.ti].splice(b.k, 0, o); C[b.ti] = cost(R[b.ti], b.ti); }); cands.push([total(), R.map(L => L.slice())]);
  /* 方案丙：人手排法原封不動（保證唔會差過人手） */
  R = A.map(L => L.slice()); C = R.map((L, i) => cost(L, i)); cands.push([total(), R.map(L => L.slice())]);
  /* 三個方案用真實路線計分（遲到站 × 60 ＋ 公里 × 2），揀最好嗰個做起點 */
  const asT = R => R.map((L, i) => ({ dep: p.trucks[i].dep, stops: L.map(o => o.id) })), real = R => { const s = planScore(asT(R)); return s.late * 60 + s.km * 2; };
  cands.forEach(c => c.push(real(c[1]))); cands.sort((a, b) => a[2] - b[2]); R = cands[0][1].map(L => L.slice()); C = R.map((L, i) => cost(L, i)); const R0 = R.map(L => L.slice()), s0 = cands[0][2];
  /* 搬站改善：逐個站拎出嚟，搵最平嘅位插返（唔准為咗少少遲到而多兜超過 0.8 公里）；
     每輪之後用真實路線計一次，估算就會越嚟越準；最多四輪或者 400 毫秒 */
  const t0 = performance.now(), ev0 = nEv;
  for (let pass = 0, lim = typeof rrMs === 'function' && rrMs() < 100 ? 150 : 400; pass < 4 && nEv - ev0 < lim * PLAN_EV.ai && !evStop(t0, lim, 'ai'); pass++) {   /* v0.23.0：快進時短啲；v0.37.0：固定次數 */ let moved = 0;
    for (let ti = 0; ti < R.length; ti++) for (let k = 0; k < R[ti].length; k++) { const o = R[ti][k], L0 = R[ti].slice(), c0 = C[ti], k0 = distOf(L0); R[ti].splice(k, 1); C[ti] = cost(R[ti], ti); const gain = c0 - C[ti], b = bestIns(o, undefined, k0 - distOf(R[ti]) + 0.8);
      if (b && b.d < gain - 0.5) { R[b.ti].splice(b.k, 0, o); C[b.ti] = cost(R[b.ti], b.ti); moved++; if (b.ti === ti && b.k <= k) k++; } else { R[ti] = L0; C[ti] = c0; } }
    planScore(asT(R)); C = R.map((L, i) => cost(L, i));
    if (!moved) break; }
  { const R2 = R.map((L, ti) => seqNoLate(L, ti, p.trucks[ti].dep)); if (real(R2) <= real(R)) R = R2; }   /* 每架車再用「唔遲先、近先」排一次，平啲先用 */
  if (real(R) > s0) R = R0;   /* 搬完真實計反而差咗，就用返起點 */
  p.trucks.forEach((tk, i) => tk.stops = R[i].map(o => o.id));
}
/* 用真實路線計一份排法會遲幾多站、行幾多公里（唔改訂單） */
function planScore(trucks) { const d0 = depotNode(), drv = lv(G.s, 'drv', DEPT.drv.keep), helpers = G.s.staff.filter(x => x.role === 'helper').length; let late = 0, km = 0, end = 0;
  trucks.forEach((tk, i) => { let t = tk.dep + 6, q = d0; const u = 8 * (1 - (tkHelp(tk, i, helpers) ? 0.3 : 0)) * (tk.drvK || 1) * (tk.hire ? 1.15 : 1);
    let ate = 0; tk.stops.forEach(id => { const o = oById(id), c = custOf(o); if (!c) return; const n = custNode(c), r = routeN(q, n), m = mealIn(t, tk.dep, ate); if (m) { t += m; ate = 1; } t += (3 + r.min) * drv; km += r.km; const R = ruleAt(o, t); if (t > winOf(o) + 15 || R[1] >= RULE_PEN.shut) late++; t += R[0] + u * stopUnK(o) + (o.late ? 20 : 0); q = n; });   /* v0.37.0 */
    const r = routeN(q, d0); km += r.km; end = Math.max(end, t + (3 + r.min) * drv); });
  return { late, km, end }; }
function aiPlanOn() { return lvlOf(G.s, 'drv') >= 2; }
const _buildPlan = buildPlan; buildPlan = function (day) {
  const p = _buildPlan(day); if (!osmInit()) return p;
  manualOrder(p); const man = planScore(p.trucks); p.cmp = { man };
  if (G.drvNote && G.drvNote.day === day && G.drvNote.veh > G.drvNote.own && !G._fleetN) glog((G.drvNote.useV && G.drvNote.useV < G.drvNote.n ? '出車上限 ' + G.drvNote.useV + ' 架，' : '聽朝得 ' + G.drvNote.n + ' 個人揸車，') + (G.drvNote.veh - G.drvNote.own) + ' 架車停喺倉' + (G.drvNote.rest.length ? '（' + G.drvNote.rest.join('、') + ' 放假）' : ''), 'staff');
  if (aiPlanOn()) { const keep = p.trucks.map(t => t.stops.slice()); aiPlan(p); if (typeof loadSched === 'function') loadSched(p); const ai = planScore(p.trucks);
    /* 估算同真實路線有差，萬一 AI 排出嚟仲差過人手排，就用返人手排 */
    if (ai.late * 60 + ai.km * 2 > man.late * 60 + man.km * 2) { p.trucks.forEach((t, i) => t.stops = keep[i]); if (typeof loadSched === 'function') loadSched(p); p.cmp.ai = man; p.cmp.fallback = 1; } else p.cmp.ai = ai; p.mode = 'ai'; const a = p.cmp.ai; glog('送貨 AI 排好路線：人手排會遲 ' + man.late + ' 站、行 ' + man.km.toFixed(0) + ' 公里；AI 排 ' + a.late + ' 站、' + a.km.toFixed(0) + ' 公里', 'ai'); }
  else p.mode = 'man';
  G.planAuto = 1; planEta(); return p;
};
/* 排法說明（排程表同地圖用） */
/* 車多過返工司機：邊幾架停喺倉、點解 */
function drvNoteHTML() { const n = G.drvNote, P = G.plan; if (!n || !P || n.day !== P.day || n.veh <= P.trucks.length) return '';
  const idle = n.veh - P.trucks.length; return '<div class="pmode warn"><b>' + idle + ' 架車停喺倉</b>：有 ' + n.veh + ' 架車，但聽朝得 ' + (n.n - n.owner) + ' 個司機返工' + (n.owner ? '（加你自己揸一架）' : '') + (n.rest.length ? '，' + n.rest.join('、') + ' 放假' : '') + '。' + (n.q ? '新請嘅 ' + n.q + ' 個司機下星期一先返工，' : '') + '多咗嘅車冇人揸，唔會出車（牌費、保險、保養照計）。</div>'; }
function planModeHTML() { const P = G.plan; if (!P || !P.cmp) return drvNoteHTML(); return drvNoteHTML() + planModeHTMLb(); }
function planModeHTMLb() { const P = G.plan; const m = P.cmp.man, a = P.cmp.ai;
  if (P.mode === 'ai' && a) return '<div class="pmode ai"><b>AI 路線優化排</b>（送貨 AI L' + lvlOf(G.s, 'drv') + '）：先求唔遲到，再求最少路；會跨車調站，用真實行車時間核對。' + (P.auto ? '' : '（你改過，下面數係自動排嗰陣）') + '<br>人手排法：' + m.late + ' 站會遲、' + m.km.toFixed(0) + ' 公里 → AI：<b>' + a.late + ' 站會遲、' + a.km.toFixed(0) + ' 公里</b>' + (P.cmp.fallback ? '（今日 AI 排唔贏人手，用返人手排）' : '') + '</div>';
  return '<div class="pmode"><b>人手排</b>：文員按地區分車；每架車喺唔會多咗遲到嘅前提下揀最近嗰間先去，再拉直兜路。用估算車程，唔會跨車調站。' + (m ? '今日：' + m.late + ' 站會遲、' + m.km.toFixed(0) + ' 公里。' : '') + '<br>' + needAI('drv', 2, '按真實路程同收貨時間自動排') + '</div>'; }

/* ---------- 改站：車出咗就鎖住；可以插喺指定位置 ---------- */
function planLive() { return G.plan && G.plan.day === G.day - 1; }
function truckLocked(i) { const tk = G.plan && G.plan.trucks[i]; return !!(tk && planLive() && G.t >= tk.dep); }
function moveStopTo(oid, ti, idx) {
  const p = G.plan; if (!p) return false; let from = -1, k0 = -1; p.trucks.forEach((tk, i) => { const k = tk.stops.indexOf(oid); if (k >= 0) { from = i; k0 = k; } });
  if (from < 0) return false;
  if (truckLocked(from) || truckLocked(ti)) { toast((truckLocked(from) ? (from + 1) : (ti + 1)) + ' 號車已經出咗車，改唔到；今晚截單之後再排'); return false; }
  if (from !== ti && typeof stopFits === 'function' && !stopFits(oById(oid), p.trucks[ti])) { const o = oById(oid); toast((o && o.part === 'dry' ? '乾貨' : '有冷藏貨嘅單') + '唔可以放上' + (CNAME[p.trucks[ti].cls] || '呢架車') + '（車隊 › 裝貨規則）'); return false; }
  if (from !== ti && typeof capFits === 'function' && !capFits(p.trucks[ti], oById(oid))) { const z = truckLoad(p.trucks[ti]), c = capOf(p.trucks[ti]); toast((ti + 1) + ' 號車裝唔落：而家 ' + z.box + '／' + c.box + ' 箱、' + Math.round(z.kg) + '／' + c.kg + ' 公斤'); return false; }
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
  h = h.replace('<span class="hint">', planModeHTML() + '<span class="hint">');
  return h; };

/* ---------- 地圖畫面（谷歌地圖式淺色底圖 + 城市天際線式彩色路線 + 分區） ----------
   v0.8.3 用戶：「現在在地圖上換視角看會卡」「弄個地圖分區，讓我可以看到哪區有什麽店訂購了服務，哪些車在送」「按進去后是當區地圖的放大」
   - 底圖改用 canvas：畫一次存做圖（四邊多留三成），拖動同縮放期間只係搬／縮放張圖，停手先重畫；拉遠只畫大路。以前係成幅 SVG（幾 MB 路線）每郁一下都重畫，所以卡。
   - 路線、站、車仲係 SVG（細，郁得快），疊喺底圖上面。
   - 分區：十八區界線；「分區」分頁按今轉落單客數深淺上色；撳一區就放大去嗰區，右邊列出嗰區每間客（有冇落單、邊架車、幾點到）同去緊嗰區嘅車。 */
const LCOL = ['#e8483f', '#2f8fe8', '#21a776', '#f2a516', '#a65be0', '#e0559b', '#14a6b8', '#8a6d3b', '#6e7f0f', '#d4561b', '#3a55c9', '#263238'];   /* v0.30.7：12 號車由灰色改深藍黑，灰色留畀行過嘅路 */
const MAP = { vb: null, sel: -1, hide: {}, show: {}, simple: 1, drag: null, key: '', zk: '', raf: 0, tab: 'line', dist: null, cache: null, cvb: null, need: 1, settle: 0, lastT: -1, lastVb: '' };
function mapDirty() { MAP.key = ''; }
/* v0.8.6 用戶：「地圖頁面先是簡化的不同區邊界，而且會顯示多少車在送，先不會顯示路綫，要在右側按顯示，才會顯示當前路綫」
   預設：只見區界（按今轉站數上色）、每區幾多架車送緊、車仔位置；路線同站要喺右邊撳「顯示」先出。 */
/* v0.8.8 用戶：「按分區就可以把當區所有的配送路綫先顯示，然後右邊可以關掉顯示」：揀咗一區，送呢區嘅車條線預設全部顯示（MAP.dline），右邊逐架可以收埋 */
const lineOn = i => MAP.sel === i || (MAP.dist !== null ? !!(MAP.dline || {})[i] : !!MAP.show[i]);   /* 揀咗區就只跟分區嘅開關，唔受路線分頁影響 */
function anyLine() { return G.plan && G.plan.trucks.some((t, i) => lineOn(i)); }
function mapBaseDirty() { MAP.need = 1; }
/* 一個 SVG 單位（公里）喺畫面幾多像素嘅倒數 */
function mapSW() { const el = document.getElementById('map'), W = (el && el.clientWidth) || innerWidth, vb = MAP.vb || [0, 0, 10, 8]; return vb[2] / Math.max(300, W); }
function mapAspect() { const el = document.getElementById('map'), W = (el && el.clientWidth) || innerWidth, H = (el && el.clientHeight) || innerHeight; if (MAP.vb) MAP.vb[3] = MAP.vb[2] * H / W; }
function liveCustsXY() { return liveCusts().map(custXY); }
/* 將一個範圍（公里）擺入冇被面板遮住嗰塊畫面 */
function mapFitBox(x0, y0, x1, y1) { const cw = Math.max(1.2, x1 - x0), ch = Math.max(1, y1 - y0);
  const W = innerWidth, H = innerHeight, tl = document.getElementById('hud-tl'), tlb = tl ? tl.getBoundingClientRect().bottom : 120, wide = W > 860;
  const f = wide ? [Math.min(320, W * 0.25), 110, W - 340 - Math.min(320, W * 0.25), H - 190] : [10, tlb + 8, W - 20, Math.max(120, H * 0.48 - tlb)];
  const k = Math.min(f[2] / cw, f[3] / ch), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; MAP.vb = [cx - (f[0] + f[2] / 2) / k, cy - (f[1] + f[3] / 2) / k, W / k, H / k]; mapClamp(); mapBaseDirty(); }
function mapFit() { const D = depotXY(), pts = [D].concat(liveCustsXY()); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); mapFitBox(Math.min(...xs) - 0.4, Math.min(...ys) - 0.4, Math.max(...xs) + 0.4, Math.max(...ys) + 0.4); }
function mapClamp() { const O = osmInit(), vb = MAP.vb; if (!O || !vb) return; vb[2] = clamp(vb[2], 0.6, 90); const b = O.box, cx = clamp(vb[0] + vb[2] / 2, b[0], b[2]), cy = clamp(vb[1] + vb[3] / 2, b[1], b[3]); vb[0] = cx - vb[2] / 2; vb[1] = cy - vb[3] / 2; }
const f3 = v => v.toFixed(3);
function lineD(p) { let d = 'M' + f3(p[0]) + ' ' + f3(p[1]); for (let i = 2; i < p.length; i += 2) d += 'L' + f3(p[i]) + ' ' + f3(p[i + 1]); return d; }

/* ---------- 分區（十八區） ---------- */
const DIST_LL = { '中西區': [114.150, 22.283], '灣仔區': [114.183, 22.277], '東區': [114.225, 22.279], '南區': [114.170, 22.243], '油尖旺區': [114.170, 22.311], '深水埗區': [114.160, 22.334], '九龍城區': [114.190, 22.320], '黃大仙區': [114.200, 22.343], '觀塘區': [114.226, 22.313], '葵青區': [114.118, 22.351], '荃灣區': [114.108, 22.378], '屯門區': [113.975, 22.395], '元朗區': [114.030, 22.452], '北區': [114.130, 22.505], '大埔區': [114.170, 22.455], '沙田區': [114.195, 22.385], '西貢區': [114.265, 22.345], '離島區': [113.945, 22.265] };
function pip(x, y, r) { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const yi = r[i + 1], yj = r[j + 1]; if ((yi > y) !== (yj > y) && x < (r[j] - r[i]) * (y - yi) / (yj - yi) + r[i]) c = !c; } return c; }
function distAt(p) { const O = osmInit(); if (!O || !O.dist) return -1; for (let i = 0; i < O.dist.length; i++) { const d = O.dist[i], b = d.bb; if (p[0] < b[0] || p[0] > b[2] || p[1] < b[1] || p[1] > b[3]) continue; let n = 0; d.rings.forEach(r => { if (pip(p[0], p[1], r)) n++; }); if (n % 2) return i; } return -1; }
function custDist(c) { const O = osmInit(), k = 'Q' + c.id + '|' + c.dist; if (O.cn.has(k)) return O.cn.get(k); const v = distAt(custXY(c)); O.cn.set(k, v); return v; }
function distName(i) { const O = osmInit(); return i >= 0 && O.dist[i] ? O.dist[i].nm : '範圍外'; }
/* 每區今轉狀況：客數、落單客、站、車 */
function distStats() { const O = osmInit(), P = G.plan, S = O.dist.map(() => ({ cust: 0, ord: 0, done: 0, late: 0, trucks: new Set() }));
  liveCusts().forEach(c => { const i = custDist(c); if (i >= 0) S[i].cust++; });
  if (P) P.trucks.forEach((tk, ti) => tk.stops.forEach(id => { const o = oById(id), c = custOf(o); if (!c) return; const i = custDist(c); if (i < 0) return; S[i].ord++; S[i].trucks.add(ti); if (/done|late/.test(o.st)) S[i].done++; if (o.lateW) S[i].late++; }));
  return S; }

/* ---------- 底圖：canvas ---------- */
function mapPx() { const cv = document.getElementById('mbase'); return cv ? Math.min(devicePixelRatio || 1, 2) : 1; }
/* 每公里幾多像素（CSS 像素） */
function mapK(vb) { const el = document.getElementById('map'); return ((el && el.clientWidth) || innerWidth) / vb[2]; }
function roadLim(k) { return k < 14 ? 2 : k < 30 ? 3 : k < 60 ? 4 : k < 110 ? 5 : 6; }
/* 將一個多邊形／線加入 path（太密嘅點跳過） */
function addPts(ctx, p, x0, y0, k, close) { let lx = (p[0] - x0) * k, ly = (p[1] - y0) * k; ctx.moveTo(lx, ly); const n = p.length;
  for (let i = 2; i < n; i += 2) { const x = (p[i] - x0) * k, y = (p[i + 1] - y0) * k; if (i < n - 2 && Math.abs(x - lx) + Math.abs(y - ly) < 0.8) continue; ctx.lineTo(x, y); lx = x; ly = y; } if (close) ctx.closePath(); }
function bbHit(b, v) { return !(b[2] < v[0] || b[0] > v[0] + v[2] || b[3] < v[1] || b[1] > v[1] + v[3]); }
function drawBase(cv, vb) {
  const O = osmInit(), dpr = mapPx(), W = cv.width / dpr, k = W / vb[2], x0 = vb[0], y0 = vb[1], ctx = cv.getContext('2d'), t0 = performance.now();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, cv.height / dpr);
  const minA = 2.5 / k;   /* 細過兩三個像素嘅多邊形唔畫 */
  /* 好多個多邊形放喺同一條 path 會慢到幾百毫秒（Skia），所以每 30 個一批 */
  const polys = (list, bbs, col) => { ctx.fillStyle = col; let n = 0; ctx.beginPath(); list.forEach((p, i) => { const b = bbs[i]; if ((b[2] - b[0] < minA && b[3] - b[1] < minA) || !bbHit(b, vb)) return; addPts(ctx, p, x0, y0, k, 1); if (++n % 30 === 0) { ctx.fill(); ctx.beginPath(); } }); ctx.fill(); };
  polys(O.land, O.landBB, '#f1efe9');
  /* 分區上色（只塗陸地：source-atop 只會畫喺已經有陸地嘅位）：分區分頁按落單客數；揀咗一區就突出嗰區 */
  if ((MAP.tab === 'dist' || MAP.simple || MAP.dist !== null) && O.dist) { const S = distStats(), mx = Math.max(1, ...S.map(s => s.ord)); ctx.globalCompositeOperation = 'source-atop';
    O.dist.forEach((d, i) => { const s = S[i]; let a = s.ord ? 0.1 + 0.32 * s.ord / mx : s.cust ? 0.05 : 0, col = '47,120,232'; if (MAP.dist !== null) { a = i === MAP.dist ? 0.14 : 0.1; col = i === MAP.dist ? col : '90,90,90'; } if (!a || !bbHit(d.bb, vb)) return; ctx.beginPath(); d.rings.forEach(r => addPts(ctx, r, x0, y0, k, 1)); ctx.fillStyle = 'rgba(' + col + ',' + a.toFixed(3) + ')'; ctx.fill('evenodd'); });
    ctx.globalCompositeOperation = 'source-over'; }
  ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = '#aadaff'; ctx.fillRect(0, 0, W, cv.height / dpr); ctx.globalCompositeOperation = 'source-over';
  polys(O.green, O.greenBB, '#c9e7c1'); polys(O.water, O.waterBB, '#aadaff');
  /* 區界（v0.8.9 用戶：「區域選取時，邊界圖層置於道路圖層之上」：揀咗區或者簡化圖時喺道路之後先畫，唔會俾馬路遮住） */
  const borders = () => { if (O.dist) { if (MAP.simple) { ctx.lineWidth = 1.8; ctx.strokeStyle = 'rgba(60,90,150,0.75)'; } else { ctx.setLineDash([5, 4]); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(110,110,120,0.55)'; } ctx.beginPath(); O.dist.forEach(d => { if (bbHit(d.bb, vb)) d.rings.forEach(r => addPts(ctx, r, x0, y0, k, 1)); }); ctx.stroke(); ctx.setLineDash([]); if (MAP.dist !== null && O.dist[MAP.dist]) { ctx.beginPath(); O.dist[MAP.dist].rings.forEach(r => addPts(ctx, r, x0, y0, k, 1)); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = '#2f78e8'; ctx.stroke(); } } };
  const bordersOnTop = MAP.dist !== null || MAP.simple; if (!bordersOnTop) borders();
  /* 道路：先畫晒邊線再畫路面；拉遠只畫大路 */
  const lim = MAP.simple && k < 90 ? Math.min(roadLim(k), 3) : roadLim(k), z = clamp(Math.pow(k / 66, 0.6), 0.35, 2.4), ST = [null, ['#e3a73c', '#fcd66e', 6.6, 4.6], ['#e3a73c', '#fcd66e', 6.6, 4.6], ['#e5cc85', '#fff2bd', 5.6, 3.9], ['#d9d5cb', '#ffffff', 4.6, 3.2], ['#dedad0', '#ffffff', 3.8, 2.6], [null, '#ffffff', 0, 1.7]];
  const vis = []; for (let r = 0; r <= 6; r++) vis.push([]); const bb = O.ebb;
  for (let i = 0; i < O.nE; i++) { const r = O.erk[i]; if (r > lim) continue; const j = 4 * i; if (bb[j + 2] < vb[0] || bb[j] > vb[0] + vb[2] || bb[j + 3] < vb[1] || bb[j + 1] > vb[1] + vb[3]) continue; vis[r].push(i); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = MAP.simple ? 0.55 : 1;   /* 簡化圖：馬路淡啲，突出分區 */
  const stroke = (r, col, w) => { if (!col || !vis[r].length) return; ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.6, w * z * (lim <= 3 && r >= 3 ? 0.7 : 1)); ctx.beginPath(); vis[r].forEach((i, n) => { addPts(ctx, O.ept[i], x0, y0, k, 0); if (n % 250 === 249) { ctx.stroke(); ctx.beginPath(); } }); ctx.stroke(); };
  for (let r = 6; r >= 1; r--) if (!(r >= 4 && k < 45)) stroke(r, ST[r][0], ST[r][2]);
  for (let r = 6; r >= 1; r--) stroke(r, ST[r][1], ST[r][3]);
  ctx.globalAlpha = 1;
  if (bordersOnTop) borders();
  /* 字：區名、遊戲地區名、路名 */
  const boxes = [], hit = (x, y, w, h) => boxes.some(b => Math.abs(b[0] - x) < (b[2] + w) / 2 && Math.abs(b[1] - y) < (b[3] + h) / 2);
  const txt = (s, x, y, fs, col, wt, ang) => { ctx.save(); ctx.translate(x, y); if (ang) ctx.rotate(ang * Math.PI / 180); ctx.font = wt + ' ' + fs + 'px system-ui, "PingFang HK", "Microsoft JhengHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineJoin = 'round'; ctx.strokeText(s, 0, 0); ctx.fillStyle = col; ctx.fillText(s, 0, 0); ctx.restore(); };
  if (O.dist) O.dist.forEach((d, i) => { const p = d.lab, x = (p[0] - x0) * k, y = (p[1] - y0) * k, fs = k < 14 ? 12 : 14, w = fs * d.nm.length; if (x < -50 || y < -20 || x > W + 50 || y > cv.height / dpr + 20) return; boxes.push([x, y, w, fs * 1.4]); txt(d.nm, x, y, fs, i === MAP.dist ? '#1d5fc4' : '#555', '700'); });
  if (k > 22) Object.keys(KM).forEach(n => { const p = KM[n], x = (p[0] - x0) * k, y = (p[1] - y0) * k, fs = 12.5, w = fs * n.length; if (hit(x, y, w, fs * 1.3)) return; boxes.push([x, y, w, fs * 1.3]); txt(n, x, y, fs, '#7a6f5c', '700'); });
  const llim = k < 30 ? 2 : k < 60 ? 3 : k < 110 ? 4 : 5, seen = {}, gapN = Math.max(0.35, 260 / k); let n = 0;
  (O.labels || []).forEach(l => { if (l.rk > llim || n > 150 || l.x < vb[0] || l.y < vb[1] || l.x > vb[0] + vb[2] || l.y > vb[1] + vb[3]) return; const fs = l.rk <= 2 ? 11 : 10.5, w = fs * l.nm.length * 1.05, x = (l.x - x0) * k, y = (l.y - y0) * k, a = l.ang * Math.PI / 180, ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a)), bw = w * ca + fs * sa, bh = w * sa + fs * ca;
    if (l.len * k < w * 1.1 || hit(x, y, bw, bh) || (seen[l.nm] || []).some(q => Math.hypot(q[0] - l.x, q[1] - l.y) < gapN)) return; boxes.push([x, y, bw, bh]); (seen[l.nm] = seen[l.nm] || []).push([l.x, l.y]); n++; txt(l.nm, x, y, fs, '#666', '400', l.ang); });
  MAP.drawMs = performance.now() - t0;
}
/* 底圖快取：四邊多畫三成；拖動同縮放期間只係將張圖搬位／縮放，停手先重畫 */
function mapBase(now) {
  const cv = document.getElementById('mbase'), el = document.getElementById('map'); if (!cv || !el) return; const dpr = mapPx(), W = el.clientWidth, H = el.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; MAP.need = 1; }
  const vb = MAP.vb, M = 0.3, busy = MAP.drag && MAP.drag.kind === 'pan' || now - MAP.settle < 160;
  const c = MAP.cvb, inside = c && vb[0] >= c[0] && vb[1] >= c[1] && vb[0] + vb[2] <= c[0] + c[2] && vb[1] + vb[3] <= c[1] + c[3], sameZ = c && Math.abs(c[2] / (1 + 2 * M) - vb[2]) < vb[2] * 1e-4;
  if (!MAP.cache || MAP.need || (!busy && (!inside || !sameZ)) || (busy && !inside && now - (MAP.lastDraw || 0) > 220)) {
    const cw = Math.round(W * (1 + 2 * M) * dpr), ch = Math.round(H * (1 + 2 * M) * dpr); if (!MAP.cache) MAP.cache = document.createElement('canvas'); if (MAP.cache.width !== cw || MAP.cache.height !== ch) { MAP.cache.width = cw; MAP.cache.height = ch; }
    MAP.cvb = [vb[0] - vb[2] * M, vb[1] - vb[3] * M, vb[2] * (1 + 2 * M), vb[3] * (1 + 2 * M)]; drawBase(MAP.cache, MAP.cvb); MAP.need = 0; MAP.lastDraw = now; MAP.blit = '';
  }
  const key = vb.join(',') + '|' + MAP.lastDraw; if (key === MAP.blit) return; MAP.blit = key;
  const ctx = cv.getContext('2d'), k = W / vb[2], cc = MAP.cvb; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#aadaff'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.imageSmoothingEnabled = true; ctx.drawImage(MAP.cache, (cc[0] - vb[0]) * k * dpr, (cc[1] - vb[1]) * k * dpr, cc[2] * k * dpr, cc[3] * k * dpr);
}

/* ---------- 路線層（SVG） ---------- */
function truckLegs(tk, skip) { if (!skip && tk.tl) return tk.tl.filter(x => x.k === 'd').map(x => routeN(x.a, x.b).pts); const d0 = depotNode(), ns = [d0]; tk.stops.forEach(id => { if (id === skip) return; const c = custOf(oById(id)); if (c) ns.push(custNode(c)); }); ns.push(d0); const legs = []; for (let k = 0; k < ns.length - 1; k++) legs.push(routeN(ns[k], ns[k + 1]).pts); return legs; }
/* v0.14.1：幾條線並排錯開只計而家顯示緊嘅線，最多偏離條路中心 1.5 條線闊；以前按全部車數排，10 架車頭尾偏咗十幾條線闊，條線離咗條路。
   用戶 12-04：「綫沒有貼到地圖的路上」 */
/* v0.14.1：分出嚟嘅乾貨部分 17:00 前到就得，以前照寫餐廳嘅「要 07:00 前」，睇落好似遲咗七個鐘 */
function winTxt(o, c) { return o && o.part ? '乾貨 ' + hm(winOf(o)) + ' 前' : '要 ' + c.win; }
function laneOff(i, sw) { const P = G.plan, vis = P.trucks.map((t, k) => k).filter(k => typeof lineOn !== 'function' || lineOn(k)), r = vis.indexOf(i), n = vis.length; if (n <= 1 || r < 0) return 0;
  const step = Math.min(sw * 1.6, sw * 6 / (n - 1)); return (r - (n - 1) / 2) * step; }
function offsetPts(p, off) { if (!off) return p; const n = p.length / 2, o = []; for (let i = 0; i < n; i++) { const a = i ? i - 1 : i, b = i < n - 1 ? i + 1 : i, dx = p[2 * b] - p[2 * a], dy = p[2 * b + 1] - p[2 * a + 1], L = Math.hypot(dx, dy) || 1; o.push(p[2 * i] - dy / L * off, p[2 * i + 1] + dx / L * off); } return o; }
/* 簡化：同畫面一個像素以內嘅點唔要，路線層先輕 */
function thinPts(p, tol) { if (p.length <= 4) return p; const o = [p[0], p[1]]; let lx = p[0], ly = p[1]; for (let i = 2; i < p.length - 2; i += 2) { if (Math.abs(p[i] - lx) + Math.abs(p[i + 1] - ly) < tol) continue; o.push(p[i], p[i + 1]); lx = p[i]; ly = p[i + 1]; } o.push(p[p.length - 2], p[p.length - 1]); return o; }
function legsD(legs, off, sw) { const pts = []; legs.forEach(l => { for (let k = pts.length ? 2 : 0; k < l.length; k++) pts.push(l[k]); }); return pts.length > 2 ? lineD(offsetPts(thinPts(pts, sw * 1.2), off)) : ''; }
function routeD(tk, off, sw) { return legsD(truckLegs(tk), off, sw); }
/* v0.8.7 用戶：「送完的目的地應該用半透明處理」：送完嘅站同已經行過嗰段路變半透明；第幾段開始未行：第一個未送完嘅站 */
function doneLegs(tk) { if (!planLive() || !tk.tl) return 0; let n = 0; for (const x of tk.tl) if (x.k === 'd') { if (x.t1 <= G.t) n++; else break; } return n; }
function alongPts(p, f) { let L = 0; for (let k = 2; k < p.length; k += 2) L += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); let d = clamp(f, 0, 1) * L; for (let k = 2; k < p.length; k += 2) { const s = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); if (d <= s) { const t = s ? d / s : 0; return [p[k - 2] + (p[k] - p[k - 2]) * t, p[k - 1] + (p[k + 1] - p[k - 1]) * t]; } d -= s; } return [p[p.length - 2], p[p.length - 1]]; }
function truckPos(tk, i) {
  const d0 = depotNode(), D = nodeXY(d0); if (!planLive()) return { p: D, st: G.plan.day === G.day ? '聽朝 ' + hm(tk.dep) + ' 出車' : '喺倉' };
  const t = G.t; if (t < tk.dep) return { p: D, st: hm(tk.dep) + ' 出車' }; if (t >= tk.ret) return { p: D, st: hm(tk.ret) + ' 返咗倉' };
  const tl = tk.tl || []; if (!tl.length || t < tl[0].t0) return { p: D, st: '上緊貨，準備出車' };
  for (const x of tl) { if (t >= x.t1) continue;
    if (x.k === 'd' && x.stall) { const s = x.stall, te = t < s.at ? t : t < s.at + s.min ? s.at : t - s.min, f = clamp((te - x.t0) / Math.max(0.01, x.t1 - s.min - x.t0), 0, 1); if (t >= s.at && t < s.at + s.min) return { p: alongPts(routeN(x.a, x.b).pts, f), st: s.lab + '（' + hm(s.at + s.min) + ' 再行）', inc: 1 }; return { p: alongPts(routeN(x.a, x.b).pts, f), st: '去緊 ' + x.lab + '（預計 ' + hm(x.t1) + '）' }; }
    if (x.k === 'd') { const f = clamp((t - x.t0) / Math.max(0.01, x.t1 - x.t0), 0, 1); return { p: alongPts(routeN(x.a, x.b).pts, f), st: x.lab === '返倉' ? '返緊倉（' + hm(tk.ret) + '）' : /^去支援/.test(x.lab) ? x.lab + '（' + hm(x.t1) + ' 到）' : '去緊 ' + x.lab + '（預計 ' + hm(x.t1) + '）', sup: /^去支援/.test(x.lab) }; }
    if (x.k === 's') return { p: nodeXY(x.n), st: '落緊貨：' + x.lab, unload: 1 };
    if (x.k === 'x') return { p: nodeXY(x.n), st: x.lab + '（到 ' + hm(x.t1) + '）', unload: 1, sup: 1 };
    if (x.k === 'w') return { p: x.n !== undefined ? nodeXY(x.n) : D, st: x.lab ? x.lab + '（到 ' + hm(x.t1) + '）' : '喺倉等', inc: x.inc }; }
  return { p: D, st: '返緊倉（' + hm(tk.ret) + '）' };
}
function mapKey() { const P = G.plan; return (P ? P.day + '|' + P.trucks.map(t => t.stops.join(',') + ':' + t.ret).join('/') + '|' + planLive() + '|' + P.trucks.map((t, i) => truckLocked(i)).join('') + '|' + G.orders.filter(o => o.day === P.day).map(o => o.st[0]).join('') : 'none') + '|' + MAP.sel + '|' + JSON.stringify(MAP.show) + JSON.stringify(MAP.dline || {}) + '|' + MAP.tab + '|' + MAP.dist + '|' + G.custs.length; }
function mapDyn(sw) {
  const P = G.plan, D = depotXY(), inD = c => MAP.dist === null || custDist(c) === MAP.dist; let h = '';
  const onRoute = new Set(); if (P) P.trucks.forEach(t => t.stops.forEach(id => { const o = oById(id); if (o) onRoute.add(o.cid); }));
  if (anyLine() || MAP.dist !== null) liveCusts().forEach(c => { if (onRoute.has(c.id)) return; const p = custXY(c); h += '<circle class="mcust' + (inD(c) ? '' : ' dim') + '" cx="' + f3(p[0]) + '" cy="' + f3(p[1]) + '" r="' + f3(sw * 3.2) + '"><title>' + esc(c.name) + '（' + c.dist + '，今轉冇單）</title></circle>'; });
  if (P) { const order = P.trucks.map((t, i) => i).filter(lineOn).sort((a, b) => (a === MAP.sel) - (b === MAP.sel));
    order.forEach(i => { const tk = P.trucks[i], col = LCOL[i % LCOL.length], dim = MAP.sel >= 0 && MAP.sel !== i, off = laneOff(i, sw), legs = truckLegs(tk), cut = legCut(tk, legs), pd = cut[0].length ? legsD(cut[0], off, sw) : '', rd = legsD(cut[1], off, sw), wv = sw * (MAP.sel === i ? 6 : 4);
      if (pd) h += '<path class="mlcase pastc' + (dim ? ' dim' : '') + '" d="' + pd + '" stroke-width="' + f3(wv + sw * 2.5) + '"/><path class="mline past' + (dim ? ' dim' : '') + '" data-line="' + i + '" d="' + pd + '" stroke="' + col + '" stroke-width="' + f3(wv * 0.8) + '"/>';
      h += '<path class="mlcase' + (dim ? ' dim' : '') + '" d="' + rd + '" stroke-width="' + f3(sw * (MAP.sel === i ? 9 : 6.5)) + '"/><path class="mline' + (dim ? ' dim' : '') + '" data-line="' + i + '" d="' + rd + '" stroke="' + col + '" stroke-width="' + f3(wv) + '"/>'; });
    lblCrowd(P, order); order.forEach(i => { const tk = P.trucks[i], col = LCOL[i % LCOL.length], dimL = MAP.sel >= 0 && MAP.sel !== i;
      tk.stops.forEach((id, k) => { const o = oById(id), c = custOf(o); if (!c) return; const p = custXY(c), done = /done|late|undel/.test(o.st) || stopDone(tk, id), dim = dimL || !inD(c);
        h += '<g class="mstop' + (dim ? ' dim' : '') + (o.lateW ? ' late' : '') + (done ? ' done' : '') + '" data-moid="' + id + '" data-line="' + i + '"><circle cx="' + f3(p[0]) + '" cy="' + f3(p[1]) + '" r="' + f3(sw * 6.5) + '" fill="#fff" stroke="' + (o.lateW ? 'var(--crit)' : col) + '" stroke-width="' + f3(sw * 2.6) + '"/><text x="' + f3(p[0]) + '" y="' + f3(p[1] + sw * 3.3) + '" style="font-size:' + f3(sw * 8.5) + 'px" fill="#222">' + (k + 1) + '</text>' +
          (!dim && lblOK(o, i, done) ? '<text class="meta" x="' + f3(p[0] + sw * 9) + '" y="' + f3(p[1] - sw * 1) + '" style="font-size:' + f3(sw * 10.5) + 'px">' + esc(c.name) + '</text><text class="meta sub' + (o.lateW ? ' bad' : '') + '" x="' + f3(p[0] + sw * 9) + '" y="' + f3(p[1] + sw * 10) + '" style="font-size:' + f3(sw * 9) + 'px">' + winTxt(o, c) + ' · 預計 ' + hm(o.eta) + (done ? ' · 送咗' : '') + '</text>' : '') + '<title>' + (i + 1) + ' 號車第 ' + (k + 1) + ' 站：' + esc(c.name) + '（' + c.dist + '）\n預計 ' + hm(o.eta) + '，要 ' + c.win + (o.lateW ? '（會遲）' : '') + '\n狀態：' + STN[o.st] + '</title></g>'; }); }); }
  h += '<g class="mdepot"><rect x="' + f3(D[0] - sw * 10) + '" y="' + f3(D[1] - sw * 10) + '" width="' + f3(sw * 20) + '" height="' + f3(sw * 20) + '" rx="' + f3(sw * 4) + '"/><text x="' + f3(D[0]) + '" y="' + f3(D[1] + sw * 4.5) + '" style="font-size:' + f3(sw * 12) + 'px">倉</text><title>你個倉（' + (DEPOT[G.sc] || '') + '）</title></g>';
  return h;
}
/* ---------- 右邊面板：路線／分區 ---------- */
function mapTabs() { return '<div class="mtabs">' + [['line', '路線'], ['dist', '分區']].map(t => '<button class="' + (MAP.tab === t[0] ? 'on' : '') + '" data-act="mapTab" data-v="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>'; }
function mapSide() {
  const P = G.plan, head = '<div class="msh"><h3>送貨地圖</h3><button class="mini" data-act="mapClose">返 3D</button></div>' + mapTabs();
  if (MAP.tab === 'dist' || MAP.dist !== null) return '<div class="mside glass">' + head + distSide() + '</div>';   /* v0.18.0：路線分頁撳區都見到同分區一樣嘅嘢 */
  if (!P) return '<div class="mside glass">' + head + '<p class="empty">23:00 截單之後先有送貨排程。</p></div>';
  const lab = P.day === G.day ? '聽朝送（' + dateStr(G.day + 1).slice(5) + '）' : planLive() ? '今朝送緊' : '今朝已經送完';
  let h = '<div class="mside glass">' + head + '<p class="hint">' + lab + ' · 自動排程 ' + seg2('autoPlan', P.auto, [[1, '開'], [0, '關']]) + '</p><p class="hint">送完嘅車去支援 ' + seg2('support', G.support === 0 ? 0 : 1, [[1, '開'], [0, '關']]) + ' <span class="tip" title="送完自己啲站嘅車，會去同仲有好多站、快遲到嘅車過貨，幫手送。人手調度每 30 分鐘睇一次，只理已經會遲嘅單；送貨 AI L3 每 5 分鐘睇，快遲到都會提早接。">' + (lvlOf(G.s, 'drv') >= 3 ? 'AI 即時調' : '人手調度') + '</span></p>' + planModeHTML() + '<div class="mshowall"><button class="mini" data-act="mapShow" data-v="all">顯示全部路線</button><button class="mini ghost" data-act="mapShow" data-v="none">全部收埋</button></div><p class="hint">撳「顯示路線」先會畫出嗰架車嘅路線同站；撳號碼睇站序；拖站點（地圖或者列表）去另一條線，放喺邊段就插喺邊個位。車沿真實街道行，跟單程路（行車時間係估算）。車出咗就改唔到。</p><div class="mlines">';
  P.trucks.forEach((tk, i) => { const col = LCOL[i % LCOL.length], late = tk.stops.filter(id => { const o = oById(id); return o && o.lateW; }).length, pos = truckPos(tk, i);
    h += '<div class="mlr' + (MAP.sel === i ? ' sel' : '') + (truckLocked(i) ? ' locked' : '') + '" data-drop="' + i + '"><button class="mlb" data-act="mapSel" data-v="' + i + '" style="--lc:' + col + '"><b>' + (i + 1) + '</b></button><div class="mli"><b>' + (i + 1) + ' 號車 · ' + (tk.hire ? '日租' + (typeof CNAME !== 'undefined' && tk.cls ? CNAME[tk.cls] : '凍車') + '連司機' : tk.cls && typeof CNAME !== 'undefined' ? CNAME[tk.cls] : G.s.veh[i] === 'van' ? 'van' : '凍車') + '</b><small>' + tk.stops.length + ' 站 · ' + (tk.km || 0).toFixed(1) + ' 公里 · ' + hm(tk.dep) + '–' + hm(tk.ret) + (late ? ' · <span class="bad">' + late + ' 站會遲</span>' : '') + '</small><small class="mpos" data-pos="' + i + '">' + pos.st + '</small></div><button class="mini' + (lineOn(i) ? '' : ' ghost') + '" data-act="mapShow" data-v="' + i + '">' + (lineOn(i) ? '收埋路線' : '顯示路線') + '</button></div>';
    if (MAP.sel === i) h += '<ol class="mstops">' + tk.stops.map((id, k) => { const o = oById(id), c = custOf(o); if (!c) return ''; return '<li draggable="' + (!truckLocked(i)) + '" data-oid="' + id + '" class="' + (o.lateW ? 'late' : '') + (/done|late|undel/.test(o.st) || stopDone(G.plan.trucks[i], id) ? ' done' : '') + '"><b>' + hm(o.eta) + '</b> ' + esc(c.name) + '<small>' + c.dist + ' · ' + winTxt(o, c) + ' · ' + STN[o.st] + (o.from !== undefined ? ' · 由 ' + (o.from + 1) + ' 號車轉過嚟' : '') + '</small></li>'; }).join('') + '<li class="add" data-drop="' + i + '">＋ 拖站過嚟（放喺最尾）</li></ol>'; });
  return h + '</div><button class="mini" data-act="replan">重新自動排</button> <button class="mini" data-act="mapFitB">睇晒全部</button></div>';
}
function distSide() {
  const O = osmInit(), S = distStats(), P = G.plan, day = P ? (P.day === G.day ? '聽朝' : '今朝') : '';
  if (MAP.dist === null) { const L = O.dist.map((d, i) => [d, S[i], i]).sort((a, b) => b[1].ord - a[1].ord || b[1].cust - a[1].cust);
    return '<p class="hint">十八區按' + (day || '今轉') + '落單客數上色（越深越多）。撳地圖上一區（路線、分區兩個分頁都得）或者下面一行，就會放大去嗰區；撳車號會去嗰架車而家所在嘅區。</p><button class="mini" data-act="mapHK">睇全港</button><div class="mdl">' + L.map(([d, s, i]) => '<button class="mdr' + (s.cust ? '' : ' none') + '" data-act="mapDist" data-v="' + i + '"><b>' + d.nm + '</b><small>' + (s.cust ? s.cust + ' 間客 · ' + day + s.ord + ' 間落單' + (s.trucks.size ? ' · ' + [...s.trucks].map(t => '<i style="--lc:' + LCOL[t % LCOL.length] + '">' + (t + 1) + '</i>').join('') : '') + (s.late ? ' · <span class="bad">' + s.late + ' 會遲</span>' : '') : '冇客（未做呢區）') + '</small></button>').join('') + '</div>'; }
  const i = MAP.dist, d = O.dist[i], s = S[i]; let h = '<div class="mdh"><button class="mini" data-act="mapDist" data-v="-1">‹ 返全港</button><b>' + d.nm + '</b></div>';
  h += '<div class="mkpi"><div><b>' + s.cust + '</b><small>間客</small></div><div><b>' + s.ord + '</b><small>' + day + '落單</small></div><div><b>' + s.done + '</b><small>已送</small></div><div><b' + (s.late ? ' class="bad"' : '') + '>' + s.late + '</b><small>會遲</small></div></div>';
  if (!s.cust) return h + '<p class="empty">你未有呢區嘅客。批發行通常揀倉附近幾區做，太遠嘅區運費同時間都唔抵。</p>';
  /* 去緊呢區嘅車 */
  if (P && s.trucks.size) h += '<h4>送呢區嘅車</h4>' + [...s.trucks].sort((a, b) => a - b).map(t => { const tk = P.trucks[t], n = tk.stops.filter(id => { const c = custOf(oById(id)); return c && custDist(c) === i; }).length, r = truckPos(tk, t), here = planLive() && G.t >= tk.dep && G.t < tk.ret && distAt(r.p) === i;
    return '<div class="mlr"><button class="mlb" data-act="mapSel" data-v="' + t + '" style="--lc:' + LCOL[t % LCOL.length] + '"><b>' + (t + 1) + '</b></button><div class="mli"><b>' + (t + 1) + ' 號車 · ' + n + ' 個站喺呢區' + (here ? ' · <span class="good">而家喺呢區</span>' : '') + '</b><small class="mpos" data-pos="' + t + '">' + r.st + '</small></div><button class="mini' + (lineOn(t) ? '' : ' ghost') + '" data-act="mapDLine" data-v="' + t + '">' + (lineOn(t) ? '收埋路線' : '顯示路線') + '</button></div>'; }).join('') + '<div class="mshowall"><button class="mini" data-act="mapDLine" data-v="all">顯示呢區全部路線</button><button class="mini ghost" data-act="mapDLine" data-v="none">全部收埋</button></div>';
  /* 呢區每間客 */
  const os = {}; if (P) P.trucks.forEach((tk, t) => tk.stops.forEach((id, k) => { const o = oById(id); if (o) os[o.cid] = { o, t, k }; }));
  const cs = liveCusts().filter(c => custDist(c) === i).sort((a, b) => (os[b.id] ? 1 : 0) - (os[a.id] ? 1 : 0) || a.dist.localeCompare(b.dist) || (os[a.id] && os[b.id] ? os[a.id].o.eta - os[b.id].o.eta : 0));
  h += '<h4>呢區嘅客（' + cs.length + '）</h4><ol class="mstops mcl">' + cs.map(c => { const x = os[c.id], ty = (CT[c.t] || {}).name || ''; return '<li data-act="mapCust" data-v="' + c.id + '" class="' + (x && x.o.lateW ? 'late' : '') + (x ? '' : ' none') + '">' + (x ? '<i style="--lc:' + LCOL[x.t % LCOL.length] + '">' + (x.t + 1) + '</i><b>' + hm(x.o.eta) + '</b> ' : '') + esc(c.name) + '<small>' + c.dist + ' · ' + ty + ' · ' + (x ? (x.t + 1) + ' 號車第 ' + (x.k + 1) + ' 站 · ' + STN[x.o.st] : day + '冇落單') + '</small></li>'; }).join('') + '</ol>';
  return h;
}
/* 每區幾多架車送緊（出咗車就按車而家喺邊區計；未出車就計負責嗰區嘅車）、幾多站 */
function distBadges(sw) {
  const O = osmInit(), P = G.plan; if (!O.dist || !P || MAP.dist !== null) return ''; const S = distStats(), live = planLive() && G.t >= Math.min(...P.trucks.map(t => t.dep)), now = O.dist.map(() => 0);
  if (live) P.trucks.forEach((tk, i) => { if (G.t >= tk.dep && G.t < tk.ret) { const d = distAt(truckPos(tk, i).p); if (d >= 0) now[d]++; } });
  let h = ''; O.dist.forEach((d, i) => { const s = S[i]; if (!s.ord && !now[i]) return; const p = d.lab, n = live ? now[i] : s.trucks.size, t1 = (live ? n + ' 架車喺度送' : n + ' 架車負責') , t2 = s.ord + ' 站' + (s.done ? ' · 送咗 ' + s.done : '') + (s.late ? ' · ' + s.late + ' 會遲' : ''), w = Math.max(t1.length, t2.length * 0.62) * 11.5 + 14;
    h += '<g class="mdb' + (live && n ? ' on' : '') + '" data-dist="' + i + '"><rect x="' + f3(p[0] - w / 2 * sw) + '" y="' + f3(p[1] + 11 * sw) + '" width="' + f3(w * sw) + '" height="' + f3(34 * sw) + '" rx="' + f3(8 * sw) + '"/><text x="' + f3(p[0]) + '" y="' + f3(p[1] + 26 * sw) + '" style="font-size:' + f3(12 * sw) + 'px">' + t1 + '</text><text class="s" x="' + f3(p[0]) + '" y="' + f3(p[1] + 40 * sw) + '" style="font-size:' + f3(10.5 * sw) + 'px">' + t2 + '</text></g>'; });
  return h;
}
function distTrucks(i) { const o = {}, P = G.plan; if (P) P.trucks.forEach((tk, t) => { if (tk.stops.some(id => { const c = custOf(oById(id)); return c && custDist(c) === i; })) o[t] = 1; }); return o; }
/* ---------- 支援：送完嘅車幫手送其他車快遲到嘅單（v0.8.10） ----------
   用戶 12-02：「要求提早送完一區的貨車可以支援其他區域/同區未送完，快遲到的單」
   - 送完自己啲站（返緊倉或者喺倉）嘅車＝閒車；仲有好多站、後面有站會遲嘅車＝忙車。
   - 兩架車喺忙車下一站會合「過貨」（人手 15 分鐘、AI 10 分鐘），閒車接走一啲單，用「唔遲先、近先」排；忙車繼續送剩低嘅。
   - 只會喺遲到站真係少咗先做。人手調度（冇 AI 到 L2）：每 30 分鐘睇一次，只理已經估到會遲嘅單；
     送貨 AI L3（即時改路線）：每 5 分鐘睇一次，未遲但得 10 分鐘鬆動嘅都提早接，仲會試接晒忙車後面所有站，揀最好。
   - 遲到嘅估算用估算車程（同排車一樣），真正到達時間由 planEta 用真實路線計。 */
function supportCheck() {
  const P = G.plan; if (!P || !planLive() || G.support === 0 || !osmInit()) return; const ai = lvlOf(G.s, 'drv') >= 3, step = ai ? 5 : 30, T = G.t;
  if (T < (P.supT || 0) + step || T > 13 * 60) return; P.supT = T; const d0 = depotNode(), xfer = ai ? 10 : 15, slack = ai ? 10 : 0;
  const busyEv = tk => (tk.ev || []).some(e => e.meetT + e.min > T);
  const idle = P.trucks.map((tk, i) => i).filter(i => { const tk = P.trucks[i]; return T >= tk.dep && !busyEv(tk) && tk.stops.every(id => { const o = oById(id); return !o || o.leave <= T; }); });
  if (!idle.length) return; let best = null;
  P.trucks.forEach((tk, bi) => { if (idle.includes(bi) || busyEv(tk) || T < tk.dep) return;
    const rest = tk.stops.map(oById).filter(o => o && custOf(o) && o.arr > T + 2); if (rest.length < 2) return;
    const nx = rest[0], after = rest.slice(1), risky = after.filter(o => o.eta > winOf(o) + 15 - slack); if (!risky.length) return;
    const mn = custNode(custOf(nx)), TB = seqTools(bi, tk.dep), base = TB.lateOf(after, nx.leave, mn);
    idle.forEach(hi => { if (P.trucks[hi].cls !== tk.cls) return; const ht = P.trucks[hi], home = T >= ht.ret, hn = home ? d0 : nearNode(truckPos(ht, hi).p), TH = seqTools(hi, ht.dep), meetT = Math.max(T + TH.tt(hn, mn), nx.leave);
      (ai ? [risky, after] : [risky]).forEach(X => { const keep = after.filter(o => !X.includes(o)), sx = seqNoLate(X, hi, ht.dep, mn, meetT + xfer), late = TB.lateOf(keep, meetT + xfer, mn) + TH.lateOf(sx, meetT + xfer, mn), gain = base - late;
        if (gain >= 1 && (!best || gain > best.gain || (gain === best.gain && meetT < best.meetT))) best = { bi, hi, sx, keep, meetT, mn, hn: home ? d0 : hn, gain, base, nx }; }); }); });
  if (!best) return; const bt = P.trucks[best.bi], ht = P.trucks[best.hi], kN = bt.stops.indexOf(best.nx.id), moved = best.sx.map(o => o.id);
  bt.stops = bt.stops.slice(0, kN + 1).concat(best.keep.map(o => o.id)); (bt.ev = bt.ev || []).push({ k: 'hold', idx: kN + 1, meetT: best.meetT, min: xfer, who: best.hi });
  (ht.ev = ht.ev || []).push({ k: 'meet', idx: ht.stops.length, node: best.mn, meetT: best.meetT, min: xfer, who: best.bi, fromNode: best.hn, fromT: T }); ht.stops = ht.stops.concat(moved); moved.forEach(id => { const o = oById(id); if (o) o.from = best.bi; });
  planEta(); mapDirty(); const after = moved.filter(id => oById(id).lateW).length + bt.stops.filter(id => { const o = oById(id); return o && o.arr > T && o.lateW; }).length;
  const names = moved.slice(0, 3).map(id => custOf(oById(id)).name).join('、') + (moved.length > 3 ? ' 等 ' + moved.length + ' 間' : '');
  glog((ai ? '送貨 AI 即時改路線：' : '調度員打電話：') + (best.hi + 1) + ' 號車送完自己啲站，去 ' + custOf(best.nx).name + ' 同 ' + (best.bi + 1) + ' 號車過貨，幫手送 ' + names + '（' + custOf(best.nx).dist + '）；會遲嘅站由約 ' + best.base + ' 個減到 ' + after + ' 個', 'order', { toast: 1 });
  if (ai) G.aiDay.push({ day: G.day, t: Math.floor(T), k: 'drv', txt: '即時改路線：' + (best.hi + 1) + ' 號車支援 ' + (best.bi + 1) + ' 號車，接走 ' + moved.length + ' 站' });
  G.supN = (G.supN || 0) + 1;
}
const _tickSup = tick; tick = function (s) { _tickSup(s); try { supportCheck(); } catch (e) { if (!MAP.serr) { MAP.serr = 1; console.warn('support', e); } } };
/* ---------- 每幀 ---------- */
function mapRender(force) {
  const el = document.getElementById('map'); if (!el) return; const on = G && G.mapOn && MODE === 'game' && !G.title && !G.visit && !G.hands;
  el.classList.toggle('show', !!on); document.body.classList.toggle('mapon', !!on); if (!on || !osmInit()) return;
  let svg = document.getElementById('mapsvg');
  if (!svg) { if (!MAP.vb) mapFit(); el.innerHTML = '<canvas id="mbase"></canvas><div class="mwrap"><svg id="mapsvg" preserveAspectRatio="none"><g id="mdyn"></g><g id="mdist"></g><g id="mtrucks"></g><g id="mghost"></g></svg><div class="mattr" title="地圖數據 © OpenStreetMap 貢獻者，ODbL 授權；路線同行車時間係遊戲估算">© OpenStreetMap 貢獻者</div></div><div id="msidew"></div>'; svg = document.getElementById('mapsvg'); MAP.key = ''; MAP.zk = ''; MAP.cache = null; MAP.lastVb = ''; MAP.svb = null; force = 1; }
  mapAspect(); mapClamp(); const now = performance.now(), busy = MAP.drag || now - MAP.settle < 160, vb = MAP.vb;
  /* 拖動／縮放期間路線層只做 CSS transform（唔使重畫），停手先改 viewBox */
  /* CSS 放大太多倍（例如由全港一路放大到一條街）瀏覽器會用好大嘅尺寸重畫 SVG，卡成一秒；超過 1.6 倍就即刻改 viewBox */
  if (busy && MAP.svb && (MAP.svb[2] / vb[2] > 1.6 || MAP.svb[2] / vb[2] < 0.6)) { MAP.lastVb = ''; MAP.svb = null; }
  if (busy && MAP.svb && !(MAP.drag && MAP.drag.kind === 'stop')) { const W = el.clientWidth, k1 = W / vb[2], k0 = W / MAP.svb[2], tf = 'translate(' + ((MAP.svb[0] - vb[0]) * k1).toFixed(1) + 'px,' + ((MAP.svb[1] - vb[1]) * k1).toFixed(1) + 'px) scale(' + (k1 / k0).toFixed(5) + ')'; if (svg.style.transform !== tf) svg.style.transform = tf; }
  else { const vs = vb.map(v => v.toFixed(4)).join(' '); if (vs !== MAP.lastVb) { MAP.lastVb = vs; svg.setAttribute('viewBox', vs); MAP.svb = vb.slice(); } if (svg.style.transform) svg.style.transform = ''; }
  { const sm = !anyLine() && MAP.dist === null ? 1 : 0; if (sm !== MAP.simple) { MAP.simple = sm; MAP.need = 1; } }
  mapBase(now);
  const sw = mapSW(), zk = sw.toPrecision(3), zc = !busy && zk !== MAP.zk; if (zc) MAP.zk = zk;
  const k = mapKey(); if (force || zc || k !== MAP.key) { MAP.key = k; if (!MAP.drag || MAP.drag.kind === 'pan') { document.getElementById('mdyn').innerHTML = mapDyn(+MAP.zk || sw); const sw0 = document.getElementById('msidew'), st = sw0.querySelector('.mside'), sc = st ? st.scrollTop : 0; sw0.innerHTML = mapSide(); const n2 = sw0.querySelector('.mside'); if (n2) n2.scrollTop = sc; } }
  const ms = el.querySelector('.mside'), tr = document.getElementById('hud-tr'); if (ms && tr && innerWidth > 860) { const tp = Math.round(tr.getBoundingClientRect().bottom + 10) + 'px'; if (ms.style.top !== tp) ms.style.top = tp; }   /* KPI 摺兩行時唔好遮住 */
  /* 車：時間或者縮放變咗先重畫 */
  const P = G.plan, g = document.getElementById('mtrucks'); const tk = (P ? P.day : -1) + '|' + G.t.toFixed(2) + '|' + MAP.zk + '|' + MAP.key; if (tk === MAP.lastT && !force) return; MAP.lastT = tk;
  if (!P || !g) { if (g) g.innerHTML = ''; return; } const s2 = +MAP.zk || sw, D0 = depotXY(); let park = 0;
  const gd = document.getElementById('mdist'); if (gd) gd.innerHTML = distBadges(s2);
  g.innerHTML = P.trucks.map((tk, i) => { const r = truckPos(tk, i), col = LCOL[i % LCOL.length]; let p = r.p;
    if (p[0] === D0[0] && p[1] === D0[1]) { p = [D0[0] + s2 * (16 + 25 * (park % 5)), D0[1] + s2 * (-8 + 17 * Math.floor(park / 5))]; park++; }   /* 喺倉嘅車排喺倉旁邊，唔好疊埋 */
    return '<g class="mtruck' + (r.unload ? ' un' : '') + (r.sup ? ' sup' : '') + '" transform="translate(' + f3(p[0]) + ' ' + f3(p[1]) + ')"><rect x="' + f3(-s2 * 11) + '" y="' + f3(-s2 * 7) + '" width="' + f3(s2 * 22) + '" height="' + f3(s2 * 14) + '" rx="' + f3(s2 * 3) + '" fill="' + col + '"/><text y="' + f3(s2 * 3.5) + '" style="font-size:' + f3(s2 * 10) + 'px">' + (i + 1) + '</text><title>' + (i + 1) + ' 號車：' + r.st + '</title></g>'; }).join('');
  document.querySelectorAll('#map .mpos').forEach(e => { const i = +e.dataset.pos; if (P.trucks[i]) { const s = truckPos(P.trucks[i], i).st; if (e.textContent !== s) e.textContent = s; } });
}
/* ---------- 操作：拖鏡頭、滾輪縮放、拖站點、撳區 ---------- */
function svgPt(e) { const el = document.getElementById('map'), r = el.getBoundingClientRect(), vb = MAP.vb, k = vb[2] / r.width; return [vb[0] + (e.clientX - r.left) * k, vb[1] + (e.clientY - r.top) * k]; }
function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L, 0, 1); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
function nearestSeg(p, skipOid) {
  const P = G.plan; let best = null, bd = mapSW() * 16;
  P.trucks.forEach((tk, i) => { if (!lineOn(i)) return; truckLegs(tk, skipOid).forEach((l, k) => { for (let j = 2; j < l.length; j += 2) { const d = segDist(p, [l[j - 2], l[j - 1]], [l[j], l[j + 1]]); if (d < bd) { bd = d; best = [i, k]; } } }); });
  return best;
}
/* 放大去一區（只計陸地部分：用嗰區入面嘅路口範圍） */
function mapZoomDist(i) { const O = osmInit(), d = O.dist[i]; if (!d) return; if (!d.fit) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, n = 0; for (let j = 0; j < O.nN; j += 3) { const x = O.nx[j], y = O.ny[j]; if (x < d.bb[0] || x > d.bb[2] || y < d.bb[1] || y > d.bb[3]) continue; if (distAt([x, y]) !== i) continue; n++; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } d.fit = n ? [x0, y0, x1, y1] : d.bb; }
  mapFitBox(d.fit[0] - 0.2, d.fit[1] - 0.2, d.fit[2] + 0.2, d.fit[3] + 0.2); }
document.addEventListener('pointerdown', e => {
  if (!G || !G.mapOn) return; const svg = e.target.closest && e.target.closest('#mapsvg'); if (!svg) return;
  const st = e.target.closest('.mstop'); if (st && e.button === 0) { const oid = +st.dataset.moid, li = +st.dataset.line; if (truckLocked(li)) { toast((li + 1) + ' 號車已經出咗車，改唔到'); return; } MAP.drag = { kind: 'stop', oid: oid, from: li }; e.preventDefault(); return; }
  MAP.drag = { kind: 'pan', x: e.clientX, y: e.clientY, vb: MAP.vb.slice(), moved: 0 }; svg.setPointerCapture && svg.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove', e => {
  if (!MAP.drag) return; if (MAP.drag.kind === 'pan') { const el = document.getElementById('map'), k = MAP.drag.vb[2] / el.clientWidth, dx = (e.clientX - MAP.drag.x) * k, dy = (e.clientY - MAP.drag.y) * k; if (Math.abs(e.clientX - MAP.drag.x) + Math.abs(e.clientY - MAP.drag.y) > 3) MAP.drag.moved = 1; MAP.vb = [MAP.drag.vb[0] - dx, MAP.drag.vb[1] - dy, MAP.drag.vb[2], MAP.drag.vb[3]]; return; }
  const p = svgPt(e), ns = nearestSeg(p, MAP.drag.oid), sw = mapSW(), g = document.getElementById('mghost'); MAP.drag.to = ns;
  if (g) g.innerHTML = '<circle cx="' + f3(p[0]) + '" cy="' + f3(p[1]) + '" r="' + f3(sw * 7) + '" class="mgh" fill="' + (ns ? LCOL[ns[0] % LCOL.length] : '#999') + '"/><text x="' + f3(p[0] + sw * 10) + '" y="' + f3(p[1] - sw * 8) + '" style="font-size:' + f3(sw * 11) + 'px" class="mght">' + (ns ? '放去 ' + (ns[0] + 1) + ' 號車第 ' + (ns[1] + 1) + ' 站' : '放喺路線上面') + '</text>';
});
document.addEventListener('pointerup', e => {
  const d = MAP.drag; if (!d) return; MAP.drag = null; MAP.settle = performance.now(); const g = document.getElementById('mghost'); if (g) g.innerHTML = '';
  if (d.kind === 'stop' && d.to) { moveStopTo(d.oid, d.to[0], d.to[1]); MAP.sel = d.to[0]; }
  else if (d.kind === 'pan' && !d.moved && e.target.closest && e.target.closest('.mdb')) { ACT.mapDist(+e.target.closest('.mdb').dataset.dist); }
  else if (d.kind === 'pan' && !d.moved) { const ln = e.target.closest && e.target.closest('[data-line]');
    if (ln) MAP.sel = +ln.dataset.line; else { const i = distAt(svgPt(e)); if (i >= 0) ACT.mapDist(i); else MAP.sel = -1; } mapBaseDirty(); }   /* v0.18.0：兩個分頁撳區都一樣 */
  mapDirty();
});
document.addEventListener('wheel', e => { if (!G || !G.mapOn || !(e.target.closest && e.target.closest('#mapsvg'))) return; e.preventDefault(); const p = svgPt(e), f = Math.pow(1.0018, clamp(e.deltaY, -120, 120)), vb = MAP.vb, w = clamp(vb[2] * f, 0.6, 90), k = w / vb[2]; MAP.vb = [p[0] - (p[0] - vb[0]) * k, p[1] - (p[1] - vb[1]) * k, w, vb[3] * k]; MAP.settle = performance.now(); }, { passive: false });
Object.assign(ACT, {
  mapOpen: () => { G.mapOn = 1; G.panel = null; mapFit(); mapDirty(); },
  mapClose: () => { G.mapOn = 0; },
  mapSel: v => { MAP.sel = MAP.sel === +v ? -1 : +v; if (MAP.sel >= 0) MAP.show[MAP.sel] = 1; if (MAP.tab === 'dist' && MAP.dist === null) MAP.tab = 'line'; mapDirty(); },
  mapHide: v => ACT.mapShow(v),
  mapShow: v => { const P = G.plan; if (!P) return; if (v === 'all') P.trucks.forEach((t, i) => MAP.show[i] = 1); else if (v === 'none') { MAP.show = {}; MAP.sel = -1; } else { const i = +v; if (lineOn(i)) { delete MAP.show[i]; if (MAP.sel === i) MAP.sel = -1; } else MAP.show[i] = 1; } mapDirty(); },
  mapFitB: () => { mapFit(); mapDirty(); },
  mapTab: v => { MAP.tab = v; if (v !== 'dist') MAP.dist = null; mapDirty(); mapBaseDirty(); },
  mapDist: v => { v = +v; MAP.sel = -1; if (v < 0) { MAP.dist = null; MAP.dline = {}; mapFit(); } else { MAP.dist = v; MAP.dline = distTrucks(v); mapZoomDist(v); } mapDirty(); mapBaseDirty(); },
  mapDLine: v => { if (MAP.dist === null) return; if (v === 'all') MAP.dline = distTrucks(MAP.dist); else if (v === 'none') { MAP.dline = {}; MAP.sel = -1; } else { const t = +v; if (MAP.dline[t] || MAP.sel === t) { delete MAP.dline[t]; if (MAP.sel === t) MAP.sel = -1; } else MAP.dline[t] = 1; } mapDirty(); },
  mapHK: () => { const a = ll2km(113.83, 22.56), b = ll2km(114.43, 22.18); mapFitBox(a[0], a[1], b[0], b[1]); mapDirty(); },
  mapCust: v => { const c = G.custs.find(x => x.id === +v); if (!c) return; const p = custXY(c), w = Math.min(MAP.vb[2], 2.2); mapFitBox(p[0] - w / 4, p[1] - w / 5, p[0] + w / 4, p[1] + w / 5); MAP.flash = c.id; mapDirty(); }
});
const _setSup = ACT.set; ACT.set = (v, b) => { if (b.dataset.k === 'support') { G.support = +v; glog('送完嘅車去支援：' + (+v ? '開' : '關'), 'order'); mapDirty(); return; } _setSup(v, b); };
const _openP = ACT.openP; ACT.openP = (v, b) => { if (v === 'map') { G.mapOn = G.mapOn ? 0 : 1; if (G.mapOn) { G.panel = null; mapFit(); } mapDirty(); return; } G.mapOn = 0; _openP(v, b); };   /* 開其他面板就收地圖 */
DOCK.splice(DOCK.findIndex(d => d[0] === 'sched') + 1, 0, ['map', '地圖']);
(function mapLoop() { try { if (G && G.mapOn) mapRender(); else { const el = document.getElementById('map'); if (el && el.classList.contains('show')) mapRender(); } } catch (err) { if (!MAP.err) { MAP.err = 1; console.warn('map', err); } } MAP.raf = requestAnimationFrame(mapLoop); })();
addEventListener('resize', () => { MAP.need = 1; });
/* 開住地圖時 3D 畫面俾地圖遮晒，唔使每幀畫（以前兩樣一齊畫，拖地圖會卡） */
const _update3D = update3D; update3D = function (dt, run) { const el = document.getElementById('map'); if (G && G.mapOn && el && el.classList.contains('show')) return; return _update3D(dt, run); };
/* 雙擊地圖：放大去嗰區，轉去分區分頁 */
document.addEventListener('dblclick', e => { if (!G || !G.mapOn || !(e.target.closest && e.target.closest('#mapsvg')) || e.target.closest('.mstop')) return; const i = distAt(svgPt(e)); if (i < 0) return; MAP.dist = i; MAP.dline = distTrucks(i); mapZoomDist(i); mapDirty(); mapBaseDirty(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && G && G.mapOn && !G.modal && !document.getElementById('modal').classList.contains('show')) { G.mapOn = 0; e.stopImmediatePropagation(); } }, true);

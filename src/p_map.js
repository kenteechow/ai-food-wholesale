/* p_map：2D 送貨路線圖（參考《城市天際線 2》公交路線規劃）。用戶 12-02：
   「把地圖做進游戲，仿造《城市天際綫2》公交綫路規劃，讓玩家實時看到車輛的送貨，不用做3d ,2d 平面就好」
   - 每架車一條路線（顏色、號碼牌），站點係客嘅位置；車喺地圖上按排程時間實時行。
   - 右邊路線列表：每條線幾多站、幾點出幾點返、會遲幾多站；揀一條線睇站，拖站重新排或者拖去第二條線。
   - 地圖上可以直接拖站點去另一條線（放喺邊段就插喺邊個位）。車出咗之後就鎖住。
   - 行車時間改按距離計（以前每站固定 8 分鐘），所以路線點排會影響準唔準時。 */

/* ---------- 地理：用真實經緯度換算成公里（示意圖，唔係導航地圖） ---------- */
const HKGEO = { '葵涌': [114.130, 22.363], '葵芳': [114.131, 22.357], '荃灣': [114.113, 22.371], '青衣': [114.106, 22.355], '長沙灣': [114.155, 22.336], '深水埗': [114.162, 22.330], '荔枝角': [114.148, 22.338], '旺角': [114.169, 22.319], '油麻地': [114.171, 22.313], '美孚': [114.139, 22.338], '觀塘': [114.226, 22.312], '尖沙咀': [114.172, 22.298], '九龍灣': [114.214, 22.323], '黃大仙': [114.193, 22.342], '沙田': [114.188, 22.383] };
const DEPOT = { solo: '葵涌', family: '長沙灣', mid: '葵涌', allai: '葵涌' };
function ll2km(lon, lat) { return [(lon - 114.05) * 102.7, (22.42 - lat) * 110.6]; }
/* 海岸線（大約，示意） */
const LAND = [
  [[114.04, 22.43], [114.06, 22.395], [114.09, 22.375], [114.105, 22.372], [114.118, 22.362], [114.125, 22.352], [114.128, 22.343], [114.137, 22.335], [114.145, 22.329], [114.152, 22.322], [114.158, 22.312], [114.162, 22.302], [114.166, 22.294], [114.175, 22.293], [114.183, 22.296], [114.188, 22.302], [114.193, 22.309], [114.199, 22.316], [114.205, 22.319], [114.212, 22.312], [114.218, 22.306], [114.226, 22.304], [114.236, 22.303], [114.246, 22.307], [114.26, 22.302], [114.275, 22.31], [114.285, 22.33], [114.29, 22.37], [114.27, 22.395], [114.235, 22.405], [114.215, 22.395], [114.2, 22.405], [114.2, 22.43]],
  [[114.083, 22.362], [114.09, 22.35], [114.1, 22.342], [114.112, 22.344], [114.118, 22.352], [114.115, 22.362], [114.108, 22.372], [114.095, 22.373]],
  [[114.11, 22.29], [114.13, 22.287], [114.15, 22.287], [114.17, 22.283], [114.19, 22.283], [114.205, 22.289], [114.22, 22.287], [114.235, 22.278], [114.25, 22.27], [114.26, 22.24], [114.11, 22.24]]
];
const KM = {}; Object.keys(HKGEO).forEach(d => KM[d] = ll2km(HKGEO[d][0], HKGEO[d][1]));
function custXY(c) { const b = KM[c.dist] || [12, 8], a = c.id * 2.39996, r = 0.22 + ((c.id * 0.6180339) % 1) * 0.5; return [b[0] + Math.cos(a) * r, b[1] + Math.sin(a) * r * 0.8]; }
function depotXY() { return KM[DEPOT[G.sc]] || [8, 6]; }
function dkm(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]) * 1.35; }   /* 直線距離 × 1.35 當路程（估） */

/* ---------- 按距離計到達時間（取代每站固定 8 分鐘） ---------- */
function travelMin(a, b) { return (3 + dkm(a, b) * 2.3) * lv(G.s, 'drv', DEPT.drv.keep); }   /* 市區貨車大約每公里 2.3 分鐘，加泊車 3 分鐘（估）；送貨 AI 排路線會快啲 */
planEta = function () {
  if (!G.plan) return; const helpers = G.s.staff.filter(p => p.role === 'helper').length, d0 = depotXY();
  G.plan.trucks.forEach((tk, i) => {
    const un = 8 * (1 - (i < helpers ? 0.3 : 0)); let t = tk.dep + 6, p = d0;
    tk.stops.forEach(id => { const o = oById(id); if (!o) return; const c = G.custs.find(x => x.id === o.cid); const q = c ? custXY(c) : p;
      t += travelMin(p, q); o.arr = Math.round(t); o.eta = o.arr; t += un + (o.late ? 20 : 0); o.leave = Math.round(t); p = q;
      o.truck = i; o.lateW = o.eta > winOf(o) + 15; if (G.planAuto) o.lw0 = o.lateW; });
    tk.km = 0; let pp = d0; tk.stops.forEach(id => { const o = oById(id), c = o && G.custs.find(x => x.id === o.cid); if (c) { const q = custXY(c); tk.km += dkm(pp, q); pp = q; } }); tk.km += dkm(pp, d0);
    tk.ret = Math.round(t + travelMin(p, d0)); tk.over = tk.stops.some(id => { const o = oById(id); return o && o.lateW; });
  });
  G.planAuto = 0;
};
/* 自動排程：同一個收貨時間入面，由最近嗰間行起（以前只係按時間排） */
const _buildPlan = buildPlan; buildPlan = function (day) {
  const p = _buildPlan(day); const d0 = depotXY();
  p.trucks.forEach(tk => { const L = tk.stops.map(oById).filter(Boolean), out = []; let cur = d0;
    while (L.length) { const w0 = Math.min(...L.map(winOf)); const cand = L.filter(o => winOf(o) <= w0 + 30); let best = cand[0], bd = 1e9; cand.forEach(o => { const c = G.custs.find(x => x.id === o.cid), d = c ? dkm(cur, custXY(c)) : 0; if (d < bd) { bd = d; best = o; } });
      out.push(best.id); L.splice(L.indexOf(best), 1); const c = G.custs.find(x => x.id === best.cid); if (c) cur = custXY(c); }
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

/* ---------- 地圖畫面 ---------- */
const LCOL = ['#e8483f', '#2f8fe8', '#21a776', '#f2a516', '#a65be0', '#e0559b', '#14a6b8', '#8a6d3b', '#6e7f0f', '#d4561b', '#3a55c9', '#7a7a7a'];
const MAP = { vb: null, sel: -1, hide: {}, drag: null, key: '', raf: 0 };
function mapDirty() { MAP.key = ''; }
/* 每個 SVG 單位等於幾多公里：令線、點、字喺畫面上係固定像素大細 */
function mapSW() { const s = document.getElementById('mapsvg'), r = s ? s.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight }, vb = MAP.vb; return Math.max(vb[2] / Math.max(300, r.width), vb[3] / Math.max(200, r.height)); }
function mapFit() { const D = depotXY(), pts = [D].concat(liveCusts().map(custXY)); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 0.8, y1 = Math.max(...ys) + 0.8, cw = Math.max(5, x1 - x0), ch = Math.max(4, y1 - y0);
  /* 只用冇被面板遮住嗰塊畫面嚟擺路線（闊畫面：右邊列表左面；窄畫面：左上卡下面、列表上面） */
  const W = innerWidth, H = innerHeight, tl = document.getElementById('hud-tl'), tlb = tl ? tl.getBoundingClientRect().bottom : 120, wide = W > 860;
  const f = wide ? [Math.min(320, W * 0.25), 110, W - 340 - Math.min(320, W * 0.25), H - 190] : [10, tlb + 8, W - 20, Math.max(120, H * 0.48 - tlb)];
  const k = Math.min(f[2] / cw, f[3] / ch), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; MAP.vb = [cx - (f[0] + f[2] / 2) / k, cy - (f[1] + f[3] / 2) / k, W / k, H / k]; }
/* 地鐵圖式路線：先斜行再直行（45 度） */
function octi(a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.min(Math.abs(dx), Math.abs(dy)); const mid = [a[0] + Math.sign(dx) * m, a[1] + Math.sign(dy) * m]; return [a, mid, b]; }
function routePts(tk) { const d0 = depotXY(); const L = [d0]; tk.stops.forEach(id => { const o = oById(id), c = o && G.custs.find(x => x.id === o.cid); if (c) L.push(custXY(c)); }); L.push(d0); return L; }
function routePath(tk, off) { const L = routePts(tk); let d = ''; for (let i = 0; i < L.length - 1; i++) { const s = octi(L[i], L[i + 1]); s.forEach((p, j) => { if (i && !j) return; d += (d ? 'L' : 'M') + (p[0] + off).toFixed(3) + ' ' + (p[1] + off).toFixed(3); }); } return d; }
/* 車而家喺邊：按排程時間 */
function truckPos(tk, i) {
  const d0 = depotXY(); if (!planLive()) return { p: d0, st: G.plan.day === G.day ? '聽朝 ' + hm(tk.dep) + ' 出車' : '喺倉' };
  const t = G.t; if (t < tk.dep) return { p: d0, st: hm(tk.dep) + ' 出車' }; if (t >= tk.ret) return { p: d0, st: hm(tk.ret) + ' 返咗倉' };
  let prev = d0, pt = tk.dep + 6;
  for (const id of tk.stops) { const o = oById(id), c = o && G.custs.find(x => x.id === o.cid); if (!c) continue; const q = custXY(c);
    if (t < o.arr) { const f = clamp((t - pt) / Math.max(1, o.arr - pt), 0, 1); return { p: alongOcti(prev, q, f), st: '去緊 ' + c.name + '（預計 ' + hm(o.arr) + '）', heading: q }; }
    if (t < o.leave) return { p: q, st: '落緊貨：' + c.name, unload: 1 };
    prev = q; pt = o.leave; }
  const f = clamp((t - pt) / Math.max(1, tk.ret - pt), 0, 1); return { p: alongOcti(prev, d0, f), st: '返緊倉（' + hm(tk.ret) + '）' };
}
function alongOcti(a, b, f) { const s = octi(a, b), l1 = Math.hypot(s[1][0] - a[0], s[1][1] - a[1]), l2 = Math.hypot(b[0] - s[1][0], b[1] - s[1][1]), L = l1 + l2 || 1, d = f * L; if (d <= l1) { const k = l1 ? d / l1 : 0; return [a[0] + (s[1][0] - a[0]) * k, a[1] + (s[1][1] - a[1]) * k]; } const k = l2 ? (d - l1) / l2 : 0; return [s[1][0] + (b[0] - s[1][0]) * k, s[1][1] + (b[1] - s[1][1]) * k]; }
function mapKey() { if (!G.plan) return 'none'; return G.plan.day + '|' + G.plan.trucks.map(t => t.stops.join(',') + ':' + t.ret).join('/') + '|' + MAP.sel + '|' + JSON.stringify(MAP.hide) + '|' + (MAP.vb || []).map(v => v.toFixed(2)).join(',') + '|' + planLive() + '|' + G.plan.trucks.map((t, i) => truckLocked(i)).join('') + '|' + G.orders.filter(o => o.day === G.plan.day).map(o => o.st[0]).join('');}
function mapSVG() {
  if (!MAP.vb) mapFit(); const vb = MAP.vb, P = G.plan, sw = mapSW(), D = depotXY();
  let h = '<svg id="mapsvg" viewBox="' + vb.join(' ') + '" preserveAspectRatio="xMidYMid meet"><rect x="-50" y="-50" width="200" height="200" class="mwater"/>';
  LAND.forEach(poly => { h += '<polygon class="mland" points="' + poly.map(p => ll2km(p[0], p[1]).map(v => v.toFixed(2)).join(',')).join(' ') + '"/>'; });
  Object.keys(KM).forEach(d => { const p = KM[d]; h += '<text class="mdist" x="' + p[0].toFixed(2) + '" y="' + (p[1] - 0.75).toFixed(2) + '" style=\"font-size:' + (sw * 11).toFixed(3) + 'px\">' + d + '</text>'; });
  /* 冇排到車嘅客（灰點） */
  const onRoute = new Set(); if (P) P.trucks.forEach(t => t.stops.forEach(id => { const o = oById(id); if (o) onRoute.add(o.cid); }));
  liveCusts().forEach(c => { if (onRoute.has(c.id)) return; const p = custXY(c); h += '<circle class="mcust" cx="' + p[0].toFixed(3) + '" cy="' + p[1].toFixed(3) + '" r="' + (sw * 2.6).toFixed(3) + '"><title>' + esc(c.name) + '（今轉冇單）</title></circle>'; });
  if (P) P.trucks.forEach((tk, i) => { if (MAP.hide[i]) return; const col = LCOL[i % LCOL.length], dim = MAP.sel >= 0 && MAP.sel !== i, off = (i - (P.trucks.length - 1) / 2) * sw * 2.2;
    h += '<path class="mline' + (dim ? ' dim' : '') + '" data-line="' + i + '" d="' + routePath(tk, off) + '" stroke="' + col + '" stroke-width="' + (sw * (MAP.sel === i ? 6 : 4.2)).toFixed(3) + '"/>'; });
  if (P) P.trucks.forEach((tk, i) => { if (MAP.hide[i]) return; const col = LCOL[i % LCOL.length], dim = MAP.sel >= 0 && MAP.sel !== i;
    tk.stops.forEach((id, k) => { const o = oById(id), c = o && G.custs.find(x => x.id === o.cid); if (!c) return; const p = custXY(c), done = /done|late|undel/.test(o.st);
      h += '<g class="mstop' + (dim ? ' dim' : '') + (o.lateW ? ' late' : '') + (done ? ' done' : '') + '" data-moid="' + id + '" data-line="' + i + '"><circle cx="' + p[0].toFixed(3) + '" cy="' + p[1].toFixed(3) + '" r="' + (sw * 6.2).toFixed(3) + '" fill="#fff" stroke="' + (o.lateW ? 'var(--crit)' : col) + '" stroke-width="' + (sw * 2.4).toFixed(3) + '"/><text x="' + p[0].toFixed(3) + '" y="' + (p[1] + sw * 3.3).toFixed(3) + '" style=\"font-size:' + (sw * 8.5).toFixed(3) + 'px\" fill="#222">' + (k + 1) + '</text>' +
        (MAP.sel === i ? '<text class="meta" x="' + (p[0] + sw * 9).toFixed(3) + '" y="' + (p[1] + sw * 3.5).toFixed(3) + '" style=\"font-size:' + (sw * 9.5).toFixed(3) + 'px\">' + hm(o.eta) + ' ' + esc(c.name) + '</text>' : '') + '<title>' + (i + 1) + ' 號車第 ' + (k + 1) + ' 站：' + esc(c.name) + '\n預計 ' + hm(o.eta) + '，要 ' + c.win + (o.lateW ? '（會遲）' : '') + '\n狀態：' + STN[o.st] + '</title></g>'; }); });
  h += '<g class="mdepot"><rect x="' + (D[0] - sw * 9).toFixed(3) + '" y="' + (D[1] - sw * 9).toFixed(3) + '" width="' + (sw * 18).toFixed(3) + '" height="' + (sw * 18).toFixed(3) + '" rx="' + (sw * 3).toFixed(3) + '"/><text x="' + D[0].toFixed(3) + '" y="' + (D[1] + sw * 4).toFixed(3) + '" style=\"font-size:' + (sw * 11).toFixed(3) + 'px\">倉</text></g>';
  h += '<g id="mtrucks"></g><g id="mghost"></g></svg>';
  return h;
}
function mapSide() {
  const P = G.plan; if (!P) return '<div class="mside glass"><h3>送貨路線</h3><p class="empty">23:00 截單之後先有送貨排程。</p></div>';
  const lab = P.day === G.day ? '聽朝送（' + dateStr(G.day + 1).slice(5) + '）' : planLive() ? '今朝送緊' : '今朝已經送完';
  let h = '<div class="mside glass"><div class="msh"><h3>送貨路線</h3><button class="mini" data-act="mapClose">返 3D</button></div><p class="hint">' + lab + ' · 自動排程 ' + seg2('autoPlan', P.auto, [[1, '開'], [0, '關']]) + '</p><p class="hint">撳一條線睇站；拖站點（地圖或者列表）去另一條線，放喺邊段就插喺邊個位。車出咗就改唔到。</p><div class="mlines">';
  P.trucks.forEach((tk, i) => { const col = LCOL[i % LCOL.length], late = tk.stops.filter(id => { const o = oById(id); return o && o.lateW; }).length, pos = truckPos(tk, i);
    h += '<div class="mlr' + (MAP.sel === i ? ' sel' : '') + (truckLocked(i) ? ' locked' : '') + '" data-drop="' + i + '"><button class="mlb" data-act="mapSel" data-v="' + i + '" style="--lc:' + col + '"><b>' + (i + 1) + '</b></button><div class="mli"><b>' + (i + 1) + ' 號車 · ' + (G.s.veh[i] === 'van' ? 'van' : '凍車') + '</b><small>' + tk.stops.length + ' 站 · ' + (tk.km || 0).toFixed(1) + ' 公里 · ' + hm(tk.dep) + '–' + hm(tk.ret) + (late ? ' · <span class="bad">' + late + ' 站會遲</span>' : '') + '</small><small class="mpos" data-pos="' + i + '">' + pos.st + '</small></div><button class="mini ghost" data-act="mapHide" data-v="' + i + '">' + (MAP.hide[i] ? '顯示' : '收埋') + '</button></div>';
    if (MAP.sel === i) h += '<ol class="mstops">' + tk.stops.map((id, k) => { const o = oById(id), c = o && G.custs.find(x => x.id === o.cid); if (!c) return ''; return '<li draggable="' + (!truckLocked(i)) + '" data-oid="' + id + '" class="' + (o.lateW ? 'late' : '') + '"><b>' + hm(o.eta) + '</b> ' + esc(c.name) + '<small>' + c.dist + ' · 要 ' + c.win + ' · ' + STN[o.st] + '</small></li>'; }).join('') + '<li class="add" data-drop="' + i + '">＋ 拖站過嚟（放喺最尾）</li></ol>'; });
  return h + '</div><button class="mini" data-act="replan">重新自動排</button> <button class="mini" data-act="mapFitB">睇晒全部</button></div>';
}
function mapRender(force) {
  const el = document.getElementById('map'); if (!el) return; const on = G && G.mapOn && MODE === 'game' && !G.title && !G.visit && !G.hands;
  el.classList.toggle('show', !!on); document.body.classList.toggle('mapon', !!on); if (!on) return;
  const k = mapKey(); if (force || k !== MAP.key) { MAP.key = k; if (!MAP.drag) { el.innerHTML = '<div class="mwrap">' + mapSVG() + '</div>' + mapSide(); } }
  const ms = el.querySelector('.mside'), tr = document.getElementById('hud-tr'); if (ms && tr && innerWidth > 860) { const tp = Math.round(tr.getBoundingClientRect().bottom + 10) + 'px'; if (ms.style.top !== tp) ms.style.top = tp; }   /* KPI 摺兩行時唔好遮住 */
  const P = G.plan, g = document.getElementById('mtrucks'); if (!P || !g) return; const sw = mapSW();
  g.innerHTML = P.trucks.map((tk, i) => { if (MAP.hide[i]) return ''; const r = truckPos(tk, i), p = r.p, col = LCOL[i % LCOL.length];
    return '<g class="mtruck' + (r.unload ? ' un' : '') + '" transform="translate(' + p[0].toFixed(3) + ' ' + p[1].toFixed(3) + ')"><rect x="' + (-sw * 11).toFixed(3) + '" y="' + (-sw * 7).toFixed(3) + '" width="' + (sw * 22).toFixed(3) + '" height="' + (sw * 14).toFixed(3) + '" rx="' + (sw * 3).toFixed(3) + '" fill="' + col + '"/><text y="' + (sw * 3.5).toFixed(3) + '" style=\"font-size:' + (sw * 10).toFixed(3) + 'px\">' + (i + 1) + '</text><title>' + (i + 1) + ' 號車：' + r.st + '</title></g>'; }).join('');
  document.querySelectorAll('#map .mpos').forEach(e => { const i = +e.dataset.pos; if (P.trucks[i]) e.textContent = truckPos(P.trucks[i], i).st; });
}
/* 地圖：拖鏡頭、滾輪縮放、拖站點 */
function svgPt(e) { const s = document.getElementById('mapsvg'); if (!s) return [0, 0]; const r = s.getBoundingClientRect(), vb = MAP.vb, k = Math.max(vb[2] / r.width, vb[3] / r.height), ox = (r.width - vb[2] / k) / 2, oy = (r.height - vb[3] / k) / 2; return [vb[0] + (e.clientX - r.left - ox) * k, vb[1] + (e.clientY - r.top - oy) * k]; }
function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L, 0, 1); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
/* 搵最近嘅路線段：回傳 [第幾架車, 插喺第幾個位] */
function nearestSeg(p, skipOid) {
  const P = G.plan; let best = null, bd = mapSW() * 16;
  P.trucks.forEach((tk, i) => { if (MAP.hide[i]) return; const ids = tk.stops.filter(id => id !== skipOid), d0 = depotXY(), L = [d0].concat(ids.map(id => { const o = oById(id), c = o && G.custs.find(x => x.id === o.cid); return c ? custXY(c) : d0; })).concat([d0]);
    for (let k = 0; k < L.length - 1; k++) { const s = octi(L[k], L[k + 1]); const d = Math.min(segDist(p, s[0], s[1]), segDist(p, s[1], s[2])); if (d < bd) { bd = d; best = [i, k]; } } });
  return best;
}
document.addEventListener('pointerdown', e => {
  if (!G || !G.mapOn) return; const svg = e.target.closest && e.target.closest('#mapsvg'); if (!svg) return;
  const st = e.target.closest('.mstop'); if (st && e.button === 0) { const oid = +st.dataset.moid, li = +st.dataset.line; if (truckLocked(li)) { toast((li + 1) + ' 號車已經出咗車，改唔到'); return; } MAP.drag = { kind: 'stop', oid: oid, from: li }; e.preventDefault(); return; }
  MAP.drag = { kind: 'pan', x: e.clientX, y: e.clientY, vb: MAP.vb.slice(), moved: 0 }; svg.setPointerCapture && svg.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove', e => {
  if (!MAP.drag) return; const svg = document.getElementById('mapsvg'); if (!svg) return;
  if (MAP.drag.kind === 'pan') { const r = svg.getBoundingClientRect(), k = Math.max(MAP.drag.vb[2] / r.width, MAP.drag.vb[3] / r.height), dx = (e.clientX - MAP.drag.x) * k, dy = (e.clientY - MAP.drag.y) * k; if (Math.abs(e.clientX - MAP.drag.x) + Math.abs(e.clientY - MAP.drag.y) > 3) MAP.drag.moved = 1; MAP.vb = [MAP.drag.vb[0] - dx, MAP.drag.vb[1] - dy, MAP.drag.vb[2], MAP.drag.vb[3]]; svg.setAttribute('viewBox', MAP.vb.join(' ')); return; }
  const p = svgPt(e), ns = nearestSeg(p, MAP.drag.oid), sw = mapSW(), g = document.getElementById('mghost'); MAP.drag.to = ns;
  if (g) g.innerHTML = '<circle cx="' + p[0].toFixed(3) + '" cy="' + p[1].toFixed(3) + '" r="' + (sw * 7).toFixed(3) + '" class="mgh" fill="' + (ns ? LCOL[ns[0] % LCOL.length] : '#999') + '"/>' + (ns ? '<text x="' + (p[0] + sw * 10).toFixed(3) + '" y="' + (p[1] - sw * 8).toFixed(3) + '" style=\"font-size:' + (sw * 10).toFixed(3) + 'px\" class="mght">放去 ' + (ns[0] + 1) + ' 號車第 ' + (ns[1] + 1) + ' 站</text>' : '<text x="' + (p[0] + sw * 10).toFixed(3) + '" y="' + (p[1] - sw * 8).toFixed(3) + '" style=\"font-size:' + (sw * 10).toFixed(3) + 'px\" class="mght">放喺路線上面</text>');
});
document.addEventListener('pointerup', e => {
  const d = MAP.drag; if (!d) return; MAP.drag = null;
  if (d.kind === 'stop' && d.to) { moveStopTo(d.oid, d.to[0], d.to[1]); MAP.sel = d.to[0]; }
  else if (d.kind === 'pan' && !d.moved) { const ln = e.target.closest && e.target.closest('[data-line]'); MAP.sel = ln ? +ln.dataset.line : -1; }
  mapDirty(); mapRender(1);
});
document.addEventListener('wheel', e => { if (!G || !G.mapOn || !(e.target.closest && e.target.closest('#mapsvg'))) return; e.preventDefault(); const p = svgPt(e), f = e.deltaY > 0 ? 1.15 : 1 / 1.15, vb = MAP.vb, w = clamp(vb[2] * f, 4, 40), k = w / vb[2]; MAP.vb = [p[0] - (p[0] - vb[0]) * k, p[1] - (p[1] - vb[1]) * k, w, vb[3] * k]; mapDirty(); mapRender(1); }, { passive: false });
Object.assign(ACT, {
  mapOpen: () => { G.mapOn = 1; G.panel = null; mapDirty(); },
  mapClose: () => { G.mapOn = 0; },
  mapSel: v => { MAP.sel = MAP.sel === +v ? -1 : +v; mapDirty(); },
  mapHide: v => { MAP.hide[+v] = !MAP.hide[+v]; mapDirty(); },
  mapFitB: () => { mapFit(); mapDirty(); }
});
const _openP = ACT.openP; ACT.openP = (v, b) => { if (v === 'map') { G.mapOn = G.mapOn ? 0 : 1; if (G.mapOn) { G.panel = null; mapFit(); } mapDirty(); return; } G.mapOn = 0; _openP(v, b); };   /* 開其他面板就收地圖 */
DOCK.splice(DOCK.findIndex(d => d[0] === 'sched') + 1, 0, ['map', '地圖']);
/* 每幀更新車位置；切畫面時收地圖 */
(function mapLoop() { try { if (G && G.mapOn) mapRender(); else { const el = document.getElementById('map'); if (el && el.classList.contains('show')) mapRender(); } } catch (err) { if (!MAP.err) { MAP.err = 1; console.warn('map', err); } } MAP.raf = requestAnimationFrame(mapLoop); })();
document.addEventListener('keydown', e => { if (e.key === 'Escape' && G && G.mapOn && !G.modal && !document.getElementById('modal').classList.contains('show')) { G.mapOn = 0; e.stopImmediatePropagation(); } }, true);

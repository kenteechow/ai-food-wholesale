/* p_v12：排程車卡收埋同篩選；提早裝車（夜更執貨順序跟裝車、凌晨返工交通）
   用戶 12-03：「要求把這些車的目的地縮一下，當玩家點開才會出現，不然下滑很久，而且增加篩選選項。并且要求可以提前上貨，夥計凌晨上班的話可以報銷交通費/老闆開車接」 */

/* ---------- 執貨同裝車連埋：一架車嘅貨執晒先裝得 ---------- */
function pickDone(o) { const src = o && o.part ? G.orders.find(x => x.id === o.of) : o; if (!src || src.pickAt === undefined) return 0; return src.pickAt >= 1440 ? src.pickAt - 1440 : 0; }
function pickReady(tk) { let m = 0; tk.stops.forEach(id => { m = Math.max(m, pickDone(oById(id))); }); return m ? Math.round(m + 5) : 0; }
function pickReadyIds(ids) { let m = 0; ids.forEach(id => { m = Math.max(m, pickDone(oById(id))); }); return m ? Math.round(m + 5) : 0; }
/* 夜更按裝車次序執貨：先裝嗰架車嘅貨先執（以前按落單次序） */
pickSched = function (day) {
  const P = G.plan && G.plan.day === day ? G.plan : null, rank = {};
  if (P) P.trucks.map((tk, i) => [i, tk.dep]).sort((a, b) => a[1] - b[1]).forEach((x, r) => P.trucks[x[0]].stops.forEach(id => { const o = oById(id), pid = o && o.part ? o.of : id; if (rank[pid] === undefined || rank[pid] > r) rank[pid] = r; }));
  const os = G.orders.filter(o => o.day === day && o.st === 'ok').sort((a, b) => (rank[a.id] === undefined ? 99 : rank[a.id]) - (rank[b.id] === undefined ? 99 : rank[b.id])), pk = G.s.staff.filter(p => p.role === 'picker' && !isRest(p, (day + 1) % 7))   /* v0.13.3：夜更 22:00 返工係做聽日嘅貨，睇聽日放唔放假（以前用今日：星期日晚全部人當放假，得一個人執晒星期一啲貨，車要到下晝先出） */, n = Math.max(1, pk.length + (G.sc === 'solo' ? 1 : 0)), k = keepOf(G.s, 'wh');
  const lanes = new Array(n).fill(PICK0); os.forEach(o => { const j = lanes.indexOf(Math.min.apply(null, lanes)); lanes[j] += (2.5 + o.lines * 0.9) * k; o.pickAt = lanes[j]; o.picker = pk[j] ? pk[j].name : '你'; });
  if (P) { loadSched(P); planEta(); }   /* 執貨時間知道咗，再按「執晒先裝」排一次裝車 */
};

/* ---------- 凌晨返工交通 ---------- */
function isEarly() { return loadStart() < EARLY_T; }
function rideTxt() { const r = G.s.ride || 'self'; return r === 'taxi' ? '報銷的士' : r === 'boss' ? '老闆揸車接' : '員工自己搞'; }
const _loadSched12 = loadSched; loadSched = function (p) { _loadSched12(p);
  /* 自己搞交通：凌晨冇車，間中有司機遲到，嗰架車遲開工（估 12%、遲 25 分鐘） */
  if (isEarly() && (G.s.ride || 'self') === 'self' && p && p.loads) { let moved = 0; p.trucks.forEach((tk, i) => { if (!tk.load || tk.hire) return; if (grng(p.day * 41 + i * 7)() < 0.12) { tk.dep += 25; tk.load.t1 += 25; tk.load.late = 25; moved++; } }); p.rideLate = moved; } };
const _weekHooks12 = weekHooks; weekHooks = function (when) { if (G && when === 'pre' && G.s && isEarly()) { const r = G.s.ride || 'self', n = G.s.staff.filter(p => p.role === 'driver' || p.role === 'helper').length;
    if (r === 'self') moraleAdd(-4, '凌晨 ' + hm(loadStart()) + ' 返工要自己搞交通'); else if (r === 'boss' && n > 12) moraleAdd(-1, '老闆一架車接唔晒凌晨班'); else if (r === 'boss') moraleAdd(1, '老闆揸車接返工'); } _weekHooks12(when); };

/* ---------- 上落貨位頁：裝車開始時間同交通 ---------- */
const LOADT_OPT = [[165, '02:45'], [210, '03:30'], [255, '04:15（預設）'], [300, '05:00']];
function earlyHTML() { const s = G.s, lt = loadStart(), n = s.staff.filter(p => p.role === 'driver' || p.role === 'helper').length, dd = s.days7 ? 7 : 6, P = G.plan, own = SCEN[G.sc].owner;
  const pickEnd = P ? Math.max.apply(null, G.orders.filter(o => o.day === P.day && o.pickAt !== undefined).map(o => o.pickAt >= 1440 ? o.pickAt - 1440 : 0).concat([0])) : 0, waits = P && P.trucks ? P.trucks.filter(t => t.load && pickReady(t) > lt).length : 0;
  return '<div class="stcard"><b>幾點開始裝車</b><div class="prow">' + LOADT_OPT.map(x => '<button class="mini" data-act="loadT" data-v="' + x[0] + '" aria-pressed="' + (lt === x[0]) + '">' + x[1] + '</button>').join('') + '</div>' +
    '<p class="hint">早啲裝、早啲出車，趕得切酒店（06:30）同酒樓（07:00）嘅早收貨；餐廳多數畀咗供應商鎖匙或者有後巷收貨位。司機同跟車跟住提早返工（一樣做 8.25 個鐘）。但一架車要等佢啲貨執晒先裝得：夜更 23:00 開始，按裝車次序執貨' + (pickEnd ? '，' + (P.day === G.day ? '今晚' : '琴晚') + '執到 ' + hm(pickEnd) + ' 先執完' + (waits ? '，<b>' + waits + ' 架車要等執貨</b>（要多請倉務或者用倉務 AI）' : '') : '') + '。</p>' +
    (isEarly() ? '<div class="prow"><span>凌晨返工交通（' + n + ' 個司機跟車）</span>' + seg2('ride', s.ride || 'self', [['self', '員工自己搞'], ['taxi', '報銷的士'], ['boss', '老闆揸車接']]) + '</div><p class="hint">' +
      ({ self: '04:00 前冇港鐵、巴士：員工自己坐通宵小巴或者的士，自己畀錢；士氣每週 −4，間中有人遲到，嗰架車遲 25 分鐘先裝（估）。', taxi: '報銷的士每人每程約 ' + fmt$(TAXI_NIGHT) + '（估）：每週約 ' + fmt$(n * dd * TAXI_NIGHT) + '。冇人遲到，士氣唔跌。', boss: (own.drive ? '' : '（你嘅開局老闆唔揸車，當你請代駕，估）') + '老闆揸車兜人，每日用 ' + BOSS_RIDE_H + ' 個鐘（老闆少咗時間做其他嘢）；一架車坐得幾個人，人多過 12 個會有人接唔到（士氣 −1）；人少士氣 +1。' })[s.ride || 'self'] + '</p>' : '<p class="hint">04:00 之後返工，員工有通宵小巴或者自己揸車，唔使另外安排。</p>') + '</div>'; }
const _loadHTML12 = loadHTML; loadHTML = function () { return earlyHTML() + _loadHTML12(); };

/* ---------- 排程車卡：預設收埋站表，撳先打開；篩選 ---------- */
function schF() { return G.schF = G.schF || { cls: 'all', st: 'all', dist: 'all' }; }
function truckMatch(tk, i, f) { const os = tk.stops.map(oById).filter(Boolean), cs = os.map(custOf).filter(Boolean);
  if (f.cls !== 'all' && (tk.hire ? 'hire' : tk.cls) !== f.cls) return false;
  if (f.dist !== 'all' && !cs.some(c => c.dist === f.dist)) return false;
  if (f.st === 'late' && !os.some(o => o.lateW)) return false; if (f.st === 'over' && loadOK(tk, truckLoad(tk))) return false;
  if (f.st === 'cash' && !cs.some(c => !c.term)) return false; if (f.st === 'out' && !(planLive() && G.t >= tk.dep && G.t < tk.ret)) return false; if (f.st === 'split' && !tk.stops.some(id => id < 0)) return false;
  return true; }
const _schedBody12 = PBODY.sched; PBODY.sched = sub => { let h = _schedBody12(sub); const P = G.plan; if (sub === 'pick' || !P || !P.trucks.length) return h;
  const f = schF(), open = G.schOpen = G.schOpen || {}, cls = [...new Set(P.trucks.map(t => t.hire ? 'hire' : t.cls))], dists = [...new Set(P.trucks.flatMap(t => t.stops.map(oById).filter(Boolean).map(custOf).filter(Boolean).map(c => c.dist)))];
  const chip = (k, v, lab) => '<button class="mini" data-act="schF" data-k="' + k + '" data-v="' + v + '" aria-pressed="' + (f[k] === v) + '">' + lab + '</button>';
  const shown = P.trucks.filter((t, i) => truckMatch(t, i, f)).length;
  const bar = '<div class="schbar"><div class="prow"><span>車種</span>' + chip('cls', 'all', '全部') + cls.map(c => chip('cls', c, c === 'hire' ? '日租' : CNAME[c] || c)).join('') + '</div>' +
    '<div class="prow"><span>只睇</span>' + chip('st', 'all', '全部') + chip('st', 'late', '有遲到') + chip('st', 'over', '超載') + chip('st', 'split', '有分單') + chip('st', 'cash', '有現金客') + (planLive() ? chip('st', 'out', '出緊車') : '') + '</div>' +
    '<div class="prow"><span>地區</span>' + chip('dist', 'all', '全部') + dists.map(d => chip('dist', d, d)).join('') + '</div>' +
    '<div class="prow"><span class="hint">顯示 ' + shown + '／' + P.trucks.length + ' 架車。撳「睇站」先打開站表。</span><button class="mini ghost" data-act="schOpenAll" data-v="1">全部打開</button><button class="mini ghost" data-act="schOpenAll" data-v="0">全部收埋</button></div></div>';
  h = h.replace('<div class="trucks">', bar + '<div class="trucks">');
  h = h.replace(/<div class="truck([^"]*)" data-drop="(\d+)"([^>]*)><div class="th">([\s\S]*?)<\/div>/g, (m, cl, i, at, th) => { const tk = P.trucks[+i]; if (!tk) return m; const vis = truckMatch(tk, +i, f), op = !!open[i], os = tk.stops.map(oById).filter(Boolean), late = os.filter(o => o.lateW).length;
    const sum = os.length ? '<div class="tsum">' + hm(os[0].eta || 0) + ' 第一站 ' + esc((custOf(os[0]) || {}).name || '') + ' → ' + hm(os[os.length - 1].eta || 0) + ' 尾站' + (late ? ' · <span class="bad">' + late + ' 站會遲</span>' : '') + ' · ' + [...new Set(os.map(custOf).filter(Boolean).map(c => c.dist))].slice(0, 4).join('、') + '</div>' : '';
    return '<div class="truck' + cl + (vis ? '' : ' tk-hide') + (op ? '' : ' tk-closed') + '" data-drop="' + i + '"' + at + '><div class="th">' + th + '<button class="mini tkt" data-act="schTog" data-v="' + i + '">' + (op ? '收埋' : '睇站（' + tk.stops.length + '）') + '</button></div>' + sum; });
  return h; };
Object.assign(ACT, {
  schF: (v, b) => { schF()[b.dataset.k] = v; if (b.dataset.k === 'dist' && v !== 'all') { const P = G.plan; G.schOpen = {}; P.trucks.forEach((t, i) => { if (truckMatch(t, i, schF())) G.schOpen[i] = 1; }); } },
  schTog: v => { const o = G.schOpen = G.schOpen || {}; o[v] = !o[v]; },
  schOpenAll: v => { const P = G.plan; G.schOpen = {}; if (+v && P) P.trucks.forEach((t, i) => { if (truckMatch(t, i, schF())) G.schOpen[i] = 1; }); },
  loadT: v => { G.s.loadT = +v === LOAD0 ? 0 : +v; glog('裝車改做 ' + hm(+v) + ' 開始（司機跟車 ' + hm(+v) + ' 返工）' + (+v < EARLY_T ? '；凌晨返工交通：' + rideTxt() : ''), 'order', { toast: 1 }); if (G.plan && G.plan.day === G.day && !planLive()) { if (G.t >= CUTOFF) pickSched(G.day); else { loadSched(G.plan); planEta(); } } }
});
const _setV12 = ACT.set; ACT.set = (v, b) => { if (b.dataset.k === 'ride') { G.s.ride = v; glog('凌晨返工交通改做：' + rideTxt(), 'order', { toast: 1 }); if (G.plan && G.plan.day === G.day && !planLive()) { loadSched(G.plan); planEta(); } return; } _setV12(v, b); };
const _shadowSync12 = shadowSync; shadowSync = function () { _shadowSync12(); if (G.sh) { G.sh.loadT = G.s.loadT; G.sh.ride = G.s.ride; } };

/* v0.37.1：倉務 22:00 開始執、邊執邊裝、每架車幾多個倉務裝車、替更分病假同有車冇人開、隔日貨夜啲送
   用戶 12-11：「倉務晚上10：00上班，爲什麽12點才裝貨」→「照呢三點改，同時每輛車的裝車倉務數量也要控制。此外，替更有2種分別，一種是病假，一種是有車沒人開，
   有車沒人開但系統不應該擅自請替更。因此，有車沒人開的情況要設一個最多替更數目。還有個問題，我爲什麽不能再17：30 后送明天要到的貨？」
   1. 執貨：倉務 22:00 返工就開始執已經處理好嘅單（按客執，放分貨區）；23:00 截單排咗車之後，按出車次序執，一架車最多 PICK_TK 人。
   2. 夜更裝車：一架車六成箱數執好就可以埋位開始裝（邊執邊裝），其餘執晒再裝埋；每架車幾多個倉務裝由玩家揀（1–3 個），人多快啲但佔多啲人。
      修正 v0.37.0：車上有唔屬於今晚嘅單（改聽朝送、補送）嘅車，以前冇計裝車時間。
   3. 替更：病假（即日先知）同有車冇人開（放假、司機唔夠）分開設定；有車冇人開預設唔叫，要玩家設最多叫幾多個。
   4. 隔日貨：有鎖匙或者後巷收貨位嘅客，可以揀晚市後尾送（21:30 前），司機 22:30 前返倉。 */

/* ---------- 1、2. 執貨同夜更裝車 ---------- */
const PICK_SHIFT = 1320, NL_PART = 0.6, NL_TAIL = 3, NL_CREW_K = [1, 1, 1.8, 2.4];   /* 夜更 22:00 返；六成箱數執好就開始裝；最後一批另加 3 分鐘；兩個人裝快 1.8 倍、三個人 2.4 倍（車廂窄，估） */
function nlCrew() { return Math.max(1, Math.min(3, +((G.s && G.s.nlCrew) || 1))); }
function procOf(o) { const p = o.proc !== undefined ? o.proc : o.at !== undefined ? o.at : CUTOFF; return Math.max(PICK_SHIFT, Math.min(CUTOFF, p)); }
pickCore = function (day) {
  const P = G.plan && G.plan.day === day ? G.plan : null, rank = {};
  if (P) P.trucks.map((tk, i) => [i, tk.dep]).sort((a, b) => a[1] - b[1]).forEach((x, r) => P.trucks[x[0]].stops.forEach(id => { const pid = pickPid(id); if (rank[pid] === undefined || rank[pid] > r) rank[pid] = r; }));
  const rk = o => rank[o.id] === undefined ? 99 : rank[o.id];
  /* 23:00 截單嗰下排：由 22:00 計起（補返截單前執咗嘅）；之後重排（改設定）：已經執好嘅單固定唔郁，未執嘅由而家開始 */
  const nowAbs = G.day === day ? G.t : G.day === day + 1 ? G.t + 1440 : -Infinity, replan = nowAbs > CUTOFF + 2;
  const fixed = replan ? G.orders.filter(o => o.day === day && o.st === 'picked' && o.pickAt !== undefined) : [];
  const os = G.orders.filter(o => o.day === day && o.st === 'ok').sort((a, b) => rk(a) - rk(b) || procOf(a) - procOf(b));
  const pk = G.s.staff.filter(p => p.role === 'picker' && !isRest(p, (day + 1) % 7)), n = Math.max(1, pk.length + (G.sc === 'solo' ? 1 : 0)), k = keepOf(G.s, 'wh'), crowd = pickCrowdK(n);
  const t00 = replan ? nowAbs : PICK_SHIFT, lanes = new Array(n).fill(t00), act = {}, nl = typeof nlOn === 'function' && nlOn() && P, who = j => pk[j] ? pk[j].name : '你', m = Math.min(nlCrew(), n), K = NL_CREW_K[m];
  /* 每架車：每張單幾多箱、仲差幾多張未執；唔屬於今晚嘅單（改聽朝送、補送）當 23:00 已經喺分貨區 */
  const T = [], tkOf = {}, inOs = new Set(os.map(o => String(o.id))), fixedAt = {}; fixed.forEach(o => { fixedAt[String(o.id)] = o.pickAt; });
  if (P) P.trucks.forEach((tk, i) => { ['nlStart', 'nlEnd', 'nlBy', 'nlBay', 'nlA', 'nlB', 'nlCrew'].forEach(x => { tk[x] = undefined; }); if (!tk.stops.length) return;
    const bx = {}; tk.stops.forEach(id => { const pid = String(pickPid(id)); bx[pid] = (bx[pid] || 0) + (typeof stopLoad === 'function' ? stopLoad(oById(id)).box : 1); });
    const R = { i, bx, tot: Math.max(1, Object.keys(bx).reduce((a, p) => a + bx[p], 0)), left: 0, done: [], a: false, b: false };
    Object.keys(bx).forEach(pid => { if (inOs.has(pid)) { R.left++; (tkOf[pid] = tkOf[pid] || []).push(R); } else { const f = fixedAt[pid]; R.done.push([f !== undefined ? f : CUTOFF, bx[pid]]); } }); T.push(R); });
  const LQ = [], bays = new Array(Math.max(1, bayN(G.s))).fill(Math.max(CUTOFF, t00));
  const qJob = R => { if (!nl) return; const D = R.done.slice().sort((a, b) => a[0] - b[0]);
    if (!R.a) { let c = 0; for (const [t, b] of D) { c += b; if (c >= NL_PART * R.tot - 1e-9) { R.a = true; R.boxA = c; LQ.push({ R, part: 'A', ready: Math.max(t, CUTOFF) + 2, box: c }); break; } } }
    if (R.a && !R.b && R.left === 0) { R.b = true; LQ.push({ R, part: 'B', ready: Math.max(Math.max.apply(null, D.map(x => x[0])), CUTOFF) + 5, box: Math.max(0, R.tot - R.boxA) }); }
    LQ.sort((x, y) => x.ready - y.ready); };
  const q = os.slice(); os.forEach(o => { o.pickAt = undefined; o.pickT0 = undefined; }); T.forEach(R => { if (!R.left) qJob(R); });
  let waitTk = 0, loadMin = 0, idlePre = 0, preN = 0, crewWait = 0;
  for (let guard = 0; (q.length || LQ.length) && guard < 40000; guard++) {
    let j = 0; for (let i = 1; i < n; i++) if (lanes[i] < lanes[j]) j = i; const t = lanes[j], bayT = Math.min.apply(null, bays);
    const li = LQ.findIndex(L => L.ready <= t && (L.part === 'B' ? !!P.trucks[L.R.i].nlA : bayT <= t));
    if (li >= 0) { const L = LQ.splice(li, 1)[0], tk = P.trucks[L.R.i];
      const crew = [j].concat(lanes.map((v, x) => [v, x]).filter(x => x[1] !== j).sort((a, b) => a[0] - b[0]).slice(0, m - 1).map(x => x[1]));
      let st = Math.max.apply(null, [t].concat(crew.map(x => lanes[x]))); if (L.part === 'B') st = Math.max(st, tk.nlA[1]);
      const dur = ((L.part === 'A' ? LOAD_FIX : NL_TAIL) + L.box * LOAD_BOX) / K;
      crew.forEach(x => { crewWait += st - lanes[x]; lanes[x] = st + dur; }); loadMin += dur * crew.length;
      if (L.part === 'A') { const bi = bays.indexOf(bayT); bays[bi] = Infinity; tk.nlBay = bi; tk.nlA = [st, st + dur]; tk.nlStart = st; tk.nlBy = crew.map(who).join('、'); tk.nlCrew = crew.length; }
      else { tk.nlB = [st, st + dur]; tk.nlEnd = st + dur; bays[tk.nlBay] = st + dur; }
      continue; }
    const busy = g => g === undefined ? 0 : (act[g] || []).filter(e => e > t).length;
    let qi = -1; if (t < CUTOFF) { let best = Infinity; q.forEach((o, x) => { const p = procOf(o); if (p <= t && p < best) { best = p; qi = x; } }); } else qi = q.findIndex(o => busy(rank[o.id]) < PICK_TK);
    if (qi < 0) { const ends = []; if (t < CUTOFF) { q.forEach(o => ends.push(procOf(o))); ends.push(CUTOFF); }
      Object.keys(act).forEach(g => act[g].forEach(e => ends.push(e))); LQ.forEach(L => ends.push(L.ready)); bays.forEach(b => { if (isFinite(b)) ends.push(b); });
      const fut = ends.filter(e => e > t), nx = fut.length ? Math.min.apply(null, fut) : t + 1; if (t < CUTOFF) idlePre += nx - t; else waitTk += nx - t; lanes[j] = nx; continue; }
    const o = q.splice(qi, 1)[0], g = rank[o.id], dur = (2.5 + o.lines * 0.9) * k * crowd;
    o.pickT0 = t; o.pickAt = t + dur; o.picker = who(j); lanes[j] = o.pickAt; if (t < CUTOFF) preN++; else if (g !== undefined) (act[g] = act[g] || []).push(o.pickAt);
    (tkOf[String(o.id)] || []).forEach(R => { R.left--; R.done.push([o.pickAt, R.bx[String(o.id)]]); qJob(R); });
  }
  const allO = os.concat(fixed), end = allO.length ? Math.max.apply(null, allO.map(o => o.pickAt || CUTOFF)) : CUTOFF;
  preN += fixed.filter(o => o.pickT0 !== undefined && o.pickT0 < CUTOFF).length; const firstLoad = P ? Math.min.apply(null, P.trucks.map(t => t.nlStart === undefined ? Infinity : t.nlStart)) : Infinity;
  const info = { day, n, crowd, cap: spaceOf(G.s).pick, perTk: PICK_TK, waitTk: Math.round(waitTk), loadMin: Math.round(loadMin), end, nl: !!nl, pre: preN, idlePre: Math.round(idlePre), crew: m, crewWait: Math.round(crewWait), firstLoad: isFinite(firstLoad) ? firstLoad : null, tot: allO.length, replan };
  if (P) P.pk = info; G.pkInfo = Object.assign({}, info);
};
/* resequence（同隔日貨）會搬站去第二架車：搬過就按新嘅車重計執貨同裝車（v0.37.0 冇重計，車上有啲貨未執晒就當裝完） */
pickSched = function (day) {
  pickCore(day); const P = G.plan && G.plan.day === day ? G.plan : null; if (!P) return;
  loadSched(P); planEta(); if (P.auto === 0) return;
  const sig = () => JSON.stringify(P.trucks.map(t => t.stops)), s0 = sig(); resequence(P);
  if (sig() !== s0) { pickCore(day); loadSched(P); planEta(); } };
/* 夜更裝車：用 pickCore 排好嘅時間（邊執邊裝、上落貨位、裝車人數），取代「執晒先裝」嘅舊排法 */
const _loadSched41 = loadSched; loadSched = function (p) { const r = _loadSched41.apply(this, arguments); if (!p || !p.trucks || !nlOn()) return r;
  const use = p.trucks.filter(tk => tk.stops.length && tk.nlA && tk.nlB); if (!use.length) return r;
  const D = nlDrvT(); let min = 0, ot = 0, reef = 0;
  p.trucks.forEach((tk, i) => { if (!tk.stops.length || !tk.nlA || !tk.nlB) return; const c = tk.nlCrew || 1, t0 = Math.round(tk.nlA[0] - 1440), t1 = Math.round(tk.nlB[1] - 1440);
    tk.load = { bay: tk.nlBay, t0, t1, wait: 0, a: [Math.round(tk.nlA[0] - 1440), Math.round(tk.nlA[1] - 1440)], b: [Math.round(tk.nlB[0] - 1440), t1], crew: c }; tk.dep = Math.max(t1, D + 5);
    [tk.nlA, tk.nlB].forEach(x => { min += (x[1] - x[0]) * c; ot += Math.max(0, x[1] - Math.max(x[0], 1440 + NL_END)) * c; }); if (COLD_CLS.includes(tk.cls)) reef += Math.max(0, D - t1) / 60; });
  p.loads = (p.loads || []).filter(l => l.out !== undefined).concat(p.trucks.map((tk, i) => tk.stops.length && tk.load ? { bay: tk.load.bay, t0: tk.load.t0, t1: tk.load.t1, i, ready: tk.load.t0, lt: tk.load.t0, n: tk.stops.length, wait: 0, a: tk.load.a, b: tk.load.b, crew: tk.load.crew } : null).filter(Boolean));
  p.nl = { min: Math.round(min), ot: Math.round(ot), reef: Math.round(reef * 10) / 10, drv: D, crew: nlCrew() };
  return r; };
/* 小字：揀貨 */
pickNoteHTML = function () { const I = G.pkInfo; if (!I) return '';
  return '<p class="hint v40n">揀貨規則（估）：夜更倉務 22:00 返工，先執文員已經處理好嘅單（按客執、放分貨區）' + (I.pre ? '，今晚 23:00 截單前執咗 ' + I.pre + ' / ' + I.tot + ' 張' : '') + (I.idlePre ? '；截單前有 ' + I.idlePre + ' 個人分鐘冇單執（單未處理好）' : '') + '。23:00 截單排車之後按出車次序執：每張單一個人揀；同一架車同一時間最多 ' + PICK_TK + ' 個人揀（一架車得一條分車位）；執貨同分車位 ' + I.cap + ' 個，多過位嘅人當半個計' + (I.crowd > 1 ? '，今晚 ' + I.n + ' 個人擠住，每張單慢 ' + Math.round((I.crowd - 1) * 100) + '%' : '') + '。' +
    (I.waitTk ? '截單後有 ' + I.waitTk + ' 個人分鐘係有人得閒但頭幾架車已經滿人，要等或者轉揀後面嘅車。' : '') +
    (I.nl ? '開咗夜更裝車：一架車六成箱數執好就由 ' + I.crew + ' 個倉務埋位開始裝，其餘執晒再裝埋；合共用咗 ' + I.loadMin + ' 個人分鐘' + (I.firstLoad ? '，第一架 ' + hm(Math.round(I.firstLoad) % 1440) + ' 開始裝' : '') + '。' : '') + '全部執完：' + hm(Math.round(I.end) % 1440) + '。</p>'; };
/* 上落貨位頁：裝車人數設定同說明 */
function nlCrewHTML() { const c = nlCrew(), P = G.plan, nl = P && P.nl;
  return segCardHTML({ cls: 'nlcrew', t: '每架車幾多個倉務裝', sub: '夜更裝車時，一架車由幾多個倉務一齊裝。車廂窄，人多唔係成倍快（估：兩個人快 1.8 倍、三個人快 2.4 倍）；裝緊車嘅人冇得執貨。', act: 'nlCrew', cur: c,
    opts: [{ v: 1, l: '1 個', pro: ['佔最少人，其他人繼續執貨'], con: ['每架車裝得最耐，最後嗰架車可能要等'] },
      { v: 2, l: '2 個', pro: ['每架車裝快好多（估 1.8 倍）'], con: ['兩個人同時唔執貨；總共用多約一成人分鐘'] },
      { v: 3, l: '3 個', pro: ['裝得最快（估 2.4 倍），車早啲出'], con: ['三個人同時唔執貨；人少嘅倉執貨會慢；總共用多約兩成半人分鐘'] }],
    hint: '一架車六成箱數執好就可以埋位開始裝（邊執邊裝，估），其餘執晒再裝埋；埋咗位嘅車一直佔住個上落貨位直至裝完。' + (nl ? '今晚倉務裝車合共 ' + nl.min + ' 個人分鐘。' : '') }); }
const _loadHTML41 = loadHTML; loadHTML = function () { let h = _loadHTML41.apply(this, arguments); if (!(typeof nlOn === 'function' && nlOn())) return h;
  h = h.replace('（午夜起用上落貨位）', '（23:00 截單排車之後就可以用上落貨位）').replace('一架車啲貨執晒就由一個倉務去裝', '一架車六成箱數執好就由揀好人數嘅倉務去裝')
    .replace('斜紋＝位空住，等緊下一架車啲貨執晒。', '斜紋＝位空住，等緊下一架車六成貨執好；格仔由開始裝計到裝埋最後一批，中間車一直佔住個位。').replace('架車要等啲貨執晒先裝得', '架車要等六成貨執好先埋位');
  return nlCrewHTML() + h; };
ACT.nlCrew = v => { G.s.nlCrew = Math.max(1, Math.min(3, +v || 1)); glog('夜更裝車改做每架車 ' + G.s.nlCrew + ' 個倉務裝', 'order', { toast: 1 }); if (typeof replanIf === 'function') replanIf('裝車人數改咗'); renderPanel(); };

/* ---------- 3. 替更：病假同有車冇人開分開 ---------- */
reliefOn = function () { return !!(G && G.s && (G.s.relief || (G.s.relIdle || 0) > 0)); };
const _driversFor41 = driversFor; driversFor = function (day) { const r = _driversFor41.apply(this, arguments); if (!r) return r;
  r.n -= (r.relief || 0); r.relief = 0; r.reliefMiss = 0; r.relSick = 0; r.relIdle = 0; r.relSickMiss = 0; r.relIdleMiss = 0;
  if (!G.s || G._fleetN || (typeof delivDay === 'function' && !delivDay(day + 1))) return r;
  const sickOn = !!G.s.relief, idleMax = Math.max(0, G.s.relIdle || 0); if (!sickOn && !idleMax) return r;
  const gap = Math.max(0, Math.min(G.s.veh.length, G.s.useV || 99) - r.n), wS = sickOn ? Math.min(gap, (r.sick || []).length) : 0, wI = Math.min(gap - wS, idleMax);
  let gS = 0, gI = 0; for (let i = 0; i < wS; i++) if (grng(day * 97 + i * 13 + 5)() < RELIEF.okSick) gS++; for (let i = 0; i < wI; i++) if (grng(day * 97 + i * 13 + 1)() < RELIEF.okPlan) gI++;
  r.relSick = gS; r.relIdle = gI; r.relSickMiss = wS - gS; r.relIdleMiss = wI - gI; r.relief = gS + gI; r.reliefMiss = wS + wI - gS - gI; r.idleLeft = Math.max(0, gap - wS - wI); r.n += r.relief; return r; };
reliefCardHTML = function () { const s = G.s, st = reliefStats(), P = G.plan, dv = driversFor(P ? P.day : G.day), ai = lvlOf(s, 'drv') >= 2, mx = s.relIdle || 0, slow = Math.round((reliefK() - 1) * 100) + '%' + (ai ? '（有送貨 AI 導航同客人備註）' : '（送貨 AI L2 或以上可以減到 10%）');
  const sick = segCardHTML({ cls: 'relief', t: '替更司機：司機病假', sub: '即日先知嘅病假，車停喺倉嗰陣叫唔叫散工頂', act: 'relief', cur: s.relief ? 1 : 0,
    opts: [{ v: 0, l: '唔叫，車停喺倉', pro: ['唔使額外畀錢'], con: ['病咗嗰個司機嘅車停喺倉，其他車分擔佢啲站，遲到多'] },
      { v: 1, l: '叫散工頂', pro: ['只喺有人病假嗰日先畀錢：日薪約 ' + fmt$(RELIEF.pay) + '（估）'], con: ['唔熟路同客：落貨慢 ' + slow, '即日先叫，約六成叫到人（估）'] }],
    hint: P ? (dv.relSick ? '聽朝叫到 ' + dv.relSick + ' 個頂病假' + (dv.relSickMiss ? '，' + dv.relSickMiss + ' 個叫唔到' : '') + '。' : (dv.sick || []).length ? '聽朝有 ' + dv.sick.length + ' 個司機病假' + (s.relief ? '，但叫唔到人或者車唔使頂。' : '，冇叫替更。') : '聽朝冇司機病假。') : '' });
  const idle = segCardHTML({ cls: 'relidle', t: '替更司機：有車冇人開', sub: '司機放假，或者車多過司機。系統唔會自己叫，要你設最多叫幾多個；設咗先會喺有車停喺倉嗰日叫。', act: 'relIdle', cur: Math.min(mx, 3),
    opts: [{ v: 0, l: '唔叫', pro: ['唔使額外畀錢；車停喺倉'], con: ['停喺倉嘅車牌費、保險、保養、車位照計'] },
      { v: 1, l: '最多 1 個', pro: ['最多頂一架車'], con: ['每日每個約 ' + fmt$(RELIEF.pay) + '（估）；落貨慢 ' + slow] },
      { v: 2, l: '最多 2 個', pro: ['最多頂兩架車'], con: ['每日最多約 ' + fmt$(RELIEF.pay * 2) + '；長期咁用不如請多個全職（月薪約 $19,000，折日薪約 $750）'] },
      { v: 3, l: '最多 3 個', pro: ['最多頂三架車'], con: ['每日最多約 ' + fmt$(RELIEF.pay * 3) + '；散工唔熟路，遲到風險高'] }],
    hint: (P ? (dv.relIdle ? '聽朝叫到 ' + dv.relIdle + ' 個頂冇人開嘅車' + (dv.relIdleMiss ? '，' + dv.relIdleMiss + ' 個叫唔到' : '') + '。' : '') + (dv.idleLeft ? '聽朝仲有 ' + dv.idleLeft + ' 架車冇人開（超過你設嘅上限或者冇設）。' : '') : '') + '預早知嘅放假約九成叫到人（估）。只喺嗰架車真係有站要送先畀錢。' });
  return sick + idle + '<p class="hint">近 4 週替更：' + (st.days ? '用咗 ' + st.days + ' 日、' + st.n + ' 人次，合共 ' + fmt$(st.c) : '未用過') + '。</p>'; };
ACT.relIdle = v => { G.s.relIdle = Math.max(0, Math.min(3, +v || 0)); glog(G.s.relIdle ? '有車冇人開：最多叫 ' + G.s.relIdle + ' 個替更司機' : '有車冇人開：唔叫替更司機，車停喺倉', 'staff', { toast: 1 }); if (typeof replanIf === 'function') replanIf('替更上限改咗'); renderPanel(); };
ACT.relief = v => { G.s.relief = +v ? 1 : 0; glog(G.s.relief ? '司機病假會叫散工頂' : '司機病假唔叫替更', 'staff', { toast: 1 }); if (typeof replanIf === 'function') replanIf(G.s.relief ? '病假叫替更' : '病假唔叫替更'); renderPanel(); };
/* 排程「車停喺倉」嗰句：唔再一撳就開替更，改去設定頁自己揀 */
const _drvNote41 = drvNoteHTML; drvNoteHTML = function () { return _drvNote41.apply(this, arguments).replace('<button class="lnk" data-act="relief" data-v="1">叫替更司機頂</button>', '<button class="lnk" data-act="go" data-v="staff|hire">設替更司機（病假／有車冇人開）</button>'); };

/* ---------- 4. 隔日貨夜啲送 ---------- */
const PRE_LATE = { win: 21 * 60 + 30, end: 22 * 60 + 30 };   /* 晚市後尾、後巷或者有鎖匙入去放；司機 22:30 前返倉（估） */
function preLateOn() { return !!(G && G.s && G.s.preLate); }
preWinOf = function (o) { const c = custOf(o); if (preLateOn() && c) { recvOf(c); if (c.key) return PRE_LATE.win; } return PRE.win; };
preEnd = function () { return preLateOn() ? PRE_LATE.end : T2_END; };
const _recvShut41 = recvShut; recvShut = function (c, t, o) { if (o && o.pre && o.winT && t <= o.winT) return ''; return _recvShut41.apply(this, arguments); };
function preLateHTML() { const on = preLateOn(), cs = liveCusts().filter(preCust), nk = cs.filter(c => { recvOf(c); return c.key; }).length;
  return segCardHTML({ cls: 'prelate', t: '隔日貨最遲送到幾點', sub: '餐廳一般 18:00 開始準備晚市就唔收貨，所以隔日貨預設 17:30 前送到（留半個鐘緩衝）。有鎖匙或者後巷收貨位嘅客，可以晚市後尾送入去放好。肯收隔日貨嘅 ' + cs.length + ' 間客入面，' + nk + ' 間有鎖匙或者後巷收貨。', act: 'preLate', cur: on ? 1 : 0,
    opts: [{ v: 0, l: '全部 17:30 前', pro: ['有人即場簽收，冇爭拗', '司機 19:00 前返倉'], con: ['下晝轉得 13:00–17:30，送唔切嘅改聽朝送'] },
      { v: 1, l: '有鎖匙嘅客送到 21:30', pro: ['下晝轉多 4 個鐘，可以接多啲站，朝早少啲站'], con: ['晚市時間入後巷放貨，廚房忙：冰鮮擺多幾個鐘，唔夠新鮮機會照計', '下晝更司機做到 22:30 先返倉（冇另計補水，估）；朝早更司機做滿 12 個鐘會被剪返聽朝送'] }],
    hint: '冇鎖匙、冇後巷收貨嘅客照舊 17:30 前；送唔切照改聽朝同正常貨一齊送。' }); }
const _preCard41 = preCardHTML; preCardHTML = function () { const h = _preCard41.apply(this, arguments); return preOn() ? h + preLateHTML() : h; };
ACT.preLate = v => { G.s.preLate = +v ? 1 : 0; glog(G.s.preLate ? '隔日貨：有鎖匙或者後巷收貨嘅客改做最遲 21:30 送' : '隔日貨：全部改返 17:30 前送', 'order', { toast: 1 }); if (typeof replanIf === 'function') replanIf('隔日貨時間改咗'); renderPanel(); };
if (typeof WHEN === 'object') Object.assign(WHEN, { nlCrew: '今晚排車起', relIdle: '今晚排車起', preLate: '今晚排車起' });
if (typeof FKW === 'object') { FKW['space.load'] = (FKW['space.load'] || '') + ' 裝車人數 邊執邊裝'; }

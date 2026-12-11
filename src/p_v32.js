/* v0.32.0：用戶「可以單獨請個司機替更嗎」（截圖：1 架車停喺倉，12 架車得 11 個司機返工，亮哥放假）
   替更司機（散工）：自己司機放假或者病假、車停喺倉嗰陣，叫散工司機頂嗰架車，只喺有用嗰日先畀日薪。
   - 日薪約 $1,100（估；全職 5.5 噸司機月薪約 $19,000 至 $19,500，折日薪約 $750，散工貴啲）。
   - 叫唔叫到：預早知嘅放假約九成；即日病假（00:00 先知）約六成（估）。
   - 唔熟路同客：落貨慢 25%；有送貨 AI L2 或以上（導航、站序、客人備註）只慢 10%（估）。
   - 只頂「車多過返工司機」嗰啲車，唔會多過放假或者病假嘅人數。
   日薪喺嗰日 21:00 記入一次性開支「替更司機日薪」，下星期一入帳（同其他一次性開支一樣）。 */
const RELIEF = { pay: 1100, okPlan: 0.9, okSick: 0.6, slow: 1.25, slowAI: 1.1 };
function reliefOn() { return !!(G && G.s && G.s.relief); }
function reliefK() { return lvlOf(G.s, 'drv') >= 2 ? RELIEF.slowAI : RELIEF.slow; }
const _driversFor32 = driversFor; driversFor = function (day) { const r = _driversFor32.apply(this, arguments); r.relief = 0; r.reliefMiss = 0;
  if (!reliefOn() || G._fleetN || (typeof delivDay === 'function' && !delivDay(day + 1))) return r;
  const sick = r.sick || [], plan = r.rest.filter(n => sick.indexOf(n) < 0), gap = Math.max(0, Math.min(G.s.veh.length, G.s.useV || 99) - r.n);
  const want = Math.min(gap, r.rest.length); let got = 0;
  for (let i = 0; i < want; i++) { const isSick = i >= plan.length, p = isSick ? RELIEF.okSick : RELIEF.okPlan; if (grng(day * 97 + i * 13 + (isSick ? 5 : 1))() < p) got++; }
  r.relief = got; r.reliefMiss = want - got; r.n += got; return r; };
const RELIEF_NM = ['阿成', '阿德', '阿耀', '阿進', '阿昌', '阿貴'];
/* 修正（舊 bug）：排車用嘅休息名單係「今日」（G.restToday），但 23:00 排嘅係聽朝嘅車；五日工作周或者 7 日送時，聽朝放假嘅司機會被派車。
   而家排車期間用送貨嗰日嘅休息名單（同 driversFor 一致），今日已知嘅病假照計。 */
const _buildPlan32 = buildPlan; buildPlan = function (day) { const k = G._bpDay; G._bpDay = day; try { return _buildPlan32.apply(this, arguments); } finally { G._bpDay = k; } };
function restFor(day) { const dow = (day + 1) % 7, R = {}; if (dow === 6 && !G.s.days7) return R; G.s.staff.forEach(p => { if (isRest(p, dow)) R[p.name] = 1; }); return R; }
const _assignDrivers32 = assignDrivers; assignDrivers = function (trucks) { const keep = G.restToday, d = G._bpDay;
  if (d != null) { const R = restFor(d); if (d + 1 === G.day) Object.assign(R, keep || {}); G.restToday = R; }
  let out; try { out = _assignDrivers32.apply(this, arguments); } finally { G.restToday = keep; } if (!reliefOn()) return out;
  let k = 0, own = 0;   /* 車數已經按 driversFor（包埋替更）定咗，冇自己司機揸嘅車就係替更 */
  trucks.forEach(tk => { if (tk.hire) return; const extraOwner = tk.drv === '你（老闆）' && own++ > 0;
    if (tk.drv === '–' || extraOwner) { tk.drv = '替更 ' + RELIEF_NM[k % RELIEF_NM.length]; tk.relief = 1; tk.yrs = 3; tk.drvK = reliefK(); k++; } });
  return out; };
/* 一次性開支分類：替更日薪當人手 */
const _ooCat32 = ooCat; ooCat = function (amt, why) { return /替更司機/.test(why || '') && amt < 0 ? 'staff' : _ooCat32(amt, why); };
/* 嗰日送完（21:00 日結）先收：真係有出車同有站先計 */
const _dayLog32 = dayLog22; dayLog22 = function (day) { const P = G.plan, fresh = G.dLog22 !== day && P && P.day === day - 1;
  const r = _dayLog32.apply(this, arguments);
  if (fresh && G.dLog22 === day) { const n = P.trucks.filter(t => t.relief && t.stops.length).length;
    if (n) { const c = n * RELIEF.pay; oneOff(G.s, -c, '替更司機日薪（散工 ' + n + ' 個）'); (G.relLog = G.relLog || []).push({ day, n, c, w: G.s.week }); G.relLog = G.relLog.slice(-60);
      glog('替更司機 ' + n + ' 個頂咗今日嘅車，日薪 ' + fmt$(c) + '（下星期一入帳）', 'staff'); } }
  return r; };
function reliefStats() { const L = (G.relLog || []).filter(x => x.w >= G.s.week - 4); return { days: L.length, n: L.reduce((a, x) => a + x.n, 0), c: L.reduce((a, x) => a + x.c, 0) }; }
ACT.relief = v => { G.s.relief = +v ? 1 : 0; glog(G.s.relief ? '開咗替更司機：司機放假或者病假會叫散工頂' : '唔再叫替更司機', 'staff', { toast: 1 });
  if (typeof replanIf === 'function') replanIf(G.s.relief ? '叫替更司機' : '唔叫替更司機'); renderPanel(); };
const _staffBody32 = PBODY.staff; PBODY.staff = sub => { const h = _staffBody32(sub); return sub === 'hire' ? reliefCardHTML() + h : h; };
/* 停喺倉嘅說明：加替更狀態同掣 */
const _drvNote32 = drvNoteHTML; drvNoteHTML = function () { const h = _drvNote32.apply(this, arguments), P = G.plan; if (!P) return h; const dv = driversFor(P.day), rel = P.trucks.filter(t => t.relief).length;
  const add = rel ? '<div class="pmode"><b>替更司機 ' + rel + ' 個</b>：' + P.trucks.filter(t => t.relief).map(t => (P.trucks.indexOf(t) + 1) + ' 號車 ' + t.drv).join('、') + '，日薪每人約 ' + fmt$(RELIEF.pay) + '，唔熟路落貨慢 ' + Math.round((reliefK() - 1) * 100) + '%。</div>' : '';
  if (!h) return add; const btn = reliefOn() ? (dv.reliefMiss ? '叫咗替更但 ' + dv.reliefMiss + ' 個叫唔到人。' : '') : '<button class="lnk" data-act="relief" data-v="1">叫替更司機頂</button>';
  return add + h.replace('</div>', ' ' + btn + '</div>'); };

/* v0.32.0：用戶「你把送貨沒做好的補上」（上一個問題：「凌晨送貨的通常是不是直接放到餐廳冰櫃裏面」）
   鎖匙收貨（key drop）：有鎖匙嘅客，未開門到就由司機自己開門，凍貨入凍櫃、冷貨入雪櫃、乾貨放廚房，留低送貨單。以前遊戲只當「唔使等開門」，冇計代價。而家：
   - 放入雪櫃：每站多 4 分鐘（估）。
   - 冇人即場簽收：之後有「少咗貨」「貨溶咗」嘅爭拗，每 100 站約 3 單（估），每單退款 $150 至 $600。
   - 鎖匙管理：鎖匙唔見要換鎖（$1,500，估），客會唔開心。
   - 做法揀：「放低就走」或者「影相、探溫、WhatsApp 通知客、鎖匙登記」：每站再多 3 分鐘，但爭拗少到每 100 站約 0.8 單、唔見鎖匙少七成。
   - AI：送貨 AI L3（電子簽收相片）自動影相、記溫度、通知客，影相嗰步只多 1 分鐘，爭拗再減一半。 */
const KD = { put: 4, photo: 3, photoAI: 1, dis: 0.03, disPhoto: 0.008, disAI: 0.5, cMin: 150, cMax: 600, lose: 0.0006, loseK: 0.3, lock: 1500 };
function kdPol() { return (G && G.s && G.s.kdPol) || 'basic'; }
function kdAI() { return lvlOf(G.s, 'drv') >= 3; }
function isKD(c, t) { if (!c || typeof recvOf !== 'function') return false; const R = recvOf(c); return !!(R && c.key && R.open > 0 && t < R.open); }
const _stopXtra32 = stopXtra; stopXtra = function (o, c, t, tk) { const x = _stopXtra32.apply(this, arguments); o.kd = isKD(c, t) ? 1 : 0; if (!o.kd) return x;
  return x + KD.put + (kdPol() === 'photo' ? (kdAI() ? KD.photoAI : KD.photo) : 0); };
function kdStops(P) { const L = []; if (!P) return L; P.trucks.forEach(tk => tk.stops.forEach(id => { const o = oById(id); if (o && o.kd) L.push(o); })); return L; }
const _dayLog32b = dayLog22; dayLog22 = function (day) { const P = G.plan, fresh = G.dLog22 !== day && P && P.day === day - 1;
  const r = _dayLog32b.apply(this, arguments);
  if (fresh && G.dLog22 === day) { const L = kdStops(P).filter(o => !o.undel && o.st !== 'undel'); if (!L.length) return r;
    const ph = kdPol() === 'photo', rate = (ph ? KD.disPhoto : KD.dis) * (kdAI() ? KD.disAI : 1); let nd = 0, cost = 0, lost = 0;
    L.forEach((o, i) => { const g = grng(day * 131 + i * 7); const c = custOf(o);
      if (g() < rate) { const v = Math.round((KD.cMin + g() * (KD.cMax - KD.cMin)) / 10) * 10; nd++; cost += v; if (c) custStory(c, (ph ? '話少咗貨，對返相片同溫度記錄，最後退 ' : '朝早返工話少咗貨／有貨溶咗，冇人即場簽收講唔清，退咗 ') + fmt$(v) + '（鎖匙收貨）'); }
      if (g() < KD.lose * (ph ? KD.loseK : 1)) { lost++; if (c) custStory(c, '交返嚟嘅鎖匙唔見咗，要幫佢換鎖（' + fmt$(KD.lock) + '），老闆唔多開心'); } });
    if (cost) oneOff(G.s, -cost, '鎖匙收貨爭拗賠償（' + nd + ' 單）');
    if (lost) { oneOff(G.s, -lost * KD.lock, '鎖匙唔見換鎖賠償（' + lost + ' 間）'); G.s.rep = Math.max(0, (G.s.rep || 60) - lost * 0.5); }
    (G.kdLog = G.kdLog || []).push({ day, w: G.s.week, n: L.length, nd, cost, lost }); G.kdLog = G.kdLog.slice(-60);
    if (nd || lost) glog('鎖匙收貨：' + L.length + ' 站' + (nd ? '，' + nd + ' 單爭拗退 ' + fmt$(cost) : '') + (lost ? '，' + lost + ' 間唔見鎖匙要換鎖' : ''), 'cust'); }
  return r; };
function kdStats() { const L = (G.kdLog || []).filter(x => x.w >= G.s.week - 4); return { n: L.reduce((a, x) => a + x.n, 0), nd: L.reduce((a, x) => a + x.nd, 0), cost: L.reduce((a, x) => a + x.cost, 0), lost: L.reduce((a, x) => a + x.lost, 0) }; }
ACT.kdPol = v => { if (v !== 'basic' && v !== 'photo') return; G.s.kdPol = v; glog('鎖匙收貨改做「' + (v === 'photo' ? '影相、探溫、通知客' : '放低就走') + '」，聽朝排車起計', 'biz', { toast: 1 }); if (G.plan) planEta(); renderPanel(); };
const _bizBody32 = PBODY.biz; PBODY.biz = sub => { const h = _bizBody32(sub); return sub === 'strat' ? kdCardHTML() + h : h; };

/* v0.32.1：用戶「而且送貨的也不一定是凌晨才送吧，有些可以安排送隔天的貨，這樣貨車遲到和利用率也比較好，替我看看網上怎麽說的。畢竟你叫別人凌晨4點上班也沒車到吧」
   隔日貨下晝送：肯早一日落單嘅客，張單改喺前一日開門後至晚市前（17:30 前，午市唔收）送，有人收、即場簽，第二日先用。
   遊戲入面：呢啲客嘅單收貨時限改 17:30，由朝早送完返倉嘅車行下晝轉（同第二轉一樣），朝早少咗站、遲到少咗，車下晝唔使閒住。
   代價（估）：
   - 客要早一日落單，唔係個個肯：茶餐廳、小店約三成，酒樓兩成（朝早點心要新鮮貨），日本餐廳四成，西餐廳、飯堂五成；酒店有 24 小時收貨區，唔使。
   - 冰鮮、蔬果、蛋奶喺客雪櫃過一晚，間中話唔夠新鮮（每 100 張有冷貨嘅單約 1.5 張，退 $80–200）。
   - 下晝轉每架車油錢 $100、司機可能超時補水（沿用第二轉計法）。
   參考：紐約 off-hour delivery、多倫多離峰送貨研究：日夜都送令每架車用得多啲、要少啲車。 */
const PRE = { acc: { cha: 0.3, jau: 0.2, jp: 0.4, west: 0.5, fast: 0.3, canteen: 0.5, hotel: 0 }, win: 17 * 60 + 30, fresh: 0.015, rMin: 80, rMax: 200 };
function preWinOf(o) { return PRE.win; }   /* v0.37.1：p_v41 按客改（有鎖匙、後巷收貨可以夜啲） */
function preEnd() { return T2_END; }
function preOn() { return !!(G && G.s && G.s.preDel); }
function preCust(c) { if (!c || c.trial) return false; if (c.preOK === undefined) c.preOK = grng(c.id * 53 + 11)() < (PRE.acc[c.t] || 0) ? 1 : 0; return !!c.preOK; }
function preAssign(P) { if (!P || P.auto === 0 || !preOn() || !osmInit()) return; const d0 = depotNode(); let moved = 0, stay = 0;
  P.trucks.forEach(tk => tk.stops.forEach(id => { const o = oById(id); if (o && !o.part && preCust(custOf(o))) { o.pre = 1; o.winT = preWinOf(o); } }));
  const host = P.trucks.map((tk, i) => { const m = tk.t2 !== undefined ? tk.stops.slice(0, tk.t2) : tk.stops; return { i, L: tk.t2 !== undefined ? tk.stops.slice(tk.t2).map(oById).filter(Boolean) : [], m: m.slice(), r1: tk.t2 !== undefined ? null : tk.ret }; });
  const cands = []; host.forEach(h => { const tk = P.trucks[h.i]; h.m.forEach(id => { const o = oById(id); if (o && o.pre) cands.push({ o, h }); }); });
  if (!cands.length) return; planEta();
  /* 朝早轉幾點返倉：已經有第二轉嘅車當 13:00（佢一早喺 13:00 前返到）；其他車用而家返倉時間（未扣走 pre 站，保守） */
  host.forEach(h => { const tk = P.trucks[h.i]; h.r1 = tk.t2 !== undefined ? T2_RET : (tk.stops.length ? tk.ret : (tk.dep || loadStart() + 35)); });
  cands.forEach(({ o, h: src }) => { let best = null;
    host.forEach(h => { const H = P.trucks[h.i]; if (H.hire || h.r1 > 14 * 60) return;
      const cap = capOf(H), bx = boxesOf(h.L.concat([o])); if (bx.box > cap.box || bx.kg > cap.kg) return; if (typeof t2Fits === 'function' && !t2Fits(o, H)) return; if (typeof t2CapOK === 'function' && !t2CapOK(H, h.L.concat([o]))) return;
      const TH = seqTools(h.i, H.dep, d0, Math.max(h.r1, 12 * 60) + T2_LOAD + bx.box * 0.3); for (let k = 0; k <= h.L.length; k++) { const L2 = h.L.slice(0, k).concat([o], h.L.slice(k));
        let tt = TH.t0, cur = d0, bad = 0; L2.forEach(x => { tt += TH.tt(cur, TH.nd(x)); if (x.pre && tt > (x.winT || PRE.win) - 15) bad = 1; tt += TH.u * stopUnK(x); cur = TH.nd(x); }); /* v0.35.4：隔日貨要 17:30 前到先搬，唔係就照朝早送 */ if (bad) continue; if (tt + TH.tt(cur, d0) > (typeof drvEnd === 'function' ? Math.min(preEnd(), drvEnd(H)) : preEnd())) continue;
        const c = TH.lateCost(L2, TH.t0, d0) + 2 * TH.kmOf(L2) - (TH.lateCost(h.L, TH.t0, d0) + 2 * (h.L.length ? TH.kmOf(h.L) : 0)); if (!best || c < best.c) best = { h, L2, c }; } });
    if (best) { best.h.L = best.L2; src.m = src.m.filter(id => id !== o.id); moved++; } else stay++; });
  host.forEach(h => { const H = P.trucks[h.i]; if (!h.L.length) { H.stops = h.m; return; } if (!h.m.length) { H.stops = h.L.map(x => x.id); delete H.t2; H.ev = (H.ev || []).filter(e => !e.t2); H.dep = Math.max(H.dep || 0, 12 * 60 + 30); H.pmRun = 1; return; } const bx = boxesOf(h.L); H.t2 = h.m.length; H.ev = (H.ev || []).filter(e => !e.t2);
    H.ev.push({ k: 'load', idx: H.t2, min: Math.round(T2_LOAD + bx.box * 0.3), lab: '返倉裝下晝轉', t2: 1 }); H.stops = h.m.concat(h.L.map(x => x.id)); });
  P.trucks.forEach(tk => { if (tk.t2 !== undefined && tk.t2 >= tk.stops.length) { delete tk.t2; tk.ev = (tk.ev || []).filter(e => !e.t2); } });
  planEta(); const nH = P.trucks.filter(t => t.t2 !== undefined).length; G.t2Log = G.t2Log || {}; const g = G.t2Log[P.day] || (G.t2Log[P.day] = { n: 0, moved: 0, gain: 0, b0: 0 }); g.n = nH;
  P.pre = { moved, stay }; if (!G.title && moved) glog('隔日貨下晝送：' + moved + ' 站改由朝早送完返倉嘅車下晝轉送（17:30 前、避開午市）' + (stay ? '，' + stay + ' 站冇車接照朝早送' : ''), 'order'); }
const _reseq32 = resequence; resequence = function (P) { _reseq32.apply(this, arguments); try { if (P && P.auto !== 0) preAssign(P); } catch (e) { console.warn('pre', e); } };
/* 唔夠新鮮：每晚日結 */
const _dayLog32c = dayLog22; dayLog22 = function (day) { const P = G.plan, fresh = G.dLog22 !== day && P && P.day === day - 1; const r = _dayLog32c.apply(this, arguments);
  if (fresh && G.dLog22 === day && preOn()) { let n = 0, nf = 0, cost = 0; P.trucks.forEach(tk => tk.stops.forEach((id, i) => { const o = oById(id); if (!o || !o.pre || o.undel || tk.t2 === undefined || i < tk.t2) return; n++;
      const cg = typeof ordCargo === 'function' ? ordCargo(o) : null, chill = cg ? cg.kg.chl : 1; if (!chill) return; const g = grng(day * 211 + o.id);
      if (g() < PRE.fresh) { const v = Math.round((PRE.rMin + g() * (PRE.rMax - PRE.rMin)) / 10) * 10; nf++; cost += v; const c = custOf(o); if (c) custStory(c, '隔日貨：冰鮮同菜喺雪櫃過咗一晚，主廚話唔夠新鮮，退 ' + fmt$(v)); } }));
    if (cost) oneOff(G.s, -cost, '隔日貨唔夠新鮮賠償（' + nf + ' 單）'); (G.preLog = G.preLog || []).push({ day, w: G.s.week, n, nf, cost }); G.preLog = G.preLog.slice(-60); }
  return r; };
function preStats() { const L = (G.preLog || []).filter(x => x.w >= G.s.week - 4); return { n: L.reduce((a, x) => a + x.n, 0), nf: L.reduce((a, x) => a + x.nf, 0), cost: L.reduce((a, x) => a + x.cost, 0) }; }
ACT.preDel = v => { G.s.preDel = +v ? 1 : 0; glog(G.s.preDel ? '開咗隔日貨下晝送：肯嘅客改前一日下晝送' : '隔日貨改返全部朝早送', 'biz', { toast: 1 });
  if (!G.s.preDel && G.plan) G.plan.trucks.forEach(tk => tk.stops.forEach(id => { const o = oById(id); if (o && o.pre) { delete o.pre; delete o.winT; } }));
  if (typeof replanIf === 'function') replanIf('改隔日貨下晝送'); renderPanel(); };
const _bizBody32b = PBODY.biz; PBODY.biz = sub => { const h = _bizBody32b(sub); return sub === 'strat' ? preCardHTML() + h : h; };

/* v0.32.2：用戶「把你新增的選項改成那種藍色底色的那種」（截圖：經營策略「供應商加價」嘅分段掣）
   新加嘅選擇（隔日貨下晝送、鎖匙收貨、替更司機、AI 模型種類）統一用經營策略卡款式：一行分段掣，揀咗嘅藍底寫「（而家）」，下面列而家揀咗嗰個嘅好處同代價。 */
function segCardHTML(o) { const cur = String(o.cur), sel = o.opts.find(x => String(x.v) === cur) || o.opts[0];
  return '<div class="stcard ' + (o.cls || '') + '"><b>' + o.t + '</b>' + (o.sub ? '<small>' + o.sub + '</small>' : '') + '<div class="seg wrap">' + o.opts.map(x => { const on = String(x.v) === cur;
    return '<button data-act="' + o.act + '" data-v="' + x.v + '" aria-pressed="' + on + '"' + (x.tip ? ' data-tip="' + x.tip + '"' : '') + '>' + x.l + (on ? '（而家）' : '') + '</button>'; }).join('') + '</div>' +
    '<ul class="pc">' + (sel.pro || []).map(x => '<li class="pro">＋ ' + x + '</li>').join('') + (sel.con || []).map(x => '<li class="con">－ ' + x + '</li>').join('') + '</ul>' + (o.hint ? '<p class="hint">' + o.hint + '</p>' : '') + '</div>'; }
function preCardHTML() { const on = preOn(), cs = liveCusts(), ok = cs.filter(preCust), st = preStats(), P = G.plan, pp = P && P.pre;
  const byT = CTYPE.filter(t => PRE.acc[t.id] > 0).map(t => t.name + ' ' + Math.round(PRE.acc[t.id] * 100) + '%').join('、');
  return segCardHTML({ cls: 'pre', t: '隔日貨下晝送（前一日送，第二日用）', sub: '肯早一日落單嘅客，張單喺前一日開咗門之後、晚市之前送（17:30 前，避開午市），有人收、即場簽，第二日先用；由朝早送完返倉嘅車行下晝轉。' + ok.length + ' / ' + cs.length + ' 間客肯（估：' + byT + '；酒店有收貨區唔使）。', act: 'preDel', cur: on ? 1 : 0,
    opts: [{ v: 0, l: '全部朝早送', pro: ['冰鮮蔬果最新鮮', '客唔使早一日落單'], con: ['全部擠喺 04:00–11:00，朝早要多車、多人凌晨返工；車下晝閒住'] },
      { v: 1, l: '肯嘅客改前一日下晝送', pro: ['朝早少咗站，遲到少；車下晝都有嘢做（同一架車兩轉）', '下晝有人收貨，唔使鎖匙收貨，少爭拗'], con: ['冰鮮、菜、蛋奶過一晚：每 100 張有冷貨嘅單約 1.5 張話唔夠新鮮（退 $80–200）', '每架車多一轉油錢 $100；司機工時長咗可能要補水'] }],
    hint: (on && pp ? '聽朝：' + pp.moved + ' 站改咗下晝送' + (pp.stay ? '，' + pp.stay + ' 站冇車接照朝早送' : '') + '。' : '') + '近 4 週：' + (st.n ? st.n + ' 站下晝送，' + st.nf + ' 單話唔夠新鮮（退 ' + fmt$(st.cost) + '）' : '未有記錄') + '。數字全部係估；要開「下晝第二轉」先有車接（空間 › 時段運力）。' }); };
function kdCardHTML() { const pol = kdPol(), ai = kdAI(), st = kdStats(), cs = liveCusts(), nk = cs.filter(c => { recvOf(c); return c.key && (RECV[c.t] || {}).open > 0; }).length, nx = kdStops(G.plan).length;
  return segCardHTML({ cls: 'kd', t: '鎖匙收貨（未開門放入雪櫃）', sub: nk + ' 間客畀咗鎖匙或者有後巷收貨位' + (G.plan ? '；聽朝 ' + nx + ' 站會喺開門前到，司機自己開門，凍貨入凍櫃、冷貨入雪櫃、乾貨放廚房，留低送貨單' : '') + '。酒店有收貨區、有人收，唔計。', act: 'kdPol', cur: pol,
    opts: [{ v: 'basic', l: '放低就走', pro: ['每站只多 ' + KD.put + ' 分鐘（放入雪櫃）'], con: ['冇人簽收：每 100 站約 ' + (KD.dis * (ai ? KD.disAI : 1) * 100).toFixed(1) + ' 單「少咗貨」「貨溶咗」爭拗，每單退 $150 至 $600', '冇溫度記錄，出事講唔清責任；鎖匙冇登記，唔見要賠換鎖'] },
      { v: 'photo', l: '影相、探溫、通知客', pro: ['放好貨影相、探溫寫落送貨單、WhatsApp 通知客；鎖匙用鎖匙箱登記', '爭拗少到每 100 站約 ' + (KD.disPhoto * (ai ? KD.disAI : 1) * 100).toFixed(1) + ' 單，唔見鎖匙少七成'], con: ['每站再多 ' + (ai ? KD.photoAI : KD.photo) + ' 分鐘' + (ai ? '（送貨 AI L3 自動影相同通知）' : '（送貨 AI L3 可以減到 1 分鐘）')] }],
    hint: '近 4 週：' + (st.n ? st.n + ' 站鎖匙收貨，' + st.nd + ' 單爭拗（退 ' + fmt$(st.cost) + '）' + (st.lost ? '，' + st.lost + ' 間唔見鎖匙' : '') : '未有記錄') + '。數字全部係估。' + (ai ? '' : '送貨 AI L3 會自動影相、記溫度、發到達通知，爭拗再少一半。') }); };
function reliefCardHTML() { const on = reliefOn(), st = reliefStats(), P = G.plan, dv = driversFor(P ? P.day : G.day), ai = lvlOf(G.s, 'drv') >= 2;
  const now = !P ? '' : dv.relief ? '聽朝叫到 ' + dv.relief + ' 個替更司機' + (dv.reliefMiss ? '，另外 ' + dv.reliefMiss + ' 個叫唔到人' : '') + '。' : dv.reliefMiss ? '聽朝想叫 ' + dv.reliefMiss + ' 個，但叫唔到人，車照停喺倉。' : on ? '聽朝冇人放假或者車唔使頂，唔使叫。' : '';
  return segCardHTML({ cls: 'relief', t: '替更司機（散工）', sub: '自己司機放假、病假，車停喺倉嗰陣點做', act: 'relief', cur: on ? 1 : 0,
    opts: [{ v: 0, l: '唔叫，車停喺倉', pro: ['唔使額外畀錢'], con: ['停喺倉嘅車牌費、保險、保養、車位照計；其他車要分擔佢啲站，遲到多'] },
      { v: 1, l: '叫散工頂', pro: ['只喺有車停喺倉嗰日先畀錢：日薪約 ' + fmt$(RELIEF.pay) + '（估）', '唔使為咗頂假多請一個全職（全職月薪約 $19,000 至 $19,500，折日薪約 $750）'], con: ['唔熟路同客：落貨慢 ' + Math.round((reliefK() - 1) * 100) + '%' + (ai ? '（有送貨 AI 導航同客人備註）' : '（送貨 AI L2 或以上可以減到 10%）'), '叫唔叫到人：預早知嘅放假約九成；即日病假約六成（估）'] }],
    hint: now + '近 4 週：' + (st.days ? '用咗 ' + st.days + ' 日、' + st.n + ' 人次，合共 ' + fmt$(st.c) : '未用過') + '。只會頂「車多過返工司機」嘅車，唔會多過放假同病假嘅人數。' }); };
const _aiSrcD32 = { pro: { pro: ['最準：手寫單、相片、廣東話語音、夾雜英文貨名都讀得最好', '有供應商保養同更新'], con: ['模型按用量收費，單多就貴', '資料要傳去海外伺服器（要客同意，《私隱條例》）'] },
  cheap: { pro: ['模型部分大約一成價錢（估）', '中文文字、簡單對單、擬訊息夠用'], con: ['手寫相片同廣東話語音差少少：收單錯單多約一成（估）', '資料傳去供應商伺服器（例如 DeepSeek 伺服器喺內地），酒店、機構客可能唔接受，要睇合約'] },
  local: { pro: ['冇用量費；連埋自己裝 n8n、Odoo 社群版，軟件訂閱少約四分一（估）', '資料唔出公司，私隱最穩陣'], con: ['一次過買機約 ' + fmt$(AI_SRC.local.hw) + '（一部有大顯示卡嘅電腦，估），每月電費約 ' + fmt$(AI_SRC.local.elec), '要人睇住：每星期約 ' + AI_SRC.local.maint + ' 個鐘（計入文員）；壞機要自己搞', '開源模型細啲：讀手寫同語音最弱，收單錯單多約兩成半（估）'] } };
function aiSrcHTML() { const s = G.s, cur = s.aiSrc || 'pro', on = aiOnN(s), fee = k => fmt$(Math.round(aiSrcFee(k))) + (k === 'local' && !s.aiHW ? ' ＋ 買機 ' + fmt$(AI_SRC.local.hw) : '');
  return segCardHTML({ cls: 'aisrc', t: 'AI 模型用邊種', sub: '月費入面有兩部分：模型用量（讀單、擬訊息、分析）同軟件訂閱（WhatsApp 平台、CRM、庫存、路線軟件）。換模型只改到模型嗰部分；收單錯單會跟模型準唔準變。' + (on ? '' : '而家未有 L2 或以上嘅 AI 崗位，揀咗之後部署先生效。'), act: 'aiSrc', cur,
    opts: ['pro', 'cheap', 'local'].map(k => ({ v: k, l: AI_SRC[k].n + ' · ' + fee(k), tip: AI_SRC[k].eg, pro: [AI_SRC[k].eg + '：AI 月費約 ' + fee(k)].concat(_aiSrcD32[k].pro), con: _aiSrcD32[k].con })),
    hint: '月費約：' + ['pro', 'cheap', 'local'].map(k => AI_SRC[k].n + ' ' + fee(k)).join('、') + '（下星期一起計；買機費只收一次）。' }); };

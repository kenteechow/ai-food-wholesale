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
function reliefCardHTML() { const on = reliefOn(), st = reliefStats(), P = G.plan, dv = driversFor(P ? P.day : G.day), ai = lvlOf(G.s, 'drv') >= 2;
  const now = !P ? '' : dv.relief ? '聽朝叫到 ' + dv.relief + ' 個替更司機' + (dv.reliefMiss ? '，另外 ' + dv.reliefMiss + ' 個叫唔到人' : '') + '。' : dv.reliefMiss ? '聽朝想叫 ' + dv.reliefMiss + ' 個，但叫唔到人，車照停喺倉。' : on ? '聽朝冇人放假或者車唔使頂，唔使叫。' : '';
  return '<div class="stcard relief"><b>替更司機（散工）</b>' +
    '<div class="prow"><span>自己司機放假、病假</span>' + '<span class="seg">' + [[0, '唔叫，車停喺倉'], [1, '叫散工頂']].map(o => '<button data-act="relief" data-v="' + o[0] + '" aria-pressed="' + ((on ? 1 : 0) === o[0]) + '">' + o[1] + '</button>').join('') + '</span>' + '</div>' +
    '<ul class="pc2"><li class="pro">＋ 只喺有車停喺倉嗰日先畀錢：日薪約 ' + fmt$(RELIEF.pay) + '（估）</li><li class="pro">＋ 唔使為咗頂假多請一個全職（全職月薪約 $19,000 至 $19,500，折日薪約 $750）</li>' +
    '<li class="con">－ 唔熟路同客：落貨慢 ' + Math.round((reliefK() - 1) * 100) + '%' + (ai ? '（有送貨 AI 導航同客人備註）' : '（送貨 AI L2 或以上可以減到 10%）') + '</li><li class="con">－ 叫唔叫到人：預早知嘅放假約九成；即日病假約六成（估）</li></ul>' +
    (now ? '<p class="hint">' + now + '</p>' : '') + '<p class="hint">近 4 週：' + (st.days ? '用咗 ' + st.days + ' 日、' + st.n + ' 人次，合共 ' + fmt$(st.c) : '未用過') + '。只會頂「車多過返工司機」嘅車，唔會多過放假同病假嘅人數。</p></div>'; }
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
function kdCardHTML() { const pol = kdPol(), ai = kdAI(), st = kdStats(), cs = liveCusts(), nk = cs.filter(c => { recvOf(c); return c.key && (RECV[c.t] || {}).open > 0; }).length, nx = kdStops(G.plan).length;
  const opt = (k, t, pro, con) => '<button class="evopt' + (pol === k ? ' now' : '') + '" data-act="kdPol" data-v="' + k + '"><b>' + t + (pol === k ? '（而家）' : '') + '</b><ul class="pc2">' + pro.map(x => '<li class="pro">＋ ' + x + '</li>').join('') + con.map(x => '<li class="con">－ ' + x + '</li>').join('') + '</ul></button>';
  return '<div class="stcard kd"><b>鎖匙收貨（未開門放入雪櫃）</b><p class="hint">' + nk + ' 間客畀咗鎖匙或者有後巷收貨位' + (G.plan ? '；聽朝 ' + nx + ' 站會喺開門前到，司機自己開門，凍貨入凍櫃、冷貨入雪櫃、乾貨放廚房，留低送貨單' : '') + '。酒店有收貨區、有人收，唔計。</p>' +
    '<div class="evopts">' + opt('basic', '放低就走', ['每站只多 ' + KD.put + ' 分鐘（放入雪櫃）'], ['冇人簽收：每 100 站約 ' + (KD.dis * (ai ? KD.disAI : 1) * 100).toFixed(1) + ' 單「少咗貨」「貨溶咗」爭拗，每單退 $150 至 $600', '冇溫度記錄，出事講唔清責任；鎖匙冇登記，唔見要賠換鎖'])
    + opt('photo', '影相、探溫、通知客', ['放好貨影相、探溫寫落送貨單、WhatsApp 通知客；鎖匙用鎖匙箱登記', '爭拗少到每 100 站約 ' + (KD.disPhoto * (ai ? KD.disAI : 1) * 100).toFixed(1) + ' 單，唔見鎖匙少七成'], ['每站再多 ' + (ai ? KD.photoAI : KD.photo) + ' 分鐘' + (ai ? '（送貨 AI L3 自動影相同通知）' : '（送貨 AI L3 可以減到 1 分鐘）')]) + '</div>' +
    '<p class="hint">近 4 週：' + (st.n ? st.n + ' 站鎖匙收貨，' + st.nd + ' 單爭拗（退 ' + fmt$(st.cost) + '）' + (st.lost ? '，' + st.lost + ' 間唔見鎖匙' : '') : '未有記錄') + '。數字全部係估。' + (ai ? '' : '送貨 AI L3 會自動影相、記溫度、發到達通知，爭拗再少一半。') + '</p></div>'; }
ACT.kdPol = v => { if (v !== 'basic' && v !== 'photo') return; G.s.kdPol = v; glog('鎖匙收貨改做「' + (v === 'photo' ? '影相、探溫、通知客' : '放低就走') + '」，聽朝排車起計', 'biz', { toast: 1 }); if (G.plan) planEta(); renderPanel(); };
const _bizBody32 = PBODY.biz; PBODY.biz = sub => { const h = _bizBody32(sub); return sub === 'strat' ? kdCardHTML() + h : h; };

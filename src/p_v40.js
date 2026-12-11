/* v0.37.0：揀貨現實化、現金逐日入帳、排車結果固定、排車識避禁區同食飯
   用戶 12-11：「看完整個項目還有什麽你覺得要改善的」→「1，2，3，4可以開始做了，在相應面板加小字説明」
   1. 現金逐日：右上現金唔再係「一星期平均分七份」，按每日送貨量入帳；請人、買車、部署 AI 等一次性收支即日見到（錢仍然係引擎每星期一計）。
   2. 揀貨：一架車同一時間最多 3 個人揀（一條分車位）；執貨同分車位唔夠，多出嚟嘅人慢一半；開咗夜更裝車，裝車會佔倉務時間。
   3. 排車固定計算次數（`PLAN_EV`，p_map.js），估算唔再睇背景路線快取：同一局每次排出嚟一樣。
   4. 排車計埋禁區時段、司機食飯、餐廳收咗工（`ruleAt`、`mealIn`，p_map.js）。 */

/* ---------- 2. 揀貨 ---------- */
const PICK_TK = 3, PICK_CROWD = 0.5;   /* 一架車最多 3 人同時揀；超過執貨位嘅人每人當半個（估） */
function pickCrowdK(n) { const cap = spaceOf(G.s).pick || 1; return n <= cap ? 1 : n / (cap + PICK_CROWD * (n - cap)); }
function pickPid(id) { const o = oById(id); return o && o.part ? o.of : id; }
/* 取代 p_v12 版本（v13 嘅 resequence 照做）：逐條揀貨線派單；每張單只可以一個人揀；同一架車最多 PICK_TK 人同時揀；夜更裝車時，一架車啲貨執晒就由一個倉務去裝 */
function pickCore(day) {
  const P = G.plan && G.plan.day === day ? G.plan : null, rank = {};
  if (P) P.trucks.map((tk, i) => [i, tk.dep]).sort((a, b) => a[1] - b[1]).forEach((x, r) => P.trucks[x[0]].stops.forEach(id => { const pid = pickPid(id); if (rank[pid] === undefined || rank[pid] > r) rank[pid] = r; }));
  const os = G.orders.filter(o => o.day === day && o.st === 'ok').sort((a, b) => (rank[a.id] === undefined ? 99 : rank[a.id]) - (rank[b.id] === undefined ? 99 : rank[b.id]));
  const pk = G.s.staff.filter(p => p.role === 'picker' && !isRest(p, (day + 1) % 7)), n = Math.max(1, pk.length + (G.sc === 'solo' ? 1 : 0)), k = keepOf(G.s, 'wh'), crowd = pickCrowdK(n);
  const lanes = new Array(n).fill(PICK0), act = {}, nl = typeof nlOn === 'function' && nlOn() && P, who = j => pk[j] ? pk[j].name : '你';
  /* 夜更裝車：每架車仲差幾多張單未執 */
  const left = {}, tkOf = {}; if (P) P.trucks.forEach((tk, i) => { tk.nlStart = undefined; tk.nlBy = undefined; if (!tk.stops.length) return; const S = new Set(tk.stops.map(pickPid)); left[i] = S.size; S.forEach(pid => { (tkOf[pid] = tkOf[pid] || []).push(i); }); });
  const LQ = []; let waitTk = 0, loadMin = 0;
  const q = os.slice(); os.forEach(o => { o.pickAt = undefined; });
  for (let guard = 0; (q.length || LQ.length) && guard < 20000; guard++) {
    let j = 0; for (let i = 1; i < n; i++) if (lanes[i] < lanes[j]) j = i; const t = lanes[j];
    const li = LQ.findIndex(L => L.ready <= t);
    if (li >= 0) { const L = LQ.splice(li, 1)[0], tk = P.trucks[L.i]; tk.nlStart = t; tk.nlBy = who(j); lanes[j] = t + L.dur; loadMin += L.dur; continue; }
    const busy = g => g === undefined ? 0 : (act[g] || []).filter(e => e > t).length;
    const qi = q.findIndex(o => busy(rank[o.id]) < PICK_TK);
    if (qi < 0) { const ends = [].concat(...Object.keys(act).map(g => act[g])).filter(e => e > t).concat(LQ.map(L => L.ready).filter(r => r > t)); const nx = ends.length ? Math.min.apply(null, ends) : t + 1; waitTk += nx - t; lanes[j] = nx; continue; }
    const o = q.splice(qi, 1)[0], g = rank[o.id], dur = (2.5 + o.lines * 0.9) * k * crowd;
    o.pickT0 = t; o.pickAt = t + dur; o.picker = who(j); lanes[j] = o.pickAt; if (g !== undefined) (act[g] = act[g] || []).push(o.pickAt);
    if (nl) (tkOf[o.id] || []).forEach(i => { if (--left[i] === 0) { const tk = P.trucks[i], rdy = Math.max.apply(null, tk.stops.map(id => { const x = oById(pickPid(id)); return x && x.pickAt !== undefined ? x.pickAt : PICK0; })) + 5;
      LQ.push({ i, ready: rdy, dur: LOAD_FIX + truckLoad(tk).box * LOAD_BOX }); LQ.sort((a, b) => a.ready - b.ready); } });
  }
  const end = os.length ? Math.max.apply(null, os.map(o => o.pickAt || PICK0)) : PICK0;
  if (P) P.pk = { n, crowd, cap: spaceOf(G.s).pick, perTk: PICK_TK, waitTk: Math.round(waitTk), loadMin: Math.round(loadMin), end, nl: !!nl };
  G.pkInfo = { day, n, crowd, cap: spaceOf(G.s).pick, waitTk: Math.round(waitTk), loadMin: Math.round(loadMin), end, nl: !!nl };
}
pickSched = function (day) {
  pickCore(day); const P = G.plan && G.plan.day === day ? G.plan : null;
  if (P) { loadSched(P); planEta(); }   /* 執貨時間知道咗，再按「執晒先裝」排一次裝車（同 p_v12） */
  if (P && P.auto !== 0) resequence(P);   /* 同 p_v13 */
};
/* 夜更裝車：倉務幾點得閒去裝，車先開始裝 */
const _pickReady40 = pickReady; pickReady = function (tk) { const r = _pickReady40.apply(this, arguments); if (!tk || tk.nlStart === undefined || !(typeof nlOn === 'function' && nlOn())) return r; const s = tk.nlStart >= 1440 ? Math.round(tk.nlStart - 1440) : 0; return Math.max(r, s); };
/* 空間 › 總覽嘅執貨卡講實際效果 */
const _spaceUse40 = spaceUse; spaceUse = function () { const u = _spaceUse40.apply(this, arguments); if (u.pick) { const x = u.pick, kk = pickCrowdK(Math.max(1, x.use));
    x.txt = x.use + ' 個人夜更執貨，執貨同分車位 ' + x.cap + ' 個' + (x.use > x.cap ? '：位唔夠，多出嚟嗰 ' + (x.use - x.cap) + ' 個人當半個計，每張單慢 ' + Math.round((kk - 1) * 100) + '%（估）' : '；一架車同一時間最多 ' + PICK_TK + ' 個人揀（一條分車位，估）'); }
  return u; };
function pickNoteHTML() { const I = G.pkInfo; if (!I) return '';
  return '<p class="hint v40n">揀貨規則（估）：每張單由一個人揀；同一架車同一時間最多 ' + PICK_TK + ' 個人揀（一架車得一條分車位）；執貨同分車位 ' + I.cap + ' 個，多過位嘅人當半個計' + (I.crowd > 1 ? '，今晚 ' + I.n + ' 個人擠住，每張單慢 ' + Math.round((I.crowd - 1) * 100) + '%' : '') + '。' +
    (I.waitTk ? '今晚有 ' + I.waitTk + ' 分鐘係有人得閒但頭幾架車已經滿人，要等或者轉揀後面嘅車。' : '') +
    (I.nl ? '開咗夜更裝車：一架車啲貨執晒就由一個倉務去裝，合共用咗 ' + I.loadMin + ' 分鐘倉務時間，執貨會遲啲完。' : '') + '全部執完：' + hm(Math.round(I.end) % 1440) + '。</p>'; }
const _schedBody40 = PBODY.sched; PBODY.sched = sub => { const h = _schedBody40(sub);
  if (sub === 'pick') return h + pickNoteHTML();
  return (G.plan ? '<p class="hint v40n">排車規則：遲到最緊要，跟住係路程；v0.37.0 起排車亦會避開上落貨禁區時段（旺角、尖沙咀、油麻地、深水埗繁忙時段，每站多 4 分鐘兼有告票機會）、計埋司機出車 6 個鐘後食飯 30 分鐘、唔排餐廳收咗工（一般 18:00）先到嘅站（排唔落就改聽日）。同一局同一晚嘅單，每次排出嚟都一樣（固定計算次數，唔受電腦快慢影響）。</p>' : '') + h; };
const _loadHTML40 = loadHTML; loadHTML = function () { const h = _loadHTML40.apply(this, arguments); return (typeof nlOn === 'function' && nlOn()) ? h + '<p class="hint v40n">夜更裝車用倉務嘅時間：一架車啲貨執晒，就由一個倉務去裝（約 ' + LOAD_FIX + ' 分鐘加每箱 ' + LOAD_BOX + ' 分鐘），佢裝緊車就冇得執貨，所以後面嘅車會遲啲執好（估）。' + (G.pkInfo && G.pkInfo.nl ? '今晚裝車合共 ' + G.pkInfo.loadMin + ' 分鐘。' : '') + '</p>' : h; };

/* ---------- 1. 現金逐日入帳 ----------
   引擎每星期一計晒成個星期（收數、貨款、開支、一次性收支），以前右上每日 18:00 平均行七分一。
   而家：收客數、付貨款同錯單補送跟每日送貨量（`dowK`，星期一最多、冇送貨嗰日 0）；人工、租金等固定開支每日一樣；
   你喺星期中做嘅一次性收支（請人走、買賣車、部署 AI、清貨）即日入右上現金，下星期一引擎正式入帳時唔會再計多次。 */
function cashSplit() { const k = G.s.week + '|' + G.cash0 + '|' + G.s.cash; if (G._cw && G._cw.k === k) return G._cw;
  const h = G.wk || {}, W = G.s.cash - G.cash0, flow = (h.cf || 0) + (h.opex || 0), fixed = W - flow, d0 = G.day - G.day % 7, w = [];
  for (let d = 0; d < 7; d++) w.push(delivDay(d0 + d) ? dowK(d0 + d - 1) : 0);
  const ws = w.reduce((a, b) => a + b, 0); return (G._cw = { k, w, ws, flow, fixed }); }
function cashDayK(d) { const C = cashSplit(); return C.ws ? C.w[d] / C.ws : 1 / 7; }
cashNow = function () { const C = cashSplit(), d = G.day % 7, part = G.t >= 1080 ? d + 1 : d; let f = 0; for (let i = 0; i < part; i++) f += cashDayK(i); return G.cash0 + C.flow * f + C.fixed * part / 7 + (G.s.oneoff || 0); };
todayDelta = function () { const C = cashSplit(); return C.flow * cashDayK(G.day % 7) + C.fixed / 7; };
function ooToday() { return G.s.oneoff || 0; }
const _startWeek40 = startWeek; startWeek = function () { const shown = G && G.s ? G.s.oneoff || 0 : 0; const r = _startWeek40.apply(this, arguments); G.cash0 += shown; G._cw = null; return r; };   /* 上星期已經即日顯示咗嘅一次性收支，唔再攤落今個星期 */
cashWkTip = function () { const h = G.s.hist[G.s.hist.length - 1]; if (!h || !G.cash0 && G.cash0 !== 0) return '';
  const f = v => (v >= 0 ? '+' : '−') + fmtK(Math.abs(v)), C = cashSplit(), oo = G.s.oneoff || 0, coll = h.coll || 0, apPay = h.apPay || 0, opex = h.opex || 0, d = G.day % 7, DN = ['一', '二', '三', '四', '五', '六', '日'];
  const H = G.s.hist, p = H.length > 1 ? H[H.length - 2] : null, bridge = p ? '\n\n點解同利潤唔同：本週利潤 ' + f(h.profit) + '；應收帳' + (h.ar <= p.ar ? '少咗（收返舊數，現金多咗）' : '多咗（客未畀錢，現金少咗）') + ' ' + f(p.ar - h.ar) + '；欠供應商' + (h.ap >= p.ap ? '多咗（遲啲先畀，現金多咗）' : '少咗（還咗貨款）') + ' ' + f(h.ap - p.ap) + '；存貨' + (h.inv <= p.inv ? '少咗（入少咗貨）' : '多咗（入多咗貨）') + ' ' + f(p.inv - h.inv) + '。' : '';
  return '今日（星期' + DN[d] + '）現金變動 ' + f(todayDelta()) + '，18:00 收工入帳。點計：引擎每星期一計晒成個星期；收客數 ' + f(coll) + '、付貨款 ' + f(-apPay) + ' 跟每日送貨量分（今日佔 ' + Math.round(cashDayK(d) * 100) + '%，冇送貨嗰日 0）；人工租金車等開支 ' + f(-opex) + ' 每日一樣。' +
    (oo ? '\n今個星期你做咗嘅一次性收支 ' + f(oo) + '（請人走、買賣車、部署 AI、清貨等）已經即日計入，下星期一引擎正式入帳。' : '') + '\n呢個係現金，唔係利潤：客月結 30–60 日先畀錢，貨款同人工就要即刻畀。' + bridge; };
const _hudTR40 = hudTR; hudTR = function () { const h = _hudTR40.apply(this, arguments); if (G.visit) return h; return h.replace('>本週每日 ', '>今日 '); };
const _moneyBody40 = PBODY.money; PBODY.money = sub => { const h = _moneyBody40(sub); if (sub !== 'week' && sub !== 'cash') return h;
  return '<p class="hint v40n">右上現金逐日入帳：引擎每星期一計晒成個星期嘅錢；收客數同付貨款按每日送貨量分落每一日（單多嘅日郁得多，冇送貨嗰日唔郁），人工租金等每日一樣，每日 18:00 收工入帳。你喺星期中做嘅一次性收支（請人走、買賣車、部署 AI、清貨）即日見到，下星期一正式入帳。' + (G.s.oneoff ? '今個星期已經計入：' + fmt$(G.s.oneoff) + '。' : '') + '</p>' + h; };

/* p_v07b：員工兩個特質、每人士氣、同事關係、食飯病假遲到；限期任務；對手店（v0.7） */

/* ---------- 員工 ---------- */
const TRAITX = { '勤力': { spd: 0.1 }, '細心': { err: -0.1 }, '識揸貨車': {}, '怕新嘢': { aiFear: 8 }, '遲到王': { late: 0.1 }, '人緣好': { rel: 1, mo: 3 }, '識講普通話': {}, '腰唔好': { sick: 0.02, spd: -0.03 }, '脾氣差': { rel: -1.5, mo: -2 }, '頂得順': { load: 0.5 } };
TRAITS.push(['脾氣差', '容易同人嗌交', 0], ['頂得順', '忙都唔會即刻唔開心', 0]);
const TRAIT_N = Object.keys(TRAITX);
const TRAITD = { '脾氣差': '容易同人嗌交', '頂得順': '忙都唔會即刻唔開心' };
function staffInit() {
  G.s.staff.forEach((p, i) => {
    if (!p.tr) { const r = grng(G.s.week * 7 + i * 31 + p.name.length); const a = p.trait || pick2(r, TRAIT_N); let b = p.hid || pick2(r, TRAIT_N); if (b === a) b = TRAIT_N[(TRAIT_N.indexOf(a) + 3) % TRAIT_N.length]; p.tr = [a, b];
      p.rev = p.ramp > 0 ? G.s.week + 2 + Math.floor(r() * 5) : 0; }   /* 新人做兩至六週先知性格；開局嘅老員工一早知 */
    if (p.mo === undefined) p.mo = G.morale === undefined ? 62 : G.morale;
    if (p.absAcc === undefined) p.absAcc = 0;
  });
}
function trKnown(p) { return !p.rev || G.s.week >= p.rev; }
function trHas(p, n) { return p.tr && p.tr.indexOf(n) >= 0; }
function relKey(a, b) { return a < b ? a + '|' + b : b + '|' + a; }
function relOf(a, b) { G.rel = G.rel || {}; return G.rel[relKey(a, b)] || 0; }
function relAdd(a, b, d) { G.rel = G.rel || {}; const k = relKey(a, b); G.rel[k] = clamp((G.rel[k] || 0) + d, -50, 50); }
/* 每人士氣目標：工作量、特質、同事關係、對 AI 嘅驚 */
function moParts(p) {
  const L = staffLoad(p), load = L.cap > 0 ? L.use / L.cap : 0, parts = [];
  parts.push(['基本', 62]);
  const lp = load > 0.9 ? -Math.round((load - 0.9) * 60 / (trHas(p, '頂得順') ? 2 : 1)) : load < 0.6 ? 2 : 0; if (lp) parts.push([load > 0.9 ? '工作量 ' + Math.round(load * 100) + '%' : '唔算忙', lp]);
  if (G.s.ot && (p.role === 'picker' || p.role === 'driver')) parts.push(['要超時', -4]);
  p.tr.forEach(n => { if (TRAITX[n].mo && trKnown(p)) parts.push([n, TRAITX[n].mo]); });
  const d = ALLD.find(x => x.role === p.role && DEPTS.includes(x)), l = d ? lvlOf(G.s, d.id) : 0;
  if (l >= 2) parts.push(['驚 AI 取代', -(trHas(p, '怕新嘢') ? 8 : 3) + (p.moved ? 4 : 0)]);
  const mates = G.s.staff.filter(q => q !== p && ROLES[q.role].pool === ROLES[p.role].pool);
  if (mates.length) { const r = mates.reduce((a, q) => a + relOf(p.name, q.name), 0) / mates.length; if (Math.abs(r) >= 2) parts.push([r > 0 ? '同事夾得來' : '同事唔妥', Math.round(r / 4)]); }
  if (p.cut) parts.push(['被減鐘', -6]);
  if (G.s.week5) parts.push(['五日工作周', 4]);
  if ((G.morale0Adj || 0) !== 0) parts.push(['最近公司嘅事', Math.round(G.morale0Adj)]);
  return parts;
}
function moTarget(p) { return clamp(moParts(p).reduce((a, x) => a + x[1], 0), 5, 98); }
/* 舊嘅 moraleAdd 加減全公司：而家加落每個人，同埋記低「最近公司嘅事」慢慢褪 */
const _moraleAdd = moraleAdd; moraleAdd = function (d, why) { _moraleAdd(d, why); if (!G || !G.s) return; G.morale0Adj = clamp((G.morale0Adj || 0) + d, -30, 30); (G.s.staff || []).forEach(p => { if (p.mo !== undefined) p.mo = clamp(p.mo + d, 5, 98); }); };
function staffWeek() {
  staffInit(); const S = G.s.staff, r = grng(G.s.week * 97 + 5);
  /* 同事關係：同一組做耐會熟；脾氣差、人緣好有影響；間中嗌交 */
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const a = S[i], b = S[j]; if (ROLES[a.role].pool !== ROLES[b.role].pool) continue;
    let d = 1; [a, b].forEach(p => p.tr.forEach(n => { d += TRAITX[n].rel || 0; }));
    if (r() < 0.02 + (trHas(a, '脾氣差') || trHas(b, '脾氣差') ? 0.05 : 0) + (G.s.ot ? 0.02 : 0)) { d -= 14; glog(a.name + ' 同 ' + b.name + ' 嗌交（' + pick2(r, ['為咗邊個執錯貨', '為咗排更', '為咗車位', '為咗邊個遲到要人頂']) + '）', 'staff'); }
    relAdd(a.name, b.name, d); }
  /* 士氣：每週行三成去目標；公司嘅事慢慢褪 */
  S.forEach(p => { const t = moTarget(p); p.mo = clamp(p.mo + (t - p.mo) * 0.3, 5, 98);
    p.spd = clamp(1 + p.tr.reduce((a, n) => a + (TRAITX[n].spd || 0), 0) + (p.mo - 62) / 400, 0.8, 1.2);
    p.absH = p.absAcc || 0; p.absAcc = 0;
    if (p.rev && G.s.week === p.rev) glog(p.name + ' 做咗幾週，大家知佢係「' + p.tr.join('」同「') + '」', 'staff');
    if (p.mo < 28 && !p.leaveW) { p.lowW = (p.lowW || 0) + 1; if (p.lowW >= 3) { p.leaveW = G.s.week + 4; glog(p.name + ' 遞信辭職（士氣好低），一個月通知期', 'staff', { toast: 1 }); } } else p.lowW = 0;
    if (p.leaveW && G.s.week >= p.leaveW) { const k = G.s.staff.indexOf(p); if (k >= 0) { G.s.staff.splice(k, 1); glog(p.name + ' 做完通知期走咗', 'staff', { toast: 1 }); } } });
  G.morale0Adj = (G.morale0Adj || 0) * 0.7;
  if (S.length) G.morale = S.reduce((a, p) => a + p.mo, 0) / S.length;
}
/* 每日：病假、遲到（加落下星期少咗嘅工時） */
function staffDay() {
  if (!G || G.title || !G.s) return; staffInit(); const r = grng(G.day * 131 + 17); G.absToday = {}; G.lateToday = {};
  G.s.staff.forEach(p => { if (G.restToday && G.restToday[p.name]) return;
    const sick = 0.008 + p.tr.reduce((a, n) => a + (TRAITX[n].sick || 0), 0) + (p.mo < 35 ? 0.01 : 0) + (G.s.fatigue || 0) * 0.03;
    if (r() < sick) { G.absToday[p.name] = '病假'; p.absAcc += 8; glog(p.name + '（' + ROLES[p.role].name + '）今日病假', 'staff'); return; }
    const late = 0.012 + p.tr.reduce((a, n) => a + (TRAITX[n].late || 0), 0);
    if (r() < late) { const m = 20 + Math.floor(r() * 70); G.lateToday[p.name] = m; p.absAcc += m / 60; glog(p.name + ' 遲咗 ' + m + ' 分鐘返工', 'staff'); } });
}
/* 食飯：喺更入面，出去食（香港好多人出街食）；3D 收埋 */
const MEAL = { clerk: [1110, 1170], sales: [780, 840], buyer: [780, 840], acct: [810, 870], picker: [120, 150], driver: [630, 660], helper: [630, 660] };
function shiftStart(role) { return { clerk: 780, sales: 540, buyer: 540, acct: 540, picker: 1320, driver: 255, helper: 255 }[role] || 540; }
function offNow(p, t) {
  if (p.role === 'picker' && t >= 1320) { if (isRest(p, (G.day + 1) % 7) || (typeof delivDay === 'function' && !delivDay(G.day + 1))) return '放假'; } else if (G.restToday && G.restToday[p.name]) return '放假';   /* v0.13.3：夜更做聽日嘅貨 */ if (G.absToday && G.absToday[p.name]) return G.absToday[p.name];
  const lm = G.lateToday && G.lateToday[p.name], s0 = shiftStart(p.role); if (lm) { const dt = (t - s0 + 1440) % 1440; if (dt < lm) return '遲到'; }
  const m = MEAL[p.role]; if (m && t >= m[0] && t < m[1]) return '食飯';
  return '';
}
const _dayStart7 = dayStart; dayStart = function () { _dayStart7(); staffDay(); };
/* 左下工時：寫埋病假、遲到、食飯 */
const _hrow7 = hrow; hrow = function (n, sub, use, cap, id) { if (G && G.s && id && id[0] === 's') { const p = G.s.staff[+id.slice(1)]; if (p) { const o = offNow(p, G.t); if (o && o !== '放假' && onShift(p.role, G.t)) sub += ' · ' + o; else if (!onShift(p.role, G.t) && !(G.restToday && G.restToday[p.name])) sub += ' · 未返工'; if (p.leaveW) sub += ' · 通知期'; } } return _hrow7(n, sub, use, cap, id); };
/* 員工面板：「人際同士氣」 */
const _staffSubs7 = PDEF.staff.subs; PDEF.staff.subs = () => { const a = _staffSubs7(); const low = G.s.staff.filter(p => p.mo < 40).length; a.splice(1, 0, ['people', '人際同士氣', low ? low + ' 個唔開心' : '']); return a; };
const _staffBody7 = PBODY.staff; PBODY.staff = sub => {
  if (sub !== 'people') return _staffBody7(sub); staffInit();
  const S = G.s.staff; if (!S.length) return '<p class="empty">冇員工。</p>';
  return '<p class="sub">每人有兩個特質（新人做兩至六週先知），士氣由下面幾樣組成，每週行三成去目標。士氣影響做嘢速度、病假同去留；同組同事做耐會熟，脾氣差嘅易嗌交。</p><div class="pcards">' + S.map((p, i) => { const parts = moParts(p), t = moTarget(p), mates = S.filter(q => q !== p && ROLES[q.role].pool === ROLES[p.role].pool).map(q => [q, relOf(p.name, q.name)]).sort((a, b) => b[1] - a[1]), o = offNow(p, G.t);
    return '<div class="pcard"><div class="pch"><b>' + esc(p.name) + '</b><small>' + ROLES[p.role].name + (p.leaveW ? ' · 通知期' : '') + (o ? ' · ' + o : '') + '</small></div>' +
      '<div class="ptr">' + (trKnown(p) ? p.tr.map(n => '<span class="chip">' + n + '</span>').join('') + '<small>' + p.tr.map(n => TRAITD[n] || (TRAITS.find(x => x[0] === n) || ['', ''])[1]).join('；') + '</small>' : '<span class="chip">未知性格</span><small>做多 ' + (p.rev - G.s.week) + ' 週先知</small>') + '</div>' +
      '<div class="pmo"><span>士氣 <b class="' + (p.mo < 40 ? 'down' : p.mo > 70 ? 'up' : '') + '">' + Math.round(p.mo) + '</b> → ' + Math.round(t) + '</span><span class="pb"><i class="' + (p.mo < 40 ? 'red' : p.mo < 55 ? 'yel' : '') + '" style="width:' + Math.round(p.mo) + '%"></i></span></div>' +
      '<details class="how"><summary>點計</summary><ul class="help">' + parts.map(x => '<li>' + x[0] + '：' + (x[1] > 0 && x[0] !== '基本' ? '+' : '') + x[1] + '</li>').join('') + '<li>做嘢速度 ×' + (p.spd || 1).toFixed(2) + '</li></ul></details>' +
      (mates.length ? '<small class="prel">最夾：' + esc(mates[0][0].name) + '（' + Math.round(mates[0][1]) + '）' + (mates.length > 1 && mates[mates.length - 1][1] <= -5 ? ' · 唔妥：' + esc(mates[mates.length - 1][0].name) + '（' + Math.round(mates[mates.length - 1][1]) + '）' : '') + '</small>' : '') + '</div>'; }).join('') + '</div>';
};
/* 新請嘅人：兩個特質 */
const _hireCV7 = hireCV; hireCV = function (cv) { _hireCV7(cv); const q = G.hireQ[G.hireQ.length - 1]; if (q && q.p) { let b = cv.hid[0]; if (b === cv.seen[0]) b = TRAIT_N[(TRAIT_N.indexOf(b) + 3) % TRAIT_N.length]; q.p.tr = [cv.seen[0], b]; q.p.rev = G.s.week + 3 + Math.floor(grng(G.day + cv.pay)() * 5); q.p.mo = 66; q.p.absAcc = 0; } };

/* ---------- 限期任務 ---------- */
function taskAdd(t) { G.tasks = G.tasks || []; G.tasks.push(Object.assign({ id: (G.taskN = (G.taskN || 0) + 1), st: 'on', start: G.day }, t)); }
function tasksOn() { return (G.tasks || []).filter(t => t.st === 'on' || t.st === 'wait'); }
function taskHTML() {
  if (!G || G.title || G.visit || G.hands) return ''; const L = tasksOn(); if (!L.length) return '';
  return '<div class="tasks glass">' + L.map(t => { const left = t.due - G.day, p = taskProg(t);
    return '<div class="task' + (left <= 3 && t.st === 'on' ? ' urgent' : '') + '"><div class="tkh"><b>' + t.title + '</b><small>' + (t.st === 'wait' ? '等結果 · ' + Math.max(0, t.res - G.day) + ' 日' : '仲有 ' + left + ' 日') + '</small></div><span class="pb"><i style="width:' + Math.round(p[0] * 100) + '%"></i></span><small>' + p[1] + '</small>' + (t.st === 'on' && t.btn ? '<button class="mini" data-act="' + t.btn[0] + '" data-v="' + t.id + '">' + t.btn[1] + '</button>' : '') + '</div>'; }).join('') + '</div>';
}
function taskProg(t) {
  if (t.type === 'trial') { const w = t.weeks || [], ok = w.filter(x => x.ok).length; return [w.length / 4, '第 ' + Math.min(4, w.length + 1) + '／4 週 · 已達標 ' + ok + ' 週（要準時 94%、錯單 2% 以下）' + (w.length ? ' · 上週 ' + (w[w.length - 1].ok ? '達標' : '唔達標') : '')]; }
  if (t.type === 'tender') { const k = tenderK(); return [t.done / (t.need * k), '準備文件 ' + t.done.toFixed(0) + '／' + Math.ceil(t.need * k) + ' 個鐘（老闆時間）' + (lvlOf(G.s, 'tender') ? ' · 投標 AI L' + lvlOf(G.s, 'tender') + ' 幫手' : ' · 投標 AI 可以慳時間')]; }
  return [0, ''];
}
function tenderK() { return [1, 0.6, 0.35, 0.2][lvlOf(G.s, 'tender')]; }
const _hudTL7 = hudTL; hudTL = function () { return _hudTL7() + taskHTML(); };
Object.assign(ACT, {
  tPrep: v => { const t = (G.tasks || []).find(x => x.id === +v); if (!t || t.st !== 'on') return; if (t.lastPrep === G.day) { toast('今日已經準備過，聽日再嚟'); return; } t.lastPrep = G.day; const h = 2; t.done += h; G.ownXHq = (G.ownXHq || 0) + h; t.done = Math.min(t.need * tenderK(), t.done); glog('用咗 2 個鐘準備標書（老闆下星期少 2 個鐘做其他嘢）', 'order'); if (t.done >= t.need * tenderK() - 0.01) { t.st = 'wait'; t.res = G.day + 10; glog('標書交咗，十日後有結果', 'order', { toast: 1 }); } }
});
function tasksDay() {
  if (!G || G.title) return; (G.tasks || []).forEach(t => {
    if (t.type === 'tender') {
      if (t.st === 'on' && lvlOf(G.s, 'tender') >= 2) { t.done = Math.min(t.need * tenderK(), t.done + 0.5); if (t.done >= t.need * tenderK() - 0.01) { t.st = 'wait'; t.res = G.day + 10; glog('投標 AI 幫手備好文件，標書交咗', 'order', { toast: 1 }); } }
      if (t.st === 'on' && t.due - G.day === 3 && !t.warn) { t.warn = 1; glog('提醒：' + t.title + ' 仲有三日截標，文件未齊', 'order', { toast: 1 }); if (typeof sfx === 'function') sfx('alert'); }
      if (t.st === 'on' && G.day >= t.due) { t.st = 'fail'; glog(t.title + '：截標前文件未齊，交唔到', 'order', { toast: 1 }); }
      if (t.st === 'wait' && G.day >= t.res) { const p = 0.3 + 0.1 * lvlOf(G.s, 'tender') + (G.wk.exp - 70) / 200; if (grng(t.id * 77 + G.day)() < p) { t.st = 'ok'; G.s.cust.canteen += 2; syncCusts(G.wk); xpAdd(200, '中標'); popQ('<p class="evtag">限期任務完成</p><h2>中標：' + t.title + '</h2><p>兩間飯堂由下星期起向你入貨，合約一年，月結 30 日。</p><div class="mbtns"><button class="pill pri" data-act="closeM">好</button></div>'); } else { t.st = 'fail'; glog(t.title + '：冇中標（評分輸咗畀價錢更平嘅對手）', 'order', { toast: 1 }); } }
    }
  });
}
function tasksWeek() {
  (G.tasks || []).forEach(t => { if (t.type !== 'trial' || t.st !== 'on') return; const h = G.s.hist[G.s.hist.length - 1]; if (!h) return;
    const ok = 1 - h.lateRate >= 0.94 && h.errRate <= 0.02; t.weeks = t.weeks || []; t.weeks.push({ w: h.w, ok: ok });
    if (t.weeks.length >= 4) { const n = t.weeks.filter(x => x.ok).length; if (n >= 3) { t.st = 'ok'; G.s.cust.hotel += 1; syncCusts(G.wk); xpAdd(250, '酒店試單成功'); popQ('<p class="evtag">限期任務完成</p><h2>酒店試單成功</h2><p>四週入面 ' + n + ' 週達標，酒店簽咗一年合約。</p><div class="mbtns"><button class="pill pri" data-act="closeM">好</button></div>'); } else { t.st = 'fail'; G.s.rep = Math.max(5, G.s.rep - 1); popQ('<p class="evtag">限期任務失敗</p><h2>酒店試單唔成功</h2><p>四週得 ' + n + ' 週達標，酒店轉咗第二間。可以喺 AI 面板睇送貨同收單點改善準時同錯單。</p><div class="mbtns"><button class="pill pri" data-act="closeM">知道</button></div>'); } } });
}
const _dayStart7b = dayStart; dayStart = function () { _dayStart7b(); tasksDay(); rivalDay(); };
/* 酒店查詢：答應之後變做四週試單（唔再即刻有客） */
EVN.bigCust.make = (m0 => () => { const m = m0(); if (!/酒店/.test(m.t)) return m;
  m.o[0] = { l: '接，試單四週', pro: '做得好就簽一年', con: '06:30 前送到，錯唔得', f: () => { taskAdd({ type: 'trial', title: '酒店試單', due: G.day + 28, btn: ['openP2', '睇送貨排程'] }); return '開咗四週試單，左邊有進度。'; } };
  m.o[1] = { l: '試單，但要 30 日數期', pro: '現金流好啲', con: '佢可能唔肯', f: () => { if (grng(G.s.week * 3)() < 0.5) { taskAdd({ type: 'trial', title: '酒店試單（30 日數期）', due: G.day + 28, btn: ['openP2', '睇送貨排程'] }); return '佢肯 30 日，開咗四週試單。'; } return '佢唔肯，搵咗第二間。'; } };
  return m; })(EVN.bigCust.make);
Object.assign(ACT, { openP2: () => openP('sched', 'deliver') });
/* 標書邀請 */
const TENDV = [['院舍食材供應招標', '社署資助嘅兩間安老院舍公開招標，要一年食材供應'], ['學校午膳食材招標', '兩間津貼中學嘅午膳承辦商招標，要一年凍肉同乾貨供應'], ['醫院職員飯堂招標', '一間醫院職員飯堂嘅營辦商招標食材供應商，要一年合約']];
EVENTS.push({ id: 'tenderInv', w: 2, when: () => G.s.week > 3 && !tasksOn().some(t => t.type === 'tender') && custTotal(G.s) > 20, make: () => { const v = TENDV[Math.floor(grng(G.day * 19 + 7)() * TENDV.length)]; return {
  t: v[0], b: v[1] + '，十四日後截標。標書要報價表、食物安全計劃、送貨安排同過往客戶證明（估：老闆要用約 12 個鐘準備）。', ai: lvlOf(G.s, 'tender') >= 2 ? '投標 AI 會讀標書、列要求、出初稿，老闆只要覆核。' : '投標崗位（增加收入）L2 會讀標書出初稿，慳大部分準備時間。',
  o: [{ l: '投', pro: '中咗有兩間院舍一年', con: '老闆要用時間準備', f: () => { taskAdd({ type: 'tender', title: v[0].replace('招標', '標書'), due: G.day + 14, need: 12, done: 0, btn: ['tPrep', '今日準備 2 個鐘'] }); return '左邊有標書進度，每日可以撳「準備」。'; } },
    { l: '唔投', pro: '唔使用時間', con: '少咗機會', f: () => '冇投。' }, { l: '交畀營業跟', pro: '老闆唔使做', con: '營業工時多、文件質素差啲', f: () => { taskAdd({ type: 'tender', title: v[0].replace('招標', '標書') + '（營業跟）', due: G.day + 14, need: 18, done: 9, btn: ['tPrep', '今日準備 2 個鐘'] }); return '營業做咗一半，老闆仲要補。'; } }] }; } });
EVN.tenderInv = EVENTS[EVENTS.length - 1];

/* ---------- 對手店（睇得見，會擴張、會出事） ---------- */
function rivalInit() { if (G.rv) return; G.rv = { n: '鴻昌連鎖食材', br: 3, ai: 0, px: 0.05, shut: 0, news: [{ w: G.s.week, t: '對手喺九龍東有三間倉，價錢平你約 5%（估）' }] }; }
function rvNews(t, k) { G.rv.news.unshift({ w: G.s.week, t: t }); G.rv.news.length = Math.min(G.rv.news.length, 12); glog('對手：' + t, 'event', k ? { toast: 1 } : null); }
function rivalWeek() {
  rivalInit(); const R = G.rv, r = grng(G.s.week * 59 + 3);
  if (R.shut && G.s.week >= R.shut) { R.shut = 0; rvNews(R.n + ' 重新開業'); }
  if (R.shut) return;
  if (r() < 0.07 && R.br < 9) { R.br++; tmpAdd('churn', 1.04, 4); rvNews(R.n + ' 開第 ' + R.br + ' 間倉，喺你嗰區搶客（之後四週流失多少少）', 1); }
  if (!R.ai && G.s.week > 10 && r() < 0.05) { R.ai = 1; rvNews(R.n + ' 推出 AI 落單同自動對帳，回覆快過你', 1); }
  if (r() < 0.035) { const ev = pick2(r, [['食物安全', '一批凍肉驗出超標，食環署勒令停售兩週'], ['欠薪', '欠司機人工，十幾個司機罷駛'], ['車禍', '一架凍車喺高速公路翻側，送貨大亂']]);
    R.shut = G.s.week + 2; const n = 1 + Math.floor(r() * 3), ty = pick2(r, ['cha', 'cha', 'west', 'jau']); G.s.cust[ty] = (G.s.cust[ty] || 0) + n; syncCusts(G.wk);
    rvNews(R.n + ev[1] + '（' + ev[0] + '）。有 ' + n + ' 間' + CT[ty].name + '轉咗嚟搵你', 1); }
  if (R.px > 0.02 && r() < 0.04) { R.px -= 0.01; rvNews(R.n + ' 原料成本升，減少咗折扣'); }
}
function rivalDay() { }
const _weekHooks7b = weekHooks; weekHooks = function (when) { if (G && when === 'pre' && !G.title) staffInit(); _weekHooks7b(when); if (G && when === 'post' && !G.title) { staffWeek(); tasksWeek(); rivalWeek(); } };
const _bizSub7 = PBODY.biz; PBODY.biz = sub => {
  if (sub !== 'rival') return _bizSub7(sub); rivalInit(); const R = G.rv;
  return '<p class="sub">連鎖對手（虛構）會擴張、推 AI、出事。佢出事嗰陣，佢啲客會搵你；佢開新倉，你嗰區流失會多啲。3D 街對面嘅大招牌就係佢。</p><div class="kcs"><div class="kc"><span>對手倉數</span><b>' + R.br + ' 間</b><i>' + (R.shut ? '停業中' : '營業中') + '</i></div><div class="kc"><span>價錢比你</span><b>平 ' + Math.round(R.px * 100) + '%</b><i>估</i></div><div class="kc"><span>AI 落單</span><b>' + (R.ai ? '有' : '未有') + '</b><i>' + (R.ai ? '24 小時自動確認' : '') + '</i></div></div><h3>近況</h3><ul class="help">' + R.news.map(x => '<li>第 ' + x.w + ' 週：' + x.t + '</li>').join('') + '</ul>';
};

/* ---------- 生意面板：商業模式分頁 ---------- */
const _bizSubs7 = PDEF.biz.subs; PDEF.biz.subs = () => _bizSubs7().concat([['model', '商業模式', MODELS[G.s.model].name], ['flow', '收入線流程', '']]);
const _bizSub7b = PBODY.biz; PBODY.biz = sub => {
  if (sub !== 'model') return _bizSub7b(sub);
  const PRO = { deliver: [['＋ 熟手，客習慣', 1], ['－ 數期長，現金壓力大', 0]], platform: [['＋ 單有格式，收單快', 1], ['＋ 生意多約一成（估）', 1], ['－ 平台抽 4% 佣', 0], ['－ 同區比價，毛利少 1 個百分點', 0]], process: [['＋ 三成貨幫客切、醃、分包，毛利高', 1], ['－ 要食物製造廠牌照同裝修（$6 萬）', 0], ['－ 倉務工時多兩成半', 0]], cashcarry: [['＋ 現金即找，冇數期', 1], ['－ 客少一半', 0], ['－ 要地舖同泊車位', 0]] };
  return '<p class="sub">轉商業模式下星期一生效。對照店會跟你轉（佢唔用 AI，但商業決定一樣）。</p><div class="stcards">' + Object.keys(MODELS).map(k => { const why = modelOK(k), on = G.s.model === k, q = G.modelQ === k;
    return '<div class="stcard' + (on ? ' on' : '') + '"><b>' + MODELS[k].name + (on ? '（而家）' : q ? '（下星期一）' : '') + '</b><small>' + MODELS[k].desc + '</small><ul class="pc">' + PRO[k].map(x => '<li class="' + (x[1] ? 'pro' : 'con') + '">' + x[0] + '</li>').join('') + '</ul>' + (on ? '' : '<button class="mini" data-act="set" data-k="modelQ" data-v="' + k + '"' + (why && !q ? ' disabled title="' + why + '"' : '') + '>' + (q ? '取消' : why || '轉做呢個' + (MODEL_COST[k] ? ' · ' + fmt$(MODEL_COST[k]) : '')) + '</button>') + '</div>'; }).join('') + '</div>';
};

/* v0.33.0：用戶「有些時間要改成"第二天"xxx時間，不然這樣看很困惑。而且下午更司機需要聘用進員工，司機要可以調整為凌晨更/下午更，而且現在那個有車隊的ui叫"空間"有點奇怪，改爲全名。同時在車隊建議那裏提供一個司機和車輛的平衡建議，讓我不會有太多司機或者閑置車輛」
   1. 晚上睇緊聽朝嘅排程（G.day === 排程日）：地圖站名下面、排程收貨時限寫「第二日 10:30 前」。
   2. 司機分凌晨更（04:00 起，朝早送貨）同下晝更（12:00–21:00，接第二轉同隔日貨下晝轉）：員工名單每個司機可以改更；請司機時揀新人返邊更。
   3. dock「空間」改做「空間同車隊」。
   4. 空間同車隊 › 車隊頂加「司機同車嘅平衡」：聽朝要幾多架車、每日平均有幾多個凌晨更司機返工、幾多架車冇人揸、幾多個司機冇車揸、下晝轉要幾多個下晝更，同埋建議請人、轉更、開替更或者賣車。 */
function nextDayView() { const P = G.plan; return !!(P && P.day === G.day); }
const _winTxt33 = winTxt; winTxt = function (o, c) { if (o && o.pre) return nextDayView() ? '隔日貨 第二日 ' + hm(o.winT || PRE.win) + ' 前（後日朝早先用）' : '隔日貨 ' + hm(o.winT || PRE.win) + ' 前（聽朝先用）';   /* v0.35.4：講清楚幾時要用，送唔切會改聽朝送 */ const s = _winTxt33.apply(this, arguments); return nextDayView() ? s.replace(/^(要 |乾貨 )/, '$1第二日 ') : s; };
/* 3. dock 名 */
(function () { const d = DOCK.find(x => x[0] === 'space'); if (d) d[1] = '空間同車隊'; })();
/* 2. 司機改更 */
function shiftOf(p) { return p.pm ? '下晝更（12:00–21:00）' : '凌晨更（' + hm(typeof loadStart === 'function' ? loadStart() : 255) + ' 起）'; }
ACT.drvSh = v => { const p = G.s.staff[+v]; if (!p || p.role !== 'driver') return; const am = G.s.staff.filter(x => x.role === 'driver' && !x.pm && x !== p).length;
  if (!p.pm && !am && !SCEN[G.sc].owner.drive) { toast('冇其他凌晨更司機，朝早冇人揸車；先請多個司機'); return; }
  p.pm = p.pm ? 0 : 1; glog(p.name + ' 改做' + shiftOf(p) + '，今晚排車起計', 'staff', { toast: 1 }); if (G.plan && typeof replanIf === 'function') replanIf(p.name + ' 改更'); renderPanel(); };
const _staffBody33 = PBODY.staff; PBODY.staff = sub => { let h = _staffBody33(sub);
  if (!sub || sub === 'list') G.s.staff.forEach((p, i) => { if (p.role !== 'driver') return; h = h.replace('data-act="retrain" data-v="' + i + '">改職責</button>', 'data-act="retrain" data-v="' + i + '">改職責</button><button class="mini" data-act="drvSh" data-v="' + i + '" data-tip="而家：' + shiftOf(p) + '">' + (p.pm ? '改返凌晨更' : '改下晝更') + '</button>'); });
  if (sub === 'hire') { const i = h.indexOf('<div class="stcard relief">'); const card = hireShiftHTML(); h = i >= 0 ? h.slice(0, i) + card + h.slice(i) : card + h; }
  return h; };
function hireShiftHTML() { const pm = !!G.hirePm, nA = G.s.staff.filter(p => p.role === 'driver' && !p.pm).length, nP = G.s.staff.filter(p => p.role === 'driver' && p.pm).length;
  return segCardHTML({ cls: 'hsh', t: '新請司機返邊更', sub: '而家凌晨更 ' + nA + ' 個、下晝更 ' + nP + ' 個。請咗之後喺「名單」都可以逐個改更。', act: 'hirePm', cur: pm ? 1 : 0,
    opts: [{ v: 0, l: '凌晨更（朝早送貨）', pro: ['朝早送貨嘅車多一個人揸，遲到少'], con: ['04:00 前返工冇公共交通，要報銷的士、老闆接或者自己搞（空間同車隊 › 上落貨位）'] },
      { v: 1, l: '下晝更（12:00–21:00）', pro: ['接手第二轉同隔日貨下晝轉：朝早司機返倉就收工，唔使做十三四個鐘、少補水', '正常鐘數返工，易請人'], con: ['朝早送貨唔會用佢；冇第二轉或者下晝轉就冇嘢做'] }],
    hint: '下晝更月薪同凌晨更一樣（約 ' + fmt$(PM_PAY) + '，估）。' }); }
ACT.hirePm = v => { G.hirePm = +v ? 1 : 0; renderPanel(); };
const _hireCV33 = hireCV; hireCV = function (cv) { const n0 = G.hireQ.length, r = _hireCV33.apply(this, arguments); const q = G.hireQ[G.hireQ.length - 1];
  if (G.hireQ.length > n0 && q && q.p && q.p.role === 'driver' && G.hirePm) { q.p.pm = 1; glog(q.p.name + ' 請咗做下晝更司機（12:00–21:00），下星期一返工', 'staff'); } return r; };
/* 司機工時頁：「請一個下晝更司機」改去員工請人 */
const _pmDrvHTML33 = pmDrvHTML; pmDrvHTML = function () { return _pmDrvHTML33().replace('<button class="mini" data-act="pmHire">請一個下晝更司機</button>', '<button class="mini" data-act="hirePmGo">去員工請下晝更司機</button>').replace('<button class="mini ghost" data-act="pmFire">少一個</button>', '<button class="mini ghost" data-act="openP" data-v="staff">喺員工名單改更</button>'); };
ACT.hirePmGo = () => { G.hirePm = 1; openP('staff', 'hire'); G.cvs = genCVs('driver'); renderPanel(); };
/* 4. 司機同車嘅平衡 */
function balCalc() { const s = G.s, V = s.veh.length, ds = s.staff.filter(p => p.role === 'driver'), dA = ds.filter(p => !p.pm), dP = ds.filter(p => p.pm), own = SCEN[G.sc].owner.drive ? 1 : 0;
  const d0 = G.plan ? G.plan.day : G.day; let sum = 0, nd = 0, minA = 99; for (let k = 0; k < 7; k++) { const d = d0 + k; if (typeof delivDay === 'function' && !delivDay(d + 1)) continue; const r = driversFor(d); const n = r.n - (r.relief || 0); sum += n; nd++; minA = Math.min(minA, n); }
  const avgA = nd ? sum / nd : dA.length + own, need = typeof truckNeed === 'function' && G.plan ? truckNeed(G.plan.day).need : null, P = G.plan;
  const used = P ? P.trucks.filter(t => !t.hire && t.stops.length).length : null, t2 = P ? P.trucks.filter(t => t.t2 !== undefined || t.pmRun).length : 0;
  const H = s.hist.slice(-4), late = H.length ? H.reduce((a, h) => a + (h.lateRate || 0), 0) / H.length : 0;
  const idleV = Math.max(0, V - avgA), idleD = Math.max(0, avgA - V), spare = V >= 6 ? 1 : 0;
  return { V, dA: dA.length, dP: dP.length, own, avgA, minA: minA === 99 ? avgA : minA, need, used, t2, late, idleV, idleD, spare }; }
function balAdvice(B) { const A = [], car = k => k + ' 架', ppl = k => k + ' 個', pay = PM_PAY;
  const short = B.need != null && B.need > Math.min(B.V, B.avgA) + 0.5;
  if (B.idleV >= 0.5) { const n = Math.round(B.idleV);
    if (short || B.late > 0.08) A.push({ lv: 'warn', t: '平均每日約 ' + car(n) + '車冇人揸，但車唔夠用', d: '近 4 週遲到 ' + (B.late * 100).toFixed(0) + '%' + (B.need != null ? '，聽朝估要 ' + B.need + ' 架車' : '') + '。請 ' + ppl(n) + '凌晨更司機（每月約 ' + fmt$(n * pay) + '），或者開替更司機只喺有人放假嗰日先畀錢。', go: ['staff', 'hire', '去請司機'] });
    else if (n - B.spare >= 1) A.push({ lv: 'info', t: '車多過司機：平均每日約 ' + car(n) + '冇人揸', d: '遲到唔高，車冇用盡。可以賣 ' + car(n - B.spare) + (B.spare ? '（留一架後備，壞車時頂）' : '') + '，慳牌費、保險、保養同車位；或者轉做下晝轉用。', go: null });
    else A.push({ lv: 'ok', t: '多咗一架車做後備', d: '平均每日一架冇人揸，可以當壞車或者有人放假嘅後備，唔使賣。', go: null }); }
  if (B.idleD >= 0.5) { const n = Math.round(B.idleD);
    A.push({ lv: short || B.late > 0.08 ? 'warn' : 'info', t: '司機多過車：平均每日約 ' + ppl(n) + '冇車揸', d: short || B.late > 0.08 ? '車唔夠用（遲到 ' + (B.late * 100).toFixed(0) + '%），買 ' + car(n) + '車可以即刻用到呢啲司機。' : '可以將 ' + ppl(n) + '改做下晝更接第二轉，或者改職責做跟車、倉務。', go: ['staff', 'list', '去員工名單'] }); }
  if (B.dP > B.t2 && B.dP) A.push({ lv: 'info', t: '下晝更司機多過下晝轉', d: '有 ' + ppl(B.dP) + '下晝更，但聽朝得 ' + B.t2 + ' 架車行下晝轉。開「隔日貨下晝送」或者「下晝第二轉」先有嘢做，或者改返凌晨更。', go: ['biz', 'strat', '睇隔日貨下晝送'] });
  if (!B.dP && B.t2 >= 2) A.push({ lv: 'info', t: '第二轉要朝早司機做', d: '聽朝 ' + car(B.t2) + '車行下晝轉，全部由凌晨更司機兼做，做到十二三個鐘要補水、易攰。請一個下晝更司機或者將一個凌晨更改過去。', go: ['staff', 'hire', '去請下晝更'] });
  if (B.minA < B.avgA - 0.9) A.push({ lv: 'info', t: '有啲日子少人：最少得 ' + Math.round(B.minA) + ' 個返工', d: '輪休或者五日工作周令某幾日車停喺倉；開替更司機（員工 › 請人同買車）可以頂。', go: ['staff', 'hire', '睇替更司機'] });
  if (B.need != null && B.need > B.V + 0.5 && B.idleV < 0.5 && B.idleD < 0.5) { const n = Math.round(B.need - B.V); A.push({ lv: B.late > 0.08 ? 'warn' : 'info', t: '車同司機都唔夠：聽朝估要 ' + B.need + ' 架，得 ' + B.V + ' 架', d: '近 4 週遲到 ' + (B.late * 100).toFixed(0) + '%。要加就車同司機一齊加（' + n + ' 架車、' + n + ' 個司機，司機每月約 ' + fmt$(n * pay) + '）；平啲嘅做法係開隔日貨下晝送、下晝第二轉、外判遠區或者日租車連司機。', go: ['space', 'slot', '睇時段運力'] }); }
  if (!A.length) A.push({ lv: 'ok', t: '司機同車大致平衡', d: '每日返工嘅凌晨更司機同車數差唔多，冇大量閒車或者閒人。', go: null });
  return A; }
function balHTML() { const B = balCalc(), A = balAdvice(B), lvc = { warn: 'amb', info: 'info', ok: 'ok' };
  return '<div class="stcard bal"><b>司機同車嘅平衡</b><div class="kcs"><div class="kc"><span>自己車</span><b>' + B.V + ' 架</b><i>' + (B.used != null ? '聽朝出 ' + B.used + ' 架' : '') + '</i></div><div class="kc"><span>凌晨更司機</span><b>' + B.dA + ' 個</b><i>每日平均返工 ' + B.avgA.toFixed(1) + (B.own ? '（連你自己）' : '') + '</i></div><div class="kc"><span>下晝更司機</span><b>' + B.dP + ' 個</b><i>聽朝下晝轉 ' + B.t2 + ' 架</i></div><div class="kc"><span>聽朝估要</span><b>' + (B.need != null ? B.need + ' 架' : '–') + '</b><i>近 4 週遲到 ' + (B.late * 100).toFixed(1) + '%</i></div></div>' +
    A.map(x => '<div class="hint1 ' + lvc[x.lv] + '"><b>' + x.t + '</b><p>' + x.d + '</p>' + (x.go ? '<button class="mini" data-act="hintGo" data-v="' + x.go[0] + '" data-k="' + x.go[1] + '">' + x.go[2] + '</button>' : '') + '</div>').join('') +
    '<p class="hint">「每日平均返工」用未來 7 個送貨日嘅休息同已知病假計，唔計替更；「聽朝估要」用收貨時限同每站分鐘估（同時段運力一樣）。全部係估算。</p></div>'; }
const _spaceBody33 = PBODY.space; PBODY.space = sub => { const h = _spaceBody33(sub); return sub === 'fleet' ? balHTML() + h : h; };

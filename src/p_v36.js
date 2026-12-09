/* v0.35.0：用戶「如果上下午更的司機有了的話，可以盡量讓對應數量的凌晨更的司機把車開回來（工時到了），然後再派下午更的上去，不需要讓一個司機做15小時。司機最多能做12小時吧，之後强制休息。因此你要安排配貨。而且你把時間表改成類似圖片這種，顔色可以區分工種」（圖：補習社週曆，日子做欄、時段做行，每格一張有色邊卡）
   1. 司機每日最多 12 個鐘（上限選項得 10／11／12），做滿強制收工。
   2. 換更配貨（`pmCrew` 重寫）：有幾多個下晝更司機，就揀幾多架做得最長嘅車：已經有下晝轉嘅直接由下晝更接；冇嘅就將佢條路線拆開：前半由凌晨更送完返倉收工，後半嘅貨喺倉重新配好（裝貨），12:00 下晝更返工接手送。
      拆喺邊個站：試幾個返倉時間（09:30 至 13:00），揀遲到同冇送到最少、凌晨更唔超過 12 個鐘嗰個。
   3. 冇人接嘅超時站（`capCut`）：先試搬去有空位嘅下晝更車；搬唔到就當冇送到（「司機做滿 12 個鐘要收工」），改聽日。
   4. 員工 › 更表改做週曆：日子做欄，時段做行（凌晨 04:15、朝早 09:00、下晝 12:00、13:00、夜更 22:00），每人一張有色邊卡（顏色跟工種，同左下工時表一樣），休息嘅人列喺最底「休息」一行；撳卡將嗰個人嘅休息日改去嗰日。 */
DRV_OPT.length = 0; DRV_OPT.push(10, 11, 12);
const DRV_CAP = 12;
const _drvMax36 = drvMax; drvMax = function () { return Math.min(DRV_CAP, _drvMax36()); };
const SPLIT_T = [570, 600, 630, 660, 690, 720, 750, 780];
function tkLateCost(tk) { let c = 0; tk.stops.forEach(id => { const o = oById(id); if (!o) return; if (o.undel) c += 60; else if (o.lateW) c += 20 + Math.max(0, (o.arr || 0) - (o.winT || 0)) * 0.2; }); return c; }
function tkMornH(tk) { const x = drvShift(tk); if (!x) return 0; if (tk.t2 === undefined) return x.h; const e = (tk.tl || []).find(y => y.k === 'w' && /裝/.test(y.lab || '')); return e ? (e.t0 - x.s0) / 60 : x.h; }
function mkT2(tk, k, nm) { const L = tk.stops.slice(k).map(oById).filter(Boolean), bx = boxesOf(L); tk.t2 = k; tk.ev = (tk.ev || []).filter(e => !e.t2);
  const min = Math.round(T2_LOAD + bx.box * 0.3); tk.ev.push({ k: 'load', idx: k, min, lab: '返倉換更、重新裝貨', lab0: '返倉換更、重新裝貨', t2: 1, split: 1, fromT: Math.max(0, PM_START - min) }); tk.pmD = nm; tk.split = 1; }
pmCrew = function (P) { if (!P || typeof pmDrivers !== 'function') return; const L = pmDrivers();
  P.trucks.forEach(tk => { delete tk.pmD; delete tk.pmAt; if (tk.split) { delete tk.t2; tk.ev = (tk.ev || []).filter(e => !e.split); delete tk.split; } (tk.ev || []).forEach(e => { if (e.t2) { if (e.lab0 === undefined) e.lab0 = e.lab; e.lab = e.lab0; delete e.fromT; } }); if (tk.drv0) { tk.drv = tk.drv0; delete tk.drv0; } });
  planEta(); if (L.length) {
    const cand = P.trucks.filter(tk => !tk.hire && tk.stops.length).map(tk => ({ tk, h: tk.pmRun ? 99 : (drvShift(tk) || { h: 0 }).h })).sort((a, b) => b.h - a.h);
    let j = 0; for (const { tk, h } of cand) { if (j >= L.length) break; const nm = L[j].name;
      if (tk.pmRun) { tk.pmD = nm; tk.drv0 = tk.drv; tk.drv = nm; tk.dep = Math.max(tk.dep || 0, PM_START); j++; continue; }
      if (tk.t2 !== undefined) { const e = tk.ev.find(y => y.t2); tk.pmD = nm; if (e) { e.lab = (e.lab0 || '返倉裝貨') + '，換更：下晝更 ' + nm + ' 接手'; e.fromT = Math.max(0, PM_START - e.min); } j++; continue; }
      if (h < 8.5 || tk.stops.length < 4) continue;   /* 做唔夠 8 個半鐘唔使換更 */
      /* 試唔同返倉時間：拆喺第一個預計 ≥ T 先到嘅站 */
      const base = tkLateCost(tk), arr = tk.stops.map(id => (oById(id) || {}).arr || 0); let best = null; const tried = {};
      for (const T of SPLIT_T) { const k = arr.findIndex(a => a >= T); if (k < 2 || k >= tk.stops.length || tried[k]) continue; tried[k] = 1;
        mkT2(tk, k, nm); planEta(); const mh = tkMornH(tk), c = tkLateCost(tk) + Math.max(0, mh - drvMax()) * 200; if (!best || c < best.c) best = { k, c, mh };
        delete tk.t2; tk.ev = tk.ev.filter(e => !e.split); delete tk.pmD; delete tk.split; }
      planEta(); if (best && (best.c <= base + 40 || h > drvMax())) { mkT2(tk, best.k, nm); const e = tk.ev.find(y => y.split); e.lab = '返倉換更、重新裝貨：凌晨更收工，下晝更 ' + nm + ' 接手'; j++; } }
    planEta(); }
  capCut(P); };
/* 超過 12 個鐘嘅站：搬去有空位嘅下晝更車，搬唔到就冇送到 */
function capEndOf(tk, part) { const s0 = drvStart(); return part === 'pm' ? PM_START + drvMax() * 60 : s0 + drvMax() * 60; }
function capOver(tk) { const out = [], d0 = depotNode(); if (tk.hire) return out; const pmK = tk.pmD && tk.t2 !== undefined ? tk.t2 : (tk.pmRun && tk.pmD ? 0 : 99999);
  tk.stops.forEach((id, i) => { const o = oById(id); if (!o) return; const c = custOf(o); const back = c ? legMin(custNode(c), d0) : 20, end = capEndOf(tk, i >= pmK ? 'pm' : 'am');
    if ((o.leave || o.arr || 0) + back > end) out.push(o); }); return out; }
function capCut(P) { if (!P) return; planEta(); const pmT = P.trucks.filter(t => t.pmD && t.t2 !== undefined && !t.hire); let moved = 0; P.cutIds = P.cutIds || [];
  P.trucks.forEach(tk => { const over = capOver(tk); if (!over.length) return; const end = capEndOf(tk, 'am');
    over.forEach(o => { const H = o.undel ? null : pmT.find(h => h !== tk && t2Fits(o, h) && t2CapOK(h, h.stops.slice(h.t2).map(oById).filter(Boolean).concat([o])) && (h.ret || 0) + 30 < capEndOf(h, 'pm'));
      tk.stops = tk.stops.filter(x => x !== o.id);
      if (H) { H.stops.push(o.id); o.truck = P.trucks.indexOf(H); moved++; planEta(); }
      else { const was = o.undel; o.capCut = 1; o.undel = 1; if (!was || !o.rej) o.rej = '司機做滿 ' + drvMax() + ' 個鐘要收工'; o.eta = end; if (P.cutIds.indexOf(o.id) < 0) P.cutIds.push(o.id); } }); planEta(); });
  P.cap = { moved, cut: P.cutIds.length }; if (!G.title && P.cutIds.length) glog('司機做滿 ' + drvMax() + ' 個鐘要收工：' + P.cutIds.length + ' 站冇人送，改聽日' + (moved ? '；' + moved + ' 站搬咗去下晝更車' : '') + '。請下晝更司機或者開替更可以減少', 'order'); }
const _schedBody36 = PBODY.sched; PBODY.sched = sub => { const h = _schedBody36(sub), P = G.plan; if ((sub && sub !== 'deliver') || !P || !(P.cutIds || []).length) return h;
  const L = P.cutIds.map(oById).filter(Boolean); return '<div class="pmode bad"><b>' + L.length + ' 站冇人送</b>：司機做滿 ' + drvMax() + ' 個鐘要收工（' + L.slice(0, 6).map(o => { const c = custOf(o); return c ? esc(c.name) : '#' + o.id; }).join('、') + (L.length > 6 ? ' 等' : '') + '），會改聽日送。請下晝更司機（換更配貨）、開替更或者隔日貨下晝送可以減少。</div>' + h; };
/* ---------- 4. 更表週曆 ---------- */
const RS_SLOTS = [{ k: 'am', t: '凌晨', at: () => hm(typeof drvStart === 'function' ? drvStart() : 255), f: p => (p.role === 'driver' && !p.pm) || p.role === 'helper' },
  { k: 'day', t: '朝早', at: () => '09:00', f: p => ['sales', 'buyer', 'acct'].includes(p.role) }, { k: 'pm', t: '下晝', at: () => '12:00', f: p => p.role === 'driver' && p.pm },
  { k: 'clerk', t: '下晝', at: () => '13:00', f: p => p.role === 'clerk' }, { k: 'night', t: '夜更', at: () => '22:00', f: p => p.role === 'picker' }];
const RS_ICON = { driver: '車', helper: '跟', picker: '倉', clerk: '單', sales: '營', buyer: '採', acct: '數' };
function rsCard(p, i, d, edit) { const col = ROLE_COL[p.role] || '#888', can = edit && !(d % 7 === 6 && !G.s.days7);
  return '<div class="rcard' + (can ? ' ed' : '') + '" style="--rc:' + col + '"' + (can ? ' data-act="rsRest" data-k="' + i + '" data-v="' + (d % 7) + '" data-tip="撳：將 ' + esc(p.name) + ' 嘅休息日改做星期' + DAYN[d % 7] + '"' : '') + '><i>' + (RS_ICON[p.role] || '人') + '</i><b>' + esc(p.name) + (p.ramp > 0 ? '<small> 新</small>' : '') + '</b></div>'; }
rosterHTML = function () { const s = G.s, days = []; for (let k = 0; k < 7; k++) days.push(G.day + k); const edit = !!(s.days7 || s.week5);
  const head = '<div class="rgh"></div>' + days.map(d => { const x = dateOf(d), ho = holOf(d); return '<div class="rgh' + (d === G.day ? ' today' : '') + '">星期' + DAYN[x.wd] + '<small>' + x.m + '/' + x.d + (ho ? ' · ' + ho.n : '') + (delivDay(d) ? '' : ' · 唔送貨') + '</small></div>'; }).join('');
  const SI = s.staff.map((p, i) => [p, i]);
  const rows = RS_SLOTS.filter(sl => SI.some(([p]) => sl.f(p))).map(sl => '<div class="rgt"><b>' + sl.at() + '</b><small>' + sl.t + '</small></div>' + days.map(d => { if (typeof closedDay === 'function' && closedDay(d)) return '<div class="rgc close">全行休息</div>';
    const on = SI.filter(([p]) => sl.f(p) && rsCell(p, d).k === 'on'); return '<div class="rgc">' + on.map(([p, i]) => rsCard(p, i, d, edit)).join('') + (on.length ? '' : '<span class="emp">冇人</span>') + '</div>'; }).join('')).join('');
  const rest = '<div class="rgt rest"><b>休息</b><small>病假／放假</small></div>' + days.map(d => { const L = SI.filter(([p]) => { const k = rsCell(p, d).k; return k === 'rest' || k === 'sick'; }); return '<div class="rgc rest">' + L.map(([p]) => '<span class="rchip' + (rsCell(p, d).k === 'sick' ? ' sick' : '') + '" style="--rc:' + (ROLE_COL[p.role] || '#888') + '">' + esc(p.name) + (rsCell(p, d).k === 'sick' ? ' 病' : '') + '</span>').join('') + '</div>'; }).join('');
  const nm = G.day + ((7 - G.day % 7) % 7 || 7), q = (G.hireQ || []).map(x => x.p).filter(Boolean);
  const wait = q.length ? '<div class="rgt"><b>新人</b><small>等返工</small></div>' + days.map(d => '<div class="rgc">' + (d >= nm ? q.map(p => '<span class="rchip" style="--rc:' + (ROLE_COL[p.role] || '#888') + '">' + esc(p.name) + ' 起返</span>').join('') : '') + '</div>').join('') : '';
  const cnt = (d, f) => s.staff.filter(p => f(p) && rsCell(p, d).k === 'on').length;
  const bad = (a, n) => n != null && a < n ? ' class="bad golink" data-act="go" data-v="staff|hire" title="唔夠人：撳去請人同買車"' : '', frac = (a, n) => a + (n != null ? '／' + n : '');
  const sum = '<div class="rgt sum"><b>人手</b><small>返工／估要</small></div>' + days.map(d => { if (!delivDay(d)) return '<div class="rgc sum">–</div>'; const n = rsNeed(d), m = n.trucks != null ? Math.min(s.veh.length, n.trucks) : null;
    const am = cnt(d, p => p.role === 'driver' && !p.pm) + (SCEN[G.sc].owner.drive ? 1 : 0), pm = cnt(d, p => p.role === 'driver' && p.pm), w = cnt(d, p => p.role === 'picker'), cl = cnt(d, p => p.role === 'clerk'), of = cnt(d, p => ['sales', 'buyer', 'acct'].includes(p.role));
    return '<div class="rgc sum"><span>單 ' + n.ord + (n.k >= 1.03 ? '（多）' : n.k <= 0.97 ? '（少）' : '') + '</span><span' + bad(am, m) + '>凌晨司機 ' + frac(am, n.trucks) + '</span><span' + bad(pm, n.pm) + '>下晝司機 ' + frac(pm, n.pm) + '</span><span' + bad(w, n.picks) + '>倉務 ' + frac(w, n.picks) + '</span><span' + bad(cl, n.clerks) + '>文員 ' + frac(cl, n.clerks) + '</span><span' + bad(of, n.office) + '>寫字樓 ' + frac(of, n.office) + '</span></div>'; }).join('');
  const mode = s.days7 ? (s.week5 ? '7 日送、5 日工作周：每人每星期休兩日' : '7 日送：每人每星期休一日（《僱傭條例》）') : s.week5 ? '星期日全部休，5 日工作周：每人平日再休一日' : '六日工作周：星期日全部休，星期一至六全部返';
  const leg = Object.keys(RS_ICON).filter(r => s.staff.some(p => p.role === r)).map(r => '<span class="rchip" style="--rc:' + ROLE_COL[r] + '">' + ROLES[r].name + '</span>').join('');
  return '<p class="sub">未來 7 日邊個返、邊個休。' + mode + '。' + (edit ? '撳張卡，將嗰個人嘅休息日改去嗰日（下一次排車起計）。' : '想逐人揀休息日：生意 › 營業日同假期揀「7 日都送」，或者員工名單頂揀「5 日工作周」。') + '</p><div class="rleg">' + leg + '</div>' +
    '<div class="rgrid">' + head + rows + wait + rest + sum + '</div>' +
    '<p class="hint">司機每日最多 ' + drvMax() + ' 個鐘；有下晝更司機嘅話，做得最長嗰幾架車會喺中午返倉換更配貨，凌晨更收工。每日單量按送貨日星期幾變（估），全星期總數唔變。「估要」：凌晨司機用聽朝出車數、下晝司機用做超過 10 個鐘或者有下晝轉嘅車、倉務同寫字樓用上星期工時（每人每日約 44 ÷ 送貨日數 個鐘），全部按單量比例估；寫字樓＝營業、採購、會計，老闆頂嘅時間冇計。紅色＝唔夠人。</p>'; };

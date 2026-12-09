/* v0.35.1：用戶「加入自動排更表的功能，可選擇打開或否，最大化滿足需求爲準」
   自動排更（`G.s.autoRoster`，預設關）：每個星期日 00:00（同開咗嗰下）按下星期每日預計單量，逐個人揀休息日，令每日返工人數盡量貼住需求：
   - 每個工種分開排（凌晨更司機、下晝更司機、跟車、倉務、文員、營業、採購、會計），需求按每日單量倍數（`dowK`）攤分：單多嘅日要多人返，單少嘅日安排多人休。
   - 一個個人輪流揀：揀「返工人數減需求」最多（最鬆）嗰日休；兩日休（7 日送兼 5 日工作周）就連第二日（休息日後三日）一齊計。
   - 六日工作周（星期日全部休）冇得揀，自動排更唔郁；要轉 5 日工作周或者 7 日送先有用。
   - 自動排完之後手動撳卡改都得，但下一次自動排會蓋過。 */
const AR_GROUPS = [['司機（凌晨更）', p => p.role === 'driver' && !p.pm], ['司機（下晝更）', p => p.role === 'driver' && p.pm], ['跟車', p => p.role === 'helper'], ['倉務', p => p.role === 'picker'], ['文員', p => p.role === 'clerk'], ['營業', p => p.role === 'sales'], ['採購', p => p.role === 'buyer'], ['會計', p => p.role === 'acct']];
function arOK() { const s = G.s; return !!(s && (s.days7 || s.week5)); }
/* 下星期每日（dow 0＝星期一）嘅需求倍數 */
function arDemand() { const d0 = G.day + ((7 - G.day % 7) % 7 || 7), K = []; for (let w = 0; w < 7; w++) { const d = d0 + w; K[w] = delivDay(d) ? dowK(d - 1) : 0; } return { K, d0 }; }
function arRestDays(p, r) { const s = G.s; if (!s.days7) return [r % 6]; return s.week5 ? [r, (r + 3) % 7] : [r]; }
function arChoices() { const s = G.s; return s.days7 ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5]; }
function autoRoster(why) { if (!arOK()) return null; const s = G.s, { K } = arDemand(), out = [];
  AR_GROUPS.forEach(([nm, f]) => { const L = s.staff.filter(f); if (!L.length) return; /* v0.35.2：唔送貨嘅日（公眾假期休息）全部人本來就唔使返，唔計入；休息日要揀喺有送貨嘅日 */ let W = [0, 1, 2, 3, 4, 5, 6].filter(w => K[w] > 0 && (s.days7 || w < 6)); if (W.length < 3) W = [0, 1, 2, 3, 4, 5, 6].filter(w => s.days7 || w < 6);
    const slots = L.length * W.length - L.reduce((a, p) => a + arRestDays(p, 0).length, 0), sk = W.reduce((a, w) => a + (K[w] || 0.0001), 0);
    const need = []; [0, 1, 2, 3, 4, 5, 6].forEach(w => { need[w] = W.includes(w) ? slots * (K[w] || 0.0001) / sk : 0; });
    const on = [0, 1, 2, 3, 4, 5, 6].map(w => W.includes(w) ? L.length : 0);
    /* 由需求最緊嘅人開始冇分別，按名排固定次序，令結果穩定 */
    L.slice().sort((a, b) => a.name < b.name ? -1 : 1).forEach(p => { let best = null;
      arChoices().forEach(r => { const R = arRestDays(p, r); if (R.some(w => !W.includes(w))) return; const sc = Math.min(...R.map(w => on[w] - 1 - need[w])), tot = R.reduce((a, w) => a + on[w] - need[w], 0);
        if (!best || sc > best.sc + 1e-9 || (Math.abs(sc - best.sc) < 1e-9 && tot > best.tot)) best = { r, sc, tot }; });
      if (best) { p.rest = best.r; arRestDays(p, best.r).forEach(w => on[w]--); } });
    /* 再逐個人試轉休息日，偏差平方和細咗就換（貪心之後嘅局部改善） */
    const dev = () => [0, 1, 2, 3, 4, 5, 6].reduce((a, w) => a + (W.includes(w) ? (on[w] - need[w]) ** 2 : 0), 0);
    for (let it = 0, imp = true; imp && it < 12; it++) { imp = false; L.forEach(p => { const R0 = arRestDays(p, p.rest); let bestR = p.rest, bestD = dev();
      arChoices().forEach(r => { const R = arRestDays(p, r); if (r === p.rest || R.some(w => !W.includes(w))) return; R0.forEach(w => on[w]++); R.forEach(w => on[w]--); const d = dev(); if (d < bestD - 1e-9) { bestD = d; bestR = r; } R.forEach(w => on[w]++); R0.forEach(w => on[w]--); });
      if (bestR !== p.rest) { R0.forEach(w => on[w]++); arRestDays(p, bestR).forEach(w => on[w]--); p.rest = bestR; imp = true; } });
      /* 單人轉唔到：試兩個人一齊轉（v0.35.2） */
      if (!imp) { const C = arChoices(), ok = (p, r) => !arRestDays(p, r).some(w => !W.includes(w)); let bst = null, d0 = dev();
        for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) { const A = L[a], B = L[b], RA = arRestDays(A, A.rest), RB = arRestDays(B, B.rest); RA.forEach(w => on[w]++); RB.forEach(w => on[w]++);
          C.forEach(ra => { if (!ok(A, ra)) return; const XA = arRestDays(A, ra); XA.forEach(w => on[w]--); C.forEach(rb => { if (!ok(B, rb) || (ra === A.rest && rb === B.rest)) return; const XB = arRestDays(B, rb); XB.forEach(w => on[w]--); const d = dev(); if (d < d0 - 1e-9 && (!bst || d < bst.d)) bst = { d, A, B, ra, rb }; XB.forEach(w => on[w]++); }); XA.forEach(w => on[w]++); });
          RA.forEach(w => on[w]--); RB.forEach(w => on[w]--); }
        if (bst) { arRestDays(bst.A, bst.A.rest).concat(arRestDays(bst.B, bst.B.rest)).forEach(w => on[w]++); bst.A.rest = bst.ra; bst.B.rest = bst.rb; arRestDays(bst.A, bst.ra).concat(arRestDays(bst.B, bst.rb)).forEach(w => on[w]--); imp = true; } } }
    out.push({ nm, n: L.length, on: on.slice(), need: need.map(x => Math.round(x * 10) / 10) }); });
  G.arLast = { day: G.day, why: why || '', out };
  if (G.plan && typeof replanIf === 'function') replanIf('自動排更');
  if (!G.title) glog('自動排更（' + (why || '下星期') + '）：按每日單量重新排咗 ' + s.staff.length + ' 人嘅休息日', 'staff');
  return out; }
const _dayStart37 = dayStart; dayStart = function () { _dayStart37.apply(this, arguments); try { if (G && !G.title && G.s && G.s.autoRoster && G.day % 7 === 6) autoRoster('星期日排下星期'); } catch (e) { console.warn('autoRoster', e); } };
ACT.autoRoster = v => { G.s.autoRoster = +v ? 1 : 0; if (G.s.autoRoster) { if (!arOK()) toast('六日工作周全部星期日休，冇得排；轉 5 日工作周或者 7 日送先有用'); else autoRoster('啱啱開'); } else glog('自動排更關咗：休息日唔再自動改', 'staff', { toast: 1 }); renderPanel(); };
function autoRosterHTML() { const on = !!G.s.autoRoster, ok = arOK(), A = G.arLast;
  const tbl = on && ok && A && A.out.length ? '<div class="tw"><table class="sch arres"><tr><th class="lft">工種</th>' + ['一', '二', '三', '四', '五', '六', '日'].map(x => '<th>' + x + '</th>').join('') + '</tr>' + A.out.map(g => '<tr><td class="lft">' + g.nm + '（' + g.n + '）</td>' + g.on.map((v, w) => { const nd = g.need[w]; if (!nd && !v) return '<td>–</td>'; const d = v - nd; return '<td class="' + (d < -0.6 ? 'bad' : d > 0.9 ? 'loose' : '') + '">' + v + '<small>／' + nd + '</small></td>'; }).join('') + '</tr>').join('') + '</table></div>' : '';
  return segCardHTML({ cls: 'ar', t: '自動排更', sub: '每個星期日按下星期每日預計單量，逐個人揀休息日，令每日返工人數盡量貼住需求。' + (ok ? '' : '而家係六日工作周（星期日全部休），冇得揀；轉 5 日工作周或者 7 日送先有用。'), act: 'autoRoster', cur: on ? 1 : 0,
    opts: [{ v: 0, l: '手動排', pro: ['你自己撳卡決定邊個邊日休'], con: ['單量每星期唔同，要自己跟'] },
      { v: 1, l: '自動排（按單量）', pro: ['單多嘅日（星期一、五、六）多人返，單少嘅日安排多人休', '每個工種分開排，司機、倉務、文員都照顧到'], con: ['休息日每星期可能唔同，員工未必鍾意（遊戲未計士氣影響）', '你手動改嘅，下一次自動排會蓋過'] }],
    hint: (on && ok && A ? '上次排：' + dateStr(A.day) + '（' + A.why + '）。下表係下星期每日「返工／需要」，紅色唔夠、灰色有多。' : '') }) + tbl; }
const _rosterHTML37 = rosterHTML; rosterHTML = function () { return autoRosterHTML() + _rosterHTML37(); };

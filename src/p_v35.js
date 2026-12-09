/* v0.34.0：用戶「而且員工這裏加一個更表，不然7天工作周的話我都不知道誰上班誰放假（你可以在周末看情況加減訂單，我對應安排人手）」
   1. 員工 › 更表：未來 7 日，每人一行（按職位分組），每格寫「返」幾點或者「休」「病」「未返工」「全行休息」；撳格仔將嗰個人嘅休息日改去嗰日（5 日工作周或者 7 日送先可以逐人揀）。
      每日底部：預計單量、凌晨更司機返工對預計要幾多架車、夜更倉務返工對預計要幾多人，唔夠標紅。
   2. 每日單量唔再平均：按送貨日星期幾變（估）：星期一補週末貨多啲、星期五六為週末入貨多啲、星期二三少啲、星期日少；每星期再隨機上落約 8%。全星期總數唔變（引擎每週照計），只係分佈唔同，所以要按日安排人手。 */
const DOW_BASE = [1.10, 0.95, 0.92, 0.98, 1.08, 1.05, 0.80];   /* 送貨日 星期一至日（估） */
function dowRaw(day) { const dow = (day + 1) % 7, wk = Math.floor((day + 1) / 7); return DOW_BASE[dow] * (1 + (grng(wk * 7 + dow + 5000)() - 0.5) * 0.16); }
/* day＝落單日（聽朝送）；按嗰個星期嘅送貨日歸一，平均 1 */
function dowK(day) { const d1 = day + 1, w0 = d1 - (d1 % 7); let s = 0, n = 0; for (let k = 0; k < 7; k++) { const dd = w0 + k; if (typeof delivDay === 'function' && !delivDay(dd)) continue; s += dowRaw(dd - 1); n++; } return n ? dowRaw(day) / (s / n) : 1; }
const _genOrders35 = genOrders; genOrders = function (day) { const h = G.wk; if (!h || G._noDow) return _genOrders35.apply(this, arguments); const keep = h.orders; h.orders = keep * dowK(day); try { return _genOrders35.apply(this, arguments); } finally { h.orders = keep; } };
/* 更表 */
const RS_ORDER = ['driver', 'helper', 'picker', 'clerk', 'sales', 'buyer', 'acct'];
function rsStart(p) { if (p.role === 'driver') return p.pm ? '12:00' : hm(typeof drvStart === 'function' ? drvStart() : 255); if (p.role === 'helper') return hm(typeof drvStart === 'function' ? drvStart() : 255); return ((ROLE_SHIFT[p.role] || '09:00').match(/\d\d:\d\d/) || ['09:00'])[0]; }
function rsCell(p, day) { const dow = day % 7, s = G.s;
  if (typeof closedDay === 'function' && closedDay(day)) return { k: 'close', t: '全行休息' };
  if (dow === 6 && !s.days7) return { k: 'rest', t: '休' };
  if (isRest(p, dow)) return { k: 'rest', t: '休' };
  if (day === G.day && G.absToday && G.absToday[p.name]) return { k: 'sick', t: '病' };
  return { k: 'on', t: rsStart(p) }; }
function rsNeed(day) { const h = G.wk || {}, dd = G.s.days7 ? 7 : 6, k = dowK(day - 1), ord = Math.round((h.orders || 0) / dd * k);
  const P = G.plan, base = P ? P.trucks.filter(t => !t.hire && t.stops.length && !t.pmRun).length : null, kP = P ? dowK(P.day) : 1;
  const trucks = base != null ? Math.max(1, Math.round(base / Math.max(0.5, kP) * k)) : null, picks = h.need && h.need.wh ? Math.max(1, Math.round(h.need.wh / dd / 7 * k)) : null;
  /* v0.35.2：寫字樓同下晝更估算：每人每日約 44 ÷ 送貨日數 個鐘；下晝更＝聽朝做超過 10 個鐘或者有下晝轉嘅車（按單量比例） */
  const hpd = 44 / dd, N = h.need || {}, clerks = N.ord ? Math.max(1, Math.round(N.ord / dd * k / hpd)) : null, office = (N.cs || N.buy || N.ar) ? Math.max(1, Math.round(((N.cs || 0) + (N.buy || 0) + (N.ar || 0)) / dd * k / hpd)) : null;
  const longT = P ? P.trucks.filter(t => !t.hire && t.stops.length && (t.t2 !== undefined || t.pmRun || ((typeof drvShift === 'function' && drvShift(t)) || { h: 0 }).h > 10)).length : null, pm = longT != null ? Math.round(longT / Math.max(0.5, kP) * k) : null;
  return { ord, trucks, picks, k, clerks, office, pm }; }
function rosterHTML() { const s = G.s, days = []; for (let k = 0; k < 7; k++) days.push(G.day + k);
  const edit = !!(s.days7 || s.week5), grp = RS_ORDER.filter(r => s.staff.some(p => p.role === r));
  const head = '<tr><th class="lft">人</th>' + days.map(d => { const x = dateOf(d), ho = holOf(d), dv = delivDay(d); return '<th class="' + (d === G.day ? 'today' : '') + '">' + x.m + '/' + x.d + '<br>星期' + DAYN[x.wd] + (ho ? '<br><small class="ho">' + ho.n + '</small>' : '') + (dv ? '' : '<br><small>唔送貨</small>') + '</th>'; }).join('') + '</tr>';
  const rows = grp.map(r => '<tr class="grp"><td colspan="8">' + ROLES[r].name + '<small>' + (r === 'picker' ? '　夜更：前一晚 22:00 返，執嗰日送嘅貨' : r === 'driver' ? '　凌晨更 / 下晝更' : ROLE_SHIFT[r] ? '　' + ROLE_SHIFT[r] : '') + '</small></td></tr>' + s.staff.map((p, i) => [p, i]).filter(x => x[0].role === r).map(([p, i]) =>
    '<tr><td class="lft">' + esc(p.name) + (p.role === 'driver' ? '<em class="sh ' + (p.pm ? 'pm' : 'am') + '">' + (p.pm ? '下晝更' : '凌晨更') + '</em>' : '') + (p.ramp > 0 ? '<small>新</small>' : '') + '</td>' + days.map(d => { const c = rsCell(p, d), can = edit && c.k !== 'close' && !(d % 7 === 6 && !s.days7);
      return '<td class="rs ' + c.k + (can ? ' ed' : '') + '"' + (can ? ' data-act="rsRest" data-k="' + i + '" data-v="' + (d % 7) + '" title="撳：將 ' + esc(p.name) + ' 嘅休息日改做星期' + DAYN[d % 7] + '"' : '') + '>' + c.t + '</td>'; }).join('') + '</tr>').join('')).join('');
  const nm = G.day + ((7 - G.day % 7) % 7 || 7), q = (G.hireQ || []).map(x => x.p).filter(Boolean), qRow = q.length ? '<tr class="grp"><td colspan="8">等返工（下星期一）</td></tr>' + q.map(p => '<tr><td class="lft">' + esc(p.name) + '<small>' + ROLES[p.role].name + '</small></td>' + days.map(d => { const on = d >= nm; return '<td class="rs ' + (on ? 'on' : 'wait') + '">' + (on ? rsStart(p) : '未返工') + '</td>'; }).join('') + '</tr>').join('') : '';
  const cnt = (d, f) => s.staff.filter(p => f(p) && rsCell(p, d).k === 'on').length;
  const foot = '<tr class="sum"><td class="lft">預計單量</td>' + days.map(d => { if (!delivDay(d)) return '<td>–</td>'; const n = rsNeed(d); return '<td>' + n.ord + '<small>' + (n.k >= 1.03 ? '多' : n.k <= 0.97 ? '少' : '') + '</small></td>'; }).join('') + '</tr>' +
    '<tr class="sum"><td class="lft">凌晨更司機' + (SCEN[G.sc].owner.drive ? '（連你）' : '') + '／估要車</td>' + days.map(d => { if (!delivDay(d)) return '<td>–</td>'; const a = cnt(d, p => p.role === 'driver' && !p.pm) + (SCEN[G.sc].owner.drive ? 1 : 0), n = rsNeed(d), m = Math.min(s.veh.length, n.trucks || 99); return '<td class="' + (n.trucks != null && a < m ? 'bad' : '') + '">' + a + (n.trucks != null ? '／' + n.trucks : '') + '</td>'; }).join('') + '</tr>' +
    '<tr class="sum"><td class="lft">夜更倉務／估要</td>' + days.map(d => { if (!delivDay(d)) return '<td>–</td>'; const a = cnt(d, p => p.role === 'picker'), n = rsNeed(d); return '<td class="' + (n.picks != null && a < n.picks ? 'bad' : '') + '">' + a + (n.picks != null ? '／' + n.picks : '') + '</td>'; }).join('') + '</tr>';
  const mode = s.days7 ? (s.week5 ? '7 日送、5 日工作周：每人每星期休兩日' : '7 日送：每人每星期休一日（《僱傭條例》）') : s.week5 ? '星期日全部休，5 日工作周：每人平日再休一日' : '六日工作周：星期日全部休，星期一至六全部返';
  return '<p class="sub">未來 7 日邊個返、邊個休。' + mode + '。' + (edit ? '撳「返」或者「休」嘅格仔，將嗰個人嘅休息日改去嗰日（下一次排車起計）。' : '想逐人揀休息日：生意 › 營業日同假期揀「7 日都送」，或者員工名單頂揀「5 日工作周」。') + '</p>' +
    '<div class="tw"><table class="sch roster">' + head + rows + qRow + foot + '</table></div>' +
    '<p class="hint">每日單量按送貨日星期幾變（估）：星期一補週末貨、星期五六為週末入貨會多啲，星期二三同星期日少啲，每星期再隨機上落；全星期總數唔變。「估要車」用聽朝出車數按單量比例估；「估要」倉務用上星期倉務工時每晚 7 個鐘估。病假只知今日。紅色＝唔夠人。</p>'; }
ACT.rsRest = (v, b) => { const i = +b.dataset.k, p = G.s.staff[i], dow = +v; if (!p) return; const s = G.s;
  if (!s.days7 && !s.week5) { toast('六日工作周全部星期日休；要逐人揀休息日先轉 5 日工作周或者 7 日送'); return; }
  if (!s.days7 && dow === 6) return; p.rest = dow; glog(esc(p.name) + ' 休息日改做星期' + DAYN[dow] + '（下一次排車起計）', 'staff', { toast: 1 });
  if (G.plan && typeof replanIf === 'function' && (p.role === 'driver' || p.role === 'helper')) replanIf(p.name + ' 改休息日'); renderPanel(); };
const _staffSubs35 = PDEF.staff.subs; PDEF.staff.subs = () => { const L = _staffSubs35(); const i = L.findIndex(x => x[0] === 'list'); const off = G.s.staff.filter(p => rsCell(p, G.day + 1).k !== 'on').length; L.splice(i + 1, 0, ['roster', '更表', off ? '聽日 ' + off + ' 人休' : '']); return L; };
const _staffBody35 = PBODY.staff; PBODY.staff = sub => sub === 'roster' ? rosterHTML() : _staffBody35(sub);
/* v0.34.1：面板重砌之後，後面嘅包裝（說明框、分組、篩選）會再改內容高度，令保留咗嘅捲動位置走咗；喺最外層最後再還原一次（同一個面板同分頁先還原） */
let _rpKey341 = null;
const _renderPanel341 = renderPanel; renderPanel = function () { const el = document.getElementById('panel'), b = el && el.querySelector('.pbody'), st = b ? b.scrollTop : 0, key = G && G.panel ? G.panel.id + '/' + (G.panel.sub || '') : null;
  const r = _renderPanel341.apply(this, arguments); const b2 = el && el.querySelector('.pbody'); if (b2 && b && b2 !== b && key && key === _rpKey341 && Math.abs(b2.scrollTop - st) > 1) b2.scrollTop = st; _rpKey341 = key; return r; };

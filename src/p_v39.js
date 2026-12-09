/* v0.36.0：用戶「還有什麽可以改善的，包括可視度和容易使用度，跳轉的容易程度等等」→「全部做了吧」
   跳轉：每頁「相關」掣、紅字數撳去解決、客名車號員工名撳得、返回、面板頂寫喺邊度、搵功能搵埋客車員工。
   可視度：左上新手任務遇到經營提示就收細、右上數字狀態色同升跌、「新」字只喺頭兩週、日誌數只計重要、地圖站多時只寫有問題嘅站名、長列表分頁、日誌日子修正。
   易用：待處理一頁、設定卡寫幾時生效、撳 3D 員工同貨車跳頁、快捷鍵、有解釋嘅數加「?」。 */

/* ---------- 共用：跳頁 ---------- */
function goTo(id, sub) { if (id === 'map') { if (ACT.mapOpen) ACT.mapOpen(); return; } if (!PDEF[id]) return; openP(id, sub || null); }
ACT.go = v => { const [id, sub] = String(v).split('|'); const m = document.getElementById('modal'); if (m && m.classList.contains('show') && !G.evCur) closeModal(); goTo(id, sub); };
function subsOf(id) { const d = PDEF[id]; if (!d || !d.subs) return []; try { return d.subs() || []; } catch (e) { return []; } }
function subName(id, sub) { const s = subsOf(id).find(x => x[0] === sub); return s ? s[1] : ''; }
function pName(id) { return id === 'map' ? '地圖' : (PDEF[id] ? PDEF[id].t : id); }
function dockGrpOf(id) { return (DOCK_G.find(g => g[1].includes(id)) || ['其他'])[0]; }

/* ---------- 每頁「相關」掣 ---------- */
const REL = {
  'orders.tonight': ['sched|deliver', 'map', 'cust|list'], 'orders.morning': ['map', 'sched|deliver', 'space|slot'], 'orders.issue': ['exp|now', 'space|slot', 'ai|time'],
  'sched.deliver': ['map', 'space|slot', 'space|drvh', 'space|fleet', 'staff|roster'], 'sched.pick': ['staff|roster', 'space|load', 'staff|hours'],
  stock: ['stock|plan', 'stock|sup', 'money|cash', 'space|ov'], space: ['sched|deliver', 'space|slot', 'staff|roster', 'staff|hire'],
  cust: ['cust|list', 'cust|seg', 'cust|cred', 'biz|promise', 'money|ar'], staff: ['staff|roster', 'staff|hours', 'staff|hire', 'space|drvh', 'money|week'],
  hands: ['ai|ov'], ai: ['ai|ov', 'ai|adv', 'ai|bill', 'staff|hours'], exp: ['orders|issue', 'space|slot', 'cust|psy'],
  money: ['money|week', 'money|fcst', 'money|ar', 'money|cash', 'biz|strat'], biz: ['biz|strat', 'biz|ops', 'cust|seg', 'money|fcst'],
  grow: ['biz|ops', 'money|week'], law: ['money|week', 'biz|strat'], log: ['todo']
};
function relHTML() { const P = G.panel; if (!P) return ''; const L = (REL[P.id + '.' + P.sub] || REL[P.id] || []).filter(x => x !== P.id + '|' + (P.sub || '') && x !== P.id).slice(0, 5); if (!L.length) return '';
  return '<div class="relrow"><span>相關</span>' + L.map(x => { const [id, sub] = x.split('|'); return '<button class="fchip" data-act="go" data-v="' + x + '">' + pName(id) + (sub ? ' › ' + subName(id, sub) : '') + '</button>'; }).join('') + '</div>'; }

/* ---------- 返回 ---------- */
const NAVH = []; let NAVB = 0;
function navPush(id, sub) { const P = G.panel; if (NAVB || !P) return; if (id === P.id && (sub || P.sub) === P.sub) return; const b = document.querySelector('#panel .pbody'), top = NAVH[NAVH.length - 1];
  if (top && top.id === P.id && top.sub === P.sub) { top.st = b ? b.scrollTop : 0; return; } NAVH.push({ id: P.id, sub: P.sub, st: b ? b.scrollTop : 0 }); if (NAVH.length > 30) NAVH.shift(); }
const _openP39 = openP; openP = function (id, sub) { try { navPush(id, sub); if (id === 'log') G.unreadI = 0; } catch (e) { } return _openP39.apply(this, arguments); };
const _actSub39 = ACT.sub; ACT.sub = (v, b) => { try { if (G.panel && (!b || !b.dataset.p || b.dataset.p === G.panel.id) && v !== G.panel.sub) navPush(G.panel.id, v); } catch (e) { } return _actSub39(v, b); };
ACT.back = () => { const x = NAVH.pop(); if (!x) return; NAVB = 1; try { G.panel = { id: x.id, sub: x.sub }; UIC.panel = ''; renderPanel(); } finally { NAVB = 0; } const b = document.querySelector('#panel .pbody'); if (b) b.scrollTop = x.st || 0; };

/* ---------- 面板頂：返回、喺邊度、相關 ---------- */
const _renderPanel39 = renderPanel; renderPanel = function () { const P0 = G && G.panel ? { id: G.panel.id, sub: G.panel.sub } : null, b0 = document.querySelector('#panel .pbody'), st = b0 ? b0.scrollTop : 0;
  _renderPanel39.apply(this, arguments); try { const b1 = document.querySelector('#panel .pbody'), fresh = b1 && !b1.dataset.lk; panelDeco();
    /* 加咗相關掣、返回之後捲動區細咗，重新放返原本位置（未加之前可能被瀏覽器夾細咗） */ if (fresh && P0 && G.panel && P0.id === G.panel.id && P0.sub === G.panel.sub && !NAVB && b1.scrollTop !== st) b1.scrollTop = st; } catch (e) { console.warn('deco', e); } };
function panelDeco() { const el = document.getElementById('panel'); if (!G.panel || !el || !el.classList.contains('show')) return; const ph = el.querySelector('.phead'); if (!ph) return;
  const id = G.panel.id, sub = G.panel.sub;
  if (!ph.querySelector('.crumb')) { const h2 = ph.querySelector('h2'); if (h2) { h2.insertAdjacentHTML('afterbegin', '<small class="crumb">' + dockGrpOf(id) + ' › </small>'); const sn = sub ? subName(id, sub) : ''; if (sn) h2.insertAdjacentHTML('beforeend', '<small class="crumb"> › ' + sn + '</small>'); } }
  const bk = ph.querySelector('.navback'); if (NAVH.length && !bk) { const t = NAVH[NAVH.length - 1]; ph.insertAdjacentHTML('afterbegin', '<button class="pill navback" data-act="back" title="返去 ' + pName(t.id) + (t.sub ? ' › ' + subName(t.id, t.sub) : '') + '（Backspace）">‹ 返回</button>'); } else if (!NAVH.length && bk) bk.remove();
  if (!el.querySelector('.relrow')) { const r = relHTML(); if (r) { const ps = el.querySelector('.psubs'); if (ps) ps.insertAdjacentHTML('afterend', r); else ph.insertAdjacentHTML('afterend', r); } }
  const pb = el.querySelector('.pbody'); if (pb && !pb.dataset.lk) { pb.dataset.lk = 1; if (!(id === 'cust' && sub === 'file')) linkify(pb); } }

/* ---------- 客名、車號、員工名撳得 ---------- */
const ENT = { k: '', re: null, map: null };
function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function entIndex() { const cs = G.custs || [], ss = (G.s && G.s.staff) || [], k = cs.length + ':' + ss.length + ':' + G.day; if (ENT.k === k) return ENT;
  const map = new Map(); cs.forEach(c => { if (c.name && c.name.length >= 3 && !map.has(c.name)) map.set(c.name, 'c:' + c.id); }); ss.forEach(p => { if (p.name && p.name.length >= 2 && !map.has(p.name)) map.set(p.name, 's:' + p.name); });
  const names = [...map.keys()].sort((a, b) => b.length - a.length).map(escRe); ENT.k = k; ENT.map = map; ENT.re = new RegExp('(' + names.concat(['\\d{1,2} 號車']).join('|') + ')', 'g'); return ENT; }
function linkify(root) { const E = entIndex(); if (!E.re) return 0; const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => { const p = n.parentElement; if (!p || !n.nodeValue || n.nodeValue.length < 2) return 2;
    return p.closest('button,a,input,textarea,select,svg,[data-act],[draggable],.fbar,.ent,.nolink,label,option,.relrow,.rgrid,.rcard,.seg,.tabs') ? 2 : 1; } });
  const L = []; let n; while ((n = tw.nextNode())) L.push(n); let made = 0;
  for (const t of L) { const s = t.nodeValue; E.re.lastIndex = 0; if (!E.re.test(s)) continue; E.re.lastIndex = 0; const f = document.createDocumentFragment(); let i = 0, m;
    while ((m = E.re.exec(s))) { const nm = m[0], v = /號車$/.test(nm) ? 't:' + (parseInt(nm, 10) - 1) : E.map.get(nm); if (!v) continue; if (m.index > i) f.appendChild(document.createTextNode(s.slice(i, m.index)));
      const sp = document.createElement('span'); sp.className = 'ent'; sp.dataset.act = 'ent'; sp.dataset.v = v; sp.title = v[0] === 'c' ? '撳去客戶檔案' : v[0] === 't' ? '撳去地圖睇呢架車' : '撳去員工卡'; sp.textContent = nm; f.appendChild(sp); i = m.index + nm.length; made++; }
    if (i < s.length) f.appendChild(document.createTextNode(s.slice(i))); t.parentNode.replaceChild(f, t); if (made > 800) break; }
  return made; }
function staffFlash(name) { const pb = document.querySelector('#panel .pbody'); if (!pb) return; const el = [...pb.querySelectorAll('.scard2, .pcard, .scard')].find(x => (x.textContent || '').indexOf(name) >= 0); if (!el) return; el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1800); }
ACT.ent = v => { const k = String(v)[0], x = String(v).slice(2), m = document.getElementById('modal'); if (m && m.classList.contains('show') && !G.evCur) closeModal();
  if (k === 'c') { G.cSel = +x; openP('cust', 'file'); return; }
  if (k === 't') { const i = +x, P = G.plan; if (!P || !P.trucks[i]) { openP('sched', 'deliver'); return; } if (ACT.mapOpen) ACT.mapOpen(); if (typeof MAP !== 'undefined' && MAP.sel !== i && ACT.mapSel) ACT.mapSel(i); return; }
  if (k === 's') { openP('staff', 'list'); setTimeout(() => staffFlash(x), 40); } };

/* ---------- 搵功能都搵到客、車、員工 ---------- */
const _finderHTML39 = finderHTML; finderHTML = function () { const h = _finderHTML39.apply(this, arguments), q = (G.fq || '').trim(); if (!q || !G.s) return h;
  const ql = q.toLowerCase(), cs = (G.custs || []).filter(c => c.name && (c.name.toLowerCase().includes(ql) || (c.dist || '').includes(q))).slice(0, 6), ss = G.s.staff.filter(p => p.name.toLowerCase().includes(ql) || (ROLES[p.role] && ROLES[p.role].name.includes(q))).slice(0, 6);
  const tn = /^\d{1,2}$/.test(q) && G.plan && G.plan.trucks[+q - 1] ? [+q - 1] : [];
  const it = cs.map(c => '<button class="fitem" data-act="ent" data-v="c:' + c.id + '">' + esc(c.name) + '<small>客 · ' + (c.dist || '') + '</small></button>').concat(ss.map(p => '<button class="fitem" data-act="ent" data-v="s:' + esc(p.name) + '">' + esc(p.name) + '<small>員工 · ' + ROLES[p.role].name + '</small></button>'), tn.map(i => '<button class="fitem" data-act="ent" data-v="t:' + i + '">' + (i + 1) + ' 號車<small>地圖睇路線</small></button>'));
  if (!it.length) return h; return h.replace('<div class="flist">', '<div class="flist"><div class="fgh">客、車、員工</div>' + it.join('')); };

/* ---------- 右上數字：狀態色、同上週比、撳去相關頁 ---------- */
const KPI_GO = { '現金': 'money|week', '活躍客': 'cust|list', '口碑': 'exp|now', '人手': 'staff|hours', '應收帳': 'money|ar', '保本達成': 'money|week', '預計淨利潤': 'money|fcst' };
function kpiArrow(x, y, goodUp) { if (x == null || y == null || !isFinite(x) || !isFinite(y) || !y) return ''; const d = (x - y) / Math.abs(y); if (Math.abs(d) < 0.005) return '<em class="arw" title="同上週差唔多">→</em>';
  const good = goodUp ? d > 0 : d < 0; return '<em class="arw ' + (good ? 'up' : 'dn') + '" title="同上週比">' + (d > 0 ? '▲' : '▼') + Math.min(999, Math.round(Math.abs(d) * 100)) + '%</em>'; }
const _hudTR39 = hudTR; hudTR = function () { let h = _hudTR39.apply(this, arguments); if (!G || G.visit || G.title || !G.s) return h; const H = G.s.hist, a = H[H.length - 1], b = H[H.length - 2];
  return h.replace(/<div class="kpi([^"]*)"([^>]*)><span>([^<]+)<\/span><b class="num">([^<]*)<\/b>/g, (m, cls, rest, l, v) => { const go = KPI_GO[l]; let lv = '', ar = '';
    if (a) { if (l === '現金') { ar = b ? kpiArrow(a.cash, b.cash, 1) : ''; lv = a.cash < 0 ? 'bad' : b && a.cash < b.cash ? 'warn' : ''; }
      else if (l === '活躍客') { ar = b ? kpiArrow(a.cust, b.cust, 1) : ''; lv = b && a.cust < b.cust - 0.5 ? 'warn' : ''; }
      else if (l === '口碑') { ar = b ? kpiArrow(a.rep, b.rep, 1) : ''; lv = a.rep < 55 ? 'bad' : a.rep < 65 ? 'warn' : ''; }
      else if (l === '應收帳') { ar = b ? kpiArrow(a.ar, b.ar, 0) : ''; lv = a.dso > 70 ? 'bad' : a.dso > 50 ? 'warn' : ''; }
      else if (l === '保本達成') { const p = parseInt(v, 10); lv = isFinite(p) ? (p < 90 ? 'bad' : p < 100 ? 'warn' : '') : ''; }
      else if (l === '預計淨利潤') lv = /^-|^−/.test(v.trim()) ? 'bad' : '';
      else if (l === '人手') { const nd = a.need || {}, cp = a.cap || {}; lv = Object.keys(nd).some(k => cp[k] && nd[k] > cp[k] * 1.02) ? 'warn' : ''; } }
    return '<div class="kpi' + cls + (lv ? ' lv-' + lv : '') + (go ? ' kgo' : '') + '"' + rest + (go ? ' data-act="go" data-v="' + go + '"' : '') + '><span>' + l + '</span><b class="num">' + v + ar + '</b>'; }); };

/* ---------- 日誌：重要消息先計數、日子修正 ---------- */
function logDate(day) { const x = dateOf(day); return x.m + ' 月 ' + x.d + ' 日'; }
const _glog39 = glog; glog = function (t, k, extra) { const r = _glog39.apply(this, arguments); if (extra && extra.toast && G) G.unreadI = (G.unreadI || 0) + 1; return r; };

/* ---------- 長列表分頁 ---------- */
const PG = {}, PG_N = 60;
const _fApply39 = fApply; fApply = function (el) { _fApply39.apply(this, arguments); try { pgApply(el); } catch (e) { console.warn('pg', e); } };
function pgApply(el) { const k = fKey(); const old = el.querySelector('.pgmore'); if (!k) { if (old) old.remove(); return; } const C = FCFG[k], items = [...el.querySelectorAll('.pbody ' + C.items)];
  const vis = items.filter(it => !it.classList.contains('fhide')), lim = PG[k] || PG_N; vis.forEach((it, i) => it.classList.toggle('pghide', i >= lim)); items.forEach(it => { if (it.classList.contains('fhide')) it.classList.remove('pghide'); });
  const more = vis.length - lim; let mb = old;
  if (more > 0) { if (!mb) { mb = document.createElement('div'); mb.className = 'pgmore'; const last = items[items.length - 1], host = last.closest('.tw') || last.closest('table') || last.parentElement; host.insertAdjacentElement('afterend', mb); }
    mb.innerHTML = '<span>顯示咗頭 ' + lim + ' 條，仲有 ' + more + ' 條</span><button class="pill" data-act="pgMore" data-v="' + k + '">再顯示 ' + Math.min(PG_N, more) + ' 條</button><button class="pill ghost" data-act="pgAll" data-v="' + k + '">全部顯示</button>'; }
  else if (mb) mb.remove(); }
ACT.pgMore = k => { PG[k] = (PG[k] || PG_N) + PG_N; }; ACT.pgAll = k => { PG[k] = 1e9; };

/* ---------- 左上：有經營提示就將新手任務收細做一行 ---------- */
const _tutHTML39 = tutHTML; tutHTML = function () { const h = _tutHTML39.apply(this, arguments); if (!h) return h; let hp = null; try { hp = hintPref(); } catch (e) { } const L = G.hintC && G.hintC.L;
  if (!hp || hp.off || hp.min || !L || !L.length) return h; const T = G.tut, n = TUT.filter(x => x.ok(T)).length, nx = TUT.find(x => !x.ok(T)); if (!nx) return h;
  return '<div class="tutbar glass tutmini"><small>新手任務 ' + n + '／' + TUT.length + '</small><b>' + nx.t + '</b><span class="tutb"><button class="mini" data-act="tutGo" data-v="' + nx.id + '">帶我去</button><button class="mini ghost" data-act="tutHide">收埋</button></span></div>'; };

/* ---------- 地圖：站多嗰陣只寫有問題嘅站名 ---------- */
function lblCrowd(P, order) { let n = 0; order.forEach(i => { const tk = P.trucks[i]; if (tk) n += tk.stops.length; }); MAP._crowd = MAP.sel < 0 && (MAP.dist === null || MAP.dist === undefined) && n > 28; return MAP._crowd; }
function lblOK(o, i, done) { if (!MAP._crowd) return true; if (MAP.sel === i) return true; return !done && (o.lateW || o.undel); }

/* ---------- 待處理一頁 ---------- */
function todoItems() { const out = [], add = (lv, t, d, go, gl) => out.push({ lv, t, d, go, gl }); if (!G || !G.s) return out; const s = G.s, P = G.plan;
  try { const L = (G.hintC && G.hintC.L) || []; L.forEach(x => add(x.lv, x.t, x.now, x.go ? x.go[0] + '|' + (x.go[1] || '') : null, x.go ? x.go[2] : '')); } catch (e) { }
  if (P && (P.cutIds || []).length) add(3, P.cutIds.length + ' 站冇人送', '司機做滿 12 個鐘或者車廂裝唔落，會改聽日再送（當冇送到）。可以請下晝更司機、開替更、加車或者外判。', 'space|drvh', '睇司機工時');
  if (P && (P.preBack || []).length) add(1, P.preBack.length + ' 站隔日貨改聽朝送', '下晝轉趕唔切 17:30；唔當遲到。想下晝送多啲就請下晝更司機。', 'sched|deliver', '睇排程');
  try { let d = G.day + 1; for (let i = 0; i < 7 && !delivDay(d); i++) d++; const n = rsNeed(d), on = f => s.staff.filter(p => f(p) && rsCell(p, d).k === 'on').length;
    const am = on(p => p.role === 'driver' && !p.pm) + (SCEN[G.sc].owner.drive ? 1 : 0), need = n.trucks != null ? Math.min(s.veh.length, n.trucks) : null, wh = on(p => p.role === 'picker');
    const short = []; if (need != null && am < need) short.push('凌晨司機 ' + am + '／' + need); if (n.pm != null && on(p => p.role === 'driver' && p.pm) < n.pm) short.push('下晝司機 ' + on(p => p.role === 'driver' && p.pm) + '／' + n.pm); if (n.picks != null && wh < n.picks) short.push('倉務 ' + wh + '／' + n.picks);
    if (short.length) add(2, dateStr(d).replace(/^\d+ 年 /, '') + ' 人手唔夠', short.join('、') + '（返工／估要）。可以改更表休息日、請人或者開自動排更。', 'staff|roster', '睇更表'); } catch (e) { }
  try { tasksOn().forEach(t => add(t.due - G.day <= 3 ? 3 : 2, '限期任務：' + t.title, '仲有 ' + Math.max(0, t.due - G.day) + ' 日' + (t.need ? '，進度 ' + (t.done || 0) + '／' + t.need : '') + '。左上任務卡有掣。', null, '')); } catch (e) { }
  if (G.hireQ && G.hireQ.length) add(1, G.hireQ.length + ' 個新人等返工', '下星期一起返：' + G.hireQ.map(q => q.p.name).join('、'), 'staff|list', '睇名單');
  try { if (typeof n9Diff === 'function' && n9Diff()) add(1, '空間同車隊有改動下星期一先生效', '外判、租車、出車上限或者上落貨位；想還原去空間同車隊。', 'space|ov', '睇空間'); } catch (e) { }
  const lowM = s.staff.filter(p => (p.mo !== undefined ? p.mo : 60) < 35); if (lowM.length) add(2, lowM.length + ' 個同事士氣好低', lowM.slice(0, 4).map(p => p.name).join('、') + '：士氣低好易遞信。', 'staff|people', '睇人際同士氣');
  if (G.unreadI) add(1, G.unreadI + ' 條重要消息未睇', '日誌入面有提示過嘅消息。', 'log|all', '睇日誌');
  return out.sort((a, b) => b.lv - a.lv); }
/* dock 每次重畫都要個數：最多每 3 秒（真實時間）或者轉日先重新計，唔好搶排車時間 */
const TODO_C = { t: 0, d: -1, n: 0 };
function todoBadge() { const now = performance.now(); if (TODO_C.d === G.day && now - TODO_C.t < 3000) return TODO_C.n; TODO_C.t = now; TODO_C.d = G.day; try { TODO_C.n = todoItems().filter(x => x.lv >= 2).length; } catch (e) { TODO_C.n = 0; } return TODO_C.n; }
PDEF.todo = { t: '待處理', subs: null };
PBODY.todo = () => { const L = todoItems(), lvc = ['ok', 'info', 'warn', 'bad'];
  if (!L.length) return '<p class="empty">暫時冇要即刻處理嘅嘢。</p>';
  return '<p class="hint">散喺各處要你決定或者留意嘅嘢，按緊急排；撳掣直接去處理。</p>' + L.map(x => '<div class="hint1 ' + (lvc[x.lv] || 'info') + '"><b>' + x.t + '</b><p>' + x.d + '</p>' + (x.go ? '<button class="mini" data-act="go" data-v="' + x.go + '">' + (x.gl || '去處理') + '</button>' : '') + '</div>').join(''); };
DOCK.unshift(['todo', '待處理']); DOCK_G[0][1].unshift('todo');
const _dockHTML39 = dockHTML; dockHTML = function () { let h = _dockHTML39.apply(this, arguments); const n = G && G.s && !G.title ? todoBadge() : 0;
  h = h.replace(/(<button[^>]*data-v="todo"[^>]*>待處理)/, '$1' + (n ? '<small class="bad">' + n + '</small>' : '')); return h; };
if (typeof PHELP !== 'undefined') PHELP.todo = ['散喺各處要你決定嘅嘢集中喺度：經營提示、冇人送嘅站、聽日人手、限期任務、新人、下星期一先生效嘅設定、士氣、重要消息。', '有 AI 嘅崗位會自己處理部分（例如自動排更、自動補貨），剩低要人決定嘅先出喺度。'];

/* ---------- 設定卡寫幾時生效 ---------- */
const WHEN = { relief: '今晚排車起', kdPol: '今晚排車起', preDel: '今晚排車起', aiSrc: '下星期一起計月費', autoRoster: '開咗即刻排，之後每個星期日', hirePm: '之後請嘅新人' };
const _segCard39 = segCardHTML; segCardHTML = function (o) { const h = _segCard39.apply(this, arguments), w = o && (o.when || WHEN[o.act]); if (!w) return h; return h.replace('<b>' + o.t + '</b>', '<b>' + o.t + '</b><span class="when">' + w + '生效</span>'); };

/* ---------- 撳 3D 員工、貨車跳頁 ---------- */
function pickVeh(x, y) { if (!W3 || !W3.vehs || !W3.cam) return null; _mv.set(x / window.innerWidth * 2 - 1, -(y / window.innerHeight) * 2 + 1); _rc.setFromCamera(_mv, W3.cam);
  let best = null, bd = 1e9; W3.vehs.forEach(v => { if (v.remote || !v.m || !v.m.visible) return; const hit = _rc.intersectObject(v.m, true)[0]; if (hit && hit.distance < bd) { bd = hit.distance; best = v; } }); return best; }
function pick3Show(x, y, html) { let e = document.getElementById('pick3'); if (!e) { e = document.createElement('div'); e.id = 'pick3'; e.className = 'glass'; document.body.appendChild(e); }
  e.innerHTML = html; e.style.left = Math.min(window.innerWidth - 260, x + 12) + 'px'; e.style.top = Math.max(10, y - 20) + 'px'; e.classList.add('show'); clearTimeout(pick3Show.h); pick3Show.h = setTimeout(() => e.classList.remove('show'), 6000); }
(function () { let d0 = null; document.addEventListener('pointerdown', e => { if (e.target.id === 'cv') d0 = [e.clientX, e.clientY]; });
  document.addEventListener('pointerup', e => { if (!d0 || e.target.id !== 'cv' || MODE !== 'game' || !G || G.hands) { d0 = null; return; } const mv = Math.hypot(e.clientX - d0[0], e.clientY - d0[1]); d0 = null; if (mv > 5) return;
    try { const f = typeof pickFig === 'function' ? pickFig(e.clientX, e.clientY) : null;
      if (f && f.p) { pick3Show(e.clientX, e.clientY, '<b>' + esc(f.p.name) + '</b><small>' + (f.owner ? '老闆' : ROLES[f.p.role].name) + '</small>' + (f.owner ? '' : '<button class="mini" data-act="ent" data-v="s:' + esc(f.p.name) + '">睇員工卡</button>') + '<button class="mini ghost" data-act="go" data-v="staff|roster">睇更表</button>'); return; }
      const v = pickVeh(e.clientX, e.clientY); if (v) { const P = G.plan, i = v.i, ok = P && P.trucks[i] && P.trucks[i].stops.length; pick3Show(e.clientX, e.clientY, '<b>' + (i + 1) + ' 號車</b><small>' + (VNAME[G.s.veh[i]] || '') + '</small>' + (ok ? '<button class="mini" data-act="ent" data-v="t:' + i + '">地圖睇路線</button>' : '') + '<button class="mini ghost" data-act="go" data-v="sched|deliver">睇排程</button><button class="mini ghost" data-act="go" data-v="space|fleet">車隊</button>'); } } catch (err) { console.warn('pick3', err); } }); })();
document.addEventListener('click', e => { const p = document.getElementById('pick3'); if (p && p.classList.contains('show') && e.target.closest && e.target.closest('#pick3 [data-act]')) setTimeout(() => p.classList.remove('show'), 0); });

/* ---------- 快捷鍵 ---------- */
function dockOrder() { const L = []; DOCK_G.forEach(g => g[1].forEach(id => { if (DOCK.some(d => d[0] === id) && !L.includes(id)) L.push(id); })); DOCK.forEach(d => { if (!L.includes(d[0])) L.push(d[0]); }); return L; }
function keysHTML() { const D = dockOrder().slice(0, 10).map((id, i) => '<tr><td>Shift＋' + ((i + 1) % 10) + '</td><td>' + pName(id) + '</td></tr>').join('');
  return '<h2>快捷鍵</h2><div class="tw"><table class="sch"><tr><th class="lft">鍵</th><th class="lft">做乜</th></tr>' +
    [['空白鍵', '暫停／繼續'], ['1 至 4', '速度 1×、3×、10×、30×'], ['/', '搵功能（面板、客名、員工、車號）'], ['?', '呢個快捷鍵表'], ['[ 同 ]', '面板上一個／下一個分頁'], ['Backspace', '返去上一頁'], ['Esc', '關視窗；冇視窗就開設定'], ['W A S D、Q E', '移動同縮放鏡頭（開地圖時移地圖）']].map(r => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('') + D + '</table></div><div class="mfoot"><button class="pill" data-act="closeM">關閉</button></div>'; }
ACT.keysHelp = () => modal(keysHTML());
const _settings39 = settingsHTML; settingsHTML = function () { const h = _settings39.apply(this, arguments); if (!G || G.title) return h; return h + '<p class="hint"><button class="pill" data-act="keysHelp">快捷鍵一覽（撳 ? 都得）</button></p>'; };
document.addEventListener('keydown', e => { if (MODE !== 'game' || !G || G.lock || G.hands || G.film) return; const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
  const mOpen = document.getElementById('modal').classList.contains('show'); if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === '?' && !mOpen) { e.preventDefault(); ACT.keysHelp(); return; }
  if (mOpen || G.evCur) return;
  if (e.shiftKey && /^Digit\d$/.test(e.code)) { const n = +e.code.slice(5), L = dockOrder(), id = L[(n + 9) % 10]; if (id) { e.preventDefault(); if (id === 'map') goTo('map'); else openP(id); renderGameUI(); } return; }
  if ((e.key === '[' || e.key === ']') && G.panel) { const S = subsOf(G.panel.id); if (S.length < 2) return; const i = S.findIndex(x => x[0] === G.panel.sub), j = (i + (e.key === ']' ? 1 : -1) + S.length) % S.length; e.preventDefault(); openP(G.panel.id, S[j][0]); renderGameUI(); return; }
  if (e.key === 'Backspace' && G.panel && NAVH.length) { e.preventDefault(); ACT.back(); renderGameUI(); } });
/* 排程有站冇人送：頂加一行去解決嘅掣 */
const _schedBody39 = PBODY.sched; PBODY.sched = sub => { const h = _schedBody39(sub), P = G.plan; if ((sub && sub !== 'deliver') || !P || !(P.cutIds || []).length) return h;
  return '<div class="gorow"><span>去解決冇人送嘅站：</span><button class="fchip" data-act="go" data-v="space|drvh">司機工時（下晝更、替更）</button><button class="fchip" data-act="go" data-v="staff|hire">請人同買車</button><button class="fchip" data-act="go" data-v="space|slot">時段運力</button><button class="fchip" data-act="go" data-v="space|out">外判送貨</button></div>' + h; };
const _mapSide39 = mapSide; mapSide = function () { const h = _mapSide39.apply(this, arguments); return typeof h === 'string' && MAP._crowd ? h.replace(/(<div class="mtabs[\s\S]*?<\/div>)/, '$1<p class="hint">站太多：地圖只寫會遲同冇送到嘅站名，其他站滑鼠移過見；撳車號睇嗰架車全部站名。</p>') : h; };

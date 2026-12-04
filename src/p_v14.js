/* v0.15.0：介面整理：dock 分組、面板分頁分組、通用篩選列（搜尋＋篩選掣＋顯示幾多）、搵功能。
   用戶 12-04：「這個模擬器主要是模仿AI優化的整個企業運行邏輯，你再幫我看看哪些可以優化，分類/歸類，同時要更加使用者友善一些，增加篩選等功能，改善ui面板」 */

/* ---------- 1. dock 分組 ---------- */
const DOCK_G = [
  ['日常營運', ['orders', 'sched', 'map', 'stock', 'space']],
  ['客同生意', ['cust', 'biz', 'exp']],
  ['人同錢', ['staff', 'money']],
  ['AI 同落手做', ['ai', 'hands']],
  ['其他', ['grow', 'law', 'log']]
];
let DOCK_MEMO = ['', ''];
const _dockHTML14 = dockHTML; dockHTML = function () {
  const html = _dockHTML14(); if (DOCK_MEMO[0] === html) return DOCK_MEMO[1]; const box = document.createElement('div'); box.innerHTML = html; const bar = box.firstChild; if (!bar) return html;
  const btn = id => bar.querySelector('button[data-act="openP"][data-v="' + id + '"]'), out = [];
  DOCK_G.forEach(([g, ids], gi) => { const bs = ids.map(btn).filter(Boolean); if (!bs.length) return; if (out.length) out.push('<span class="dsep"></span>'); bs.forEach(b => { b.title = g + '：' + b.textContent.replace(/新$/, ''); out.push(b.outerHTML); }); });
  [...bar.querySelectorAll('button[data-act="openP"]')].filter(b => !DOCK_G.some(g => g[1].includes(b.dataset.v))).forEach(b => out.push(b.outerHTML));   /* 冇分到組嘅照放 */
  out.push('<span class="dsep"></span><button data-act="finder" title="搵功能（快捷鍵 /）">搵</button>'); const st = bar.querySelector('[data-act="settings"]'); if (st) out.push(st.outerHTML);
  DOCK_MEMO = [html, '<div class="dockbar glass">' + out.join('') + '</div>']; return DOCK_MEMO[1]; };

/* ---------- 2. 面板分頁：重排同分組（分隔線＋細字組名） ---------- */
const SUB_ORDER = { ai: ['ov', 'adv', 'time', 'earn', 'cut', 'bill', 'rep', 'day', 'flow'] };
const SUB_GROUP = {   /* 喺邊個分頁前面加分隔同組名 */
  ai: { time: '部署（三類）', bill: '結果' },
  biz: { what: '認識盤生意', strat: '你嘅決定', rival: '外面' },
  money: { week: '數', ar: '收錢' },
  cust: { list: '客', cred: '風險' },
  space: { ov: '倉', fleet: '車' }
};
Object.keys(SUB_ORDER).forEach(id => { const d = PDEF[id]; if (!d || !d.subs) return; const f = d.subs; d.subs = () => { const L = f(), o = SUB_ORDER[id]; return L.slice().sort((a, b) => (o.indexOf(a[0]) < 0 ? 99 : o.indexOf(a[0])) - (o.indexOf(b[0]) < 0 ? 99 : o.indexOf(b[0]))); }; });
function subGroups(el) { const P = G.panel; if (!P) return; const g = SUB_GROUP[P.id], bar = el.querySelector('.psubs'); if (!g || !bar || bar.dataset.g) return; bar.dataset.g = 1;
  [...bar.querySelectorAll('button[data-act="sub"]')].forEach((b, i) => { const lab = g[b.dataset.v]; if (!lab) return; const s = document.createElement('span'); s.className = 'psep' + (i ? '' : ' first'); s.textContent = lab; b.before(s); }); }

/* ---------- 3. 通用篩選列 ---------- */
/* 每個面板分頁：items＝要篩嘅元素；chips＝[鍵, 組名, () => [[值, 名, 測試(el)]]]；ph＝搜尋提示 */
const txtOf = el => el.textContent || '';
const FCFG = {
  'orders': { items: 'table.otab tr:not(:first-child)', ph: '搵客名、地區、車號…', chips: [
    ['st', '狀態', () => Object.keys(STN).filter(k => k !== 'wait').map(k => [k, STN[k], el => { const c = el.querySelector('.chip'); return !!c && c.textContent.indexOf(STN[k]) === 0; }]).concat([['err', '錯單', el => /錯單/.test(txtOf(el))], ['short', '缺貨', el => /缺貨/.test(txtOf(el))]])],
    ['d', '地區', () => (DIST[G.sc] || []).map(d => [d, d, el => { const s = el.querySelector('td.lft small'); return !!s && s.textContent === d; }])],
    ['ch', '渠道', () => CHAN.map((c, i) => [i, c.name, el => { const td = el.children[2]; return !!td && td.textContent === c.name; }])]] },
  'staff.list': { items: '.scard2', ph: '搵名…', chips: [
    ['r', '職位', () => [...new Set(G.s.staff.map(p => p.role))].map(r => [r, ROLES[r].name, el => { const s = el.querySelector('.sh span'); return !!s && s.textContent.indexOf(ROLES[r].name) === 0; }])],
    ['x', '狀態', () => [['ramp', '未熟手', el => /未熟手/.test(txtOf(el))], ['leave', '通知期', el => /通知期/.test(txtOf(el))]]]] },
  'staff.people': { items: '.pcard', ph: '搵名、性格…', chips: [
    ['r', '職位', () => [...new Set(G.s.staff.map(p => p.role))].map(r => [r, ROLES[r].name, el => { const s = el.querySelector('.pch small'); return !!s && s.textContent.indexOf(ROLES[r].name) === 0; }])],
    ['m', '士氣', () => [['low', '士氣低（40 以下）', el => { const b = el.querySelector('.pmo b'); return !!b && +b.textContent < 40; }], ['hi', '士氣高（70 以上）', el => { const b = el.querySelector('.pmo b'); return !!b && +b.textContent > 70; }]]]] },
  'cust.list': { items: 'table.xls tbody tr', ph: '搵客名、地區…', chips: [
    ['risk', '要留意', () => [['owe', '有欠款', el => /\$[1-9]/.test((el.children[5] || {}).textContent || '')], ['red', '信用紅燈', el => !!el.querySelector('.bad, .red')]]]] },
  'log': { items: '.lrow', ph: '搵字…', chips: [
    ['t', '時間', () => [['d0', '今日', el => +el.dataset.d === G.day], ['d7', '近 7 日', el => +el.dataset.d > G.day - 7]]]] },
  'space.fleet': { items: '.vr', ph: '搵車號…', chips: [
    ['k', '車種', () => [...new Set(G.s.veh.map(k => VCLS[k] || 'cold'))].map(c => [c, CNAME[c], el => { const s = el.querySelector('.vt'); return !!s && s.textContent === CNAME[c]; }])]] }
};
function fKey() { const P = G.panel; if (!P) return null; return FCFG[P.id + '.' + P.sub] ? P.id + '.' + P.sub : FCFG[P.id] ? P.id : null; }
function UFs(k) { G.uf = G.uf || {}; return G.uf[k] = G.uf[k] || { q: '', c: {} }; }
function fbarHTML(k) { const C = FCFG[k], S = UFs(k), on = Object.keys(S.c).some(x => S.c[x].length) || S.q;
  return '<div class="fbar" data-fk="' + k + '"><div class="fq-w"><input class="fq" type="search" data-fk="' + k + '" placeholder="' + C.ph + '" value="' + esc(S.q) + '" aria-label="搜尋"></div>' +
    C.chips.map(([ck, gl, opts]) => { const os = opts(); if (os.length < 2 && ck !== 'x' && ck !== 'risk' && ck !== 't' && ck !== 'm') return ''; const sel = S.c[ck] || [];
      return '<div class="fgrp"><span>' + gl + '</span>' + os.map(o => '<button class="fchip" data-act="ufc" data-v="' + k + '|' + ck + '|' + o[0] + '" aria-pressed="' + sel.includes(String(o[0])) + '">' + o[1] + '</button>').join('') + '</div>'; }).join('') +
    '<div class="fcnt"><span class="fn"></span>' + (on ? '<button class="mini" data-act="ufClr" data-v="' + k + '">清除篩選</button>' : '') + '</div></div>'; }
/* 將篩選套落已經畫咗嘅元素（唔使重畫面板，打字唔會甩焦點） */
function fApply(el) { const k = fKey(); if (!k) return; const C = FCFG[k], S = UFs(k), items = [...el.querySelectorAll('.pbody ' + C.items)]; if (!items.length) { const n = el.querySelector('.fbar .fn'); if (n) n.textContent = ''; return; }
  const q = S.q.trim().toLowerCase(), tests = C.chips.map(([ck, , opts]) => { const sel = S.c[ck] || []; if (!sel.length) return null; const os = opts().filter(o => sel.includes(String(o[0]))); return el2 => os.some(o => o[2](el2)); }).filter(Boolean);
  let n = 0; items.forEach(it => { const ok = (!q || txtOf(it).toLowerCase().includes(q)) && tests.every(t => t(it)); it.classList.toggle('fhide', !ok); if (ok) n++; });
  const fn = el.querySelector('.fbar .fn'); if (fn) fn.textContent = '顯示 ' + n + '／' + items.length; }
/* 每個有設定嘅面板，內容前面加篩選列 */
Object.keys(PBODY).forEach(id => { const f = PBODY[id]; PBODY[id] = sub => { const html = f(sub); const k = FCFG[id + '.' + sub] ? id + '.' + sub : FCFG[id] ? id : null; return k && !/class="empty"/.test(html.slice(0, 200)) ? fbarHTML(k) + html : html; }; });
ACT.ufc = v => { const [k, ck, val] = v.split('|'), S = UFs(k), L = S.c[ck] = S.c[ck] || [], i = L.indexOf(val); if (i >= 0) L.splice(i, 1); else L.push(val); };
ACT.ufClr = k => { G.uf[k] = { q: '', c: {} }; };
document.addEventListener('input', e => { const t = e.target; if (!t.classList || !t.classList.contains('fq')) return; UFs(t.dataset.fk).q = t.value; const el = document.getElementById('panel'); fApply(el); });
/* 日誌：每行記低日子，畀「今日／近 7 日」篩；多睇啲（400 條） */
PBODY.log = (f => sub => { const l = G.log.filter(x => sub === 'all' || x.k === sub).slice(0, 400); return l.length ? '<div class="loglist">' + l.map(x => '<div class="lrow k-' + x.k + '" data-d="' + x.day + '"><span class="num">' + dateStr(x.day).slice(5, -5) + ' ' + hm(x.t) + '</span><p>' + esc(x.txt) + '</p></div>').join('') + '</div>' : '<p class="empty">未有。</p>'; })(PBODY.log);
PBODY.log = (f => sub => { const k = 'log', html = f(sub); return /class="empty"/.test(html) ? html : fbarHTML(k) + html; })(PBODY.log);

/* 面板重畫之後：分頁分組、套篩選、搜尋格保留焦點同游標 */
const _renderPanel14 = renderPanel; renderPanel = function () {
  const el = document.getElementById('panel'), a = document.activeElement, fk = a && a.classList && a.classList.contains('fq') ? a.dataset.fk : null, s0 = fk ? a.selectionStart : 0, before = el.firstChild;
  const r = _renderPanel14.apply(this, arguments);
  if (el.firstChild !== before || !el.dataset.fx) { el.dataset.fx = 1; subGroups(el); fApply(el); if (fk) { const n = el.querySelector('.fq[data-fk="' + fk + '"]'); if (n && document.activeElement !== n) { n.focus(); try { n.setSelectionRange(s0, s0); } catch (e) { } } } }
  return r; };

/* ---------- 4. 搵功能（dock「搵」或者撳 /） ---------- */
/* 搵功能嘅關鍵字（分頁名以外，例如「保本」喺財務今週同每月） */
const FKW = { 'money.week': '總成本 保本 開支 利潤 毛利 損耗 壞帳', 'money.month': '保本 總成本 每月 利潤', 'money.ar': '欠款 收數 追數 應收', 'money.cash': '現金流 現金',
  'space.out': '外判 冷鏈 物流', 'space.fleet': '車 買車 賣車 養車 保養 凍櫃 估算 車數', 'space.load': '上落貨位 裝車 等執貨 提早裝車 的士 凌晨', 'space.ov': '倉 面積 凍房',
  'staff.hire': '請人 司機 CV 買車', 'staff.list': '員工 休息日 工作周 超時 請走', 'staff.hours': '做唔切 工時', 'staff.people': '士氣 性格 關係',
  'biz.why': '營業 優勢 價錢 售價 點解揀', 'biz.what': '貨品 凍肉 蔬菜 乾貨 雞蛋 溫度', 'biz.strat': '策略 自動 加價 投訴', 'biz.hours': '假期 星期日 營業日 農曆新年', 'biz.model': '商業模式 平台 加工', 'biz.rival': '對手 連鎖',
  'sched.deliver': '送貨 路線 遲到 拖站 車 分單 篩選', 'sched.pick': '執貨 夜更 倉務', 'orders.issue': '漏單 錯單 遲到 投訴', 'orders.tonight': '收單 落單 代替品', 'orders.morning': '送貨 到達',
  'cust.cred': '信用 執笠 走數 數期 紅燈', 'cust.list': '客戶 餐廳 名單', 'ai.adv': '顧問 建議 最抵', 'ai.bill': '帳單 月費 淨效益', 'ai.time': '節省時間 收單 執貨 送貨 收數', 'ai.earn': '增加收入 拓客 定價', 'ai.cut': '慳成本 電費 退貨',
  'stock.plan': '存貨 缺貨 入貨', 'stock.sup': '供應商 入貨渠道', 'law.ins': '保險 保費', 'law.law': '法規 牌照 強積金', 'exp.now': '體驗分 口碑 扣分', 'grow.ch': '挑戰', 'grow.unl': '解鎖 展銷會' };
function finderList(q) { const out = []; Object.keys(PDEF).forEach(id => { const d = PDEF[id]; let subs = []; try { subs = d.subs ? d.subs() : []; } catch (e) { } const grp = (DOCK_G.find(g => g[1].includes(id)) || ['其他'])[0];
    (subs.length ? subs : [[null, '']]).forEach(s => { const name = d.t + (s[1] ? ' › ' + s[1] : ''), kw = FKW[id + '.' + s[0]] || '', ql = q.toLowerCase(); if (!q || (name + grp).toLowerCase().includes(ql)) out.push([id, s[0], name, grp, '']); else if (kw.toLowerCase().includes(ql)) out.push([id, s[0], name, grp, kw.split(' ').filter(w => w.toLowerCase().includes(ql) || ql.includes(w.toLowerCase())).join('、')]); }); }); if (!q || '地圖路線送貨分區'.includes(q)) out.unshift(['map', null, '送貨地圖', '日常營運', '']); return out; }
function finderHTML() { const q = G.fq || '', L = finderList(q);
  return '<h2>搵功能</h2><input class="fqf" type="search" placeholder="打字搵，例如：保本、外判、司機、遲到" value="' + esc(q) + '" aria-label="搵功能"><div class="flist">' +
    DOCK_G.map(g => g[0]).concat(['其他']).filter((g, i, a) => a.indexOf(g) === i).map(g => { const xs = L.filter(x => x[3] === g); return xs.length ? '<div class="fgh">' + g + '</div>' + xs.map(x => '<button class="fitem" data-act="finderGo" data-v="' + x[0] + '|' + (x[1] || '') + '">' + x[2] + (x[4] ? '<small>有：' + x[4] + '</small>' : '') + '</button>').join('') : ''; }).join('') + (L.length ? '' : '<p class="empty">搵唔到。</p>') +
    '</div><div class="mfoot"><button class="pill" data-act="closeM">關閉</button></div>'; }
ACT.finder = () => { G.fq = ''; modal(finderHTML()); setTimeout(() => { const i = document.querySelector('#modal .fqf'); if (i) i.focus(); }, 30); };
ACT.finderGo = v => { const [id, sub] = v.split('|'); closeModal(); if (id === 'map' && ACT.mapOpen) { ACT.mapOpen(); return; } openP(id, sub || null); };
document.addEventListener('input', e => { const t = e.target; if (!t.classList || !t.classList.contains('fqf')) return; G.fq = t.value; const L = document.querySelector('#modal .flist'); if (!L) return; const tmp = document.createElement('div'); tmp.innerHTML = finderHTML(); L.innerHTML = tmp.querySelector('.flist').innerHTML; });
document.addEventListener('keydown', e => { if (MODE !== 'game' || !G || G.lock) return; const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  if (e.key === '/' && !typing && !G.modal) { e.preventDefault(); ACT.finder(); }
  if (e.key === 'Enter' && t && t.classList && t.classList.contains('fqf')) { const b = document.querySelector('#modal .fitem'); if (b) b.click(); } }, true);

/* v0.15.2：HUD 用「只改變咗嘅字同屬性」嘅方式更新，唔再成塊重砌。
   用戶 12-04：「爲什麽按那個時間倍數很多時候按不了」：左上時鐘每個遊戲分鐘都變（30× 時一秒變幾十次），以前成個左上框 innerHTML 重砌，
   撳落嗰粒掣同放手嗰粒已經唔係同一粒，瀏覽器就唔當係一下 click。而家掣一直係同一粒，只係改字同 aria-pressed。 */
function morphNode(a, b) {
  if (a.nodeType !== b.nodeType || (a.nodeType === 1 && a.tagName !== b.tagName)) { a.replaceWith(b.cloneNode(true)); return; }
  if (a.nodeType === 3 || a.nodeType === 8) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  if (a.nodeType !== 1) return;
  for (const at of [...a.attributes]) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
  for (const at of [...b.attributes]) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
  morphKids(a, b); }
function morphKids(a, b) { const A = [...a.childNodes], B = [...b.childNodes];
  for (let i = 0; i < B.length; i++) { if (i < A.length) morphNode(A[i], B[i]); else a.appendChild(B[i].cloneNode(true)); }
  for (let i = B.length; i < A.length; i++) A[i].remove(); }
const MORPH_IDS = new Set(['hud-tl', 'hud-tr', 'hud-bl', 'dock', 'hud-vis']);
const _setHTML15 = setHTML; setHTML = function (id, h) { if (UIC[id] === h) return; const e = MORPH_IDS.has(id) ? document.getElementById(id) : null;
  if (e && e.firstChild) { UIC[id] = h; const t = document.createElement('div'); t.innerHTML = h; morphKids(e, t); return; } _setHTML15(id, h); };

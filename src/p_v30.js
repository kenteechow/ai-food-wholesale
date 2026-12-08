/* ---------- v0.30.0：修正玩「利源泰」一年見到嘅問題，加「經營提示」卡 ----------
   用戶 12-07：「你看到的問題都改一下，而且在玩家玩的時候開個ui提示當下和如何影響未來（不要彈出式ui）玩家可以收起來/在設定打開，降低難度」 */

/* ===== 1. 事件字眼跟返間公司嘅實際情況 ===== */
const evById = id => EVENTS.find(e => e.id === id);
/* AI 停機、模型更新：冇收單 AI（L2 或以上）就唔好寫「收單入唔到單、讀唔到手寫單」，改講真係用緊嗰個 AI 崗位 */
function aiTopDept() { const L = ALLD.filter(d => lvlOf(G.s, d.id) >= 2); if (!L.length) return null; return L.sort((a, b) => lvlOf(G.s, b.id) - lvlOf(G.s, a.id))[0]; }
(() => { const e = evById('aiUpdate'); if (!e) return; const m0 = e.make; e.make = function () { const m = m0.apply(this, arguments); if (lvlOf(G.s, 'ord') >= 2) return m; const d = aiTopDept(); if (!d) return m; const nm = d.name;
  if (m.t === 'AI 服務停機') { m.b = '你用緊嘅 AI 模型服務今晚 19:00 起停機兩個鐘，「' + nm + '」嗰部分要轉返人手做。'; m.ai = '呢個係依賴外面服務嘅風險：每個用 AI 嘅崗位都要有後備流程，同事知道點樣即刻轉返人手。';
    m.o = m.o.map((o, i) => i === 0 ? Object.assign({}, o, { l: '同事即刻轉返人手做' }) : i === 1 ? Object.assign({}, o, { l: '停兩個鐘，聽朝先補做', pro: '唔使加班', con: '有啲嘢做遲咗，客唔滿' }) : o); }
  else if (m.t === 'AI 模型更新') m.b = '你用緊嘅 AI 模型服務推出新版本，舊版會喺三個月後停用。今朝同事話「' + nm + '」嘅 AI 結果好似唔同咗，要再核對。';
  return m; }; })();
/* 新年劇情：想早放假嘅司機用間公司真係有嘅司機 */
function cnyDrvName() { const D = (G.s.staff || []).filter(p => p.role === 'driver'); if (!D.length) return null; return D.slice().sort((a, b) => (b.yrs || 0) - (a.yrs || 0))[0].name; }
(() => { const st = CNY_ST[1]; if (!st) return; const b0 = st.b, nm = () => cnyDrvName() || '阿輝';
  Object.defineProperty(st, 'b', { get: () => b0.replace('阿輝', nm()), configurable: true });
  st.o = st.o.map(o => Object.assign({}, o, { f: (f0 => function () { return String(f0.apply(this, arguments)).replace(/阿輝/g, nm()); })(o.f) })); })();
/* 「阿雯想改用表單收單」：用而家真係做緊文員嘅人；冇文員就搵寫字樓同事 */
(() => { const e = evById('psySq'); if (!e) return; const m0 = e.make; e.make = function () { const m = m0.apply(this, arguments); if (m.t.indexOf('阿雯') < 0) return m;
  const S = G.s.staff || [], c = S.find(p => p.role === 'clerk') || S.find(p => ROLES[p.role] && ROLES[p.role].pool === 'office'), nm = c ? c.name : '同事', role = c ? ROLES[c.role].name : '同事';
  m.t = m.t.replace('阿雯', nm); m.b = m.b.replace('文員阿雯', (c ? role : '') + nm); return m; }; })();
/* 招標：「中咗有乜」跟返標書類型 */
(() => { const e = evById('tenderInv'); if (!e) return; const m0 = e.make; e.make = function () { const m = m0.apply(this, arguments); const w = /學校/.test(m.t) ? '兩間學校' : /醫院/.test(m.t) ? '醫院飯堂' : '兩間院舍'; if (m.o && m.o[0]) m.o[0] = Object.assign({}, m.o[0], { pro: '中咗有' + w + '一年合約' }); return m; }; })();
/* 颱風加天文大潮：寫你有客嘅地區，唔好寫你唔送嘅鯉魚門、大澳 */
(() => { const e = evById('typhoon'); if (!e) return; const m0 = e.make; e.make = function () { const m = m0.apply(this, arguments); if (!/鯉魚門同大澳/.test(m.b)) return m;
  const n = {}; liveCusts().forEach(c => { n[c.dist] = (n[c.dist] || 0) + 1; }); const D = Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 2);
  m.b = m.b.replace('鯉魚門同大澳一帶', D.length >= 2 ? D[0] + '同' + D[1] + '近海邊嘅街' : D.length ? D[0] + '近海邊嘅街' : '低窪地區'); return m; }; })();
/* 凍房壞機：已經裝咗警報、簽咗保養就唔好再叫你揀 */
(() => { const e = evById('coldFail'); if (!e) return; const m0 = e.make; e.make = function () { const m = m0.apply(this, arguments), s = G.s;
  if (s.coldAlarm === undefined && fxGet('coldK', 1) <= 0.5) s.coldAlarm = 1;   /* 舊存檔：損失已經減一半即係裝咗 */
  m.o = m.o.map((o, i) => { if (i === 0) return s.coldAlarm ? Object.assign({}, o, { dis: '已經裝咗' }) : Object.assign({}, o, { f: (f0 => () => { s.coldAlarm = 1; return f0(); })(o.f) });
    if (i === 1) return s.coldCt ? Object.assign({}, o, { dis: '已經簽咗' }) : Object.assign({}, o, { f: (f0 => () => { s.coldCt = 1; return f0(); })(o.f) }); return o; });
  if (s.coldAlarm && s.coldCt) m.o[2] = Object.assign({}, m.o[2], { l: '維修好就算（警報同保養已經有）', con: '貨照樣有損失，但細咗' });
  return m; }; })();
/* 熟客執笠：收數 L3 啱啱上線就唔好寫「兩個月前已經標咗」 */
(() => { const e = evById('closure'); if (!e) return; const m0 = e.make; e.make = function () { const m = m0.apply(this, arguments), a = G.s.ai.ar;
  if (lvlOf(G.s, 'ar') >= 3 && a && a.since > -90 && G.s.week - a.since < 8) m.ai = '收數 L3 上線咗 ' + Math.max(1, G.s.week - a.since) + ' 週，未夠數據睇出佢找數愈嚟愈慢；用多一兩個月，類似情況會早啲亮燈。';
  return m; }; })();

/* ===== 2. 年度總結：買車當資產，唔當一次性開支 ===== */
function capexOf(s, n) { const H = s.hist.slice(-n); if (!H.length) return 0; const w0 = H[0].w, w1 = H[H.length - 1].w;
  return (s.log || []).reduce((a, l) => a + (l.amt && l.w >= w0 && l.w <= w1 && /^(買車|賣車)：/.test(l.t) ? l.amt : 0), 0); }   /* 負數＝淨買車 */
const _yearHTML30 = yearHTML; yearHTML = function () {
  const me = G.visit ? G.vSave.s : G.s, sh = G.sh, n = Math.min(52, me.hist.length); let h = _yearHTML30(); if (n < 4 || !sh) return h;
  const sl = (s, f) => s.hist.slice(-n).reduce((a, r) => a + f(r), 0), cxA = capexOf(me, n), cxB = capexOf(sh, n), pA = sl(me, r => r.profit + r.oneoff) - cxA, pB = sl(sh, r => r.profit + r.oneoff) - cxB;
  const card = '<div class="kc"><span>利潤（連一次性，買車另計）</span><b>' + fmtK(pA) + '</b><i>隔籬 ' + fmtK(pB) + '</i></div>';
  h = h.replace(/<div class="kc"><span>利潤（連一次性）<\/span><b>[^<]*<\/b><i>[^<]*<\/i><\/div>/, card);
  h = h.replace('<div class="charts2">', '<p class="hint capx">買車（資本開支）：你 ' + fmtK(-cxA) + '、隔籬 ' + fmtK(-cxB) + '。架車仲喺度、賣得返錢，所以唔當成本扣喺利潤；現金就照扣（見「現金流」同「年尾現金」）。</p><div class="charts2">');
  const row = (l, a, b) => '<tr><td class="lft">' + l + '</td><td>' + fmt$(Math.round(a)) + '</td><td>' + fmt$(Math.round(b)) + '</td><td class="' + (a - b >= 0 ? 'up' : 'down') + '">' + (a - b >= 0 ? '+' : '') + fmt$(Math.round(a - b)) + '</td></tr>';
  h = h.replace(/<tr><td class="lft">利潤（連一次性支出）<\/td>.*?<\/tr>/, row('利潤（連一次性，買車另計）', pA, pB) + row('買車（資本開支）', -cxA, -cxB));
  return h.replace('利潤連一次性支出（部署 AI、請人、遣散費、買車、事件）', '利潤連一次性支出（部署 AI、請人、遣散費、事件）；買車、賣車當資產另外列，唔扣喺利潤，但現金照扣');
};

/* ===== 3. 經營提示卡：而家點、之後會點（唔彈窗，可以收埋，設定開關） ===== */
const HINT_K = 'aiws_wholesale_hint';
const BUF_D = 14;   /* v0.30.1：唔易壞嘅貨建議留大約兩星期，頂到貨櫃遲到（估） */
function hintPref() { if (!G.hintP) { let p = null; try { p = JSON.parse(localStorage.getItem(HINT_K) || 'null'); } catch (e) { } G.hintP = p || { off: 0, min: innerWidth <= 860 ? 1 : 0 }; } return G.hintP; }   /* 手機畫面細，第一次預設收埋 */
function hintSave() { try { localStorage.setItem(HINT_K, JSON.stringify(G.hintP)); } catch (e) { } }
const DNAME = { ord: '收單', cs: '營業', buy: '採購', wh: '倉務', drv: '送貨', ar: '會計' };
function hintItems() {
  const s = G.s, H = s.hist, h = H[H.length - 1], out = []; if (!h || H.length < 2) return out;
  const add = (lv, k, t, now, fut, go) => out.push({ lv, k, t, now, fut, go });
  /* 現金：近 4 週平均每週變幾多、主要原因、幾耐用晒透支 */
  const n = Math.min(4, H.length - 1), A = H[H.length - 1 - n], dC = (h.cash - A.cash) / n, room = s.cash + (s.od || 0) + 30000;
  if (dC < -1000) { const L = H.slice(-n), dAR = h.ar - A.ar, dInv = h.inv - A.inv, dAP = h.ap - A.ap, pr = L.reduce((a, r) => a + r.profit, 0), oo = L.reduce((a, r) => a + r.oneoff, 0);
    const why = [['應收帳多咗 ' + fmtK(dAR) + '（客多咗或者收數慢）', dAR], ['存貨多咗 ' + fmtK(dInv), dInv], ['欠供應商少咗 ' + fmtK(-dAP) + '（例如要預付）', -dAP], ['生意蝕咗 ' + fmtK(-pr), -pr], ['一次性支出 ' + fmtK(-oo) + '（買車、部署 AI 等）', -oo]].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1])[0];
    const wk = room > 0 ? room / -dC : 0, lv = wk < 8 ? 3 : wk < 20 ? 2 : 1;
    add(lv, 'cash', '現金', '現金 ' + fmtK(s.cash) + '，近 ' + n + ' 週平均每週 ' + fmtK(dC) + (why ? '；主要係' + why[0] : '') + '。',
      wk <= 0 ? '透支已經用晒，再落就會現金斷流結業。' : '照咁落去大約 ' + Math.max(1, Math.round(wk)) + ' 週後透支（' + fmtK(s.od || 0) + '）用晒，會結業（估）。', ['money', 'cash', '睇現金流']); }
  else if (dC > 1000) add(0, 'cash', '現金', '近 ' + n + ' 週平均每週 +' + fmtK(dC) + '，而家 ' + fmtK(s.cash) + '。', '有位買車、部署 AI 或者擴張；擴張會令應收帳同存貨再多，記住留現金。', ['money', 'cash', '睇現金流']);
  /* 存貨：唔易壞嘅貨存太多日 → 壓住現金；直接入口要預付 */
  if (G.inv && typeof invByCat === 'function') { const R = invByCat(), tgt = r => Math.max(Math.ceil(r.need * 2), BUF_D), over = R.filter(r => !r.c.perish && G.inv.days[r.c.id] > tgt(r) + 2);
    if (over.length) { const tie = over.reduce((a, r) => a + r.have * (1 - tgt(r) / G.inv.days[r.c.id]), 0);
      if (tie > 20000) add(tie > s.cash * 0.5 || dC < 0 ? 2 : 1, 'stock', '存貨', over.slice(0, 3).map(r => r.c.name + ' ' + G.inv.days[r.c.id] + ' 日').join('、') + '；平時大約 ' + Math.ceil(over[0].need) + ' 日已經夠，留兩星期可以頂貨櫃遲到、扣關。',
        '減到大約 ' + over.slice(0, 3).map(tgt).join('／') + ' 日可以放返約 ' + fmtK(tie) + ' 現金；再減就頂唔到斷貨，要高價搵貨，減到少過 ' + Math.ceil(over[0].need) + ' 日會缺貨（估）。', ['stock', 'plan', '改存貨日數']); }
    const im = CAT.filter(c => G.inv.sup[c.id] === 'import'); if (im.length) { const cw = s.cogsAvg || h.cogs || 0, sh = im.reduce((a, c) => a + c.share, 0), save = cw * sh * 0.04, tied = cw * sh * (30 + 14) / 7;
      add(dC < 0 ? 2 : 1, 'imp', '直接入口', im.map(c => c.name).join('、') + ' 用直接入口：每週平約 ' + fmtK(save) + '，但要預付、14 日先到。', '比本地代理月結多壓大約 ' + fmtK(tied) + ' 現金（估）；現金緊就轉返本地代理。', ['stock', 'sup', '睇入貨渠道']); } }
  /* 遲到同運力 */
  const late = h.lateRate || 0, C = typeof capPlan === 'function' ? (() => { try { return capPlan(); } catch (e) { return null; } })() : null, bad = C && C.rows ? C.rows.filter(r => r.v === 'no') : [];
  if (late > 0.07 || bad.length) { const r0 = bad.length ? bad.slice().sort((a, b) => (b.D - b.max) - (a.D - a.max))[0] : null, gap = r0 ? r0.D - r0.max : 0;
    add(late > 0.10 || gap > 20 ? 3 : 2, 'late', '送貨準時', '上週遲到 ' + Math.round(late * 100) + '%' + (r0 ? '；聽朝 ' + hm(r0.w) + ' 前就算一切順利都差 ' + gap + ' 站' : '') + '。',
      '遲到多，下星期走嘅客多、新客少、口碑跌（上週走咗 ' + (h.lostC + h.closedC).toFixed(1) + ' 間、新客 ' + h.newC.toFixed(1) + ' 間）。要加車、日租、提早裝車或者外判遠區。', ['space', 'fleet', '睇車隊']); }
  /* 邊個崗位做唔切 */
  const over = Object.keys(DNAME).filter(k => h.need && h.cap && h.cap[k] > 0 && h.need[k] / h.cap[k] > 1.02);
  if (over.length) add(2, 'staff', '人手', over.map(k => DNAME[k] + ' ' + Math.round(h.need[k]) + '／' + Math.round(h.cap[k]) + ' 鐘').join('、') + '：做唔切。',
    (over.includes('ord') ? '漏單、錯單會多；' : '') + (over.includes('wh') ? '執貨慢會拖遲出車；' : '') + (over.includes('ar') ? '收數慢，應收帳會變多；' : '') + '寫字樓會互相頂，但慢啲。可以請人、改職責或者部署相關 AI。', ['staff', 'hours', '邊個做唔切']);
  /* 蝕錢：近 4 週對保本 */
  const L4 = H.slice(-4); if (L4.length >= 2 && typeof beOf === 'function') { const b = beOf(L4); if (b.profit < 0) add(2, 'be', '保本', '近 ' + L4.length + ' 週平均每月蝕 ' + fmtK(-b.profit) + '；每月營業額 ' + fmtK(b.rev) + (isFinite(b.be) ? '，保本要 ' + fmtK(b.be) : '') + '。',
    '每做 $100 生意扣變動成本剩 $' + Math.round(b.cm * 100) + '。要加價、慳固定成本（人手、車、租）或者做多啲生意先返到正數。', ['money', 'week', '睇今週帳目']); }
  /* 收數 */
  if (h.dso > 55) add(h.dso > 70 ? 2 : 1, 'ar', '收數', '應收帳 ' + fmtK(h.ar) + '，平均 ' + Math.round(h.dso) + ' 日先收到錢。', '收數再慢，賺緊錢都可能冇現金找供應商。可以追數、紅燈客縮數期或者部署收數 AI。', ['money', 'ar', '睇應收帳']);
  /* 保險 */
  if (G.ins && !G.ins.stock && s.inv > 300000) add(1, 'ins', '保險', '冇買存貨（凍貨）保險，倉入面有 ' + fmtK(s.inv) + ' 貨。', '凍房壞機一次可以報廢幾萬至幾十萬貨，冇保險就成筆自己食（估）。', ['law', 'ins', '睇保險']);
  return out.sort((a, b) => b.lv - a.lv);
}
function hintKey() { const s = G.s; return s.week + '|' + G.day + '|' + Math.floor(G.t / 60) + '|' + JSON.stringify(G.inv ? G.inv.days : 0) + JSON.stringify(G.inv ? G.inv.sup : 0) + '|' + s.veh.length + '|' + s.staff.length + '|' + JSON.stringify(G.ins || 0) + '|' + Math.round(s.cash / 1000); }
function hintHTML() {
  if (!G || G.title || G.visit || G.demo || G.film || G.hands || !G.s) return ''; const P = hintPref(); if (P.off) return '';
  const k = hintKey(); if (!G.hintC || G.hintC.k !== k) { let L = []; try { L = hintItems(); } catch (e) { L = []; } G.hintC = { k, L }; }
  const L = G.hintC.L, warn = L.filter(x => x.lv >= 2).length;
  if (P.min) return '<button class="hintpill glass' + (warn ? ' warn' : '') + '" data-act="hintMin" data-v="0" title="打開經營提示">經營提示' + (warn ? ' · ' + warn + ' 樣要留意' : ' · 暫時冇大問題') + '<span aria-hidden="true">▸</span></button>';
  const max = G.tut && !G.tut.done && !G.tut.hide ? 2 : 3, show = L.slice(0, max), lvc = ['ok', 'info', 'amb', 'red'];
  return '<div class="hintbar glass"><div class="hinth"><b>經營提示</b><small>而家點、之後會點（每個鐘更新，估）</small><button class="mini ghost" data-act="hintMin" data-v="1" title="收埋（設定入面可以完全關）">收埋</button></div>' +
    (show.length ? show.map(x => '<div class="hint1 ' + lvc[x.lv] + '"><b>' + x.t + '</b><p><small>而家</small>' + x.now + '</p><p><small>之後</small>' + x.fut + '</p>' + (x.go ? '<button class="mini" data-act="hintGo" data-v="' + x.go[0] + '" data-k="' + x.go[1] + '">' + x.go[2] + '</button>' : '') + '</div>').join('') : '<p class="hint">暫時冇大問題：現金、送貨、人手都穩定。</p>') +
    (L.length > show.length ? '<small class="hintmore">仲有 ' + (L.length - show.length) + ' 樣（' + L.slice(show.length).map(x => x.t).join('、') + '）</small>' : '') + '</div>';
}
const _hudTL30 = hudTL; hudTL = function () { return _hudTL30() + hintHTML(); };
Object.assign(ACT, {
  hintMin: v => { hintPref().min = +v ? 1 : 0; hintSave(); },
  hintSet: v => { const P = hintPref(); P.off = +v ? 0 : 1; if (!P.off) P.min = 0; hintSave(); if (G && !G.title) { const m = document.getElementById('modal'); if (m && m.classList.contains('show')) modal(settingsHTML()); } },
  hintGo: (v, b) => { openP(v, b.dataset.k); }
});
const _settings30 = settingsHTML; settingsHTML = function () { const h = _settings30(); if (!G || G.title) return h; const on = !hintPref().off;
  const row = '<div class="prow hintset"><span>經營提示<small>左上角講而家點、之後會點，唔會彈出嚟</small></span><span class="seg"><button data-act="hintSet" data-v="1" aria-pressed="' + on + '">顯示</button><button data-act="hintSet" data-v="0" aria-pressed="' + !on + '">唔顯示</button></span></div>';
  const i = h.indexOf('<div class="savebox">'); return i >= 0 ? h.slice(0, i) + row + h.slice(i) : h + row; };
Object.assign(EN_D, { '經營提示': 'Business tips', '而家': 'Now', '之後': 'Next', '收埋': 'Hide', '顯示': 'Show', '唔顯示': 'Hide', '睇現金流': 'Cash flow', '改存貨日數': 'Stock days', '睇車隊': 'Fleet', '邊個做唔切': 'Who is overloaded', '睇今週帳目': 'This week', '睇應收帳': 'Receivables', '睇保險': 'Insurance', '睇入貨渠道': 'Suppliers' });
/* 提示卡同左下工時表分位：工時表最少留返大約三分一個畫面（最多 280px），提示卡自己捲；手機（工時表收埋）就唔好遮住底下嘅 KPI */
function hintFit() { const el = document.querySelector('#hud-tl .hintbar'); if (!el) return; const top = el.getBoundingClientRect().top, H = innerHeight, bl = document.getElementById('hud-bl'), tr = document.getElementById('hud-tr');
  let lim = H - 12; const vis = e => e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0;   /* position:fixed 冇 offsetParent，唔用嚟睇顯唔顯示 */
  if (vis(bl)) { const bb = bl.getBoundingClientRect().bottom; lim = Math.min(lim, bb - Math.min(H * 0.32, 280) - 12); }
  if (vis(tr)) { const r = tr.getBoundingClientRect(); if (r.top > top + 40) lim = Math.min(lim, r.top - 8); }
  const mh = Math.max(110, Math.floor(lim - top)) + 'px', R = document.documentElement; if (R.style.getPropertyValue('--hintmax') !== mh) R.style.setProperty('--hintmax', mh); }   /* 用 CSS 變數，HUD 重砌都唔會唔見 */
const _rgu30 = renderGameUI; renderGameUI = function () { const r = _rgu30.apply(this, arguments); try { hintFit(); fitHoursBox(); } catch (e) { } return r; };
window.addEventListener('resize', () => { try { hintFit(); fitHoursBox(); } catch (e) { } });

/* ---------- v0.30.1：存貨多啲有用 —— 斷貨、扣關、貨櫃遲到可以用倉存頂 ----------
   用戶 12-07：「存貨鬆一點可以在貨臨時進不來的時候多一個選擇，不用找其他代理臨時高價收購，不然的話就讓那個選項空著吧，難道少一點存貨還能減少電費？（反正冷凍庫沒得改大小）」
   答：遊戲入面凍房電費（`sc.util`）係固定，同存貨多少無關；存多貨嘅代價係壓住現金、存貨保險保費跟貨值升、凍房壞機一次損失大啲、超過凍房容量要租外判凍倉、易壞貨會變壞。
   而家加返好處：事件要幾多日貨先頂得住，存貨日數夠就可以揀「用倉存頂」，唔夠就灰咗、寫差幾多日。 */
const STOCK_HOLD = { '進口凍雞貨櫃遲到': { c: 'frozen', d: 14, why: '貨櫃遲兩星期' }, '澳洲牛扣關檢疫': { c: 'frozen', d: 7, why: '扣關一星期' }, '泰銖升值米價加': { c: 'dry', d: 21, part: 7, why: '貴價期三星期' } };
function stockDays(cid) { return G.inv && G.inv.days ? G.inv.days[cid] || 0 : 0; }
function stockOpt(H, ai2) { const have = stockDays(H.c), nm = (CAT.find(x => x.id === H.c) || {}).name || '';
  if (H.part) { const cov = Math.min(1, have / H.d), ok = have >= H.part;
    return { l: '用倉存頂住先', pro: ok ? (cov >= 1 ? '成段貴價期唔使買' : '頭 ' + have + ' 日唔使買貴貨') : '唔使買貴貨', con: cov >= 1 ? '倉存用完要補返（正價）' : '之後嗰段照要搵代理，貴少少', dis: ok ? '' : nm + '存貨得 ' + have + ' 日，要最少 ' + H.part + ' 日先頂得住',
      f: () => { const k = 1 + (ai2 ? 0.006 : 0.012) * (1 - cov); if (k > 1.0001) tmpAdd('cogs', k, 3); return cov >= 1 ? '倉入面嘅' + nm + '夠用到米價回落，冇買貴貨。' : '倉存頂咗頭 ' + have + ' 日，之後先搵代理補，貴少少。'; } }; }
  const ok = have >= H.d;
  return { l: '用倉存頂', pro: '唔使高價搵貨，客唔會冇貨', con: '倉存用完要補返（正價）', dis: ok ? '' : nm + '存貨得 ' + have + ' 日，' + H.why + '要 ' + H.d + ' 日先頂得住',
    f: () => '倉入面嘅' + nm + '夠用到正貨到，冇斷貨，亦唔使買貴貨。' }; }
(() => { const e = evById('supShort'); if (!e) return; const m0 = e.make; e.make = function () { const m = m0.apply(this, arguments), H = STOCK_HOLD[m.t]; if (!H) return m;
  const ai2 = lvlOf(G.s, 'buy') >= 2, have = stockDays(H.c);
  if (m.t === '進口凍雞貨櫃遲到') m.b = m.b.replace('你凍房只夠用五日。', '你凍肉存貨夠用大約 ' + have + ' 日。');
  m.o = [stockOpt(H, ai2)].concat(m.o); return m; }; })();
/* 新年劇情 3（供應商年前加價兼要現金，兩星期）：凍肉有兩星期存貨就可以唔跟佢入貴貨 */
(() => { const st = CNY_ST[2]; if (!st) return; const o0 = st.o;
  Object.defineProperty(st, 'o', { configurable: true, get: () => { const have = stockDays('frozen'), ok = have >= 14;
    return [{ l: '用倉存頂過年', pro: '唔使跟佢加價、唔使預付', con: '過年後要補返貨', dis: ok ? '' : '凍肉存貨得 ' + have + ' 日，要 14 日先頂得過年前兩星期', f: () => '倉入面嘅凍肉同海味夠用過年，冇跟代理入貴貨。' }].concat(o0); } }); })();

/* v0.30.4：「邊個做唔切」係每個星期一引擎計好嘅數；今週改職責、請人要下星期一先計入（用戶「怎麽我轉了3個采購還是不夠做」）
   每個崗位寫下星期一預計有幾多鐘（改職責頭兩週學嘢效率一半），同埋寫字樓崗位（收單、客服、採購、收數）本身會互相頂 */
function capNext(did) { let c = 0; G.s.staff.forEach(p => { if (p.role === 'helper' || !ROLES[p.role] || ROLES[p.role].dept !== did) return; c += effH(p); }); return c; }
const _staffBody304 = PBODY.staff; PBODY.staff = sub => { let h = _staffBody304(sub); if (sub !== 'hours' || !G.wk || !G.wk.cap) return h;
  h = h.replace('紅＝最後做唔晒。</p>', '紅＝最後做唔晒。<b>改職責、請人、病假要下星期一先計入</b>；改職責頭兩週學嘢，效率一半。收單、客服、採購、收數係寫字樓工作，一個崗位有空就會頂另一個（慢一成半），橙色即係有人頂咗、冇做漏。</p>');
  DEPTS.forEach(d => { const now = G.wk.cap[d.id] || 0, nx = capNext(d.id); if (Math.abs(nx - now) < Math.max(4, now * 0.05)) return;
    const tr = G.s.staff.filter(p => ROLES[p.role] && ROLES[p.role].dept === d.id && p.train > 0).length;
    const i = h.indexOf('<span class="seal">' + d.seal + '</span>'); if (i < 0) return;
    const j = h.indexOf('</span></div>', h.indexOf('<span class="capv num">', i)); if (j < 0) return;
    h = h.slice(0, j) + '<br><span class="hint nxcap">下星期一起有約 ' + nx.toFixed(0) + (tr ? '（' + tr + ' 人學緊嘢，效率一半）' : '') + '</span>' + h.slice(j); });
  return h; };
const _retrainDo304 = ACT.retrainDo; ACT.retrainDo = (v, b) => { const p = G.s.staff[+b.dataset.k], r0 = p && p.role; _retrainDo304(v, b); if (p && p.role !== r0) toast(p.name + ' 下星期一起計入「邊個做唔切」，頭兩週效率一半'); };

/* v0.30.5：地圖撳車號 → 顯示嗰架車成條路線同全部送貨點（跨區），其他路線收埋，地圖對準成條路線；再撳一次還原
   用戶：「按那個多少號車的icon 應該要整條路綫和送貨點顯示，跨區域，其他送貨路綫隱藏」（取代 v0.18.0 轉去嗰架車所在嘅區） */
function truckBox(i) { const P = G.plan, tk = P && P.trucks[i]; if (!tk) return null; const pts = [depotXY()];
  tk.stops.forEach(id => { const c = custOf(oById(id)); if (c) pts.push(custXY(c)); });
  try { const r = truckPos(tk, i); if (r && r.p) pts.push(r.p); } catch (e) {}
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
ACT.mapSel = v => { const i = +v, P = G.plan; if (!P || !P.trucks[i]) return;
  if (MAP.sel === i && MAP.solo) { MAP.show = Object.assign({}, MAP.solo0 || {}); MAP.solo = 0; MAP.sel = -1; mapDirty(); mapBaseDirty(); return; }   /* 再撳一次：還原之前顯示緊嘅路線 */
  if (!MAP.solo) MAP.solo0 = Object.assign({}, MAP.show);
  MAP.solo = 1; MAP.dist = null; MAP.dline = {}; MAP.tab = 'line'; MAP.show = {}; MAP.show[i] = 1; MAP.sel = i; MAP.selAll = 1; MAP.selW = truckDistNow(i);
  const b = truckBox(i); if (b) mapFitBox(b[0] - 0.3, b[1] - 0.3, b[2] + 0.3, b[3] + 0.3);
  mapDirty(); mapBaseDirty(); };
const _mapDist305 = ACT.mapDist; ACT.mapDist = v => { MAP.solo = 0; return _mapDist305(v); };

/* v0.30.6：地圖送完嘅站一定變淡、車行過嘅路即刻變淡（行到一半都分開畫）
   用戶：「送完有些送貨點沒有變透明，而且你看能不能車輛走過那些路綫，路綫就變透明」
   原因：送貨狀態只更新 G.orders；分單（乾貨另送、冷貨分格，id 係負數）、第二轉等站冇改狀態，所以一直唔變淡；路線以前要成段行完先變淡。
   而家：睇架車時間線，落完貨（`k:'s'` 嘅 t1）就當送咗；而家行緊嗰段路喺架車位置切開，行過嘅一截變淡。 */
function stopDone(tk, id) { if (!planLive() || !tk || !tk.tl) return false; for (const x of tk.tl) if (x.k === 's' && x.id === id) return x.t1 <= G.t; return false; }
function legFrac(x, t) { if (x.stall) { const s = x.stall, te = t < s.at ? t : t < s.at + s.min ? s.at : t - s.min; return clamp((te - x.t0) / Math.max(0.01, x.t1 - s.min - x.t0), 0, 1); } return clamp((t - x.t0) / Math.max(0.01, x.t1 - x.t0), 0, 1); }
function splitPts(p, f) { p = Array.from(p); let L = 0;   /* 路線點可能係 Float32Array（v0.23），concat 會當成一個元素，要先轉普通陣列 */ for (let k = 2; k < p.length; k += 2) L += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); let d = clamp(f, 0, 1) * L; const a = [p[0], p[1]];
  for (let k = 2; k < p.length; k += 2) { const s = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); if (d <= s) { const u = s ? d / s : 0, q = [p[k - 2] + (p[k] - p[k - 2]) * u, p[k - 1] + (p[k + 1] - p[k - 1]) * u]; a.push(q[0], q[1]); return [a, q.concat(p.slice(k))]; } d -= s; a.push(p[k], p[k + 1]); }
  return [p.slice(), p.slice(-2)]; }
function legCut(tk, legs) { if (!planLive() || !tk.tl) { const kd = doneLegs(tk); return [legs.slice(0, kd), legs.slice(kd)]; }
  const t = G.t; if (t >= tk.ret) return [legs.slice(), []]; let j = 0; const ds = tk.tl.filter(x => x.k === 'd');
  for (; j < ds.length && j < legs.length; j++) { const x = ds[j]; if (x.t1 <= t) continue; if (x.t0 < t) { const sp = splitPts(legs[j], legFrac(x, t)); return [legs.slice(0, j).concat([sp[0]]), [sp[1]].concat(legs.slice(j + 1))]; } break; }
  return [legs.slice(0, j), legs.slice(j)]; }
/* 地圖重畫嘅 key 加埋行車進度：最多每 0.25 秒變一次，快進都唔會每格重砌 */
const _mapKey306 = mapKey; let MPROG = { t: 0, k: '' };
mapKey = function () { const k0 = _mapKey306(); const now = performance.now(); if (now - MPROG.t > 250 && G.plan && planLive()) { MPROG.t = now; MPROG.k = G.plan.trucks.map((tk, i) => lineOn(i) && G.t > tk.dep && G.t < tk.ret + 1 ? Math.floor(G.t) : '').join(','); } return k0 + '|' + (planLive() ? MPROG.k : ''); };

/* v0.30.9：每架車寫低今轉過咗邊幾條收費隧道、去定返、幾錢（排程表同地圖車卡）。用戶：「過各種隧道來回要錢吧，替我加上」
   錢一早每段路都計（v0.22.0，返倉嗰段都計），每晚 21:00 加埋入「車：隧道費」；呢度係將佢顯示出嚟 */
function truckToll(tk) { const it = []; let sum = 0; if (!tk || !tk.tl) return { it, sum };
  tk.tl.forEach(x => { if (x.k !== 'd') return; const r = routeN(x.a, x.b); if (!r.toll) return; const back = x.lab === '返倉' || /返倉/.test(x.lab || '');
    (r.tun || []).forEach(n => it.push(n + (back ? '（返）' : '（去）'))); sum += r.toll; });
  return { it, sum }; }
const _loadBar309 = loadBarHTML; loadBarHTML = function (tk, i) { const h = _loadBar309.apply(this, arguments), T = truckToll(tk);
  const txt = T.sum ? '隧道費 ' + fmt$(T.sum) + '：' + T.it.join('、') : '今轉冇過收費隧道';
  return h.replace(/<\/div>$/, '<span class="ttoll' + (T.sum ? '' : ' none') + '" title="貨車隧道費（運輸署 2026）：過海 $50、大欖 $43、大老山 $24、獅子山 $8、青沙管制區 $8、城門 $5、香港仔 $5；去同返各收一次">' + txt + '</span></div>'); };

/* v0.25.0：服務同 AI 展示（HOS LAB 聯絡卡、跟車派啱車同告票、AI 出錯實例覆核、員工轉型路線、AI 成本測試）
   用戶：（HOS LAB 中小企 AI 實作服務宣傳圖）「這是14，15以後再説，你把全部做了吧」 */

/* ---------- HOS LAB 聯絡卡 ---------- */
Object.assign(CTA, { contact: 'Telegram @hoslabworkshop_ken', url: 'https://t.me/hoslabworkshop_ken' });
const HOS_SVC = [['中小企 AI 崗位診斷', 'HK$1,200', '搵出值得交畀 AI 嘅工作，附費用、上線時間同人工把關點，交書面報告'], ['小型自動化試作', 'HK$3,800 起', '例如 WhatsApp 自動報價或者預約提醒，含兩星期調整期'], ['持續維護與優化', 'HK$800／月起', '每月檢查效果，因應 AI 工具更新或者加價調整'], ['店舖宣傳小遊戲', 'HK$2,800 起', '抽獎、問答、集點小遊戲，客人掃碼即玩，促進分享同回訪']];
const HOS_IMGS = {}; function hosImg(k) { const src = k === 'qr' ? HOS_QR : HOS_LOGO; let im = HOS_IMGS[k]; if (!im) { im = HOS_IMGS[k] = new Image(); im.src = src; } return im.complete && im.naturalWidth ? im : null; }
hosImg('logo'); hosImg('qr');
ctaHTML = function () { return '<div class="ctab hosc"><div class="hosh"><img src="' + HOS_LOGO + '" alt="HOS LAB"><span><b>想喺你真間公司試？</b><small>HOS LAB · AI 實作：從流程診斷，到實際落地</small></span></div>' +
  '<div class="hossvc">' + HOS_SVC.map(x => '<div><b>' + x[0] + '</b><em>' + x[1] + '</em><small>' + x[2] + '</small></div>').join('') + '</div>' +
  '<div class="hosq"><img src="' + HOS_QR + '" alt="Telegram QR"><span><b>' + CTA.contact + '</b><a href="' + CTA.url + '" target="_blank" rel="noopener">' + CTA.url + '</a><small>線下約談／線上視訊皆可。遊戲數字係模擬同估算；真公司要先量一次而家每張單用幾耐、錯幾多，先揀一個位試兩至四星期。</small></span></div></div>'; };

/* ---------- 跟車派啱架車、難泊車區告票 ----------
   以前跟車固定派畀頭幾架車。而家每晚按「站數、箱數、07:30 前嘅站、難泊車區嘅站」揀最需要嘅車；有跟車每站落貨快三成，難泊車區少七成告票（司機留喺車／兜圈，估）。 */
const HARDP = { '旺角': 0.02, '尖沙咀': 0.02, '深水埗': 0.015, '油麻地': 0.015, '觀塘': 0.01, '長沙灣': 0.006, '荃灣': 0.005, '黃大仙': 0.005 };   /* 每站冇跟車收告票機會（估） */
const TICK_BASE = 0.008;
function stopHard(o) { const c = custOf(o); return c ? HARDP[c.dist] || 0 : 0; }
function helpScore(tk) { const os = tk.stops.map(oById).filter(Boolean); return os.length + os.reduce((a, o) => a + (typeof stopLoad === 'function' ? (stopLoad(o).box || 0) * 0.03 : 0) + ((o.winT || (custOf(o) || {}).win || 999) <= 450 ? 1.5 : 0) + stopHard(o) * 120, 0); }
function helperAssign(P) { if (!P || !P.trucks) return; const n = G.s.staff.filter(p => p.role === 'helper' && !(p.path && p.path.until > G.s.week)).length;
  const R = P.trucks.map((tk, i) => ({ i, sc: tk.hire || !tk.stops.length ? -1 : helpScore(tk) })).sort((a, b) => b.sc - a.sc); P.trucks.forEach(tk => tk.help = 0); R.slice(0, n).forEach(r => { if (r.sc >= 0) P.trucks[r.i].help = 1; }); P.helpN = n; }
const _reseq25 = resequence; resequence = function (P) { try { helperAssign(P); } catch (e) { console.warn('help', e); } return _reseq25.apply(this, arguments); };
function tktTick() { if (!delivDay(G.day)) return; const P = G.plan; if (!P || P.day !== G.day - 1) return;
  G.orders.forEach(o => { if (o.day !== G.day - 1 || o.st !== 'out' || o.tktC || !o.eta || G.t < o.eta - 30 || o.undel) return; o.tktC = 1; const p = stopHard(o); if (!p) return; const tk = P.trucks[o.truck]; if (!tk) return;
    const q = p * (tk.help ? 0.3 : 1); G.tktE = (G.tktE || 0) + q; if (grng(o.id * 59 + 17)() < q) { G.tktN = (G.tktN || 0) + 1; const c = custOf(o); glog((o.truck + 1) + ' 號車喺' + (c ? c.dist : '') + '落貨收告票 $' + TICKET + (tk.help ? '（有跟車都收到）' : '（冇跟車，司機要落車搬貨）'), 'money'); } }); }
const _tick25 = tick; tick = function () { try { if (!G.title) tktTick(); } catch (e) { } return _tick25.apply(this, arguments); };
const _wh25 = weekHooks; weekHooks = function (when) { _wh25(when); if (when !== 'pre' || !G || G.title) return; try {
  const L = Object.values(G.drvLog || {}); /* week22 已經清咗；用自己累計 */
  const st = G.tktStops || 0; if (st > 20 && (G.tktE || 0) > 0) { G.s.tickK = clamp((G.tktE || 0) / st / TICK_BASE, 0.2, 3); if (G.sh) G.sh.tickK = G.s.tickK; } G.tktLast = { e: G.tktE || 0, n: G.tktN || 0, st, k: G.s.tickK }; G.tktE = 0; G.tktN = 0; G.tktStops = 0;
  pathWeek(); } catch (e) { console.warn('wh25', e); } };
const _dayLog25 = dayLog22; dayLog22 = function (day) { const P = G.plan; if (P && P.day === day - 1 && delivDay(day) && G.dLog22 !== day) G.tktStops = (G.tktStops || 0) + P.trucks.reduce((a, tk) => a + tk.stops.length, 0); return _dayLog25.apply(this, arguments); };
/* 司機工時頁加跟車 */
function helperCardHTML() { const P = G.plan; if (!P) return ''; const n = P.helpN || 0, L = P.trucks.map((tk, i) => ({ i, tk, h: tk.stops.map(oById).filter(o => o && stopHard(o) >= 0.015).length, e: tk.stops.map(oById).filter(o => o && ((o.winT || (custOf(o) || {}).win || 999) <= 450)).length })).filter(r => r.tk.stops.length);
  return '<div class="stcard"><b>跟車派去邊架車</b><p class="hint">聽朝有 ' + n + ' 個跟車。每晚揀最需要嘅車：站多、箱多、07:30 前嘅站多、難泊車區（旺角、尖沙咀、深水埗、油麻地等）嘅站多。有跟車每站落貨快大約三成，難泊車區司機可以留喺車，告票少大約七成（估）。</p><div class="hlpl">' +
    L.map(r => '<span class="' + (r.tk.help ? 'on' : '') + '">' + (r.i + 1) + ' 號車' + (r.tk.help ? ' · 有跟車' : '') + '<small>' + r.tk.stops.length + ' 站 · 早站 ' + r.e + ' · 難泊車 ' + r.h + '</small></span>').join('') + '</div>' +
    (G.tktLast ? '<small>上星期：難泊車區預計告票 ' + G.tktLast.e.toFixed(1) + ' 張、真係收到 ' + G.tktLast.n + ' 張；引擎告票倍數 ' + (G.tktLast.k || 1).toFixed(2) + '（1 = 行內平均，估）</small>' : '') +
    (n < L.filter(r => r.h >= 4 || r.e >= 4).length ? '<p class="warn">有 ' + L.filter(r => (r.h >= 4 || r.e >= 4) && !r.tk.help).length + ' 架車難泊車或者早站多但冇跟車；請多一個跟車每月約 $15,500（連強積金約 $16,300），睇吓慳返嘅告票同遲到抵唔抵。</p>' : '') + '</div>'; }
const _drvHTML25 = drvHTML; drvHTML = function () { const h = _drvHTML25(), i = h.indexOf('<details>'); return i < 0 ? h + helperCardHTML() : h.slice(0, i) + helperCardHTML() + h.slice(i); };

/* ---------- AI 出錯實例：覆核 ----------
   每個崗位幾個真實會錯嘅例子。原單同 AI 草稿並排，限時揀出邊行錯（或者「全部啱」）。 */
const REVX = {
  ord: { t: '覆核 AI 讀單', L: 'AI 草稿', R: '客原單（手寫相／語音）', ok: ['豬扒 10 斤', '雞蛋 360 隻', '生抽 1 箱', '菜心 15 斤', '午餐肉 1 箱', '凍雞髀 2 箱', '鮮奶 2 打', '白米 3 包'],
    bad: [['雞翼（中翼）半箱', '雞翼（中翼）8 箱', '手寫「半」同「8」好似，AI 好有信心讀錯'], ['淡奶 2 打', '淡奶 2 箱', '「打」係 12 罐，AI 讀咗做「箱」（48 罐）'], ['凍蝦 31/40 一盒', '凍蝦 21/30 一盒', '規格數字讀錯：21/30 大隻好多，貴三成'], ['唔要芫茜', '芫茜 1 斤', '語音「唔要」聽漏咗'], ['牛腩 10 斤', '牛腩 10 公斤', '斤同公斤混淆（1 斤 = 0.6 公斤）'], ['Thai 米 2 包', '泰國香米 2 包', '客寫 Thai 可能係泰國白米，要問清楚先'], ['西蘭花 5 斤（聽朝要）', '西蘭花 5 斤（今日要）', '日子讀錯，會早一日送'], ['可樂 24 罐', '可樂 24 箱', '單位寫得潦草']] },
  ar: { t: '覆核 AI 對數', L: 'AI 配對', R: '銀行入數', ok: ['$3,280 昌記茶餐廳', '$12,600 福滿樓酒家', '$1,940 美心小廚', '$8,050 和興冰室', '$5,500 永發飯堂'],
    bad: [['$8,450 昌盛記', '$8,450 昌記茶餐廳', '兩間客名好似，AI 配錯客'], ['$6,000（兩張發票）', '$6,000 一張發票', '客一次過找兩張，AI 只配一張'], ['$4,980 金華（扣咗退貨 $120）', '$4,980 金華：少收 $120', '退貨冇記低，AI 以為少收'], ['$2,300 支票（未過數）', '$2,300 已收', '支票未過數當咗已收']] },
  cs: { t: '覆核 AI 客服回覆', L: 'AI 回覆草稿', R: '客問', ok: ['問：聽朝幾點到？→ 07:00 前到', '問：有冇凍蝦？→ 有，31/40', '問：發票寄邊？→ 照舊電郵'],
    bad: [['問：雞翼幾錢？', '答：$28 一斤（舊價）', '價目表上星期改咗，AI 用舊價'], ['問：可唔可以遲啲找數？', '答：冇問題，60 日', '數期要老闆批，AI 唔應該答應'], ['投訴：雞蛋爛咗三隻', '答：多謝支持！', '投訴要即刻轉人，AI 當咗普通訊息']] },
  buy: { t: '覆核 AI 補貨建議', L: 'AI 建議落單', R: '上星期用量', ok: ['豬扒：用 80 斤 → 入 90 斤', '白米：用 30 包 → 入 30 包', '生抽：用 6 箱 → 入 6 箱'],
    bad: [['凍蝦：用 12 盒', '凍蝦：入 120 盒', '多咗一個零'], ['月餅：中秋已過', '月餅：入 40 盒', 'AI 用咗舊年同期數，冇理節日已過'], ['鮮奶：用 10 打（保質 7 日）', '鮮奶：入 40 打', '易壞貨入太多，會過期']] },
  drv: { t: '覆核 AI 排車', L: 'AI 排法', R: '實際情況', ok: ['旺角 3 間 → 1 號車', '深水埗 5 間 → 2 號車', '長沙灣 4 間 → 3 號車'],
    bad: [['金華酒樓（荃灣）', '金華酒樓 → 觀塘線', '同名唔同區，排錯車'], ['福滿樓：今日休息', '福滿樓：07:00 送', '客 WhatsApp 講休息，系統冇更新'], ['美孚：地庫收貨要預約', '美孚：直接送', '收貨要求冇入系統']] }
};
function revBuild(id, seed) { const X = REVX[id], r = RNG(seed), n = 5, ok = X.ok.slice().sort(() => r() - 0.5).slice(0, n), has = r() < 0.8, bi = Math.floor(r() * X.bad.length), at = Math.floor(r() * n), rows = ok.map(t => [t, t]);
  if (has) rows[at] = [X.bad[bi][0], X.bad[bi][1]]; return { id, rows, bad: has ? at : -1, why: has ? X.bad[bi][2] : '', t0: Date.now(), sec: 15 }; }
function revHTML() { const Q = G.rev; if (!Q) return ''; const X = REVX[Q.id], left = Math.max(0, Q.sec - Math.floor((Date.now() - Q.t0) / 1000));
  if (Q.done) { const ok = Q.pick === Q.bad; return '<p class="evtag">' + X.t + '</p><h2>' + (ok ? (Q.bad < 0 ? '啱，全部冇錯' : '捉到！') : Q.pick === null ? '夠鐘' : '走漏咗') + '</h2>' + (Q.bad >= 0 ? '<p>錯嘅係第 ' + (Q.bad + 1) + ' 行：「' + Q.rows[Q.bad][0] + '」AI 寫咗「' + Q.rows[Q.bad][1] + '」。' + Q.why + '。</p>' : '<p>今次 AI 冇錯。真實覆核大部分時間都係冇錯，所以人好易鬆懈，唔睇就撳確認。</p>') +
    (Q.live ? '<p class="hint">' + (ok ? '呢張單冇錯到。' : '呢張單會錯，客收到貨先發現。') + '</p>' : '<p class="hint">練習：唔影響遊戲。</p>') + '<p class="hint">呢個就係「人要把關」：AI 讀得快，但會好有信心咁錯；覆核嘅人要識貨、識客。</p><div class="mbtns"><button class="pill" data-act="revAgain" data-v="' + Q.id + '">再試一張</button><button class="pill pri" data-act="revClose">好</button></div>'; }
  return '<p class="evtag">' + X.t + ' · 剩 ' + left + ' 秒</p><h2>邊行錯咗？</h2><div class="revg"><div><small>' + X.R + '</small>' + Q.rows.map((r, i) => '<span>' + r[0] + '</span>').join('') + '</div><div><small>' + X.L + '（撳錯嗰行）</small>' + Q.rows.map((r, i) => '<button data-act="revPick" data-v="' + i + '">' + r[1] + '</button>').join('') + '</div></div><div class="mbtns"><button class="pill" data-act="revPick" data-v="-1">全部啱</button></div>'; }
function revOpen(id, live) { G.rev = revBuild(id, Date.now() % 100000); G.rev.live = live || null; G.revWasPaused = G.paused; G.paused = true; modal(revHTML()); }
function revEnd(pick) { const Q = G.rev; if (!Q || Q.done) return; Q.done = 1; Q.pick = pick; const ok = pick === Q.bad; G.revStat = G.revStat || { n: 0, ok: 0 }; G.revStat.n++; if (ok) G.revStat.ok++;
  if (Q.live && !ok && Q.bad >= 0) { const o = oById(Q.live); if (o && !o.err) { o.err = true; o.revMiss = 1; const c = custOf(o); if (c) custStory(c, 'AI 讀錯咗單，覆核冇捉到，送錯貨'); } }
  if (typeof xpAdd === 'function' && ok) xpAdd(15, '捉到 AI 錯'); modal(revHTML()); }
Object.assign(ACT, { revTry: v => revOpen(v, null), revPick: v => revEnd(+v), revAgain: v => revOpen(v, null), revClose: () => { G.rev = null; closeModal(); if (G.revWasPaused === false) G.paused = false; } });
setInterval(() => { try { const Q = G && G.rev; if (!Q || Q.done) return; if ((Date.now() - Q.t0) / 1000 >= Q.sec) revEnd(null); else { const el = document.querySelector('#modal .evtag'); if (el) el.textContent = REVX[Q.id].t + ' · 剩 ' + Math.max(0, Q.sec - Math.floor((Date.now() - Q.t0) / 1000)) + ' 秒'; } } catch (e) { } }, 500);
/* 遊戲入面：收單 AI L2 以上、開咗人手審核，收單時段間中有一張單 AI 唔肯定，可以撳「覆核」（唔撳就由文員照常覆核） */
function revPrompt() { if (!G || G.title || G.demo || G.challenge || G.film || G.speed >= 10) return; if (lvlOf(G.s, 'ord') < 2 || !G.s.review || G.revDay === G.day) return; if (!(G.t >= 900 && G.t < 1320)) return;
  if (grng(G.day * 31 + 5)() > 0.5) { G.revDay = G.day; return; } const o = G.orders.filter(x => x.day === G.day && x.ai && !x.err && !x.miss).pop(); if (!o) return; G.revDay = G.day; G.revAsk = { id: o.id, until: G.t + 90 }; }
function revAskHTML() { const A = G && G.revAsk; if (!A || G.title) return ''; if (G.t > A.until || G.day !== (oById(A.id) || {}).day) { G.revAsk = null; return ''; } const c = custOf(oById(A.id)) || {};
  return '<div class="tutbar glass revask"><small>AI 有張單唔肯定</small><b>' + esc(c.name || '') + '：手寫相有一行睇唔清</b><span class="hint">你可以親自覆核（15 秒），唔理就由文員照常睇。</span><span class="tutb"><button class="mini" data-act="revLive">覆核</button><button class="mini ghost" data-act="revSkip">交畀文員</button></span></div>'; }
Object.assign(ACT, { revLive: () => { const A = G.revAsk; G.revAsk = null; if (A) revOpen('ord', A.id); }, revSkip: () => { G.revAsk = null; } });
const _hudTL25 = hudTL; hudTL = function () { try { revPrompt(); } catch (e) { } return _hudTL25() + revAskHTML(); };
const _aiBody25 = PBODY.ai; PBODY.ai = sub => { const h = _aiBody25(sub); if (REVX[sub]) { const S = G.revStat; return h + '<div class="stcard"><b>試吓做 AI 覆核員</b><p class="hint">' + REVX[sub].t + '：左邊原本、右邊 AI，15 秒內揀出錯嗰行。睇吓「人把關」係做乜。</p><button class="pill" data-act="revTry" data-v="' + sub + '">試一張</button>' + (S ? '<small>你捉過 ' + S.ok + '／' + S.n + '</small>' : '') + '</div>'; } return h; };

/* ---------- 員工轉型路線 ---------- */
const PATHS = {
  rev: { n: 'AI 覆核員', wk: 2, fee: 3000, pay: 1000, from: ['clerk', 'acct', 'sales', 'buyer'], mo: 6, d: '留原職。學識睇 AI 草稿、標錯、更新貨品表；有覆核員，收單 AI 出錯少大約四分一（估）。' },
  care: { n: '客戶跟進', to: 'sales', wk: 3, fee: 2000, from: ['clerk', 'acct', 'buyer'], mo: 4, d: '由打字轉做打電話跟客、處理投訴、搵新客；人工跟營業。' },
  data: { n: '資料整理', wk: 2, fee: 2500, pay: 800, from: ['clerk', 'acct', 'buyer', 'picker'], mo: 3, d: '整理貨品表、客資料、私隱同意；公司資料質素 +5%（最高 95%），所有 AI 效果好啲。' }
};
function pathWeek() { const s = G.s; s.staff.forEach(p => { const x = p.path; if (!x || x.done) return; if (s.week < x.until) { p.absH = (p.absH || 0) + 10; return; }
  const P = PATHS[x.k]; x.done = 1; if (P.to) { p.role = P.to; p.pay = Math.max(p.pay, ROLES[P.to].pay); } if (P.pay) p.pay += P.pay; if (x.k === 'rev') p.aiRev = 1; if (x.k === 'data') s.dataQ = Math.min(0.95, (s.dataQ || 0.5) + 0.05); p.mo = clamp((p.mo || 60) + P.mo, 0, 100);
  glog(p.name + ' 完成「' + P.n + '」培訓' + (P.to ? '，而家做' + ROLES[P.to].name : '') + (P.pay ? '，人工加 ' + fmt$(P.pay) : ''), 'staff', { toast: 1 }); }); }
function pathHTML() { const s = G.s, L = s.staff.filter(p => Object.values(PATHS).some(P => P.from.includes(p.role)) || p.path);
  return '<h3>轉型路線</h3><p class="hint">AI 接手重複工作之後，啲人可以轉做 AI 做唔到嘅嘢。培訓期間每週少 10 個鐘做原本工作；費用同效果係估算。唔轉、減鐘或者請走，喺員工名單照做。</p>' +
    '<div class="pathk">' + Object.keys(PATHS).map(k => { const P = PATHS[k]; return '<div><b>' + P.n + '</b><small>' + P.wk + ' 星期 · 課程 ' + fmt$(P.fee) + (P.pay ? ' · 人工 +' + fmt$(P.pay) : '') + ' · 士氣 +' + P.mo + '</small><span>' + P.d + '</span></div>'; }).join('') + '</div>' +
    '<div class="tw"><table><tr><th>員工</th><th>而家</th>' + Object.keys(PATHS).map(k => '<th>' + PATHS[k].n + '</th>').join('') + '</tr>' + L.map(p => '<tr><td>' + esc(p.name) + (p.aiRev ? ' <em class="dw a">覆核員</em>' : '') + '</td><td>' + ROLES[p.role].name + '</td>' +
      Object.keys(PATHS).map(k => { const P = PATHS[k], x = p.path; if (x && x.k === k) return '<td>' + (x.done ? '已完成' : '培訓中（第 ' + x.until + ' 週完）') + '</td>'; const why = x && !x.done ? '培訓緊另一樣' : !P.from.includes(p.role) ? '唔啱呢個職位' : k === 'rev' && p.aiRev ? '已經係覆核員' : ''; return '<td><button class="mini" data-act="pathGo" data-k="' + k + '" data-v="' + s.staff.indexOf(p) + '"' + (why ? ' disabled title="' + why + '"' : '') + '>開始</button></td>'; }).join('') + '</tr>').join('') + '</table></div>'; }
Object.assign(ACT, { pathGo: (v, b) => { const p = G.s.staff[+v], k = b.dataset.k, P = PATHS[k]; if (!p || !P) return; p.path = { k, until: G.s.week + P.wk }; oneOff(G.s, -P.fee, '員工培訓：' + P.n + '（估）'); p.mo = clamp((p.mo || 60) + 2, 0, 100); glog(p.name + ' 開始「' + P.n + '」培訓（' + P.wk + ' 星期）', 'staff', { toast: 1 }); } });
const _staffSubs25 = PDEF.staff.subs; PDEF.staff.subs = () => { const a = _staffSubs25(); a.push(['path', '轉型路線', G.s.staff.some(p => p.path && !p.path.done) ? '培訓中' : '']); return a; };
const _staffBody25 = PBODY.staff; PBODY.staff = sub => sub === 'path' ? pathHTML() : _staffBody25(sub);
if (typeof FKW === 'object') FKW['staff.path'] = '轉型 培訓 覆核員 轉崗 客戶跟進 資料整理';

/* ---------- AI 成本測試 ---------- */
const STRESS = { fee2: ['月費加一倍', '供應商加價'], use: ['改按單收費', '每張單每個 AI 崗位 $0.5（估）'], down: ['停機一星期', '第一星期 AI 全停，之後恢復'], drift: ['冇人維護', '一年都冇人更新'] };
function stressRun(k) { const base = JSON.stringify(Object.assign({}, G.s, { hist: G.s.hist.slice(-4), log: [] })), W = 52;
  const sim = f => { const s = JSON.parse(base); const c0 = s.cash; for (let w = 0; w < W; w++) { f && f(s, w); shopStep(s, { d: 1, r: RNG(9100 + w) }); } return s.cash - c0; };
  const keep = {}; const cur = sim(null), none = sim((s, w) => { if (!w) ALLD.forEach(d => { if (s.ai[d.id]) s.ai[d.id].lvl = 0; }); });
  const st = sim((s, w) => { if (k === 'fee2') s.aiFeeK = 2; if (k === 'use') s.aiPerOrd = 0.5; if (k === 'drift') { s.aiMaint = 'none'; if (!w) s.aiFix = s.week - 30; }
    if (k === 'down') { if (!w) { s._k = {}; ALLD.forEach(d => { if (s.ai[d.id]) { s._k[d.id] = s.ai[d.id].lvl; s.ai[d.id].lvl = 0; } }); } else if (w === 1) Object.keys(s._k).forEach(id => s.ai[id].lvl = s._k[id]); } });
  G.stress = { k, w: G.s.week, cur, none, st }; }
function stressHTML() { const on = ALLD.some(d => lvlOf(G.s, d.id) >= 1), R = G.stress && G.stress.w === G.s.week ? G.stress : null;
  return '<h3>AI 成本測試</h3><p class="hint">AI 供應商會加價、改收費模式、停機；試吓你而家嘅 AI 組合，遇到呢啲情況一年現金變幾多，仲好唔好過唔用 AI。</p>' + (on ? '<span class="seg">' + Object.keys(STRESS).map(k => '<button data-act="stressGo" data-v="' + k + '" title="' + STRESS[k][1] + '" aria-pressed="' + (R && R.k === k) + '">' + STRESS[k][0] + '</button>').join('') + '</span>' : '<p class="empty">未部署 AI。</p>') +
    (R ? '<div class="kcs"><div class="kc"><span>而家（一年）</span><b>' + fmtK(R.cur) + '</b><i>現金變化</i></div><div class="kc"><span>' + STRESS[R.k][0] + '</span><b>' + fmtK(R.st) + '</b><i>' + (R.st - R.cur >= 0 ? '+' : '') + fmtK(R.st - R.cur) + '</i></div><div class="kc"><span>完全唔用 AI</span><b>' + fmtK(R.none) + '</b><i>人手照留</i></div></div><p class="' + (R.st >= R.none ? 'hint' : 'warn') + '">' + (R.st >= R.none ? '就算' + STRESS[R.k][0] + '，用 AI 仍然好過唔用（一年多 ' + fmtK(R.st - R.none) + '）。' : STRESS[R.k][0] + '之後，用 AI 反而比唔用差 ' + fmtK(R.none - R.st) + '：要有後備方案（例如合約鎖價、手動流程）。') + '</p>' : ''); }
Object.assign(ACT, { stressGo: v => stressRun(v) });
const _diagHTML25 = diagHTML; diagHTML = function () { const h = _diagHTML25(); if (!G.adv || G.adv.w !== G.s.week) return h; const i = h.indexOf('<h3>同同行比</h3>'); return i < 0 ? h + stressHTML() : h.slice(0, i) + stressHTML() + h.slice(i); };

/* 英文 */
Object.assign(EN_D, { '轉型路線': 'Career paths', 'AI 覆核員': 'AI reviewer', '客戶跟進': 'Account care', '資料整理': 'Data upkeep', '開始': 'Start', '已完成': 'Done', 'AI 成本測試': 'AI cost stress test', '月費加一倍': 'Fees doubled', '改按單收費': 'Per-order pricing', '停機一星期': 'One-week outage', '冇人維護': 'No maintenance', '跟車派去邊架車': 'Which trucks get helpers', '試吓做 AI 覆核員': 'Try being the AI reviewer', '試一張': 'Try one', '邊行錯咗？': 'Which line is wrong?', '全部啱': 'All correct', '覆核': 'Review', '交畀文員': 'Leave to clerk', '想喺你真間公司試？': 'Try it in your real company?' });

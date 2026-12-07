/* v0.27.0：拍片同技術（拍片字幕、錄影同前後對比、挑戰多關同排行榜、新年劇情、背景預計路線、系列入口）
   用戶：「這是14，15以後再説，你把全部做了吧」（我列嘅 16、17、19–24 項） */

/* ---------- 拍片字幕 ----------
   拍片模式底部一行旁白，按時間同狀態自動寫：而家做緊乜、AI 幫咗乜。錄影會一齊錄埋。 */
function filmSubText() { if (!G || G.title) return ''; if (G.visit) return '隔籬行（冇 AI）：同你一樣嘅生意、一樣嘅社會背景，做唔切就請人';
  const t = G.t, P = G.plan, s = G.s, ord2 = lvlOf(s, 'ord') >= 2, drv2 = lvlOf(s, 'drv') >= 2, wh2 = lvlOf(s, 'wh') >= 2, n = P ? P.trucks.reduce((a, tk) => a + tk.stops.length, 0) : 0;
  if (t >= 1320 || t < 255) return '夜更執貨：倉務按裝車次序執聽朝嘅 ' + n + ' 個站' + (wh2 ? '，手機掃碼對單，執錯即刻響' : '，睇紙仔執貨');
  if (t < 300) return '裝車：上落貨位輪住裝，' + (P ? P.trucks.filter(tk => tk.stops.length).length : 0) + ' 架車準備出倉';
  if (t < 660) { const os = G.orders.filter(o => o.day === G.day - 1 && !o.miss && !o.out), d = os.filter(o => o.st === 'done' || o.st === 'late').length, l = os.filter(o => o.st === 'late').length;
    return '送貨中：' + d + '／' + os.length + ' 站送咗' + (l ? '，' + l + ' 站遲' : '') + (drv2 ? '；路線由 AI 排，到之前自動通知客' : '；文員按區排車'); }
  if (t < 840) return '寫字樓：開發票、對數、追數' + (lvlOf(s, 'ar') >= 2 ? '（AI 自動對銀行入數，會計抽查）' : '（會計逐筆對）');
  const k = G.orders.filter(o => o.day === G.day && o.st !== 'wait').length; return '收單：餐廳 WhatsApp、語音、手寫單相，今日收咗 ' + k + ' 張' + (ord2 ? '；AI 讀單出草稿，文員覆核' : '；文員逐張打入系統'); }
function filmSubEl() { let el = document.getElementById('filmsub'); if (!el) { el = document.createElement('div'); el.id = 'filmsub'; document.body.appendChild(el); } return el; }
setInterval(() => { try { const on = G && G.film && G.filmSub !== 0; const el = document.getElementById('filmsub'); if (!on) { if (el) el.remove(); return; } filmSubEl().textContent = filmSubText(); } catch (e) { } }, 500);
const _filmBarHTML27 = filmBarHTML; filmBarHTML = function () { return _filmBarHTML27().replace('<button data-act="filmOff">', '<button data-act="filmSub" aria-pressed="' + (G.filmSub !== 0) + '">字幕</button><button data-act="recGo" data-v="30">' + (G.rec ? '錄緊…' : '錄 30 秒') + '</button><button data-act="recGo" data-v="cmp">錄前後對比</button><button data-act="filmOff">'); };
Object.assign(ACT, { filmSub: () => { G.filmSub = G.filmSub === 0 ? 1 : 0; filmBar(); } });

/* ---------- 錄影（WebM） ----------
   錄 3D 畫面加字幕同標籤；「前後對比」先錄 15 秒隔籬（冇 AI），再錄 15 秒你間（有 AI）。 */
const REC = { cv: null, mr: null, ch: [], end: 0, cmp: 0 };
function recDraw() { if (!REC.mr || !W3.r) return; const c = REC.cv, x = c.getContext('2d'), src = W3.r.domElement, W = c.width, H = c.height; try { x.drawImage(src, 0, 0, W, H); } catch (e) { return; }
  const nAI = ALLD.filter(d => lvlOf(G.s, d.id) >= 1).length, lab = G.visit ? '冇 AI：' + (SH_NAME[G.sc] || '隔籬行') : (nAI ? '有 AI（' + nAI + ' 個崗位）：' : '你：') + shopName(), sub = G.filmSub === 0 ? '' : filmSubText();
  x.font = '700 28px "Noto Sans HK","PingFang HK","Microsoft JhengHei",sans-serif'; const lw = Math.max(x.measureText(lab).width, 220) + 32; x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(24, 24, lw, 80); x.fillStyle = G.visit ? '#f0b54a' : '#7cc4ff'; x.fillText(lab, 40, 58);
  x.font = '400 18px sans-serif'; x.fillStyle = 'rgba(255,255,255,.9)'; x.fillText(dateStr(G.day) + ' ' + hm(G.t), 40, 90);
  if (sub) { x.font = '500 26px "Noto Sans HK","PingFang HK","Microsoft JhengHei",sans-serif'; const w = Math.min(W - 80, x.measureText(sub).width + 40); x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect((W - w) / 2, H - 86, w, 52); x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(sub, W / 2, H - 50, W - 100); x.textAlign = 'left'; }
  x.font = '400 16px sans-serif'; x.fillStyle = 'rgba(255,255,255,.7)'; x.fillText('HOS LAB · AI 重構食材批發（模擬）', W - 330, H - 14); }
const _update3D27 = update3D; update3D = function () { const r = _update3D27.apply(this, arguments); try { if (REC.mr) { recDraw(); if (REC.cmp && G.visit && Date.now() >= REC.cmp) { REC.cmp = 0; visitEnd(); document.body.classList.add('m-film'); filmBar(); } if (Date.now() >= REC.end) recStop(); } } catch (e) { } return r; };
function recStart(mode) { if (REC.mr) return; if (!W3.ok || !W3.r) { toast('冇 3D 畫面，錄唔到'); return; } if (typeof MediaRecorder === 'undefined') { toast('呢個瀏覽器唔支援錄影'); return; }
  const c = REC.cv = REC.cv || document.createElement('canvas'); c.width = 1280; c.height = 720; let st; try { st = c.captureStream(30); } catch (e) { toast('錄唔到（瀏覽器唔畀）'); return; }
  const type = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || 'video/webm';
  REC.ch = []; REC.mr = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 6e6 }); REC.mr.ondataavailable = e => { if (e.data && e.data.size) REC.ch.push(e.data); };
  REC.mr.onstop = () => { const b = new Blob(REC.ch, { type: 'video/webm' }); REC.mr = null; G.rec = 0; filmBar(); dlSave('AI重構食材批發_' + (mode === 'cmp' ? '前後對比' : '片段') + '_第' + G.s.week + '週.webm', b, '已錄好，下載緊'); };
  if (mode === 'cmp') { if (!G.visit) visitStart(); document.body.classList.add('m-film'); REC.cmp = Date.now() + 15000; } REC.end = Date.now() + 30000; G.rec = 1; G.paused = mode === 'cmp' ? G.paused : false; REC.mr.start(500); filmBar(); toast(mode === 'cmp' ? '錄緊：先 15 秒冇 AI，再 15 秒有 AI' : '錄緊 30 秒'); }
function recStop() { if (REC.mr && REC.mr.state !== 'inactive') REC.mr.stop(); }
Object.assign(ACT, { recGo: v => { if (REC.mr) { recStop(); return; } recStart(v === 'cmp' ? 'cmp' : 'plain'); } });

/* ---------- 三分鐘挑戰：多關同排行榜（本機） ---------- */
const CH_LV = [
  { id: 'van', n: '常溫車壞咗', d: '家族老店，少一架常溫貨車', sc: 'family', drop: ['dry'] },
  { id: 'rain', n: '落大雨', d: '家族老店，成日落雨，車程慢一成', sc: 'family', drop: ['dry'], rain: 1 },
  { id: 'cny', n: '新年前爆單', d: '家族老店，單量多三成，車唔變', sc: 'family', surge: 0.3 },
  { id: 'mid', n: '中型：兩個司機病假', d: '中型分銷商，少兩架雙溫車，三百幾個站', sc: 'mid', drop: ['dual', 'dual'] }
];
const LB_KEY = 'aiws_wholesale_lb';
function lbRead() { try { return JSON.parse(localStorage.getItem(LB_KEY) || '{}'); } catch (e) { return {}; } }
function lbAdd(id, r) { const L = lbRead(); (L[id] = L[id] || []).push(r); L[id].sort((a, b) => b.gain - a.gain || a.km - b.km); L[id] = L[id].slice(0, 5); try { localStorage.setItem(LB_KEY, JSON.stringify(L)); } catch (e) { } return L[id]; }
function chPickHTML() { const L = lbRead(); return '<p class="evtag">三分鐘挑戰</p><h2>揀一關</h2><p class="hint">文員已經按區排好聽朝嘅車；你三分鐘喺地圖拖站，之後同送貨 AI 比。分數 = 比文員排少咗幾多個「遲到站」（送唔到當兩個）。紀錄只存喺呢部機。</p><div class="chlv">' +
  CH_LV.map(x => { const b = (L[x.id] || [])[0]; return '<button data-act="chLv" data-v="' + x.id + '"><b>' + x.n + '</b><small>' + x.d + '</small><em>' + (b ? '最好：救返 ' + b.gain + ' 站（' + b.date + '）' : '未玩過') + '</em></button>'; }).join('') + '</div><div class="mbtns"><button class="pill" data-act="closeM">取消</button></div>'; }
let CH_CUR = CH_LV[0];
const _chStart27 = chStart; chStart = function () { const L = CH_CUR; const keepSc = SCEN[L.sc] ? L.sc : 'family';
  /* 原本 chStart 固定開家族老店同拆常溫車；呢度按關卡改 */
  closeModal(); if (typeof filmOff === 'function' && G) filmOff(); newGame(keepSc, { soc: 'now', seed: 777 }); MODE = 'game'; document.body.className = 'm-game'; setHTML('title', ''); for (const k in UIC) delete UIC[k];
  G.challenge = { phase: 'setup', lv: L.id, rain: L.rain, surge: L.surge }; G.autoEv = 1; G.speed = 1; (L.drop || []).forEach(v => { const i = G.s.veh.lastIndexOf(v); if (i >= 0) { G.s.veh.splice(i, 1); if (G.s.vAge) G.s.vAge.splice(i, 1); } });
  let n = 0; while (!(G.plan && G.plan.day === G.day && G.t >= CUTOFF + 5 && delivDay(G.day + 1)) && n++ < 20000) { tick(2); G.mq = []; G.evQ = []; if (G.modal) closeModal(); if (G.incPend) { G.incPend = 0; G.incCur = null; } }
  G.autoEv = 0; G.paused = true; G.panel = null; if (W3.ok) { buildShop(); camFocus(); }
  G.challenge = { phase: 'on', lv: L.id, rain: L.rain, surge: L.surge, end: Date.now() + CH_SEC * 1000, s0: chStats() }; if (ACT.mapOpen) ACT.mapOpen();
  modal('<p class="evtag">三分鐘挑戰 · ' + L.n + '</p><h2>今晚排車：你 vs AI</h2><p>' + L.d + '。文員已經按區排好聽朝 ' + G.challenge.s0.n + ' 個站，會遲 ' + G.challenge.s0.late + ' 站、送唔到 ' + G.challenge.s0.und + ' 站。三分鐘喺地圖拖站，將會遲嘅站搬去有空嘅車或者改次序。</p><div class="mbtns"><button class="pill pri" data-act="closeM">開始</button></div>'); };
const _chFinish27 = chFinish; chFinish = function () { const C = G.challenge; if (!C || C.phase !== 'on') return; const lv = C.lv, s0 = C.s0, me = chStats(); _chFinish27(); const pt = x => x.late + x.und * 2, gain = pt(s0) - pt(me);
  const top = lbAdd(lv || 'van', { gain, late: me.late, und: me.und, km: me.km, date: dateStrNow() }); const el = document.querySelector('#modal .tw');
  if (el) el.insertAdjacentHTML('afterend', '<h3>呢部機嘅排行榜（' + ((CH_LV.find(x => x.id === lv) || {}).n || '') + '）</h3><ol class="lb">' + top.map(r => '<li><b>救返 ' + r.gain + ' 站</b> · 遲 ' + r.late + ' · 送唔到 ' + r.und + ' · ' + r.km + ' 公里 <small>' + r.date + '</small></li>').join('') + '</ol>'); };
function dateStrNow() { const d = new Date(); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
const _wxRain27 = wxRain; wxRain = function (day) { return G && G.challenge && G.challenge.rain ? true : _wxRain27.apply(this, arguments); };
const _genOrders27 = genOrders; genOrders = function (day) { const L = _genOrders27.apply(this, arguments), C = G && G.challenge; if (!C || !C.surge || !L.length) return L; const r = grng(day * 71 + 9), have = new Set(L.map(o => o.cid)), extra = liveCusts().filter(c => !have.has(c.id));
  const n = Math.round(L.length * C.surge); for (let i = 0; i < n; i++) { const src = L[Math.floor(r() * L.length)], c = extra.length ? extra.splice(Math.floor(r() * extra.length), 1)[0] : null; if (!c) break; const o = Object.assign({}, src, { id: G.oid++, cid: c.id }); L.push(o); } return L; };
Object.assign(ACT, { chGo: () => modal(chPickHTML()), chLv: v => { CH_CUR = CH_LV.find(x => x.id === v) || CH_LV[0]; chStart(); }, chReal: () => { const sc = SCEN[(CH_CUR || {}).sc] ? CH_CUR.sc : 'family'; G.challenge = null; closeModal(); TSEL = sc; startGame(sc); } });

/* ---------- 農曆新年劇情（新年前兩星期，三段） ---------- */
function cnyWeek(y) { return (typeof CNY_WK === 'object' ? CNY_WK[y % 3] : 6) + 52 * y; }
const CNY_ST = [
  { d: 0, ai: '採購 AI 會按上年同期每類貨嘅單量，估要多入幾多箱凍肉同乾貨；送貨 AI 會用預計單量試排車，話你邊幾日要多幾多架。冇 AI 就靠老闆記憶同感覺。', t: '新年前兩星期：單量會多三成', b: '茶餐廳、酒樓開始入年貨：臘味、凍肉、海味、乾貨。上年呢段時間車唔夠、貨唔夠，幾間熟客要自己去街市補貨。', o: [
    { l: '預先多入凍肉同乾貨', pro: '唔會斷貨', con: '要多出一筆現金、凍房逼', f: k => { oneOff(G.s, -Math.round(15000 * k), '新年前加存貨（估）'); tmpAdd('churn', 0.92, 3); return '凍房塞滿咗，年貨夠晒。'; } },
    { l: '租多兩架車兩星期', pro: '送得切', con: '租車錢', f: k => { oneOff(G.s, -Math.round(1800 * 2 * 12 * Math.min(1.5, k)), '新年前租車兩架兩星期（估）'); tmpAdd('late', -0.03, 2); return '租咗兩架車連司機，早啲出車。'; } },
    { l: '照舊，盡做', pro: '唔使額外錢', con: '會遲會缺貨', f: () => { tmpAdd('churn', 1.12, 3); tmpAdd('late', 0.04, 2); return '照舊做，幾日都送到十一點先完。'; } }] },
  { d: 4, ai: '排更同送貨 AI 可以試排少咗佢三日，話你邊幾日車唔夠、要租幾多車頂；但批唔批假、點樣對同事，始終係老闆自己決定。', t: '司機想早啲放假返鄉下', b: '阿輝話年廿八想放假返鄉下，坐車要一日，問可唔可以早三日走。佢係揸得最快嗰個。', o: [
    { l: '批，自己頂', pro: '士氣好、佢明年仲喺度', con: '少一個司機三日', f: () => { tmpAdd('late', 0.02, 1); G.morale = (G.morale || 60) + 3; return '阿輝多謝晒，老闆自己揸咗三日車。'; } },
    { l: '畀雙倍人工請佢留低', pro: '車照出', con: '多畀錢', f: () => { oneOff(G.s, -3000, '新年前雙倍人工（估）'); return '阿輝留低做到年廿八先走。'; } },
    { l: '唔批', pro: '唔使錢', con: '佢唔開心，可能年後唔返', f: () => { G.morale = (G.morale || 60) - 6; tmpAdd('late', 0.01, 1); return '阿輝黑口黑面做到年廿八。'; } }] },
  { d: 8, ai: '採購 AI 一早比較咗三間代理嘅現貨價同交期，最平嗰間只貴 3%；收數 AI 會提你邊幾間客年前要追數，夠現金先俾代理。', t: '供應商年前加價兼要現金', b: '海味同凍肉代理話年前貨緊，每樣加 5%，而且要現金先出貨。', o: [
    { l: '接受，自己食咗', pro: '客唔會走', con: '毛利跌', f: () => { tmpAdd('cogs', 1.012, 2); return '照入貨，毛利薄咗兩星期。'; } },
    { l: '同客加價', pro: '毛利保住', con: '有客會唔開心', f: () => { tmpAdd('churn', 1.08, 3); return '通知客年貨加價，幾間茶餐廳話考慮。'; } },
    { l: '搵第二間代理', pro: '平啲', con: '新代理未穩', f: () => { tmpAdd('cogs', 1.004, 2); tmpAdd('err', 1.12, 2); return '轉咗代理，有兩次規格唔同要換貨。'; } }] }];
function cnyTick() { if (!G || G.title || G.demo || G.challenge || G.visit) return; const s = G.s, y = Math.floor((s.week - 1) / 52), w0 = cnyWeek(y) - 2; G.cny = G.cny || {};
  if (s.week === w0 && !G.cny[y]) G.cny[y] = { d0: G.day, step: 0 }; const C = G.cny[y]; if (!C || C.step >= CNY_ST.length || G.modal || G.mq && G.mq.length) return;
  const st = CNY_ST[C.step]; if (G.day - C.d0 < st.d || G.t < 600) return; C.step++; const k = clamp(custTotal(s) / 120, 0.3, 3.5);
  G.cnyCur = { st, k }; popQ('<p class="evtag">新年劇情 ' + C.step + '／3</p><h2>' + st.t + '</h2><p>' + st.b + '</p>' + (st.ai ? '<div class="evai"><b>如果有 AI</b><p>' + st.ai + '</p></div>' : '') + '<div class="evopts">' + st.o.map((o, i) => '<button class="evopt" data-act="cnyPick" data-v="' + i + '"' + (o.dis ? ' disabled' : '') + '><b>' + o.l + '</b><span class="pro">＋ ' + o.pro + '</span><span class="con">－ ' + o.con + '</span>' + (o.dis ? '<em>' + o.dis + '</em>' : '') + '</button>').join('') + '</div>'); }   /* v0.28.0：同事件彈窗用同一套樣式 */
Object.assign(ACT, { cnyPick: v => { const X = G.cnyCur; if (!X || !X.st.o[+v] || X.st.o[+v].dis) return; const r = X.st.o[+v].f(X.k); G.cnyCur = null; closeModal(); glog('新年劇情：' + X.st.t + ' → ' + X.st.o[+v].l + '：' + r, 'event', { toast: 1 }); } });
const _hudTL27 = hudTL; hudTL = function () { try { cnyTick(); } catch (e) { } return _hudTL27(); };

/* ---------- 背景預計路線 ----------
   第一次計兩點之間嘅路線（A*）最慢；遊戲閒嘅時候（瀏覽器 idle）預先計「倉 ↔ 客」同「客 ↔ 最近 8 間客」，每次最多 6 毫秒，快進時排車就快啲。 */
const RW = { q: null, i: 0, done: 0 };
function rwBuild() { if (!osmInit() || !G || G.title) return null; const cs = liveCusts().map(c => custNode(c)).filter(n => n !== undefined && n !== null), d0 = depotNode(), Q = [], O = osmInit();
  const xy = n => [O.nx[n], O.ny[n]]; cs.forEach(a => { Q.push([d0, a], [a, d0]); const pa = xy(a); cs.map(b => ({ b, d: (O.nx[b] - pa[0]) ** 2 + (O.ny[b] - pa[1]) ** 2 })).filter(x => x.b !== a).sort((p, q) => p.d - q.d).slice(0, 8).forEach(x => Q.push([a, x.b])); }); return Q; }
function rwStep(deadline) { try { if (!G || G.title || G.hands || REC.mr) return; if (!RW.q || RW.n !== liveCusts().length) { RW.q = rwBuild(); RW.i = 0; RW.n = liveCusts().length; } const Q = RW.q; if (!Q) return; const t0 = performance.now();
  while (RW.i < Q.length && performance.now() - t0 < 6 && (!deadline || deadline.timeRemaining() > 1)) { const p = Q[RW.i++]; routeN(p[0], p[1]); RW.done++; } } catch (e) { } }
(function rwLoop() { const go = d => { rwStep(d); schedule(); }, schedule = () => { if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 2000 }); else setTimeout(() => go(null), 300); }; schedule(); })();

/* ---------- 系列入口 ---------- */
const SERIES_URL = '';   /* v0.28.3：用戶 12-07「先把開始頁面的這個給我去掉」「先不要弄一個網站專門負責這個」；系列入口頁暫停，原始檔留喺 hub/series.html，要用先填返網址 */
const _st27 = showTitle;
showTitle = function () { const r = _st27.apply(this, arguments);
  const f = document.querySelector('#title .tnote'); if (f && SERIES_URL && !document.getElementById('tseries')) f.insertAdjacentHTML('beforebegin', '<p id="tseries" class="tseries"><a href="' + SERIES_URL + '" target="_blank" rel="noopener">AI 重構系列：補習社、寵物美容、維修店、茶餐廳、食材批發</a></p>');
  return r; };

Object.assign(EN_D, { '字幕': 'Subtitles', '錄 30 秒': 'Record 30 s', '錄前後對比': 'Record before/after', '錄緊…': 'Recording…', '揀一關': 'Pick a level', '常溫車壞咗': 'Dry-goods truck broken', '落大雨': 'Heavy rain', '新年前爆單': 'Pre-New-Year rush', '中型：兩個司機病假': 'Mid-size: two drivers sick' });

/* ---------- v0.27.1：日租車講清楚點嚟、喺邊度關；關咗每日自動調車唔再照租 ----------
   用戶 12-06：「爲什麽系統會自動替我日租雙溫車，我在哪裏關掉」
   原因：每日自動調車（空間 › 時段運力）開咗，每晚按聽朝單量租車，有雙溫車就租雙溫車。
   bug：開住時每星期一將「上星期平均租幾多架」寫入 G.s.hireV（引擎計錢用）；關咗之後呢個數留低，
   排車照用佢繼續租，引擎照收錢。而家關嗰下還原返開之前自己定嘅數（通常 0）；舊存檔有小數就當自動留低嘅清走。 */
function hireClsName() { const v = G.s.veh || []; return v.indexOf('dual') >= 0 ? '雙溫車' : v.indexOf('chill') >= 0 && v.indexOf('truck') < 0 ? '冷車' : '凍車'; }
function hireFix() { const s = G.s; if (!s || s.dayAuto) return; const bad = x => x && Math.abs(x - Math.round(x)) > 1e-6;
  if (bad(s.hireV)) { s.hireV = Math.round(s.hireMan || 0); if (G.n9) G.n9.hireV = s.hireV; } else if (G.n9 && bad(G.n9.hireV)) G.n9.hireV = Math.round(s.hireMan || 0); }
function hireAutoCard() { const d = G.dayHire, P = G.plan, n = P ? P.trucks.filter(t => t.hire).length : d ? d.n : 0;
  return '<div class="stcard hireauto"><b>日租' + hireClsName() + '連司機：每日自動調車</b><p>而家開咗<b>每日自動調車</b>，每晚截單之後按聽朝單量決定租幾多架' + (d ? '（要大約 ' + d.need + ' 架，自己嘅凍冷車有 ' + d.own + ' 架）' : '') + '，呢度嘅 ＋／－ 唔生效。' + (n ? (P && P.day !== G.day ? '今朝' : '聽朝') + '租 <b>' + n + '</b> 架，' + fmt$(n * HIRE_DAY) + '。' : '聽朝唔使租。') + '</p><p class="hint">日租車跟你主要嘅車種：有雙溫車就租雙溫車。唔想租：去時段運力關咗佢，之後用呢度自己定每日租幾多架（預設 0）。</p><button class="mini" data-act="finderGo" data-v="space|slot">去時段運力關</button> <button class="mini" data-act="hireOff">即刻關，唔再租</button></div>'; }
function hireBanner() { const P = G.plan; if (!P) return ''; const n = P.trucks.filter(t => t.hire).length; if (!n) return '';
  return '<div class="hirebn"><b>' + (P.day === G.day ? '聽朝' : '今朝') + '日租 ' + n + ' 架' + hireClsName() + '連司機</b>（' + fmt$(n * HIRE_DAY) + '）：' + (G.s.dayAuto ? '因為開咗<b>每日自動調車</b>，自己車唔夠送啲單。' : '因為喺車隊定咗每日租 ' + Math.round(G.s.hireV || 0) + ' 架。') + ' <button class="mini" data-act="finderGo" data-v="' + (G.s.dayAuto ? 'space|slot' : 'space|fleet') + '">喺邊度改</button>' + (G.s.dayAuto ? ' <button class="mini" data-act="hireOff">關咗自動調車</button>' : '') + '</div>'; }
const _set271 = ACT.set; ACT.set = (v, b) => { const k = b && b.dataset && b.dataset.k, s = G.s;
  if (k === 'dayAuto' && s) { const on = +v ? 1 : 0;
    if (on && !s.dayAuto) s.hireMan = Math.round((G.n9 ? G.n9.hireV : s.hireV) || 0);
    if (!on && s.dayAuto) { const m = Math.round(s.hireMan || 0); s.hireV = m; if (G.n9) G.n9.hireV = m; G.dayHire = null; } }
  return _set271(v, b); };
ACT.hireOff = () => { ACT.set('0', { dataset: { k: 'dayAuto' } }); const P = G.plan, still = P && P.trucks.some(t => t.hire); glog('唔再自動租車' + (still ? '（已經排好嘅車照出，下一晚排車起唔租）' : '') + (G.s.hireV ? '；車隊仲定咗每日租 ' + G.s.hireV + ' 架' : '') + '。聽朝自己車唔夠送就會有站遲到，可以睇時段運力嘅建議。', 'order', { toast: 1 }); };
const _hireSet271 = ACT.hireSet; ACT.hireSet = (v, b) => { if (G.s.dayAuto) { glog('而家開咗每日自動調車，車隊嘅租車數唔生效；要自己定就先喺 空間 › 時段運力 關咗佢', 'order', { toast: 1 }); return; } return _hireSet271(v, b); };
const _buildPlan271 = buildPlan; buildPlan = function () { hireFix(); return _buildPlan271.apply(this, arguments); };
const _weekHooks271 = weekHooks; weekHooks = function (when) { if (when === 'pre') hireFix(); _weekHooks271(when); };
const _schedBody271 = PBODY.sched; PBODY.sched = sub => { const h = _schedBody271(sub); return sub === 'pick' ? h : hireBanner() + h; };


/* ---------- v0.27.2：文員改職責、酒店試單按酒店自己張單計 ----------
   用戶 12-06：「要求文員可以改職責去做銷售/營業/倉務/跟車等不需要證照的東西。而且有些事件例如酒店試單，明明夠運力，也沒顯示遲送到，爲什麽一直不達標」
   1. 改職責：原本「轉崗」掣已經有，但冇講返工時間、冇擋要牌照嘅職位（文員可以變司機）、轉去寫字樓職位工時仲係 48 個鐘。
      而家揸車要有貨車駕駛執照（本身係司機或者做過司機先有），會計要有會計資歷；營業、採購、倉務、跟車唔使牌，直接轉。
   2. 酒店試單：舊做法用成間公司嘅準時率同錯單率（引擎每週數）判，中型行全公司遲到成日過 6%，酒店張單準時都唔達標；而且排程入面根本冇呢間酒店。
      而家試單開始就加一間真嘅酒店客（`c.trial`），每個送貨日落一張 06:30 前嘅單，排程同地圖見到；每晚 21:00 數佢自己張單（`trialCount`），星期一按呢個判。 */
const ROLE_SHIFT = { clerk: '13:00–23:00（收單）', sales: '09:00–18:00', buyer: '09:00–18:00', acct: '09:00–18:00', picker: '22:00–05:00（夜更執貨）', driver: '04:15–12:30', helper: '04:15–12:30（跟車出車）' };
const ROLE_NEED = { driver: '要有貨車駕駛執照（輕型貨車 2 號牌）', acct: '要有會計資歷（做過帳或者有會計證書）' };
function roleOK(p, r) { if (!ROLE_NEED[r]) return true; return p.role === r || (p.had || []).indexOf(r) >= 0 || (r === 'driver' && p.lic); }
retrainHTML = function (i) { const p = G.s.staff[i], h = G.wk;
  return '<h2>' + esc(p.name) + ' 改職責</h2><p>而家係<b>' + ROLES[p.role].name + '</b>（' + ROLE_SHIFT[p.role] + '）。改職責頭兩週學嘢，效率一半；人工照舊（' + fmt$(p.pay) + '），返工時間跟新職位，3D 同工時表會跟住變。轉去真係缺人嘅職位先有用。</p><div class="evopts rolepick">' +
    Object.keys(ROLES).filter(r => r !== p.role).map(r => { const dd = ROLES[r].dept, gap = h ? h.need[dd] - h.cap[dd] : 0, ok = roleOK(p, r), drvFull = r === 'driver' && G.s.staff.filter(x => x.role === 'driver').length >= G.s.veh.length;
      return '<button class="evopt' + (ok ? '' : ' dis') + '"' + (ok ? ' data-act="retrainDo" data-k="' + i + '" data-v="' + r + '"' : ' disabled title="' + ROLE_NEED[r] + '"') + '><b>' + ROLES[r].name + '</b><small>' + ROLE_SHIFT[r] + '</small>' +
        (ok ? '' : '<span class="con">－ ' + ROLE_NEED[r] + '</span>') + '<span class="' + (gap > 0 ? 'pro' : 'con') + '">' + (gap > 0 ? '＋ 而家缺 ' + Math.round(gap) + ' 小時／週' : '－ 而家唔缺人') + '</span>' + (drvFull ? '<span class="con">－ 司機已經多過車</span>' : '') + (ROLES[r].pay > p.pay + 1500 ? '<span class="con">－ 市價 ' + fmt$(ROLES[r].pay) + '，耐咗可能要加人工</span>' : '') + '</button>'; }).join('') +
    '</div><p class="hint">寫字樓職位（文員、營業、採購、會計）本身會互相頂；倉務同跟車唔同時段，轉過去先真係幫到夜更執貨同出車。</p><div class="mbtns"><button class="pill" data-act="closeM">唔改</button></div>'; };
const _retrainDo272 = ACT.retrainDo; ACT.retrainDo = (v, b) => { const p = G.s.staff[+b.dataset.k]; if (!p) return; if (!roleOK(p, v)) { toast(ROLE_NEED[v]); return; }
  const r0 = p.role; p.had = (p.had || []).concat(r0); _retrainDo272(v, b); if (!p.cut) p.h = v === 'driver' || v === 'helper' ? 48 : 44;
  if (typeof replanIf === 'function' && (r0 === 'driver' || r0 === 'helper' || v === 'driver' || v === 'helper')) replanIf(p.name + ' 改咗職責'); };
const _staffBody272 = PBODY.staff; PBODY.staff = sub => _staffBody272(sub).replace(/data-act="retrain" data-v="(\d+)">轉崗<\/button>/g, 'data-act="retrain" data-v="$1">改職責</button>');

/* 酒店試單：真係有間酒店落單 */
function trialCust(t) { const r = grng(t.id * 97 + G.day), c = makeCust('hotel', 0, r); c.trial = t.id; c.name += '（試單）'; c.win = CT.hotel.win; c.term = t.title.indexOf('30 日') >= 0 ? 30 : c.term;
  G.custs.push(c); t.cid = c.id; t.cur = { n: 0, ok: 0, late: 0, err: 0, und: 0 }; custStory(c, '開始四週試單：每日 06:30 前送到，錯唔得'); return c; }
function trialOf(t) { return t.cid ? G.custs.find(c => c.id === t.cid) : null; }
const _taskAdd272 = taskAdd; taskAdd = function (t) { _taskAdd272(t); const x = G.tasks[G.tasks.length - 1]; if (x.type === 'trial') trialCust(x); };
const _syncCusts272 = syncCusts; syncCusts = function () { const T = G.custs.filter(c => c.trial && !c.closed); T.forEach(c => c.closed = -1); try { return _syncCusts272.apply(this, arguments); } finally { T.forEach(c => c.closed = 0); } };
const _genOrders272 = genOrders; genOrders = function (day) { const out = _genOrders272.apply(this, arguments), h = G.wk; if (!h || !delivDay(day + 1)) return out;
  G.custs.filter(c => c.trial && !c.closed).forEach(c => { if (out.some(o => o.cid === c.id)) return; const r = grng(day * 131 + c.id * 7), ordL = lvlOf(G.s, 'ord'), ch = c.chan;
    const o = { id: G.oid++, day, cid: c.id, at: 900 + Math.floor(r() * 360), ch, lines: Math.round(CT.hotel.lines * (0.8 + r() * 0.4)), val: Math.round(CT.hotel.spend / CT.hotel.freq * (0.8 + r() * 0.4)), st: 'wait', trial: 1 };
    o.miss = r() < h.missRate; o.err = !o.miss && r() < h.errRate; o.short = !o.miss && r() < (1 - h.fill) * 2.2; o.late = r() < lv(G.s, 'drv', DEPT.drv.late) * 1.1; o.undel = !o.miss && r() < (1 - h.f.drv);
    o.ai = ordL >= 2 && r() < 0.6 * CHAN[ch].ai && c.consent.ai; const cl = G.s.staff.filter(p => p.role === 'clerk'); o.by = o.ai ? 'AI' : cl.length ? cl[Math.floor(r() * cl.length)].name : '你';
    o.proc = o.miss ? CUTOFF + 5 : Math.min(CUTOFF - 2, o.at + (o.ai ? 2 : 60 * h.wait * (0.4 + r() * 1.2))); out.push(o); });
  return out.sort((a, b) => a.at - b.at); };
function trialCount(day) { (G.tasks || []).forEach(t => { if (t.type !== 'trial' || t.st !== 'on' || !t.cid) return; const C = t.cur = t.cur || { n: 0, ok: 0, late: 0, err: 0, und: 0 };
  G.orders.forEach(o => { if (o.cid !== t.cid || o.day !== day - 1 || o.trC) return; if (!['done', 'late', 'undel', 'miss'].includes(o.st)) return; o.trC = 1; C.n++;
    if (o.st === 'done') C.ok++; else if (o.st === 'late') C.late++; else C.und++; if (o.err && o.st !== 'miss' && o.st !== 'undel') C.err++; }); }); }
const _dayLog272 = dayLog22; dayLog22 = function (day) { trialCount(day); return _dayLog272.apply(this, arguments); };
tasksWeek = (f0 => function () {
  (G.tasks || []).forEach(t => { if (t.type !== 'trial' || t.st !== 'on') return;
    if (!t.cid) { trialCust(t); t.weeks = []; t.due = G.day + 28; t.v2 = 1; glog(t.title + '：改咗按酒店自己張單計（06:30 前送到、唔錯單），由今個星期重新計四週', 'order', { toast: 1 }); return; }
    const C = t.cur || { n: 0 }; t.cur = { n: 0, ok: 0, late: 0, err: 0, und: 0 }; if (!C.n) return;
    const on = C.ok / C.n, ok = on >= 0.94 && C.err / C.n <= 0.02; t.weeks = t.weeks || []; t.weeks.push({ w: G.s.week - 1, ok, n: C.n, late: C.late + C.und, err: C.err });
    const c = trialOf(t); if (c) custStory(c, '試單第 ' + t.weeks.length + ' 週：送咗 ' + C.n + ' 次，準時 ' + C.ok + '、遲或者冇送到 ' + (C.late + C.und) + '、錯單 ' + C.err + (ok ? '，達標' : '，唔達標'));
    t.due = Math.max(t.due, G.day + 7 * (4 - t.weeks.length));
    if (t.weeks.length < 4) return; const n = t.weeks.filter(x => x.ok).length;
    if (n >= 3) { t.st = 'ok'; if (c) { delete c.trial; c.name = c.name.replace('（試單）', ''); custStory(c, '簽咗一年合約'); } G.s.cust.hotel += 1; syncCusts(G.wk); xpAdd(250, '酒店試單成功');
      popQ('<p class="evtag">限期任務完成</p><h2>酒店試單成功</h2><p>四週入面 ' + n + ' 週達標，' + (c ? esc(c.name) : '酒店') + '簽咗一年合約。</p><div class="mbtns"><button class="pill pri" data-act="closeM">好</button></div>'); }
    else { t.st = 'fail'; if (c) { c.closed = G.s.week; c.why = '試單唔達標'; custStory(c, '試單四週得 ' + n + ' 週達標，轉咗第二間'); } G.s.rep = Math.max(5, G.s.rep - 1);
      popQ('<p class="evtag">限期任務失敗</p><h2>酒店試單唔成功</h2><p>四週得 ' + n + ' 週達標（' + t.weeks.map(x => x.n + ' 次送貨遲 ' + x.late + '、錯 ' + x.err).join('；') + '）。可以喺排程將佢擺頭幾站、用送貨 AI 排車，或者開收單覆核減錯單。</p><div class="mbtns"><button class="pill pri" data-act="closeM">知道</button></div>'); } });
  })(tasksWeek);   /* 舊 tasksWeek 只處理試單，唔使再叫 */
taskProg = (f0 => function (t) { if (t.type !== 'trial' || !t.cid) return f0(t); const w = t.weeks || [], ok = w.filter(x => x.ok).length, C = t.cur || { n: 0, ok: 0, late: 0, err: 0, und: 0 };
  return [w.length / 4, '第 ' + Math.min(4, w.length + 1) + '／4 週 · 已達標 ' + ok + ' 週 · 只計呢間酒店：每週全部 06:30 前送到（94%）、錯單 2% 以下' + ' · 今個星期送咗 ' + C.n + ' 次，遲 ' + (C.late + C.und) + '、錯 ' + C.err + (w.length ? ' · 上週 ' + (w[w.length - 1].ok ? '達標' : '唔達標') : '')]; })(taskProg);

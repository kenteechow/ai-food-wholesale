/* v0.23.0：展示同易用（拍片模式、新手任務、快進效能、英文新頁、三個存檔位同匯出匯入）
   用戶：「全部做」（上一輪我建議嘅後六項） */

/* ---------- 拍片模式 ----------
   收埋所有介面，淨係 3D（同埋要你揀嘅彈窗）；鏡頭慢慢自己轉；一撳切換「你（有 AI）」同「隔籬行（冇 AI）」。Esc 退出。 */
function filmBarHTML() { const v = G && G.visit; return '<span class="flab">拍片模式</span><button data-act="filmAI">' + (v ? '而家：隔籬行（冇 AI）→ 睇返你' : '而家：你（有 AI）→ 睇隔籬（冇 AI）') + '</button><button data-act="filmOrbit" aria-pressed="' + !!(G && G.filmOrbit) + '">鏡頭自己轉</button><button data-act="filmOff">退出（Esc）</button>'; }
function filmBar() { let b = document.getElementById('filmbar'); if (!b) { b = document.createElement('div'); b.id = 'filmbar'; b.className = 'glass'; document.body.appendChild(b); } b.innerHTML = filmBarHTML(); filmPoke(); }
function filmPoke() { const b = document.getElementById('filmbar'); if (!b) return; b.classList.add('show'); clearTimeout(G._filmT); G._filmT = setTimeout(() => b.classList.remove('show'), 2500); }
function filmOn() { if (!G || G.title || G.hands) return; closeModal(); G.film = 1; if (G.filmOrbit === undefined) G.filmOrbit = 1; G.panel = null; renderPanel(); G.mapOn = 0; const m = document.getElementById('map'); if (m) m.classList.remove('show'); document.body.classList.add('m-film'); filmBar(); }
function filmOff() { if (!G) return; G.film = 0; document.body.classList.remove('m-film'); const b = document.getElementById('filmbar'); if (b) b.remove(); }
Object.assign(ACT, { filmOn: () => filmOn(), filmOff: () => filmOff(), filmOrbit: () => { G.filmOrbit = G.filmOrbit ? 0 : 1; filmBar(); }, filmAI: () => { if (G.visit) visitEnd(); else visitStart(); document.body.classList.add('m-film'); filmBar(); } });
document.addEventListener('keydown', e => { if (G && G.film && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); filmOff(); } }, true);
document.addEventListener('mousemove', () => { if (G && G.film) filmPoke(); });
const _update3D23 = update3D; update3D = function (dt) { if (G && G.film && G.filmOrbit && W3.c && !G.modal) W3.c.yaw += Math.min(0.2, dt || 0) * 0.08; return _update3D23.apply(this, arguments); };
const _settings23 = settingsHTML; settingsHTML = function () { const h = _settings23(); return h.replace('<button class="pill pri" data-act="closeM">繼續</button>', '<button class="pill pri" data-act="closeM">繼續</button><button class="pill" data-act="filmOn"' + (G && G.hands ? ' disabled' : '') + '>拍片模式（收埋介面，鏡頭自己轉）</button>') + saveBoxHTML(); };

/* ---------- 新手任務（頭 30 分鐘） ---------- */
const TUT = [
  { id: 'map', t: '打開送貨地圖', d: '睇聽朝每架車行邊條路、幾點到邊間。', go: () => ACT.mapOpen && ACT.mapOpen(), ok: T => T.m.map },
  { id: 'sched', t: '睇送貨排程', d: '每架車有咩站、邊個站會遲；可以拖站調車。', go: () => openP('sched'), ok: T => T.m['p:sched'] },
  { id: 'slot', t: '聽朝做唔做得切', d: '空間 › 時段運力：架車隊趕唔趕得切每個時限。', go: () => openP('space', 'slot'), ok: T => T.m['p:space.slot'] },
  { id: 'cust', t: '睇一間客嘅檔案', d: '撳一間客：佢幾點收貨、落過咩單、對你有咩意見。', go: () => openP('cust'), ok: T => T.m.cust },
  { id: 'ops', t: '一張單點樣變成錢', d: '生意 › 營運流程：由落單、執貨、送貨到收數，每步邊個做、幾耐。', go: () => openP('biz', 'ops'), ok: T => T.m['p:biz.ops'] },
  { id: 'ai', t: '部署第一個 AI 崗位', d: 'AI 面板：睇顧問建議，揀一個崗位升級（例如收單）。', go: () => openP('ai'), ok: T => ALLD.some(d => lvlOf(G.s, d.id) > (T.ai0[d.id] || 0)) },
  { id: 'strat', t: '揀一個經營策略', d: '生意 › 經營策略：常見事件預先揀做法，唔使次次彈窗。', go: () => openP('biz', 'strat'), ok: () => Object.keys(G.strat || {}).length > 0 || Object.values(G.incSt || {}).some(v => v !== 'ask') },
  { id: 'week', t: '推到下個星期一', d: '撳 3 或者 4 快進，睇週結：錢、準時率、客人體驗點變。', go: () => { G.paused = false; G.speed = 10; }, ok: T => G.s.week > T.w0 }
];
function tutInit() { if (!G || G.title || G.demo || G.tut) return; G.tut = { w0: G.s.week, ai0: {}, m: {}, hide: 0, done: 0 }; ALLD.forEach(d => G.tut.ai0[d.id] = lvlOf(G.s, d.id)); }
function tutMark(k) { if (G && G.tut && !G.tut.done) G.tut.m[k] = 1; }
function tutCheck() { const T = G && G.tut; if (!T || T.done || G.title || G.visit) return; if (G.mapOn) T.m.map = 1;
  if (TUT.every(x => x.ok(T))) { T.done = 1; if (typeof xpAdd === 'function') xpAdd(300, '完成新手任務'); popQ('<p class="evtag">新手任務完成</p><h2>你已經識得點睇呢間行</h2><p>地圖、排程、運力、客、營運流程、AI、經營策略、週結都睇過。之後可以按左上目標慢慢玩，或者喺設定開「拍片模式」。</p><div class="mbtns"><button class="pill pri" data-act="closeM">好</button></div>'); } }
function tutHTML() { const T = G && G.tut; if (!T || T.done || T.hide || G.title || G.visit || G.demo || G.film) return ''; const n = TUT.filter(x => x.ok(T)).length, nx = TUT.find(x => !x.ok(T)); if (!nx) return '';
  return '<div class="tutbar glass"><small>新手任務 ' + n + '／' + TUT.length + '</small><span class="tutd">' + TUT.map(x => '<i class="' + (x.ok(T) ? 'on' : x === nx ? 'cur' : '') + '"></i>').join('') + '</span><b>' + nx.t + '</b><span class="hint">' + nx.d + '</span><span class="tutb"><button class="mini" data-act="tutGo" data-v="' + nx.id + '">帶我去</button><button class="mini ghost" data-act="tutHide">收埋</button></span></div>'; }
const _hudTL23 = hudTL; hudTL = function () { try { tutCheck(); } catch (e) { } return _hudTL23() + tutHTML(); };
const _openP23 = openP; openP = function (id, sub) { const r = _openP23.apply(this, arguments); try { if (G.panel) tutMark('p:' + G.panel.id); tutMark('p:' + G.panel.id + (G.panel.sub ? '.' + G.panel.sub : '')); } catch (e) { } return r; };
const _renderPanel23 = renderPanel; renderPanel = function () { const r = _renderPanel23.apply(this, arguments); try { if (G && G.panel) tutMark('p:' + G.panel.id); tutMark('p:' + G.panel.id + (G.panel.sub ? '.' + G.panel.sub : '')); } catch (e) { } return r; };
if (ACT.custOpen) { const _co23 = ACT.custOpen; ACT.custOpen = function () { tutMark('cust'); return _co23.apply(this, arguments); }; }
Object.assign(ACT, { tutGo: v => { const x = TUT.find(y => y.id === v); if (x) x.go(); }, tutHide: () => { if (G.tut) G.tut.hide = 1; }, tutShow: () => { if (G.tut) G.tut.hide = 0; else tutInit(); closeModal(); } });

/* ---------- 三個存檔位、匯出、匯入 ---------- */
let TSLOT = 0;
function slotKey(n) { return +n > 1 ? SAVE_KEY + '_' + n : SAVE_KEY; }
function slotRead(n) { try { const t = localStorage.getItem(slotKey(n)); if (!t) return null; const g = JSON.parse(t); return g && g.s && SCEN[g.sc] ? g : null; } catch (e) { return null; } }
function slotFree() { for (let n = 1; n <= 3; n++) if (!slotRead(n)) return n; return 1; }
save = function () { if (!G || G.title || G.visit || G.hands) return; try { localStorage.setItem(slotKey(G.slot || 1), JSON.stringify(G)); } catch (e) { } };
loadGame = function (n) { return slotRead(n || 1); };
hasSave = function () { return [1, 2, 3].some(n => !!slotRead(n)); };
let NEXT_SLOT = 0;   /* startGame 入面 newGame 之後即刻 save()，所以要喺 newGame 度設定存檔位，唔係會寫咗去存檔 1 */
const _newGame23 = newGame; newGame = function () { const r = _newGame23.apply(this, arguments); if (G && NEXT_SLOT) G.slot = NEXT_SLOT; return r; };
const _startGame23 = startGame; startGame = function (sc, g) { if (!g) { NEXT_SLOT = TSLOT || slotFree(); try { _startGame23.apply(this, arguments); } finally { NEXT_SLOT = 0; } tutInit(); save(); return; } _startGame23.apply(this, arguments); if (!G.slot) G.slot = 1; };
const _titleRender23 = titleRender; titleRender = function () { const hs = hasSave; hasSave = () => false; try { _titleRender23(); } finally { hasSave = hs; }
  const el = document.querySelector('#title .tlead'); if (!el || document.getElementById('tslots')) return; el.insertAdjacentHTML('afterend', titleSlotsHTML()); };
function titleSlotsHTML() { const L = [1, 2, 3].map(n => ({ n, g: slotRead(n) })), cur = TSLOT || slotFree();
  return '<div id="tslots">' + L.filter(x => x.g).map(x => '<button class="tcont" data-act="contS" data-v="' + x.n + '"><span><b>繼續 · 存檔 ' + x.n + '</b><i>' + SCEN[x.g.sc].shop + ' · 第 ' + x.g.s.week + ' 週</i></span><em>' + fmtK(x.g.s.cash) + '<small>現金</small></em></button>').join('') +
    '<div class="tslotp"><small>新開一局存入</small>' + '<span class="seg">' + L.map(x => '<button data-act="tslot" data-v="' + x.n + '" aria-pressed="' + (cur === x.n) + '">存檔 ' + x.n + (x.g ? '（會蓋）' : '（空）') + '</button>').join('') + '</span><button class="mini ghost" data-act="impPick">匯入存檔</button></div></div>'; }
function saveBoxHTML() { if (!G || G.title) return ''; return '<div class="savebox"><b>存檔 ' + (G.slot || 1) + '</b><span class="hint">自動存喺呢部機嘅瀏覽器；換機或者備份就匯出。</span><span class="seg"><button data-act="saveNow">而家存</button><button data-act="expSave">匯出檔案</button><button data-act="impPick">匯入</button></span></div>'; }
async function expSave() { if (!G || G.title) return; save(); const fn = 'AI重構食材批發_存檔' + (G.slot || 1) + '_第' + G.s.week + '週.json';
  /* Claude Artifact 入面瀏覽器下載會被擋，要經 downloads 能力；網站版就用普通下載 */
  try { const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; if (dl) { try { await dl.save({ filename: fn, data: JSON.stringify(G) }); toast('已匯出存檔'); } catch (e) { toast('冇匯出（取消咗或者唔畀）'); } return; } } catch (e) { }
  try { const blob = new Blob([JSON.stringify(G)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fn; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('已匯出存檔'); } catch (e) { toast('呢個瀏覽器唔畀下載'); } }
function impPick() { let i = document.getElementById('impFile'); if (!i) { i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.id = 'impFile'; i.style.display = 'none'; document.body.appendChild(i); } i.value = ''; i.click(); }
function impText(txt) { let g = null; try { g = JSON.parse(txt); } catch (e) { } if (!g || !g.s || !SCEN[g.sc] || !g.s.hist) { toast('唔係呢個遊戲嘅存檔'); return false; }
  const n = (G && !G.title && G.slot) || TSLOT || slotFree(); g.slot = n; g.title = 0; try { localStorage.setItem(slotKey(n), JSON.stringify(g)); } catch (e) { } closeModal(); if (G && G.visit) visitEnd(); startGame(g.sc, g); toast('已匯入去存檔 ' + n); return true; }
document.addEventListener('change', e => { if (e.target && e.target.id === 'impFile' && e.target.files && e.target.files[0]) { const r = new FileReader(); r.onload = () => impText(String(r.result || '')); r.readAsText(e.target.files[0]); } });
Object.assign(ACT, { contS: v => { const g = slotRead(+v); if (g) { g.slot = +v; startGame(g.sc, g); } }, cont: () => { const n = [1, 2, 3].find(k => slotRead(k)); if (n) ACT.contS(n); }, tslot: v => { TSLOT = +v; const t = document.getElementById('tslots'); if (t) t.outerHTML = titleSlotsHTML(); }, expSave: () => expSave(), impPick: () => impPick() });

/* ---------- 效能：快進、示範、主選單背景時，排車修正嘅時間上限縮短 ----------
   `realRepair` 平時每架車 0.12 秒；10 倍速以上、示範、主選單用 0.05 秒（排得差少少，但唔會卡）。 */
function rrMs() { return G && (G.title || G.demo || G.speed >= 10) ? 50 : 120; }

/* ---------- English：新頁面（v0.17–v0.23） ---------- */
Object.assign(EN_D, {
  '營運流程': 'Operations flow', '營業承諾': 'Sales promises', '分級策略': 'Customer tiers', '職位介紹': 'Job roles', '回程提貨': 'Backhaul pickup', '司機工時': 'Driver hours', '時段運力': 'Capacity by time', '同一日比較': 'Same-day comparison',
  '做唔做到': 'Can we make it?', '改善建議': 'Suggestions', '上限運力': 'Max capacity', '保障運力': 'Safe capacity', '按貨類分開計': 'By goods type', '下晝第二轉': 'Afternoon second run', '今日突發': 'Today\'s incidents', '路上突發': 'Road incidents',
  '按上次做': 'Same as last time', '每次問我': 'Ask me each time', '每週致電': 'Weekly call', '上門跟進': 'Visit', '少啲跟': 'Less follow-up', '主管致電補救': 'Manager call', '請佢介紹新客': 'Ask for referrals', '信貸上限': 'Credit limit', '縮數期': 'Shorter terms', '唔接': 'Decline', '照常': 'As usual',
  '照行': 'Carry on', '等維修': 'Wait for repair', '司機自己兜路': 'Driver reroutes', 'AI 即時改路線兼通知客': 'AI reroutes and notifies', '調度員叫最近嘅車接貨': 'Dispatcher sends nearest truck', '等最早返倉嗰架車送': 'Wait for first truck back', 'AI 揀最好嘅車同時間': 'AI picks truck and time', 'AI 試晒揀最少遲': 'AI minimises lateness',
  '畫面同錢對唔對得上': 'Does the map match the money?', '地圖實際（兩星期）': 'Map actual (2 weeks)', '引擎原本估': 'Engine estimate', '今個星期用': 'Used this week', '司機每日工時同隧道費': 'Driver hours and tunnel tolls', '每日上限': 'Daily limit', '正常': 'Normal', '補水': 'Overtime',
  '超過上限': 'Over limit', '冇過收費隧道': 'No toll tunnels', '上星期隧道費': 'Tolls last week', '上星期補水': 'Overtime last week', '攰站': 'Tired stops', '過海排隊': 'Harbour queue', '貨車隧道費同繁忙時段排隊': 'Goods-vehicle tolls and peak queues', '回程提貨到倉': 'Backhaul arrivals', '今日冇車去提貨。': 'No backhaul today.',
  '拍片模式': 'Filming mode', '拍片模式（收埋介面，鏡頭自己轉）': 'Filming mode (hide UI, auto camera)', '鏡頭自己轉': 'Auto camera', '退出（Esc）': 'Exit (Esc)', '而家：你（有 AI）→ 睇隔籬（冇 AI）': 'Now: you (with AI) → view neighbour (no AI)', '而家：隔籬行（冇 AI）→ 睇返你': 'Now: neighbour (no AI) → back to you',
  '帶我去': 'Show me', '收埋': 'Hide', '打開送貨地圖': 'Open the delivery map', '睇送貨排程': 'Check the delivery schedule', '聽朝做唔做得切': 'Can we deliver tomorrow on time?', '睇一間客嘅檔案': 'Open a customer file', '一張單點樣變成錢': 'How an order becomes cash', '部署第一個 AI 崗位': 'Deploy your first AI role', '揀一個經營策略': 'Pick a strategy', '推到下個星期一': 'Play to next Monday',
  '新開一局存入': 'Save new game to', '匯入存檔': 'Import save', '而家存': 'Save now', '匯出檔案': 'Export file', '匯入': 'Import', '已匯出存檔': 'Save exported', '老闆': 'Owner', '開': 'On', '關': 'Off', '用': 'Use', '唔用': 'Skip'
});
EN_R.push([/^新手任務 (\d+)／(\d+)$/, 'Getting started $1 / $2'], [/^存檔 (\d+)$/, 'Slot $1'], [/^存檔 (\d+)（空）$/, 'Slot $1 (empty)'], [/^存檔 (\d+)（會蓋）$/, 'Slot $1 (overwrite)'], [/^繼續 · 存檔 (\d+)$/, 'Continue · slot $1'], [/^(\d+) 個鐘$/, '$1 h'], [/^(\d+) 號車$/, 'Truck $1'], [/^(\d+) 架超時$/, '$1 over hours']);

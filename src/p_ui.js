/* p_ui: HUD、dock、面板、彈窗、主選單、設定、所有 data-act 動作。介面唔用 emoji。 */
const UIC = {};
function setHTML(id, h) { if (UIC[id] === h) return; UIC[id] = h; const e = document.getElementById(id); if (e) e.innerHTML = h; }
function toast(t) { const e = document.getElementById('toast'); if (!e) return; e.textContent = t; e.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove('show'), 3200); }
function modal(h) { const e = document.getElementById('modal'); e.innerHTML = '<div class="mbox glass">' + h + '</div>'; e.classList.add('show'); G && (G.modal = 1); }
function closeModal() { const e = document.getElementById('modal'); e.classList.remove('show'); e.innerHTML = ''; if (G) G.modal = 0; }
function stars(a) { if (!a || !a.length) return '<span class="hint">未有評價</span>'; const v = a.reduce((x, y) => x + y, 0) / a.length; return '<span class="stars">' + '★★★★★'.slice(0, Math.round(v)) + '<i>' + '★★★★★'.slice(0, 5 - Math.round(v)) + '</i></span> <span class="num">' + v.toFixed(1) + '</span>'; }
const STN = { wait: '未到', in: '待處理', ok: '已入單', picked: '執好', out: '送緊', done: '已送', late: '遲到', undel: '冇送到', miss: '漏單' };
const STC = { wait: '', in: 'st-wait', ok: 'st-work', picked: 'st-work', out: 'st-work', done: 'st-ready', late: 'warn', undel: 'bad', miss: 'bad' };

/* ---------- 主選單 ---------- */
const TDIFF = { solo: ['中', '#2a78d6'], family: ['難', '#d03b3b'], mid: ['中', '#2a78d6'], allai: ['易', '#0ca30c'] };
let TSEL = 'family', TSOC = 'now';
function showTitle() {
  MODE = 'title'; document.body.className = 'm-title';
  if (!G || !G.title) { newGame(pick2(RNG(Date.now() % 997), ['family', 'mid', 'solo']), { title: 1 }); G.speed = 10; }
  titleRender(); startLoop();
}
function titleRender() {
  const sc = SCEN[TSEL], sv = hasSave() ? loadGame() : null;
  let h = '<div class="tbox2 glass"><div class="tbrand"><span class="tchip">HOSLAB</span><span class="tver">v' + VERSION + '</span></div><h1>AI 重構食材批發</h1><p class="tlead">一間香港餐飲食材批發行：夜晚收單、半夜執貨、天光前送到廚房、月尾追數。睇下 AI 可以接手邊啲工作、要幾錢、邊度一定要人做。</p>';
  if (sv) h += '<button class="tcont" data-act="cont"><span><b>繼續上次</b><i>' + SCEN[sv.sc].shop + ' · 第 ' + sv.s.week + ' 週</i></span><em>' + fmtK(sv.s.cash) + '<small>現金</small></em></button>';
  h += '<p class="tsec">新開一局</p><div class="tlist">' + Object.keys(SCEN).map(k => '<button class="trow' + (TSEL === k ? ' on' : '') + '" style="--tc:' + TDIFF[k][1] + '" data-act="tsel" data-v="' + k + '"><i class="tbar"></i><span class="tmain"><b>' + SCEN[k].shop + '</b><small>' + SCEN[k].name + '</small></span><span class="tmeta"><em class="tdiff">' + TDIFF[k][0] + '</em><small>' + Object.values(SCEN[k].cust).reduce((a, b) => a + b, 0) + ' 間客</small></span></button>').join('') + '</div>';
  h += '<p class="tsec">社會背景</p><div class="seg tsoc">' + Object.keys(SOC).map(k => '<button data-act="tsoc" data-v="' + k + '" aria-pressed="' + (TSOC === k) + '">' + SOC[k].name + '</button>').join('') + '</div>';
  h += '<div class="tfoot"><button class="pill" data-act="sandbox"><b>沙盒模擬器</b><small>唔玩遊戲，直接試數</small></button><button class="pill" data-act="demo"><b>示範模式</b><small>十二步睇晒一日同 AI 部署</small></button><button class="pill" data-act="help"><b>點玩</b><small>每日節奏同操作</small></button></div><p class="tnote">非牟利，全部係模擬。店名人名虛構。</p></div>';
  h += '<div class="tside glass"><p class="tsh"><b>' + sc.shop + '</b></p><div class="tdet"><p class="hint">' + sc.place + '</p><p>' + sc.story + '</p><div class="tfacts"><span><small>現金</small><b>' + fmtK(sc.cash) + '</b></span><span><small>透支額</small><b>' + (sc.od ? fmtK(sc.od) : '冇') + '</b></span><span><small>員工</small><b>' + sc.staff.length + ' 人</b></span><span><small>車</small><b>' + sc.veh.length + ' 架</b></span></div><div class="tgoal"><small>目標</small><b>' + sc.goal + '</b></div><p class="hint">社會背景：' + SOC[TSOC].desc + '</p><button class="pill pri tgo" data-act="start">開始</button></div></div>';
  setHTML('title', h);
}
function helpHTML() {
  return '<h2>點玩</h2><ul class="help"><li>每日 14:00 至 23:00 餐廳落單（WhatsApp、語音、手寫單相、電話、傳真）；23:00 截單。</li><li>23:00 至 05:00 夜更執貨；05:00 出車，酒樓 07:00 前、茶餐廳 10:00 前要送到；星期日唔送。</li><li>錢以每週結算為準：每日 18:00 收工結數。賣貨要等餐廳月結先收到錢。</li><li>速度：空白鍵暫停，1 至 4 揀 1×、3×、10×、30×；「跳到下一個重點」會逐分鐘行過去，唔會跳過任何結算。</li><li>鏡頭：左鍵拖移、右鍵轉、滾輪縮放、WASD、QE 轉、RF 遠近。撳員工睇佢做緊咩。Esc 開設定。</li><li>AI 部署：下面「AI」面板，每個崗位對應一個職位，L1 至 L3 可以直接跳級，有建置費、月費、部署週數同磨合期。</li></ul><div class="mbtns"><button class="pill pri" data-act="closeM">知道</button></div>';
}
function startGame(sc, g) {
  if (g) { G = g; G.title = 0; } else newGame(sc, { soc: TSOC });
  MODE = 'game'; document.body.className = 'm-game'; setHTML('title', ''); for (const k in UIC) delete UIC[k];
  if (W3.ok) { buildShop(); camFocus(); }
  G.panel = null; G.speed = 1; G.paused = false;
  if (!g) { const s = SCEN[sc]; modal('<h2>' + s.shop + '</h2><p class="hint">' + s.place + '</p><p>' + s.story + '</p><div class="kcs"><div class="kc"><span>現金</span><b>' + fmt$(s.cash) + '</b></div><div class="kc"><span>透支額</span><b>' + (s.od ? fmt$(s.od) : '冇') + '</b></div><div class="kc"><span>客</span><b>' + liveCusts().length + ' 間</b></div><div class="kc"><span>員工</span><b>' + s.staff.length + ' 人</b></div></div><p><b>目標：</b>' + s.goal + '</p><p class="hint">社會背景：' + SOC[G.soc].name + '。' + SOC[G.soc].desc + '</p><div class="mbtns"><button class="pill" data-act="helpM">點玩</button><button class="pill pri" data-act="closeM">開始做嘢</button></div>'); }
  save();
}

/* ---------- HUD ---------- */
function clockEl() { const e = document.getElementById('clock'); if (e && G) { const v = hm(G.t); if (e.textContent !== v) e.textContent = v; } }
function hudTL() {
  const sp = [[0, '停'], [1, '1×'], [3, '3×'], [10, '10×'], [30, '30×']], nk = nextKey();
  return '<div class="hudbox glass"><div class="shop"><b>' + shopName() + '</b><span>' + SCEN[G.sc].name + '</span></div><span class="date">' + dateStr(G.day) + ' · 第 ' + G.s.week + ' 週</span>' +
    '<div class="clockrow"><span id="clock" class="num">' + hm(G.t) + '</span><span class="phase">' + phaseOf(G.t) + '</span></div>' +
    '<div class="seg spd">' + sp.map(s => '<button data-act="speed" data-v="' + s[0] + '" aria-pressed="' + (s[0] === 0 ? G.paused : !G.paused && G.speed === s[0]) + '">' + s[1] + '</button>').join('') + '</div>' +
    '<button class="mini jump" data-act="jump">跳到' + nk.k[1] + '（' + hm(nk.k[0]) + '）</button></div>';
}
function phaseOf(t) { if (!delivDay(G.day) && t < 840) return (G.day % 7 === 6 ? '星期日' : '休息日') + '：唔送貨'; if (t >= 840 && t < CUTOFF) return '收單中'; if (t >= CUTOFF || t < DEP0) return '夜更執貨'; if (t < 720) return '送貨中'; return '寫字樓：對數、收數、入貨'; }
function hudTR() {
  const h = G.wk, c = cashNow(), d = todayDelta(), L4 = G.s.hist.slice(-4), mp = L4.reduce((a, r) => a + r.profit + r.coldLoss, 0) / Math.max(1, L4.length) * WPM;
  const k = (l, v, i, cls) => '<div class="kpi' + (cls ? ' ' + cls : '') + '"><span>' + l + '</span><b class="num">' + v + '</b>' + (i ? '<i>' + i + '</i>' : '') + '</div>';
  return '<div class="hudbox glass kpis">' + k('現金', fmtK(c), '今日 ' + (d >= 0 ? '+' : '') + fmtK(d), c < 0 ? 'neg' : '') + k('活躍客', (G.visit ? Math.round(custTotal(G.s)) : liveCusts().length) + ' 間', G.visit ? '隔籬行' : '過去 4 週有落單') + k('口碑', Math.round(G.s.rep), '體驗分 ' + Math.round(h ? h.exp : 0)) + k('人手', G.s.staff.length + ' 人', G.s.veh.length + ' 架車') + k('應收帳', fmtK(h ? h.ar : 0), '收數 ' + Math.round(h ? h.dso : 0) + ' 日') + k('每月盈虧預計', fmtK(mp), '近 ' + L4.length + ' 週平均，未計意外', mp < 0 ? 'neg' : '') + '</div>';
}
function hudBL() {
  if (G.visit) return visitHTML();
  const rows = [];
  const own = G.wk ? G.wk.ownerH : 0, oh = SCEN[G.sc].owner.h;
  rows.push(hrow('你（老闆）', '老闆', own, oh, 'owner'));
  G.s.staff.forEach((p, i) => { const L = staffLoad(p); rows.push(hrow(p.name, ROLES[p.role].name + (p.ramp > 0 ? ' · 新' : '') + (G.restToday && G.restToday[p.name] ? ' · 今日放假' : ''), L.use, L.cap, 's' + i)); });
  G.hireQ.forEach(q => rows.push('<div class="hrow dim"><span>' + q.p.name + '<small>下週一返工</small></span><span class="pb"><i style="width:0"></i></span><i>—</i></div>'));
  const off = G.wk ? G.wk.office : 0;
  return '<div class="hudbox glass hours"><div class="hhead"><b>本週工時</b><span>寫字樓合共 ' + Math.round(off) + ' 小時</span></div><div class="hlist">' + rows.join('') + '</div></div>';
}
function hrow(n, sub, use, cap, id) { const p = cap ? use / cap : 0, cls = p >= 0.95 ? 'red' : p >= 0.75 ? 'yel' : ''; return '<button class="hrow" data-act="openP" data-v="staff"><span>' + esc(n) + '<small>' + sub + '</small></span><span class="pb"><i class="' + cls + '" style="width:' + Math.min(100, p * 100).toFixed(0) + '%"></i></span><i class="num">' + Math.round(use) + '/' + Math.round(cap) + '</i></button>'; }
const DOCK = [['orders', '訂單'], ['sched', '排程'], ['cust', '客戶'], ['staff', '員工'], ['hands', '落手做'], ['ai', 'AI'], ['exp', '體驗'], ['money', '財務'], ['biz', '生意'], ['grow', '成長'], ['law', '法規'], ['log', '日誌']];
function dockHTML() {
  const badge = { orders: G.orders.filter(o => o.day === G.day && o.st === 'in').length || '', log: G.unreadI ? Math.min(99, G.unreadI) : '', ai: ALLD.filter(d => G.s.ai[d.id].p).length ? '部署中' : '', staff: G.hireQ.length || '' };
  return '<div class="dockbar glass">' + DOCK.map(d => '<button data-act="openP" data-v="' + d[0] + '" aria-pressed="' + (G.panel && G.panel.id === d[0]) + '">' + d[1] + (badge[d[0]] ? '<small>' + badge[d[0]] + '</small>' : '') + (!G.seen[d[0]] && (G.s.week || 0) <= 2 && (d[0] === 'ai' || d[0] === 'exp' || d[0] === 'hands' || d[0] === 'grow' || d[0] === 'law') ? '<em class="new">新</em>' : '') + '</button>').join('') + '<button data-act="settings">設定</button></div>';
}
function visHTML() { const m = G.upVis || 'hide'; return '<div class="visbar glass"><span>門面</span><span class="seg">' + [[0, '收起'], [1, '顯示']].map(x => '<button data-act="front" data-v="' + x[0] + '" aria-pressed="' + (!!G.showFront === !!x[0]) + '">' + x[1] + '</button>').join('') + '</span><span>樓上</span><span class="seg">' + [['hide', '收起'], ['fade', '半透明'], ['show', '顯示']].map(x => '<button data-act="upVis" data-v="' + x[0] + '" aria-pressed="' + (m === x[0]) + '">' + x[1] + '</button>').join('') + '</span></div>'; }
function renderGameUI() {
  if (MODE === 'title') { return; }
  if (MODE !== 'game' || !G) return;
  setHTML('hud-tl', hudTL()); setHTML('hud-tr', hudTR()); setHTML('hud-bl', hudBL()); setHTML('dock', dockHTML()); setHTML('hud-vis', visHTML());
  renderPanel();
}

/* ---------- 面板 ---------- */
const PDEF = {}, PBODY = {}; let PDOWN = 0;
document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('#panel')) PDOWN = 1; }, true); document.addEventListener('pointerup', () => { setTimeout(() => { PDOWN = 0; }, 0); }, true);
function renderPanel() {
  const el = document.getElementById('panel'); if (!G.panel) { if (el.classList.contains('show')) { el.classList.remove('show'); UIC.panel = ''; el.innerHTML = ''; } return; }
  const d = PDEF[G.panel.id], subs = d.subs ? d.subs() : [];
  if (subs.length && !subs.some(s => s[0] === G.panel.sub) && !(d.okSub && d.okSub(G.panel.sub))) G.panel.sub = subs[0][0];
  const head = '<div class="phead"><h2>' + d.t + '</h2><button class="pill" data-act="closeP">關閉</button></div>' + (subs.length ? '<div class="psubs">' + subs.map(s => '<button class="pill" data-act="sub" data-v="' + s[0] + '" aria-pressed="' + (G.panel.sub === s[0]) + '">' + s[1] + (s[2] ? '<small>' + s[2] + '</small>' : '') + '</button>').join('') + '</div>' : '');
  const html = head + '<div class="pbody">' + PBODY[G.panel.id](G.panel.sub) + '</div>';
  el.classList.add('show'); el.classList.toggle('wide', !!d.wide);
  if (UIC.panel === html) return;
  const hov = el.querySelector(':hover'), act = document.activeElement && el.contains(document.activeElement);
  if ((hov && hov.closest('[draggable]')) || (act && document.activeElement.tagName === 'SELECT') || G.drag || PDOWN) return;   /* 拖緊、揀緊就唔重畫 */
  const b = el.querySelector('.pbody'), st = b ? b.scrollTop : 0; UIC.panel = html; el.innerHTML = html; const b2 = el.querySelector('.pbody'); if (b2) b2.scrollTop = st;
}
function openP(id, sub) { G.panel = { id: id, sub: sub || (G.panel && G.panel.id === id ? G.panel.sub : null) }; G.seen[id] = 1; if (id === 'log') G.unread = 0; UIC.panel = ''; renderPanel(); }

/* 訂單 */
PDEF.orders = { t: '訂單', wide: 1, subs: () => { const a = G.orders.filter(o => o.day === G.day), b = G.orders.filter(o => o.day === G.day - 1), bad = G.orders.filter(o => o.miss || o.st === 'late' || o.st === 'undel' || (o.err && o.st === 'done')); return [['tonight', '今晚收單', a.length], ['morning', '今朝送貨', b.length], ['issue', '漏單錯單遲到', bad.length]]; } };
function orderRows(os) {
  if (!os.length) return '<p class="empty">未有單。14:00 開始收單。</p>';
  return '<div class="tw"><table class="otab"><tr><th>落單</th><th>客</th><th>渠道</th><th>行</th><th>金額</th><th>狀態</th><th>處理</th><th>車／到達</th></tr>' + os.map(o => { const c = G.custs.find(x => x.id === o.cid) || {}; return '<tr><td>' + hm(o.at) + '</td><td class="lft"><button class="lnk" data-act="custOpen" data-v="' + c.id + '">' + esc(c.name || '') + '</button><small>' + (c.dist || '') + '</small></td><td>' + CHAN[o.ch].name + '</td><td>' + o.lines + '</td><td>' + fmt$(o.val) + '</td><td><span class="chip ' + STC[o.st] + '">' + STN[o.st] + (o.err && /done|late/.test(o.st) ? '·錯單' : '') + (o.short && /picked|out|done|late/.test(o.st) ? '·缺貨' : '') + '</span></td><td>' + (o.st === 'wait' ? '' : o.ai ? '<span class="chip ai">AI</span>' : esc(o.by)) + '</td><td>' + (o.out && o.eta ? '外判 ' + hm(o.eta) : o.truck !== undefined ? (o.truck + 1) + ' 號車 ' + hm(o.eta || 0) : '') + '</td></tr>'; }).join('') + '</table></div>';
}
PBODY.orders = sub => {
  const h = G.wk;
  const top = '<div class="kcs"><div class="kc"><span>本週預計單量</span><b>' + Math.round(h.orders) + '</b><i>漏單 ' + (h.missRate * 100).toFixed(1) + '%</i></div><div class="kc"><span>回覆等候</span><b>' + h.wait.toFixed(1) + ' 小時</b><i>' + (lvlOf(G.s, 'ord') >= 3 ? 'AI 24 小時收單' : '靠文員') + '</i></div><div class="kc"><span>錯單率</span><b>' + (h.errRate * 100).toFixed(1) + '%</b><i>收單錯加執錯</i></div><div class="kc"><span>齊貨率</span><b>' + (h.fill * 100).toFixed(1) + '%</b><i>缺貨' + (G.autoSub ? '會建議代替品' : '唔補') + '</i></div></div>';
  if (sub === 'morning') return top + orderRows(G.orders.filter(o => o.day === G.day - 1));
  if (sub === 'issue') return top + orderRows(G.orders.filter(o => o.miss || o.st === 'late' || o.st === 'undel' || (o.err && o.st === 'done')));
  return top + '<div class="prow"><span>缺貨時自動建議代替品</span>' + seg2('autoSub', G.autoSub, [[1, '開'], [0, '關']]) + '<span class="hint">開咗會用多少少文員時間；收單 L3 由 AI 即刻問客。</span></div>' + orderRows(G.orders.filter(o => o.day === G.day && o.st !== 'wait'));
};
function seg2(k, v, opts) { return '<span class="seg">' + opts.map(o => '<button data-act="set" data-k="' + k + '" data-v="' + o[0] + '" aria-pressed="' + (String(v) === String(o[0])) + '">' + o[1] + '</button>').join('') + '</span>'; }

/* 排程（跟補習社：表格、空格、撞期黃色慢閃；送貨可以拖） */
PDEF.sched = { t: '排程', wide: 1, subs: () => [['deliver', '送貨', G.plan ? G.plan.trucks.filter(t => t.over).length ? '有遲到' : '' : ''], ['pick', '夜更執貨', '']] };
PBODY.sched = sub => {
  if (sub === 'pick') {
    const os = G.orders.filter(o => o.pickAt !== undefined && o.day >= G.day - 1), pk = Array.from(new Set(os.map(o => o.picker))), slots = [1380, 1440, 1500, 1560, 1620, 1680];
    if (!os.length) return '<p class="empty">23:00 截單之後先有執貨排程。</p>';
    return '<p class="sub">每格係嗰個鐘執好幾多張單。執貨用時：每張單 2.5 分鐘加每行 0.9 分鐘' + (lvlOf(G.s, 'wh') >= 2 ? '，掃碼同電子磅慳兩成' : '') + '。</p><div class="tw"><table class="sch"><tr><th>人</th>' + slots.map(s => '<th>' + hm(s) + '</th>').join('') + '<th>合共</th></tr>' + pk.map(n => { const mine = os.filter(o => o.picker === n); return '<tr><td class="lft">' + esc(n) + '</td>' + slots.map(s => { const k = mine.filter(o => o.pickAt >= s && o.pickAt < s + 60).length; return '<td class="' + (k ? 'on' : 'emp') + '">' + (k || '＋') + '</td>'; }).join('') + '<td>' + mine.length + '</td></tr>'; }).join('') + '</table></div>' + (os.some(o => o.pickAt > 1740) ? '<p class="warnline">有單要 05:00 之後先執完，出車會遲。考慮加倉務或者升倉務 AI。</p>' : '');
  }
  if (!G.plan) return '<p class="empty">截單之後先有送貨排程。</p>';
  const p = G.plan, lab = p.day === G.day ? '聽朝送（' + dateStr(G.day + 1).slice(5) + '）' : '今朝送';
  return '<div class="prow"><span>而家顯示：' + lab + '</span><span>自動排程</span>' + seg2('autoPlan', p.auto, [[1, '開'], [0, '關']]) + '<button class="mini" data-act="replan">重新自動排</button><span class="hint">拖一個站去另一架車＝調；拖去另一個站＝互換。手動改過會關自動。</span></div><div class="trucks">' +
    p.trucks.map((tk, i) => '<div class="truck' + (tk.over ? ' over' : '') + '" data-drop="' + i + '"><div class="th"><b>' + (i + 1) + ' 號車</b><span>' + (tk.hire ? '日租' + (typeof CNAME !== 'undefined' && tk.cls ? CNAME[tk.cls] : '凍車') + '連司機' : tk.cls && typeof CNAME !== 'undefined' ? CNAME[tk.cls] : G.s.veh[i] === 'van' ? 'van' : '凍車') + ' · ' + hm(tk.dep) + ' 出 · ' + hm(tk.ret) + ' 返</span><span>' + tk.stops.length + ' 個站</span></div><ol>' + tk.stops.map(id => { const o = oById(id), c = o ? G.custs.find(x => x.id === o.cid) : null; if (!o || !c) return ''; return '<li draggable="true" data-oid="' + id + '" class="' + (o.lateW ? 'late' : '') + '"><b>' + hm(o.eta || 0) + '</b> ' + esc(c.name) + '<small>' + c.dist + ' · ' + (typeof winTxt === 'function' ? winTxt(o, c).replace(/^要 /, '') : c.win) + (o.lateW ? ' · 會遲' : '') + '</small></li>'; }).join('') + '<li class="add" data-drop="' + i + '">＋ 拖站過嚟</li></ol></div>').join('') + '</div>';
};
function moveStop(oid, ti, before) {
  const p = G.plan; if (!p) return; let from = -1; p.trucks.forEach((tk, i) => { const k = tk.stops.indexOf(oid); if (k >= 0) { from = i; tk.stops.splice(k, 1); } });
  const tk = p.trucks[ti]; if (before !== undefined && before !== null) { const j = tk.stops.indexOf(before); if (j >= 0) { /* 互換 */ let bi = -1; p.trucks.forEach((t2, i) => { if (t2 === tk) bi = i; }); tk.stops.splice(j, 1, oid); if (from >= 0) p.trucks[from].stops.push(before); } else tk.stops.push(oid); } else tk.stops.push(oid);
  p.auto = 0; planEta(); const o = oById(oid), c = G.custs.find(x => x.id === o.cid);
  glog('你將 ' + c.name + ' 由 ' + (from + 1) + ' 號車調去 ' + (ti + 1) + ' 號車 · 預計 ' + hm(o.eta) + (o.lateW ? '（會遲過 ' + c.win + '）' : ''), 'order');
}

/* 客戶 */
PDEF.cust = { t: '客戶', wide: 1, subs: () => [['list', '名單', liveCusts().length + ' 間'], ['file', '檔案', ''], ['story', '故事', '']] };
/* 每間客欠幾多：同類客總應收按權重分（找數快慢係每間客固定嘅性格，加埋送貨次數），加埋等於引擎總數 */
function arW(c) { return (0.45 + ((c.id * 0.6180339) % 1) * 1.1) * (1 + c.n * 0.02); }
function custAR(c) { const same = liveCusts().filter(x => x.t === c.t), sw = same.reduce((a, x) => a + arW(x), 0) || 1; return G.s.ar[c.t].reduce((a, v) => a + v, 0) * arW(c) / sw; }
function custRisk(c) { const r = (c.err + c.late) * 2 + (CT[c.t].haz * 100) + (c.stars.length ? (5 - c.stars.reduce((a, b) => a + b, 0) / c.stars.length) * 6 : 0); return r > 22 ? ['高', 'bad'] : r > 12 ? ['中', 'warn'] : ['低', 'st-ready']; }
PBODY.cust = sub => {
  const cs = liveCusts();
  if (sub === 'file') { const c = G.custs.find(x => x.id === G.cSel) || cs[0]; if (!c) return '<p class="empty">冇客。</p>'; G.cSel = c.id; const rk = custRisk(c);
    return custPick(cs, c) + '<div class="cfile"><h3>' + esc(c.name) + (c.closed ? ' <span class="chip bad">' + c.why + '</span>' : '') + '</h3><p class="hint">' + CT[c.t].name + ' · ' + c.dist + ' · 由第 ' + c.since + ' 週開始幫襯</p><div class="kcs"><div class="kc"><span>送貨時間</span><b>' + c.win + '</b></div><div class="kc"><span>數期</span><b>' + (c.term ? c.term + ' 日' : '現金') + '</b></div><div class="kc"><span>估計欠緊</span><b>' + fmtK(custAR(c)) + '</b><i>按同類客總數分攤</i></div><div class="kc"><span>流失風險</span><b><span class="chip ' + rk[1] + '">' + rk[0] + '</span></b></div><div class="kc"><span>送咗</span><b>' + c.n + ' 次</b><i>' + fmtK(c.spend) + '</i></div><div class="kc"><span>錯單／遲到</span><b>' + c.err + '／' + c.late + '</b></div></div>' +
      '<p><b>聯絡：</b>' + c.boss + '（老闆）、' + c.chef + '</p><p><b>平時用：</b>' + CHAN[c.chan].name + '</p><p><b>要求：</b>' + c.pref + '</p><p><b>評價：</b>' + stars(c.stars) + '</p>' +
      '<h3>私隱同意（分開記）</h3><div class="consent">' + [['note', '送貨通知'], ['promo', '推廣訊息'], ['ai', '畀 AI 處理佢嘅單']].map(k => '<button class="pill" data-act="consent" data-k="' + k[0] + '" data-v="' + c.id + '" aria-pressed="' + !!c.consent[k[0]] + '">' + k[1] + '：' + (c.consent[k[0]] ? '同意' : '未同意') + '</button>').join('') + '</div><p class="hint">未同意 AI 處理嘅客，佢嘅單要文員人手做。</p></div>'; }
  if (sub === 'story') { const served = G.custs.filter(c => c.n > 0 || c.closed); const c = G.custs.find(x => x.id === G.cSel && (x.n > 0 || x.closed)) || served[0]; if (!c) return '<p class="empty">未有送過貨嘅客，玩多一兩日先有故事。</p>'; G.cSel = c.id;
    return custPick(served, c) + '<div class="story2"><h3>' + esc(c.name) + '</h3><ol class="tl">' + c.story.slice().reverse().map(s => '<li><span class="num">' + dateStr(s.day).slice(5, -5) + ' ' + hm(s.t) + '</span><p>' + esc(s.txt) + '</p></li>').join('') + '</ol></div>'; }
  const f = G.cFilt || 'all', list = cs.filter(c => f === 'all' || c.t === f);
  return '<div class="prow"><span>接新客</span>' + seg2('noNew', G.s.noNew ? 0 : 1, [[1, '接'], [0, '暫停']]) + '<span class="hint">' + (G.sc === 'solo' ? '一人公司 AI 慳出嚟嘅時間，唔接新客就可以早啲收工。' : '人手唔夠時暫停接新客，避免做爛現有客。') + '</span></div><div class="prow">' + [['all', '全部']].concat(CTYPE.filter(t => cs.some(c => c.t === t.id)).map(t => [t.id, t.name])).map(x => '<button class="pill" data-act="cFilt" data-v="' + x[0] + '" aria-pressed="' + (f === x[0]) + '">' + x[1] + '</button>').join('') + '</div><div class="ccards">' + list.slice(0, 120).map(c => { const rk = custRisk(c); return '<button class="ccard" data-act="custOpen" data-v="' + c.id + '"><b>' + esc(c.name) + '</b><span>' + CT[c.t].name + ' · ' + c.dist + '</span><span>' + (c.term ? c.term + ' 日數' : '現金') + ' · 欠 ' + fmtK(custAR(c)) + '</span><span>' + stars(c.stars) + ' <span class="chip ' + rk[1] + '">風險' + rk[0] + '</span></span></button>'; }).join('') + '</div>' + (list.length > 120 ? '<p class="hint">只顯示頭 120 間。</p>' : '');
};
function custPick(cs, c) { return '<div class="prow"><span>揀客</span><select data-act="cSel">' + cs.map(x => '<option value="' + x.id + '"' + (x.id === c.id ? ' selected' : '') + '>' + esc(x.name) + '（' + CT[x.t].name + '）</option>').join('') + '</select></div>'; }

/* 員工 */
/* v0.8.7 用戶：「紅色範圍沒顯示出來」：以前超出豎線但有同事頂就成條藍色。而家分三段：藍（自己職位）、橙（同事或者老闆頂）、紅（做唔晒） */
function capBar(nd, cp, cover, ff, mx) { const own = Math.min(nd, cp), red = Math.max(0, nd * (1 - ff)), org = Math.max(0, Math.min(cover, nd - own - red)), pc = v => (v / mx * 100).toFixed(1) + '%';
  return '<span class="capbar2"><i style="width:' + pc(own) + '"></i><i class="cov" style="left:' + pc(own) + ';width:' + pc(org) + '" title="同事或者老闆頂 ' + org.toFixed(0) + ' 鐘"></i><i class="bad" style="left:' + pc(own + org) + ';width:' + pc(red) + '" title="做唔晒 ' + red.toFixed(0) + ' 鐘"></i><b style="left:' + pc(cp) + '"></b></span>'; }
PDEF.staff = { t: '員工', wide: 1, subs: () => [['list', '名單', G.s.staff.length + ' 人'], ['hire', '請人同買車', G.hireQ.length ? G.hireQ.length + ' 個等返工' : ''], ['hours', '邊個做唔切', '']] };
PBODY.staff = sub => {
  if (sub === 'hire') {
    const roles = Object.keys(ROLES);
    let o = '<p class="sub">揀職位睇三份 CV。請咗要等下星期一先返工，頭四週未熟手。招聘開支 $3,000。</p><div class="prow">' + roles.map(r => '<button class="pill" data-act="cv" data-v="' + r + '">' + ROLES[r].name + '</button>').join('') + '</div>';
    if (G.cvs) o += '<div class="cvs">' + G.cvs.map((cv, i) => '<div class="cv"><b>' + esc(cv.name) + '</b><span>' + ROLES[cv.role].name + ' · ' + cv.edu + ' · 經驗 ' + cv.exp + ' 年</span><span>返工時間 ' + cv.hours + '</span><span class="num">月薪 ' + fmt$(cv.pay) + '</span><ul class="pc"><li class="pro">＋ ' + cv.seen[0] + '：' + cv.seen[1] + '</li><li class="con">－ 面試睇唔出佢其他性格，入職幾週先知</li></ul><button class="pill pri" data-act="hire" data-v="' + i + '">請佢</button></div>').join('') + '</div>';
    o += '<h3>車</h3><p class="sub">而家 ' + G.s.veh.length + ' 架車、' + G.s.staff.filter(p => p.role === 'driver').length + ' 個司機。司機多過車冇用；車多過司機要老闆或者加人揸。</p><div class="prow">' + ['dual', 'truck', 'chill', 'dry', 'van'].map(k => '<button class="pill" data-act="buyVeh" data-v="' + k + '">買二手' + (typeof VNAME === 'object' ? VNAME[k] : k) + '（' + fmt$(BUY[k]) + '）</button>').join('') + '</div><p class="sub">邊類貨上邊種車、而家每種有幾架：「空間 → 車隊」。</p>';
    return o;
  }
  if (sub === 'hours') { const h = G.wk; return '<p class="sub">今週按引擎計：條棒係要做幾多鐘，豎線係自己職位有幾多鐘。藍＝自己職位做；橙＝超出咗，同事或者老闆頂；紅＝最後做唔晒。</p><div class="caps">' + DEPTS.map(d => { const nd = h.need[d.id], cp = h.cap[d.id], ff = h.f[d.id], mx = Math.max(nd, cp, 1) * 1.1; return '<div class="caprow"><span class="seal">' + d.seal + '</span><span class="capn">' + d.name + '<br><span class="hint">' + d.who + '</span></span>' + capBar(nd, cp, ((h.cov || {})[d.id] || 0) + ((h.ownerBy || {})[d.id] || 0), ff, mx) + '<span class="capv num">要 ' + nd.toFixed(0) + ' · 有 ' + cp.toFixed(0) + ((h.cov || {})[d.id] > 0.5 ? ' · 同事頂 ' + h.cov[d.id].toFixed(0) : '') + ((h.ownerBy || {})[d.id] > 0.5 ? ' · 老闆頂 ' + h.ownerBy[d.id].toFixed(0) : '') + (ff < 0.98 ? '<br><span class="down">做唔晒 ' + Math.round((1 - ff) * 100) + '%</span>' : '') + '</span></div>'; }).join('') + '</div>'; }
  if (!G.s.staff.length) return '<p class="empty">冇員工，全部你一個人做。可以去「請人同買車」。</p>';
  const otRow = '<div class="prow"><span>准倉務同司機超時</span>' + seg2('ot', G.s.ot ? 1 : 0, [[1, '准'], [0, '唔准']]) + '<span class="hint">每人最多多做一成二，補水按時薪 1.2 倍（估）。超時多會執錯多、易出意外、士氣跌。香港冇法例限制貨車司機工時。</span></div>';
  const w5Row = '<div class="prow"><span>工作周</span>' + seg2('week5', G.s.week5 ? 1 : 0, [[0, '六日（星期日放）'], [1, '五日（多一日輪休）']]) + '<span class="hint">' + (G.s.days7 ? '你揀咗 7 日都送，所以要輪休：每人每 7 日最少 1 日休息（《僱傭條例》）' + (G.s.week5 ? '，五日工作周再多一日' : '') : '星期日全部人放假' + (G.s.week5 ? '；五日工作周：每人星期一至六再輪休一日' : '；星期一至六全部返工，除咗病假同特別事') ) + '。五日工作周總工時唔變（每日返長啲），士氣 ＋4；但每日返工人數少咗，可能少啲車出。</span></div>', restOn = !!(G.s.week5 || G.s.days7);
  return otRow + w5Row + '<p class="sub">' + (restOn ? '下面揀每人嘅輪休日。' : '而家六日工作周，冇輪休日（星期日全部人放）。') + '7 日返工只限老闆。請走要畀一個月代通知金，滿兩年要遣散費。</p><div class="scards">' + G.s.staff.map((p, i) => { const L = staffLoad(p), pc = L.use / L.cap, sv = severance(p); return '<div class="scard2"><div class="sh"><b>' + esc(p.name) + '</b><span>' + ROLES[p.role].name + ' · ' + fmt$(p.pay) + ' · 年資 ' + p.yrs + ' 年' + (p.ramp > 0 ? ' · 未熟手' : '') + '</span></div>' + (p.trait ? '<span class="hint">面試見到：' + p.trait + (p.ramp <= 0 && p.hid ? '；做落先知：' + p.hid : '') + '</span>' : '') + '<span class="pb"><i class="' + (pc >= 0.95 ? 'red' : pc >= 0.75 ? 'yel' : '') + '" style="width:' + Math.min(100, pc * 100).toFixed(0) + '%"></i></span><span class="hint num">今週約 ' + Math.round(L.use) + '／' + L.cap + ' 小時' + (L.short > 0.5 ? '，做唔晒 ' + Math.round(L.short) : '') + '</span>' + (restOn ? '<div class="prow"><span>' + (G.s.days7 ? '休息日' : '輪休日') + '</span><span class="seg">' + DAYN.slice(0, G.s.days7 ? 7 : 6).map((n, k) => '<button data-act="rest" data-k="' + i + '" data-v="' + k + '" aria-pressed="' + ((G.s.days7 ? p.rest : p.rest % 6) === k) + '">' + n + '</button>').join('') + '</span></div>' : '<div class="prow"><span>休息日</span><span class="hint">星期日</span></div>') + '<button class="mini" data-act="dismissQ" data-v="' + i + '">請走（代通知金 ' + fmtK(p.pay) + (sv ? '＋遣散費 ' + fmtK(sv) : '') + '）</button></div>'; }).join('') + '</div>';
};

/* 財務 */
PDEF.money = { t: '財務', wide: 1, subs: () => [['week', '今週', ''], ['month', '每月', ''], ['ar', '應收帳', fmtK(G.wk.ar)], ['cash', '現金流', ''], ['year', '年度總結', G.yearDue ? '新' : '']] };
const COSTN = { erp: 'ERP 系統月費（估）', aim: 'AI 持續維護（外判，估）', toll: '車：隧道費', vx: '車：第二轉同回程提貨油錢', hol: '公眾假期返工補償（估）', ot: '超時補水', wage: '員工人工', mpf: '強積金', owner: '老闆底薪', rent: '租金', util: '水電（凍房）', ins: '保險', mk: '宣傳', veh: '車：牌費、保險、驗車、凍櫃機保養', vsvc: '車：保養同輪胎（按公里）', vrep: '車：壞車維修（估）', out: '外判送貨同租車', park: '車位同上落貨位', ride: '凌晨返工交通（的士報銷）', fuel: '柴油', tick: '告票', ai: 'AI 月費', comm: '平台佣金', misc: '雜項', int: '透支利息' };
PBODY.money = sub => {
  const s = G.s, h = G.wk, H = s.hist;
  if (sub === 'year') { G.yearDue = 0; return yearHTML(); }
  if (sub === 'month') { const rows = []; for (let m = 0; m * WPM < H.length; m++) { const sl = H.slice(Math.round(m * WPM), Math.round((m + 1) * WPM)); if (!sl.length) break; rows.push('<tr><td>第 ' + (m + 1) + ' 月</td><td>' + fmt$(sl.reduce((a, r) => a + r.rev, 0)) + '</td><td>' + fmt$(sl.reduce((a, r) => a + r.profit + r.oneoff, 0)) + '</td><td>' + fmt$(sl.reduce((a, r) => a + r.cf + r.oneoff, 0)) + '</td><td>' + fmt$(sl[sl.length - 1].cash) + '</td></tr>'); } return '<div class="tw"><table><tr><th>月</th><th>營業額</th><th>利潤</th><th>現金流</th><th>月尾現金</th></tr>' + rows.join('') + '</table></div><p class="hint">未完嘅月份按已結算週數計。</p>'; }
  if (sub === 'ar') { const top = liveCusts().map(c => [c, custAR(c)]).sort((a, b) => b[1] - a[1]).slice(0, 12); return '<p class="sub">應收帳 ' + fmt$(h.ar) + '，平均 ' + Math.round(h.dso) + ' 日先收到。' + (s.oldAR > 1 ? '其中舊數 ' + fmt$(s.oldAR) + '（90 日以上）。' : '') + '</p><div class="aglist">' + agingBar(h.aging, '你間行') + '</div><div class="legend">' + AGE_N.map((n, i) => '<span><i class="' + AGE_C[i] + '"></i>' + n + '</span>').join('') + '</div><h3>欠得最多</h3><div class="tw"><table><tr><th>客</th><th>類型</th><th>數期</th><th>估計欠</th><th>風險</th><th>追數</th></tr>' + top.map(x => { const rk = custRisk(x[0]); return '<tr><td class="lft">' + esc(x[0].name) + '</td><td>' + CT[x[0].t].name + '</td><td>' + (x[0].term ? x[0].term + ' 日' : '現金') + '</td><td>' + fmt$(x[1]) + '</td><td><span class="chip ' + rk[1] + '">' + rk[0] + '</span></td><td>' + dunHTML(x[0]) + '</td></tr>'; }).join('') + '</table></div><p class="hint">每間客嘅欠款係將同類客嘅應收總數按找數習慣分攤（估）。打電話追：大約四成半機會即刻找部分；停貨：六成會找大部分，但有機會轉供應商；入稟小額錢債審裁處：$75,000 以內，約六週後聆訊，判勝都未必收到錢。每間客四週追一次。</p>'; }
  if (sub === 'cash') { let cp = 0; const cum = H.map(r => (cp += r.profit + r.oneoff)); return H.length < 2 ? '<p class="empty">做多兩週先有圖。</p>' : '<div class="legend"><span><i style="background:var(--s1)"></i>現金</span><span><i style="background:var(--ink2)"></i>累計利潤（虛線）</span></div>' + lineChart([{ v: H.map(r => r.cash), col: 's1', name: '現金' }, { v: cum, col: 'ink2', name: '累計利潤', dash: 1 }], { label: '現金同累計利潤' }) + '<p class="hint">利潤係賣咗貨就計；現金要等餐廳找數。兩條線嘅差主要係應收帳。</p>'; }
  const c = h.cost; let rows = ''; for (const k in c) if (Math.abs(c[k]) > 1) rows += '<tr><td class="lft">' + COSTN[k] + '</td><td>' + fmt$(c[k]) + '</td></tr>';
  return '<div class="kcs"><div class="kc"><span>營業額</span><b>' + fmtK(h.rev) + '</b></div><div class="kc"><span>入貨成本</span><b>' + fmtK(h.cogs) + '</b><i>毛利 ' + ((1 - h.cogs / Math.max(1, h.rev)) * 100).toFixed(1) + '%</i></div><div class="kc"><span>利潤</span><b class="' + (h.profit < 0 ? 'down' : '') + '">' + fmtK(h.profit) + '</b></div><div class="kc"><span>現金流</span><b class="' + (h.cf < 0 ? 'down' : '') + '">' + fmtK(h.cf) + '</b><i>收到 ' + fmtK(h.coll) + '，找供應商 ' + fmtK(h.apPay) + '</i></div><div class="kc"><span>壞帳</span><b>' + fmtK(h.bad) + '</b></div><div class="kc"><span>損耗</span><b>' + fmtK(h.spoil + h.coldLoss) + '</b></div></div><div class="tw"><table><tr><th>開支（今週）</th><th>金額</th></tr>' + rows + '<tr><td class="lft">錯單補送</td><td>' + fmt$(h.errCost) + '</td></tr></table></div><p class="hint">一次性收支（部署 AI、請人、遣散費、買車）下週一結算時扣。</p>';
};

/* 日誌 */
const LOGK = [['all', '全部'], ['order', '訂單'], ['cust', '客戶'], ['staff', '員工'], ['ai', 'AI'], ['money', '錢'], ['soc', '社會'], ['week', '週結']];
PDEF.log = { t: '日誌', subs: () => LOGK.map(k => [k[0], k[1], '']) };
PBODY.log = sub => { const l = G.log.filter(x => sub === 'all' || x.k === sub).slice(0, 200); return l.length ? '<div class="loglist">' + l.map(x => '<div class="lrow k-' + x.k + '"><span class="num">' + logDate(x.day) + ' ' + hm(x.t) + '</span><p>' + esc(x.txt) + '</p></div>').join('') + '</div>' : '<p class="empty">未有。</p>'; };

/* ---------- 設定 ---------- */
function settingsHTML() { return '<h2>設定</h2><div class="mcol"><button class="pill pri" data-act="closeM">繼續</button><button class="pill" data-act="visit"' + (G.hands ? ' disabled' : '') + '>參觀隔籬行（' + SH_NAME[G.sc] + '，唔用 AI）</button><div class="prow"><span>音效</span><span class="seg">' + [[1, '開'], [0, '關']].map(x => '<button data-act="snd" data-v="' + x[0] + '" aria-pressed="' + (SND.on === x[0]) + '">' + x[1] + '</button>').join('') + '</span><span>音量</span><span class="seg">' + [[0.25, '細'], [0.5, '中'], [1, '大']].map(x => '<button data-act="sndVol" data-v="' + x[0] + '" aria-pressed="' + (SND.vol === x[0]) + '">' + x[1] + '</button>').join('') + '</span></div><p class="hint">冇背景音樂（未有授權音樂）。顯示卡：' + (W3.ok ? esc(gpuName()) : '冇 3D') + '。Windows 用內置顯示卡嘅話，可以喺「設定 › 系統 › 顯示器 › 圖形」將瀏覽器設做「高效能」。</p><button class="pill" data-act="camReset">重設視角</button><button class="pill" data-act="saveNow">存檔</button><button class="pill" data-act="helpM">點玩</button><button class="pill" data-act="toTitle">返主選單（會自動存檔）</button></div>'; }

/* ---------- 動作 ---------- */
const ACT = {
  tsel: v => { TSEL = v; titleRender(); }, tsoc: v => { TSOC = v; titleRender(); },
  start: () => startGame(TSEL), cont: () => { const g = loadGame(); if (g) startGame(g.sc, g); },
  sandbox: () => { MODE = 'sandbox'; document.body.className = 'm-sandbox'; sbRender(); },
  toTitle: () => { closeModal(); if (G && G.visit) visitEnd(); if (G && G.hands) hClose(); if (G) G.demo = null; setHTML('demo', ''); save(); G = null; document.body.classList.remove('m-hands', 'm-visit'); showTitle(); },
  help: () => modal(helpHTML()), helpM: () => modal(helpHTML()), closeM: () => closeModal(),
  speed: v => { if (G.lock) { toast(G.visit ? '參觀緊隔籬，時間停咗' : '落手做緊，時間停咗'); return; } v = +v; if (!v) G.paused = !G.paused; else { G.speed = v; G.paused = false; } },
  jump: () => { if (G.lock) { toast('時間停咗'); return; } jumpKey(); },
  openP: v => { if (G.panel && G.panel.id === v) { G.panel = null; renderPanel(); } else openP(v); },
  closeP: () => { G.panel = null; renderPanel(); }, sub: v => { G.panel.sub = v; UIC.panel = ''; },
  settings: () => modal(settingsHTML()), camReset: () => { camFocus(); closeModal(); }, saveNow: () => { save(); toast('已存檔'); },
  upVis: v => { G.upVis = v; }, front: v => { G.showFront = +v; },
  set: (v, b) => { const k = b.dataset.k; if (k === 'ot') { G.s.ot = +v; glog((+v ? '准' : '唔准') + '倉務同司機超時', 'staff', { toast: 1 }); } if (k === 'noNew') { G.s.noNew = +v ? 0 : 1; glog(+v ? '重新接新客' : '暫停接新客', 'cust', { toast: 1 }); } if (k === 'autoSub') { G.autoSub = +v; G.s.autoSub = +v; } if (k === 'week5') { G.s.week5 = +v; glog((+v ? '改做五日工作周：每人星期一至六多一日輪休' : '改返六日工作周：星期日放') + '（今日起生效）', 'staff', { toast: 1 }); const x = G.day % 7; G.restToday = {}; G.s.staff.forEach(p => { if (isRest(p, x)) G.restToday[p.name] = 1; }); } if (k === 'autoPlan') { G.plan.auto = +v; if (+v) { buildPlan(G.plan.day); glog('自動排程開返，送貨重新排過', 'order'); } } },
  replan: () => { buildPlan(G.plan.day); glog('送貨重新自動排過', 'order'); },
  custOpen: v => { G.cSel = +v; openP('cust', 'file'); }, cFilt: v => { G.cFilt = v; },
  consent: (v, b) => { const c = G.custs.find(x => x.id === +v); c.consent[b.dataset.k] = c.consent[b.dataset.k] ? 0 : 1; glog(c.name + ' 私隱設定：' + b.textContent.split('：')[0] + (c.consent[b.dataset.k] ? '改做同意' : '改做未同意'), 'cust'); },
  cv: v => { G.cvs = genCVs(v); }, hire: v => hireCV(G.cvs[+v]), buyVeh: v => buyVeh(v),
  rest: (v, b) => { G.s.staff[+b.dataset.k].rest = +v; },
  dismissQ: v => { const p = G.s.staff[+v], sv = severance(p); modal('<h2>請走 ' + esc(p.name) + '？</h2><p>' + ROLES[p.role].name + '，年資 ' + p.yrs + ' 年。要畀一個月代通知金 ' + fmt$(p.pay) + (sv ? '，同埋遣散費 ' + fmt$(sv) : '') + '。其他同事士氣會跌。</p><div class="mbtns"><button class="pill" data-act="closeM">唔好</button><button class="pill pri" data-act="dismissDo" data-v="' + v + '">確定請走</button></div>'); },
  dismissDo: v => { dismiss(+v); closeModal(); }
};
document.addEventListener('click', e => {
  if (MODE === 'sandbox') { const b = e.target.closest('[data-act="toTitle"]'); if (b) { ACT.toTitle(); } return; }
  const b = e.target.closest('[data-act]'); if (!b || b.disabled || b.tagName === 'SELECT') return;
  const f = ACT[b.dataset.act]; if (f) { f(b.dataset.v, b); UIC.panel = ''; PDOWN = 0; if (MODE === 'game') renderGameUI(); }
});
document.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.act === 'cSel') { G.cSel = +t.value; UIC.panel = ''; renderPanel(); } });
document.addEventListener('keydown', e => {
  if (MODE !== 'game' || !G || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (G.lock && (e.key === ' ' || ['1', '2', '3', '4'].includes(e.key))) { e.preventDefault(); return; }
  if (e.key === ' ') { e.preventDefault(); G.paused = !G.paused; }
  else if (['1', '2', '3', '4'].includes(e.key)) { G.speed = [1, 3, 10, 30][+e.key - 1]; G.paused = false; }
  else if (e.key === 'Escape') { if (G.evCur) return; if (document.getElementById('modal').classList.contains('show')) closeModal(); else modal(settingsHTML()); }
});
/* 拖站 */
document.addEventListener('dragstart', e => { const li = e.target.closest && e.target.closest('[data-oid]'); if (!li) return; G.drag = +li.dataset.oid; e.dataTransfer.setData('text/plain', li.dataset.oid); e.dataTransfer.effectAllowed = 'move'; });
document.addEventListener('dragend', () => { if (G) G.drag = 0; });
document.addEventListener('dragover', e => { if (e.target.closest && (e.target.closest('[data-drop]') || e.target.closest('[data-oid]'))) e.preventDefault(); });
document.addEventListener('drop', e => {
  if (!G || !G.drag) return; const to = e.target.closest('[data-oid]'), tk = e.target.closest('[data-drop]'); if (!tk) return; e.preventDefault();
  const oid = G.drag; G.drag = 0; const ti = +tk.dataset.drop, before = to && +to.dataset.oid !== oid ? +to.dataset.oid : null; moveStop(oid, ti, before); UIC.panel = ''; renderPanel();
});
/* 撳員工 */
(function () { let d0 = null; document.addEventListener('pointerdown', e => { if (e.target.id === 'cv') d0 = [e.clientX, e.clientY]; }); document.addEventListener('pointerup', e => {
  if (!d0 || e.target.id !== 'cv' || MODE !== 'game') return; const moved = Math.hypot(e.clientX - d0[0], e.clientY - d0[1]); d0 = null; if (moved > 5) return;
  const f = pickFig(e.clientX, e.clientY); if (!f) return; toast(f.p.name + (f.owner ? '' : '（' + ROLES[f.p.role].name + '）') + '：' + figSay(f));
}); })();
function figSay(f) {
  const r = f.owner ? (ownerTask(G.t) || 'office') : f.p.role, t = G.t;
  if (r === 'picker' || r === 'pick') { const o = G.orders.find(x => x.picker === (f.owner ? '你' : f.p.name) && x.st === 'ok'); return o ? '執緊 ' + (G.custs.find(c => c.id === o.cid) || {}).name + ' 張單，' + o.lines + ' 行' : '執完手上啲單，等下一批'; }
  if (r === 'driver' || r === 'helper' || r === 'drive') return '準備出車，今朝 ' + (G.plan ? G.plan.trucks[0].stops.length : 0) + ' 個站';
  if (r === 'clerk' || r === 'office') { const n = G.orders.filter(o => o.day === G.day && o.st === 'in').length; return n ? '仲有 ' + n + ' 張單未處理' + (lvlOf(G.s, 'ord') >= 2 ? '，AI 出咗草稿等我確認' : '，逐張抄緊') : t >= 840 && t < CUTOFF ? '等緊落單' : '對緊送貨單'; }
  if (r === 'acct') return '對緊轉數快入帳，逾期客 ' + Math.round(G.s.overdueN) + ' 間';
  if (r === 'sales') return '打緊電話問熟客下星期要乜';
  if (r === 'buyer') return '同供應商傾緊價，凍肉又加價';
  return '做緊嘢';
}

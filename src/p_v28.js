/* ---------- v0.28.0：就快過期貨嘅預設處理步驟 ----------
   用戶 12-06：「存貨快到期的時候你替我預設一個處理步驟，可以二手清場或者拿給員工當福利等」
   每晚 21:00 用完貨之後，逐批睇：到期前賣唔晒嘅（多出嚟嘅量），按次序做：
   1. 熟客七折（營業 WhatsApp 通知熟客，每日賣到一部分）
   2. 清貨商三折（即日清晒；冰鮮、豆腐、菜呢類短期貨清貨商唔收）
   3. 到期前一日仲剩：員工福利（士氣）或者捐食物銀行（口碑），或者唔做
   4. 過期一定報廢，唔准賣、唔准送
   收返嘅錢入帳「即將過期貨清貨收入」；數字全部係估。 */
const EXP_STEPS = [
  ['disc', '熟客七折', '到期前 1–14 日開始（短期貨 1 日、一個月內嘅貨 3 日、長期貨 14 日），營業 WhatsApp 通知熟客，每日大約賣到多出嚟嘅四成（有客服 AI L2 六成）。每批用營業 5 分鐘。'],
  ['job', '清貨商三折', '到期前 3 日仍然賣唔晒就成批賣畀清貨商，即日清，收三成。只限凍貨、乾貨、醬料同長期奶類；冰鮮、豆腐、菜、鮮奶清貨商唔收。'],
  ['last', '最後一日', '到期前一日仲有剩：']
];
const EXP_LAST = [['staff', '員工福利', '分畀同事拎返屋企，唔收錢；同事士氣加少少（每星期最多 +3）'], ['donate', '捐食物銀行', '要預早一日通知；唔收錢，口碑加少少（每星期最多 +1）；實物捐贈一般唔可以扣利得稅'], ['none', '唔處理', '留到過期報廢']];
function expPol() { skuInit(); const S = G.sku; S.pol = S.pol || { disc: 1, job: 1, last: 'staff' }; return S.pol; }
function expWarn(x) { return x.life <= 7 ? 1 : x.life <= 30 ? 3 : 14; }
function expJobOK(x) { return x.life > 7; }
function expRun() { const S = G.sku, P = expPol(), n = skuDay(), cs2 = lvlOf(G.s, 'cs') >= 2, sold = [], H = S.hx = S.hx || { disc: [0, 0], job: [0, 0], staff: [0, 0], donate: [0, 0], min: 0 };
  let moUp = 0, repUp = 0;
  SKU.forEach(x => { const dem = skuDem(x, n); S.b[x.id].forEach(b => { const d = b.exp - G.day; if (d < 1 || b.q <= 0) return;
    const use = Math.floor(dem * d * 0.8), extra = b.q - use; if (extra <= 0) return; let left = extra; const go = (k, q, rate) => { if (q <= 0) return; q = Math.min(q, left); left -= q; b.q -= q; const v = Math.round(q * x.val * rate); H[k][0] += q; H[k][1] += v; sold.push({ k, n: x.n, q, u: x.u, v }); return v; };
    if (P.disc && d <= expWarn(x)) { go('disc', Math.max(1, Math.round(extra * (cs2 ? 0.6 : 0.4))), 0.7); H.min += 5; }
    if (P.job && expJobOK(x) && d <= 3 && left > 0) go('job', left, 0.3);
    if (d === 1 && left > 0 && P.last !== 'none') { const k = P.last; go(k, left, 0); if (k === 'staff') moUp++; else repUp++; } }); S.b[x.id] = S.b[x.id].filter(b => b.q > 0); });
  if (!sold.length) return;
  const money = sold.reduce((a, s) => a + s.v, 0); if (money > 0) oneOff(G.s, money, '即將過期貨清貨收入');
  const wkMo = S.wkMo = S.wkMo || 0, wkRep = S.wkRep = S.wkRep || 0;
  if (moUp && wkMo < 3) { const a = Math.min(1, 3 - wkMo); moraleAdd(a, '公司分快到期嘅貨畀同事'); S.wkMo += a; }
  if (repUp && wkRep < 1) { const a = Math.min(0.5, 1 - wkRep); G.s.rep = Math.min(100, G.s.rep + a); S.wkRep += a; }
  const nm = { disc: '熟客七折', job: '清貨商三折', staff: '員工福利', donate: '捐食物銀行' };
  glog('就快過期貨：' + sold.slice(0, 4).map(s => s.n + ' ' + s.q + ' ' + s.u + nm[s.k] + (s.v ? '（' + fmtK(s.v) + '）' : '')).join('；') + (sold.length > 4 ? ' 等 ' + sold.length + ' 批' : '') + (money ? '，合共收返 ' + fmtK(money) : ''), 'stock'); }
skuUse = function () { expPol(); _skuUseOnly28(); expRun(); _skuDead28(); };   /* 先用貨，再處理就快過期，最後報廢已過期 */
/* 拆開舊 skuUse：用貨同報廢分開，等處理步驟夾喺中間 */
function _skuUseOnly28() { const S = G.sku, n = skuDay(), wh = lvlOf(G.s, 'wh') >= 2, fifo = wh ? 0.97 : 0.75;
  SKU.forEach(x => { let need = skuDem(x, n); const B = S.b[x.id].sort((a, b) => a.exp - b.exp); while (need > 0 && B.length) { const ok = grng(G.day * 7 + need + x.id.length)() < fifo, bt = ok ? B[0] : B[B.length - 1]; S.fifo[0]++; if (ok) S.fifo[1]++; const u = Math.min(need, bt.q); bt.q -= u; need -= u; S.b[x.id] = B.filter(y => y.q > 0); B.splice(0, B.length, ...S.b[x.id]); } }); }
function _skuDead28() { const S = G.sku, wh = lvlOf(G.s, 'wh') >= 2;
  SKU.forEach(x => { const B = S.b[x.id], dead = B.filter(b => b.exp <= G.day && b.q > 0); dead.forEach(b => { const v = b.q * x.val; S.waste += v; S.wl.unshift({ day: G.day, n: x.n, q: b.q, u: x.u, v }); if (S.wl.length > 30) S.wl.pop(); glog(x.n + ' ' + b.q + ' ' + x.u + '過期報廢（' + fmtK(v) + '）' + (wh ? '' : '：冇掃碼，舊貨冇先出'), 'stock'); }); S.b[x.id] = B.filter(b => !(b.exp <= G.day)); }); }
const _skuWeek28 = skuWeek; skuWeek = function () { _skuWeek28(); if (!G.sku) return; const S = G.sku; S.hxW = S.hx || null; S.hx = null; S.wkMo = 0; S.wkRep = 0; };
const _wh28 = weekHooks; weekHooks = function (when) { _wh28(when); if (when !== 'pre' || !G || G.title || !G.sku || !G.sku.hxW) return; G.s.segH = (G.s.segH || 0) + G.sku.hxW.min / 60; };   /* 熟客七折用營業時間 */
function expCardHTML() { const P = expPol(), W = G.sku.hxW, H = G.sku.hx;
  const r = (k, t) => { const a = (H && H[k]) || [0, 0], b = (W && W[k]) || [0, 0]; return '<span>' + t + '：今週 ' + a[0] + ' 件' + (a[1] ? '（' + fmtK(a[1]) + '）' : '') + ' · 上週 ' + b[0] + ' 件' + (b[1] ? '（' + fmtK(b[1]) + '）' : '') + '</span>'; };
  return '<div class="stcard expcard"><b>就快過期點處理（每晚 21:00 自動做）</b><p class="hint">只處理到期前<b>賣唔晒</b>嘅量（存量減到期前預計用量），照次序做。過期嘅一定報廢，唔賣、唔送。</p><ol class="expsteps">' +
    EXP_STEPS.map(s => '<li><label><input type="checkbox" class="expchk" data-k="' + s[0] + '"' + (s[0] === 'last' ? ' disabled checked' : P[s[0]] ? ' checked' : '') + '> <b>' + s[1] + '</b></label> <small>' + s[2] + '</small>' +
      (s[0] === 'last' ? '<div class="expl">' + EXP_LAST.map(o => '<button class="mini' + (P.last === o[0] ? ' on' : '') + '" data-act="expLast" data-v="' + o[0] + '" title="' + o[2] + '">' + o[1] + '</button>').join(' ') + '<small> ' + (EXP_LAST.find(o => o[0] === P.last) || EXP_LAST[0])[2] + '</small></div>' : '') + '</li>').join('') +
    '<li><b>過期</b> <small>報廢（帳目損耗）</small></li></ol><div class="expres">' + r('disc', '熟客七折') + r('job', '清貨商') + r('staff', '員工福利') + r('donate', '捐出') + '</div>' +
    '<p class="hint">留意：減價清貨收返嘅錢係額外入帳；帳目入面嘅損耗仍然由引擎按類別計，所以呢度幫你嘅係「收返幾多」，唔係少報廢幾多（估）。食物銀行一般要求貨仲有一兩日先收。</p></div>'; }
const _skuHTML28 = skuHTML; skuHTML = function () { const h = _skuHTML28(); const i = h.indexOf('<div class="tw">'); return i < 0 ? h + expCardHTML() : h.slice(0, i) + expCardHTML() + h.slice(i); };
Object.assign(ACT, { expLast: v => { expPol().last = v; glog('就快過期：最後一日改做「' + EXP_LAST.find(o => o[0] === v)[1] + '」', 'stock', { toast: 1 }); } });
document.addEventListener('change', e => { const t = e.target; if (!t.classList || !t.classList.contains('expchk')) return; const P = expPol(); P[t.dataset.k] = t.checked ? 1 : 0; glog('就快過期：' + EXP_STEPS.find(s => s[0] === t.dataset.k)[1] + (t.checked ? '開' : '關'), 'stock'); });
/* 手動「七折清貨」掣都入帳 */
ACT.skuClear = (v, b) => { const x = SKU.find(y => y.id === b.dataset.k), B = G.sku && G.sku.b[b.dataset.k]; if (!x || !B) return; const bt = B.find(y => y.exp === +v); if (!bt) return; const amt = Math.round(bt.q * x.val * 0.7); B.splice(B.indexOf(bt), 1);
  oneOff(G.s, amt, '即將過期貨清貨收入'); const H = G.sku.hx = G.sku.hx || { disc: [0, 0], job: [0, 0], staff: [0, 0], donate: [0, 0], min: 0 }; H.disc[0] += bt.q; H.disc[1] += amt; H.min += 5; glog(x.n + ' ' + bt.q + ' ' + x.u + ' 七折清貨，收返 ' + fmtK(amt), 'stock', { toast: 1 }); };
if (typeof FKW === 'object') FKW['stock.sku'] += ' 就快過期 清貨商 二手 員工福利 食物銀行 捐';

/* ---------- v0.28.1：右上「今日 ±$」講清楚 ----------
   用戶 12-06：「“今日 +”是什麽算了什麽」
   其實係今個星期嘅現金變動（收數 − 付貨款 − 開支 − 錯單補送 + 一次性收支）÷ 7，每日 18:00 收工行一格；唔係利潤，亦唔係今日真係收咗幾多。
   而家寫「本週每日」，滑鼠移過見拆分。 */
function cashWkTip() { const h = G.s.hist[G.s.hist.length - 1]; if (!h || !G.cash0 && G.cash0 !== 0) return '';
  const f = v => (v >= 0 ? '+' : '−') + fmtK(Math.abs(v)), oo = h.oneoff || 0, apPay = h.apPay || 0, coll = h.coll || 0, opex = h.opex || 0, err = Math.max(0, coll - apPay - opex - (h.cf || 0));
  const H = G.s.hist, p = H.length > 1 ? H[H.length - 2] : null, bridge = p ? '\n\n點解同利潤唔同：本週利潤 ' + f(h.profit) + '；應收帳' + (h.ar <= p.ar ? '少咗（收返舊數，現金多咗）' : '多咗（客未畀錢，現金少咗）') + ' ' + f(p.ar - h.ar) + '；欠供應商' + (h.ap >= p.ap ? '多咗（遲啲先畀，現金多咗）' : '少咗（還咗貨款）') + ' ' + f(h.ap - p.ap) + '；存貨' + (h.inv <= p.inv ? '少咗（入少咗貨）' : '多咗（入多咗貨）') + ' ' + f(p.inv - h.inv) + '。' + (h.profit < 0 && G.s.cash > G.cash0 ? '\n\n注意：現金升緊但利潤係負數，即係靠收舊數、壓低存貨或者遲畀供應商頂住，呢啲用完就會跌返。' : '') : '';
  return '今個星期現金點變（引擎每星期計一次，每日 18:00 收工行七分一）：收客數 ' + f(coll) + '；付供應商貨款 ' + f(-apPay) + '；人工租金車等開支 ' + f(-opex) + (err > 1 ? '；錯單補送 ' + f(-err) : '') + (oo ? '；一次性（買賣車、部署 AI、遣散、清貨等）' + f(oo) : '') + '。合共 ' + f(G.s.cash - G.cash0) + '，即每日 ' + f(todayDelta()) + '。呢個係現金，唔係利潤：客月結 30–60 日先畀錢，貨款同人工就要即刻畀。' + bridge; }
const _hudTR281 = hudTR; hudTR = function () { const h = _hudTR281.apply(this, arguments); if (G.visit) return h; const tip = esc(cashWkTip());
  return h.replace('<div class="kpi', '<div title="' + tip + '" class="kpi').replace('>今日 ', '>本週每日 ').replace(/(本週每日 \+[^<]*)<\/i>/, (m, x) => { const l = G.s.hist[G.s.hist.length - 1]; return x + (l && l.profit < 0 ? '<em class="cashwarn">（利潤負）</em>' : '') + '</i>'; }); };

/* ---------- v0.28.4：拎走街道環境聲 ----------
   用戶 12-07：「把這個音效給拿掉或者大幅減少出現的頻率」（amb_street.mp3，28 秒循環，日間 0.9、夜晚 0.35 音量一直播）
   而家唔再播；落雨、凍房壓縮機、寫字樓、倒車聲照舊。要攞返就喺 AMB_OFF 刪走 street。 */
const AMB_OFF = { street: 1 };
const _ambTarget284 = ambTarget; ambTarget = function () { const T = _ambTarget284.apply(this, arguments); Object.keys(AMB_OFF).forEach(k => { if (AMB_OFF[k]) T[k] = 0; }); return T; };

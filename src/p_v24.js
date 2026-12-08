/* v0.24.0：服務展示（用你間公司開局、崗位診斷報告、AI 持續維護、同行比較同成績卡、試作案例、換店名同主色、三分鐘挑戰、已有 ERP、單據流）
   用戶：「那你替我想想還有什麽能改善的，比較我是賣一些服務的」→「先幫我繼續把游戲按你所的全做了吧」（連埋上一輪 ERP 嘅建議） */

/* 聯絡資料：用戶未畀，留空就唔顯示聯絡方式（`CTA.contact` 填咗先出） */
const CTA = { name: 'HOS LAB · AI 實作', line: '小店 AI 崗位診斷、小型自動化試作、持續維護同優化', contact: '' };
function ctaHTML() { return '<div class="ctab"><b>想喺你真間公司試？</b><span>' + CTA.name + '：' + CTA.line + '。' + (CTA.contact ? '聯絡：' + esc(CTA.contact) : '') + '</span><small>遊戲數字係模擬同估算；真公司要先量一次而家每張單用幾耐、錯幾多，先揀一個位試兩至四星期。</small></div>'; }

/* ---------- 換店名同主色（宣傳小遊戲樣板） ---------- */
const BRAND_COL = [['', '預設藍'], ['#0ca30c', '綠'], ['#d95926', '橙'], ['#b4532a', '紅啡'], ['#7c3aed', '紫'], ['#0f766e', '青']];
const _shopName24 = shopName; shopName = function () { return G && !G.visit && G.brand && G.brand.name ? G.brand.name : _shopName24(); };
function brandApply() { const c = G && !G.title && G.brand && G.brand.col; [document.documentElement, document.body].forEach(el => { if (!el) return; if (c) { el.style.setProperty('--s1', c); el.style.setProperty('--acc', c); } else { el.style.removeProperty('--s1'); el.style.removeProperty('--acc'); } }); }
function brandHTML() { if (!G || G.title) return ''; const b = G.brand || {};
  return '<div class="savebox brandbox"><b>換店名同主色</b><span class="hint">示範畀客睇：用佢間舖個名同顏色，即刻變成佢自己嘅小遊戲。</span><input id="brandName" maxlength="16" placeholder="' + esc(_shopName24()) + '" value="' + esc(b.name || '') + '"><span class="seg">' + BRAND_COL.map(c => '<button data-act="brandCol" data-v="' + c[0] + '" aria-pressed="' + ((b.col || '') === c[0]) + '"><i class="bcol" style="background:' + (c[0] || '#3987e5') + '"></i>' + c[1] + '</button>').join('') + '</span><span class="seg"><button data-act="brandSet">套用店名</button><button data-act="brandReset">還原</button></span></div>'; }
function brandRefresh() { brandApply(); for (const k in UIC) delete UIC[k]; if (W3.ok && G && !G.title) { buildShop(); } }
Object.assign(ACT, {
  brandCol: v => { G.brand = Object.assign({}, G.brand, { col: v }); brandRefresh(); modal(settingsHTML()); },
  brandSet: () => { const i = document.getElementById('brandName'), n = i ? i.value.trim().slice(0, 16) : ''; G.brand = Object.assign({}, G.brand, { name: n }); brandRefresh(); toast(n ? '店名改咗做「' + n + '」' : '用返原本店名'); modal(settingsHTML()); },
  brandReset: () => { G.brand = null; brandRefresh(); modal(settingsHTML()); }
});
const _settings24 = settingsHTML; settingsHTML = function () { return _settings24() + brandHTML(); };

/* ---------- 用你間公司開局 ---------- */
const MC_ROLES = [['clerk', '文員'], ['sales', '營業'], ['buyer', '採購'], ['acct', '會計'], ['picker', '倉務'], ['driver', '司機'], ['helper', '跟車']];
const MC_VEH = [['dual', '雙溫車'], ['truck', '凍車'], ['chill', '冷車'], ['dry', '常溫貨車'], ['van', '客貨 van']];
function myCoHTML() { const S = SCEN.family, cnt = r => S.staff.filter(p => p.role === r).length, vc = k => S.veh.filter(v => v === k).length;
  const num = (id, lab, v, mx) => '<label class="mcf"><span>' + lab + '</span><input type="number" id="' + id + '" min="0" max="' + (mx || 999) + '" value="' + v + '"></label>';
  return '<h2>用你間公司開局</h2><p class="hint">入你間批發行大概嘅數，遊戲按你嘅規模開一局，跑落去就知邊啲崗位交畀 AI 最抵。資料只喺你部機（瀏覽器），唔會上傳。數字唔使準，大概就得。</p>' +
    '<div class="mcg"><div><h3>公司</h3><label class="mcf"><span>店名</span><input id="mc_name" maxlength="16" placeholder="例如：XX 凍肉食品"></label>' + num('mc_cash', '而家現金（萬）', 50, 5000) +
    '<label class="mcf ck"><input type="checkbox" id="mc_erp"><span>已經有 ERP（開單、開發票）</span></label><label class="mcf ck"><input type="checkbox" id="mc_drive" checked><span>老闆自己都會揸車</span></label></div>' +
    '<div><h3>人手</h3>' + MC_ROLES.map(r => num('mc_r_' + r[0], r[1], cnt(r[0]), 60)).join('') + '</div>' +
    '<div><h3>車</h3>' + MC_VEH.map(v => num('mc_v_' + v[0], v[1], vc(v[0]), 30)).join('') + '</div>' +
    '<div><h3>客（間）</h3>' + CTYPE.map(c => num('mc_c_' + c.id, c.name, S.cust[c.id] || 0, 900)).join('') + '</div></div>' +
    '<p class="hint">遊戲會按客數揀最接近嘅基本設定（25 間左右當一人公司、50–220 間當家族老店、再多當中型分銷商），租金、倉大細、地區跟嗰個設定。</p>' +
    '<div class="mbtns"><button class="pill" data-act="closeM">取消</button><button class="pill pri" data-act="myCoGo">開局</button></div>'; }
function myCoGo() { const v = id => Math.max(0, Math.round(+((document.getElementById(id) || {}).value) || 0)), ck = id => !!(document.getElementById(id) || {}).checked;
  const cust = {}; let tot = 0; CTYPE.forEach(c => { const n = v('mc_c_' + c.id); if (n > 0) { cust[c.id] = n; tot += n; } });
  if (tot < 5) { toast('最少要有 5 間客'); return; }
  const veh = []; MC_VEH.forEach(x => { for (let i = 0; i < v('mc_v_' + x[0]); i++) veh.push(x[0]); }); if (!veh.length) { toast('最少要有一架車'); return; }
  const staff = []; MC_ROLES.forEach(r => { const n = v('mc_r_' + r[0]); for (let i = 0; i < n; i++) staff.push(P(r[1] + (n > 1 ? ' ' + (i + 1) : ''), r[0], ROLES[r[0]].pay, 1 + (i * 3 + r[0].length) % 12)); });
  let drive = ck('mc_drive'); if (!staff.some(p => p.role === 'driver') && !drive) { drive = true; toast('冇司機，當老闆自己揸車'); }
  const base = tot <= 50 ? 'solo' : tot <= 220 ? 'family' : 'mid', S = SCEN[base], keep = {}, name = ((document.getElementById('mc_name') || {}).value || '').trim().slice(0, 16), cash = v('mc_cash') * 10000;
  ['shop', 'cash', 'cust', 'staff', 'veh', 'vAge', 'erp', 'owner'].forEach(k => keep[k] = S[k]);
  Object.assign(S, { shop: name || keep.shop, cash: cash || keep.cash, cust, staff, veh, vAge: veh.map((x, i) => 4 + (i * 3) % 8), erp: ck('mc_erp') ? 1 : 0, owner: Object.assign({}, S.owner, { drive: drive ? 1 : 0 }) });
  closeModal(); try { TSEL = base; startGame(base); } finally { Object.assign(S, keep); }
  G.brand = name ? { name } : null; G.myCo = { base, tot, staff: staff.length, veh: veh.length, erp: ck('mc_erp') }; brandApply(); save();
  glog('用你間公司開局：' + tot + ' 間客、' + staff.length + ' 個員工、' + veh.length + ' 架車（按「' + S.name + '」嘅租金同倉）', 'misc'); }
Object.assign(ACT, { myCo: () => modal(myCoHTML()), myCoGo: () => myCoGo() });

/* 主選單：加「用你間公司開局」同「三分鐘挑戰」 */
const _titleRender24 = titleRender; titleRender = function () { _titleRender24(); const t = document.getElementById('tslots'); if (!t || document.getElementById('tsvc')) return;
  t.insertAdjacentHTML('afterend', '<div id="tsvc"><button class="pill" data-act="myCo"><b>用你間公司開局</b><small>入人數、車、客，玩完出崗位診斷</small></button><button class="pill" data-act="chGo"><b>三分鐘挑戰</b><small>今晚排車，同 AI 比</small></button></div>'); };

/* ---------- AI 持續維護 ---------- */
const AIM = { none: ['冇人理', '唔使錢；但菜單、貨名、客人寫法轉咗冇人更新，部署 8 週後效果每週跌 1.5%'], staff: ['員工兼顧', '文員每個 L2 以上崗位每週用 1 個鐘睇錯誤、更新貨品表；效果每週跌 0.6%'], pro: ['外判維護', '每月 $800 起（第一個 L2 以上崗位），之後每個 $400；定期更新同測試，效果唔跌'], adv: ['兼職 AI 顧問', '每月 $3,000 底，每個 L2 以上崗位加 $300（估）；除咗維護，仲會幫你壓低 AI 月費兩成、建置費少一成半、部署快一週、磨合期由 4 週縮到 2 週'] };
function aiMaint() { return (G && G.s && G.s.aiMaint) || 'none'; }
function driftRows() { return ALLD.filter(d => lvlOf(G.s, d.id) >= 1).map(d => ({ d, k: aiDrift(G.s, d.id) })); }
function maintHTML() { const m = aiMaint(), R = driftRows(), n = aiOnN(G.s);
  return '<div class="stcard maintc"><b>AI 持續維護</b> ' + seg2('aiMaint', m, Object.keys(AIM).map(k => [k, AIM[k][0]])) + '<p class="hint">' + AIM[m][1] + '。AI 唔係裝完就一世：貨名、價錢、客人寫法、供應商模型都會變，冇人跟效果會慢慢跌（數字估）。</p>' +
    (R.length ? '<div class="mtl">' + R.map(x => '<span class="' + (x.k > 0.15 ? 'bad' : x.k > 0.02 ? 'warn' : '') + '">' + x.d.name + ' L' + lvlOf(G.s, x.d.id) + '：效果剩 ' + Math.round((1 - x.k) * 100) + '%</span>').join('') + '</div>' : '<small>未有部署 AI。</small>') +
    (m !== 'pro' && m !== 'adv' && R.some(x => x.k > 0) ? '<button class="mini" data-act="aiFix">做一次大檢查（$3,000，效果回復）</button>' : '') + (m === 'pro' || m === 'adv' ? '<small>而家每月 ' + fmt$(aimFee(G.s)) + '（' + n + ' 個崗位）</small>' : '') + (m === 'adv' ? advSaveHTML() : '') + '</div>'; }
Object.assign(ACT, { aiFix: () => { oneOff(G.s, -3000, 'AI 大檢查同更新（估）'); G.s.aiFix = G.s.week; glog('做咗一次 AI 大檢查：更新貨品表、睇返錯誤，效果回復', 'ai', { toast: 1 }); } });
const _set24 = ACT.set; ACT.set = (v, b) => { const k = b && b.dataset.k;
  if (k === 'aiMaint') { G.s.aiMaint = v; glog('AI 維護改做「' + AIM[v][0] + '」', 'ai', { toast: 1 }); return; }
  if (k === 'erp') { const on = +v ? 1 : 0; if (on === (G.s.erp ? 1 : 0)) return; G.s.erp = on; if (on) oneOff(G.s, -ERP_SETUP, 'ERP 上線（設定同匯入資料，估）'); glog(on ? 'ERP 上線：對存貨開單、開發票改由系統做（下星期一起計工時）' : '停用 ERP：返做人手開單同開發票', 'money', { toast: 1 }); return; }
  return _set24(v, b); };
let driftWarnW = -9; const _wh24 = weekHooks; weekHooks = function (when) { _wh24(when); if (when !== 'pre' || !G || G.title) return; try {
  const R = driftRows().filter(x => x.k > 0.15); if (R.length && G.s.week - driftWarnW >= 4) { driftWarnW = G.s.week; glog('AI 冇人跟：' + R.map(x => x.d.name + '（效果剩 ' + Math.round((1 - x.k) * 100) + '%）').join('、') + '。例如新貨名讀錯、舊價錢冇更新。可以喺 AI › 總覽做大檢查或者改維護方式。', 'ai', { toast: 1 }); }
  if (G.sh) G.sh.erp = G.s.erp; } catch (e) { } };
const _aiBody24 = PBODY.ai; PBODY.ai = sub => { const h = _aiBody24(sub); if (!sub || sub === 'ov') return maintHTML() + h; if (CASES[sub]) return h + caseHTML(sub); return h; };

/* ---------- ERP ---------- */
const ERP_SETUP = 25000;
function erpCard() { const s = G.s, on = !!s.erp, base = SCEN[s.sc].erpBase, n = s.staff.filter(p => ROLES[p.role] && ROLES[p.role].pool === 'office').length + 1;
  return '<div class="stcard"><b>ERP 系統</b> ' + seg2('erp', on ? 1 : 0, [[1, '有'], [0, '冇']]) + '<p class="hint">ERP 係公司嘅帳本同單據系統：開送貨單、對存貨、開發票、記應收。佢做嘅係「記錄」：' + (on ? '而家對貨開單同開發票由系統做，' : '') + '但餐廳 WhatsApp、手寫單相、電話仍然要文員逐張打入去；邊間客拖數、聽朝點排車，都要人睇。AI 嘅位就係 ERP 前（讀單）、ERP 後（報表變提醒）同中間嘅決定（排車、追數次序），唔使換走 ERP。</p>' +
    '<small>' + (base ? '呢間行本身有舊 ERP（遊戲校正已計）。' : '') + '每月約 ' + fmt$(n * ERP_USER) + '（' + n + ' 個用戶 × $' + ERP_USER + '，估）' + (on ? '' : '；上線一次 ' + fmt$(ERP_SETUP)) + '；開單同開發票工時少約 25%、35%（估）。</small></div>'; }
const _ops24 = opsHTML; opsHTML = function () { const h = _ops24.apply(this, arguments), o = obsCard(); return h.indexOf(o) === 0 ? o + erpCard() + h.slice(o.length) : erpCard() + h; };
const _orderSteps24 = orderSteps; orderSteps = function (o) { const S = _orderSteps24.apply(this, arguments); if (!G.s.erp || SCEN[G.s.sc].erpBase) return S;
  S.forEach(x => { if (x.n === '對貨、開送貨單' || x.n === '開發票、對數') { const k = x.n === '對貨、開送貨單' ? ERP_K.buy : ERP_K.ar; x.m0 *= k; x.m *= k; if (lvlOf(G.s, x.dept) < 2) { x.md = ['ERP 自動、人覆核', 'm']; x.why = x.n === '對貨、開送貨單' ? 'ERP 對存貨、開送貨單，文員睇一眼' : 'ERP 開發票，會計覆核；對數仍然要人'; } else x.why = 'ERP 加 AI：' + x.why; } }); return S; };

/* ---------- 一張單嘅單據流 ---------- */
function docsHTML(o) { const c = custOf(o) || {}, s = G.s, dd = o.day + 1, erp = !!s.erp, arAI = lvlOf(s, 'ar') >= 2, ordAI = !!o.ai, past = st => ['ok', 'picked', 'out', 'done', 'late', 'undel'].indexOf(o.st) >= ['ok', 'picked', 'out', 'done', 'late', 'undel'].indexOf(st);
  const who = (t, k) => '<em class="dw ' + k + '">' + t + '</em>', del = o.st === 'done' || o.st === 'late', term = c.term || 0;
  const D = [
    { n: '銷售單', no: 'SO-' + o.id, w: ordAI ? who('AI 讀單、文員確認', 'a') : who(o.by === 'AI' ? 'AI' : '文員手打', 'h'), t: past('ok') ? dateStr(o.day) + ' ' + hm(o.proc || o.at) : '未入單', d: CHAN[o.ch].name + ' · ' + o.lines + ' 行 · ' + fmt$(o.val) },
    { n: '送貨單', no: 'DN-' + o.id, w: erp ? who('ERP 開、人覆核', 'm') : who('文員開', 'h'), t: past('picked') ? dateStr(o.day) + ' 23:00' : '截單先開', d: del ? '客簽收 ' + hm(o.arr || o.eta) + (o.truck !== undefined ? ' · ' + (o.truck + 1) + ' 號車' : '') : o.st === 'undel' ? '冇送到' + (o.redo2 ? '，改聽日' : '') : '未送' },
    { n: '發票', no: 'INV-' + o.id, w: arAI ? who('AI 自動開、會計抽查', 'a') : erp ? who('ERP 開、會計覆核', 'm') : who('會計手開', 'h'), t: del ? dateStr(dd) + ' ' + (arAI || erp ? hm(o.arr || o.eta) : '18:00') : '送到先開', d: fmt$(o.val) + (o.err ? ' · 錯單要出更正單' : '') },
    { n: '收款', no: 'RC-' + o.id, w: arAI ? who('AI 對銀行入數、出追數提醒', 'a') : who('會計對數', 'h'), t: !del ? '–' : !term ? dateStr(dd) + ' 貨到收' : dateStr(dd + term) + ' 到期', d: !term ? (del ? '現金已收' : '貨到收') : payTxt(c) }
  ];
  return '<h3>單據流</h3><p class="hint">一張單喺系統入面係四張單據：邊個開、幾時開、AI 幫咗邊格。真 ERP 會逐張記低同可以追查；遊戲嘅錢仍然按每星期計（估）。</p><div class="docs">' + D.map((x, i) => '<div class="doc"><small>' + (i + 1) + ' · ' + x.no + '</small><b>' + x.n + '</b>' + x.w + '<span>' + x.t + '</span><i>' + x.d + '</i></div>').join('<span class="darr">›</span>') + '</div>'; }
const _orderDetail24 = orderDetailHTML; orderDetailHTML = function (id) { const h = _orderDetail24.apply(this, arguments), o = G.orders.find(x => x.id === +id); return o ? h + docsHTML(o) : h; };

/* ---------- 試作案例（AI 崗位頁） ---------- */
const CASES = {
  ord: { t: 'WhatsApp 單相自動入單', b: ['客傳手寫單相、語音', '文員逐行打入系統，每張 4–6 分鐘', '斤、箱、包搞錯就錯單'], a: ['AI 讀相同語音，出草稿（貨名、數量、單位）', '文員對住原圖撳確認，每張約 1 分鐘', '匯出 CSV 入現有系統或者 ERP'], wk: '2–4 星期', need: ['約 200 張舊單相（遮咗私隱）', '貨品表（貨號、名、單位）', '一個文員試用兩星期'], kpi: '每張單分鐘、錯單率' },
  ar: { t: '自動對數同追數提醒', b: ['會計月尾逐筆對銀行入數', '邊間拖數要翻 Excel 先知', '追數靠記性'], a: ['銀行月結單同應收自動配對', '每朝一張表：邊間逾期、欠幾多、上次幾時追', '追數 WhatsApp 草稿，會計改完先發'], wk: '3–4 星期', need: ['三個月銀行月結單（PDF 或者 CSV）', '應收帳匯出', '追數用語範本'], kpi: '收數日數、對數工時' },
  drv: { t: '排車同到達通知', b: ['文員按區憑經驗分車', '客打嚟問「幾點到」', '有車遲咗冇人知'], a: ['按收貨時間同路程排次序（人可以改）', '出車後自動發預計到達', '會遲嘅站預先通知客'], wk: '3–6 星期', need: ['客地址同收貨時間', '每架車司機電話', '試兩區先'], kpi: '遲到站數、客問幾點到嘅電話' },
  buy: { t: '補貨建議', b: ['採購睇存貨表憑感覺落單', '節日前唔夠貨', '易壞貨入多咗'], a: ['按過去落單同節日估下星期用量', '每朝出採購草稿，採購改完先發', '缺貨即刻建議代替品'], wk: '3–4 星期', need: ['半年入貨同銷售紀錄', '供應商到貨日數', '最低存量'], kpi: '齊貨率、損耗' },
  cs: { t: '客服回覆草稿', b: ['營業同老闆自己覆 WhatsApp', '問價、問貨、投訴撈埋一齊', '夜晚冇人覆'], a: ['AI 分類：問價、問貨、投訴、落單', '常見問題出回覆草稿，營業撳發', '投訴即刻轉人'], wk: '2–3 星期', need: ['常見問題同答案', '價目表', '投訴處理規矩'], kpi: '回覆等候、營業工時' },
  wh: { t: '執貨掃碼同驗溫紀錄', b: ['紙仔執貨單，執錯要客發現先知', '酒店要溫度紀錄，人手抄'], a: ['手機掃碼對單，執錯即刻響', '探針溫度自動記低，出貨附紀錄'], wk: '4–6 星期', need: ['貨品條碼或者自己印標籤', '兩部手機或者掃描槍', '一晚夜更試用'], kpi: '執錯率、驗溫紀錄齊唔齊' }
};
function caseHTML(id) { const x = CASES[id];
  return '<div class="casec"><h3>試作案例：' + x.t + '</h3><p class="hint">真公司通常先揀一個位試做，唔郁其他系統。以下係一般做法（時間同要準備嘅嘢係估算）。</p><div class="caseg"><div class="cb"><b>而家</b><ul>' + x.b.map(t => '<li>' + t + '</li>').join('') + '</ul></div><span class="darr">›</span><div class="ca"><b>試作之後</b><ul>' + x.a.map(t => '<li>' + t + '</li>').join('') + '</ul></div></div>' +
    '<div class="casem"><span><small>試幾耐</small><b>' + x.wk + '</b></span><span><small>老闆要畀</small><b>' + x.need.join('、') + '</b></span><span><small>點量有冇用</small><b>' + x.kpi + '（試之前同之後各量一次）</b></span></div></div>'; }

/* ---------- 同行比較 ---------- */
function peerStats() { const me = G.s, sh = G.sh; if (!sh || me.hist.length < 4 || sh.hist.length < 4) return null; const a4 = (s, f) => s.hist.slice(-4).reduce((a, r) => a + f(r), 0) / 4;
  const cdf = z => 1 / (1 + Math.exp(-1.702 * z));   /* 常態分佈近似 */
  const M = [['準時率', s => 1 - a4(s, r => r.lateRate), 'p', 0.03, 1], ['每月利潤', s => a4(s, r => r.profit + r.oneoff) * WPM, '$', 0, 1], ['客人體驗分', s => a4(s, r => r.exp), 'n', 4, 1], ['每張單寫字樓分鐘', s => a4(s, r => r.office * 60 / Math.max(1, r.orders)), 'n', 0.6, -1]];
  return M.map(m => { const v = m[1](me), mu = m[1](sh), sd = Math.max(m[3], Math.abs(mu) * 0.15), z = (v - mu) / sd * m[4]; return { n: m[0], v, mu, t: m[2], pct: Math.round(clamp(cdf(z), 0.02, 0.98) * 100) }; }); }
function pfmt(x, t) { return t === '$' ? fmtK(x) : t === 'p' ? (x * 100).toFixed(1) + '%' : x.toFixed(1); }
function peerHTML() { const P = peerStats(); if (!P) return '<p class="hint">做多幾個星期先比較到。</p>';
  return '<div class="peer">' + P.map(x => '<div class="pr"><span>' + x.n + '</span><b>' + pfmt(x.v, x.t) + '</b><span class="pb"><i style="width:' + x.pct + '%"></i></span><em>贏 ' + x.pct + '% 同規模同行</em><small>同行（冇 AI）中位 ' + pfmt(x.mu, x.t) + '</small></div>').join('') + '</div><p class="hint">同行係模擬：以對照店（同規模、唔用 AI）做中位，按常見差距估分佈，唔係真實排名。</p>'; }

/* ---------- 崗位診斷報告 ---------- */
function diagData() { const A = G.adv && G.adv.w === G.s.week ? G.adv : null; if (!A) return null; const by = {};
  A.res.forEach(x => { if (x.d52 > 0 && (!by[x.id] || x.d52 > by[x.id].d52)) by[x.id] = x; });
  const top = Object.values(by).sort((a, b) => b.d52 - a.d52).slice(0, 3).map(x => { const d = DEPT[x.id], cur = curLv(x.id), Ls = d.levels.slice(cur, x.l), L = d.levels[x.l - 1], build = Ls.reduce((a, v) => a + v.build, 0), wk = L.wk + Math.max(0, x.l - cur - 1), g = (x.d52 + build) / 52;
    return { x, d, L, build, fee: L.fee, wk, pay: g > 0 ? Math.ceil(build / g) : null }; });
  const no = ALLD.filter(d => curLv(d.id) < 3 && !by[d.id]).map(d => d.name);
  const busy = DEPTS.filter(d => G.wk.f[d.id] < 0.97).map(d => d.name);
  const saved = Object.values(G.wk.bill && G.wk.bill.time || {}).reduce((a, v) => a + (v[0] || 0), 0);
  return { top, no, busy, saved }; }
function diagHTML() { if (!G.adv || G.adv.w !== G.s.week) return '<h3>AI 崗位診斷</h3><p class="hint">用你間行而家嘅狀態，逐個崗位逐級試行一年（固定隨機數），揀三個最抵嘅，寫明要幾錢、幾耐上線、幾耐回本、邊度一定要人做。大約一至三秒。</p><button class="pill pri" data-act="diagGo">開始診斷</button>';
  const D = diagData(), s = G.s, h = G.wk, me = G.myCo;
  const head = '<div class="diagh"><b>' + esc(shopName()) + '</b><small>' + (me ? '用你間公司嘅數開局 · ' : '') + custTotal(s).toFixed(0) + ' 間客 · ' + s.staff.length + ' 個員工 · ' + s.veh.length + ' 架車 · 每星期約 ' + Math.round(h.orders) + ' 張單 · ' + (s.erp ? '有 ERP' : '冇 ERP') + ' · 第 ' + s.week + ' 週</small></div>';
  const now = '<div class="kcs"><div class="kc"><span>寫字樓每週工時</span><b>' + Math.round(h.office) + ' 個鐘</b><i>' + (D.busy.length ? '做唔晒：' + D.busy.join('、') : '暫時做得切') + '</i></div><div class="kc"><span>準時率</span><b>' + pfmt(1 - h.lateRate, 'p') + '</b><i>錯單率 ' + pfmt(h.errRate, 'p') + '</i></div><div class="kc"><span>AI 而家慳緊</span><b>' + Math.round(D.saved) + ' 個鐘／週</b><i>慳出嚟嘅鐘唔係現金</i></div></div>';
  const top = D.top.length ? '<div class="diagt">' + D.top.map((t, i) => '<div class="dgc"><small>建議 ' + (i + 1) + ' · ' + ({ time: '節省時間', earn: '增加收入', cut: '慳成本' }[t.d.kind] || '') + '</small><b>' + t.d.name + ' L' + t.x.l + '：' + t.L.title + '</b>' +
      '<div class="dgn"><span><small>一年淨效益</small><b class="up">+' + fmtK(t.x.d52) + '</b></span><span><small>建置</small><b>' + fmtK(t.build) + '</b></span><span><small>月費</small><b>' + fmtK(t.fee) + '</b></span><span><small>上線</small><b>' + t.wk + ' 週</b></span><span><small>回本</small><b>' + (t.pay ? '約 ' + t.pay + ' 週' : '–') + '</b></span></div>' +
      '<p><b>流程</b> ' + t.L.flow + '</p><p><b>人要把關</b> ' + t.L.guard + '</p><p><b>工具</b> ' + t.L.tools.join('、') + '</p><button class="mini" data-act="aiDo" data-k="' + t.x.id + '" data-v="' + t.x.l + '">喺遊戲部署</button></div>').join('') + '</div>' : '<p class="hint">試行一年，冇一個崗位升級會好過唔郁：通常係規模細、月費高過慳到嘅；或者要先減人、減鐘先見錢。</p>';
  const no = D.no.length ? '<p class="hint"><b>暫時唔抵：</b>' + D.no.join('、') + '（月費或者建置費高過一年效益）。</p>' : '';
  const must = '<p class="hint"><b>一定要人做：</b>揸車、搬貨、驗貨驗溫、同客傾價傾數期、處理投訴、覆核 AI 讀單同開票。</p>';
  return '<h3>AI 崗位診斷</h3>' + head + now + top + no + must + '<h3>同同行比</h3>' + peerHTML() + '<div class="diagbtns"><button class="pill" data-act="diagDl">下載報告（HTML）</button><button class="pill" data-act="cardDl">下載成績卡（圖片）</button><button class="pill" data-act="diagGo">重新診斷</button></div>' + ctaHTML() +
    '<p class="hint">全部數字係遊戲引擎模擬（固定隨機數、一年），唔包括之後請人或者請走人；工具價錢係估算。</p>'; }
const _aiSubs24 = PDEF.ai.subs; PDEF.ai.subs = () => { const a = _aiSubs24(); a.splice(2, 0, ['diag', '崗位診斷', G.adv && G.adv.w === G.s.week ? '' : '新']); return a; };
const _aiBody24b = PBODY.ai; PBODY.ai = sub => sub === 'diag' ? diagHTML() : _aiBody24b(sub);
if (typeof FKW === 'object') FKW['ai.diag'] = '診斷 崗位 報告 回本 建議 同行 比較 成績卡';
async function dlSave(fn, data, okMsg) { try { const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; if (dl) { try { await dl.save({ filename: fn, data }); toast(okMsg); } catch (e) { toast('冇下載（取消咗或者唔畀）'); } return; } } catch (e) { }
  try { const blob = data instanceof Blob ? data : new Blob([data], { type: /\.html$/.test(fn) ? 'text/html' : 'application/octet-stream' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fn; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast(okMsg); } catch (e) { toast('呢個瀏覽器唔畀下載'); } }
function diagDoc() { const body = diagHTML().replace(/<button[^>]*>[^<]*<\/button>/g, '').replace(/<div class="diagbtns"><\/div>/g, '');
  return '<!DOCTYPE html><html lang="zh-HK"><head><meta charset="utf-8"><title>AI 崗位診斷 · ' + esc(shopName()) + '</title><style>body{font:14px/1.6 "Noto Sans HK","PingFang HK","Microsoft JhengHei",sans-serif;max-width:860px;margin:24px auto;padding:0 16px;color:#111}h3{margin:18px 0 6px}.hint,small{color:#555}.kcs,.dgn{display:flex;flex-wrap:wrap;gap:10px}.kc,.dgn span{border:1px solid #ddd;border-radius:8px;padding:6px 10px;display:flex;flex-direction:column}.dgc{border:1px solid #ccc;border-radius:10px;padding:10px 12px;margin:10px 0}.up{color:#0a7a0a}.peer .pr{display:grid;grid-template-columns:150px 90px 1fr 150px;gap:8px;align-items:center;margin:4px 0}.pb{height:8px;background:#eee;border-radius:4px;display:block}.pb i{display:block;height:100%;background:#2a78d6;border-radius:4px}.ctab{border:1px solid #2a78d6;border-radius:10px;padding:10px;margin-top:14px;display:flex;flex-direction:column}em{font-style:normal}</style></head><body><h1>AI 崗位診斷 · ' + esc(shopName()) + '</h1><p class="hint">由「AI 重構食材批發」模擬遊戲產生 · ' + dateStr(G.day) + '</p>' + body + '</body></html>'; }
Object.assign(ACT, { diagGo: () => { G.advAuto = 1; advRun(); }, diagDl: () => dlSave('AI崗位診斷_' + shopName() + '.html', diagDoc(), '已下載診斷報告'), cardDl: () => scoreCard().then(b => b && dlSave('成績卡_' + shopName() + '_第' + G.s.week + '週.png', b, '已下載成績卡')) });

/* ---------- 成績卡（1080 × 1350 圖片，畀你出 post） ---------- */
function scoreCard() { const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'); if (!c) return Promise.resolve(null);
  const s = G.s, h = G.wk, P = peerStats() || [], col = (G.brand && G.brand.col) || '#3987e5', F = '"Noto Sans HK","PingFang HK","Microsoft JhengHei",sans-serif';
  c.fillStyle = '#111214'; c.fillRect(0, 0, W, H); c.fillStyle = col; c.fillRect(0, 0, W, 14);
  const t = (x, y, str, sz, cl, wt, al) => { c.font = (wt || 400) + ' ' + sz + 'px ' + F; c.fillStyle = cl || '#f0efec'; c.textAlign = al || 'left'; c.fillText(str, x, y); };
  t(72, 120, 'AI 重構食材批發 · 第 ' + s.week + ' 週', 34, '#9a9a96'); t(72, 200, shopName(), 72, '#ffffff', 700);
  const saved = Object.values(h.bill && h.bill.time || {}).reduce((a, v) => a + (v[0] || 0), 0), ai = ALLD.filter(d => lvlOf(s, d.id) >= 1).map(d => d.name + ' L' + lvlOf(s, d.id));
  const box = (x, y, lab, val, sub) => { c.fillStyle = '#1d1e21'; c.beginPath(); if (c.roundRect) c.roundRect(x, y, 448, 230, 24); else c.rect(x, y, 448, 230); c.fill(); t(x + 32, y + 62, lab, 30, '#9a9a96'); t(x + 32, y + 150, val, 76, '#ffffff', 700); t(x + 32, y + 200, sub, 26, col); };
  const pp = n => { const x = P.find(y => y.n === n); return x ? '贏 ' + x.pct + '% 同規模同行（模擬）' : ''; };
  box(72, 270, 'AI 每星期慳', Math.round(saved) + ' 個鐘', '慳出嚟嘅鐘唔係現金'); box(560, 270, '準時率', pfmt(1 - h.lateRate, 'p'), pp('準時率'));
  box(72, 540, '客人體驗分', Math.round(h.exp) + ' / 100', pp('客人體驗分')); box(560, 540, '每月利潤（近 4 週）', fmtK(s.hist.slice(-4).reduce((a, r) => a + r.profit + r.oneoff, 0) / Math.max(1, Math.min(4, s.hist.length)) * WPM), pp('每月利潤'));
  t(72, 870, 'AI 接手咗', 34, '#ffffff', 700); t(72, 920, ai.length ? ai.slice(0, 4).join('、') + (ai.length > 4 ? ' 等' : '') : '未部署', 30, '#c3c2b7');
  t(72, 1010, '一定要人做', 34, '#ffffff', 700); t(72, 1060, '揸車、搬貨、驗溫、傾價傾數、處理投訴、覆核 AI', 30, '#c3c2b7');
  c.fillStyle = col; c.fillRect(72, 1160, 936, 3); const Li = typeof hosImg === 'function' ? hosImg('logo') : null, Qi = typeof hosImg === 'function' && CTA.contact ? hosImg('qr') : null, tx = Li ? 210 : 72;
  if (Li) c.drawImage(Li, 72, 1190, 116, 116); t(tx, 1228, CTA.name, 32, '#ffffff', 700); if (CTA.contact) t(tx, 1272, CTA.contact, 26, col); t(tx, 1310, '模擬遊戲，數字係估算 · 店名人名虛構', 22, '#8a8a86'); if (Qi) c.drawImage(Qi, W - 72 - 140, 1180, 140, 140);
  return new Promise(r => cv.toBlob(b => r(b), 'image/png')); }

/* ---------- 三分鐘挑戰：今晚排車 ---------- */
const CH_SEC = 180;
function chStats() { const P = G.plan; let late = 0, und = 0, km = 0, n = 0; if (!P) return null; P.trucks.forEach(tk => { km += tk.km || 0; tk.stops.forEach(id => { const o = oById(id); if (!o) return; n++; if (o.undel) und++; else if (o.lateW) late++; }); }); return { late, und, km: Math.round(km), n }; }
function chStart() { closeModal(); filmOff && G && filmOff(); newGame('family', { soc: 'now', seed: 777 }); MODE = 'game'; document.body.className = 'm-game'; setHTML('title', ''); for (const k in UIC) delete UIC[k];
  G.challenge = { phase: 'setup' }; G.autoEv = 1; G.speed = 1; let n = 0; const vi = G.s.veh.lastIndexOf('dry'); if (vi >= 0) { G.s.veh.splice(vi, 1); if (G.s.vAge) G.s.vAge.splice(vi, 1); }   /* 挑戰：今晚常溫車壞咗，少一架車 */ while (!(G.plan && G.plan.day === G.day && G.t >= CUTOFF + 5 && delivDay(G.day + 1)) && n++ < 20000) { tick(2); G.mq = []; G.evQ = []; if (G.modal) closeModal(); if (G.incPend) { G.incPend = 0; G.incCur = null; } }
  G.autoEv = 0; G.paused = true; G.panel = null; if (W3.ok) { buildShop(); camFocus(); }
  G.challenge = { phase: 'on', end: Date.now() + CH_SEC * 1000, s0: chStats() }; if (ACT.mapOpen) ACT.mapOpen();
  modal('<p class="evtag">三分鐘挑戰</p><h2>今晚排車：你 vs AI</h2><p>今晚常溫貨車壞咗，得返 ' + G.plan.trucks.filter(t => t.stops.length).length + ' 架車。文員已經按區排好聽朝 ' + G.challenge.s0.n + ' 個站，會遲 ' + G.challenge.s0.late + ' 站、送唔到 ' + G.challenge.s0.und + ' 站。你有三分鐘喺地圖拖站，將會遲嘅站搬去有空嘅車或者改次序。完咗同送貨 AI 比。</p><div class="mbtns"><button class="pill pri" data-act="closeM">開始</button></div>'); }
function chBar() { const C = G && G.challenge; if (!C || C.phase !== 'on') return ''; const left = Math.max(0, Math.ceil((C.end - Date.now()) / 1000)), S = chStats() || {};
  return '<div class="chbar glass"><small>三分鐘挑戰</small><b>' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + '</b><span>而家會遲 ' + S.late + ' 站 · 送唔到 ' + S.und + ' · ' + S.km + ' 公里（開頭 ' + C.s0.late + ' 站）</span><span class="tutb"><button class="mini" data-act="chDone">完成</button><button class="mini ghost" data-act="chQuit">放棄</button></span></div>'; }
function chFinish() { const C = G.challenge; if (!C || C.phase !== 'on') return; C.phase = 'done'; const me = chStats(), R = cmpRun(), ai = R ? R.B : null, man = C.s0;   /* 文員排用開頭張排程（同一個車隊） */
  const pt = x => x.late + x.und * 2, gain = pt(C.s0) - pt(me), aiGain = ai ? pt(C.s0) - pt(ai) : 0, win = ai && pt(me) <= pt(ai);
  const row = (lab, x) => '<tr><td>' + lab + '</td><td>' + x.late + '</td><td>' + x.und + '</td><td>' + x.km + '</td></tr>';
  modal('<p class="evtag">三分鐘挑戰 · 結果</p><h2>' + (win ? '你贏咗 AI！' : gain > 0 ? '你改善咗 ' + gain + ' 站' : '今次冇改善到') + '</h2><div class="tw"><table><tr><th></th><th>會遲</th><th>送唔到</th><th>公里</th></tr>' + row('文員按區排', man) + row('你改完', me) + (ai ? row('送貨 AI L' + R.right, ai) : '') + '</table></div>' +
    '<p class="hint">' + (ai ? 'AI 用真實路程同每間客收貨時間，一秒內試幾千個次序；' + (aiGain > gain ? '佢比你多救咗 ' + (aiGain - gain) + ' 站。' : '你今次排得仲好過佢。') : '') + '排車只係送貨崗位其中一樣；揸車、落貨、同客講好收貨時間仍然要人。</p>' +
    '<div class="mbtns"><button class="pill" data-act="chGo">再玩一次</button><button class="pill" data-act="toTitle">返主選單</button><button class="pill pri" data-act="chReal">用呢間行開正式一局</button></div>'); }
Object.assign(ACT, { chGo: () => chStart(), chDone: () => chFinish(), chQuit: () => { G.challenge = null; ACT.toTitle(); }, chReal: () => { G.challenge = null; closeModal(); TSEL = 'family'; startGame('family'); } });
setInterval(() => { try { const C = G && G.challenge; if (C && C.phase === 'on' && Date.now() >= C.end && !G.modal) chFinish(); } catch (e) { } }, 1000);
const _hudTL24 = hudTL; hudTL = function () { return _hudTL24() + chBar(); };
const _save24 = save; save = function () { if (G && G.challenge) return; return _save24.apply(this, arguments); };
const _tutHTML24 = tutHTML; tutHTML = function () { return G && G.challenge ? '' : _tutHTML24(); };
const _speed24 = ACT.speed; ACT.speed = (v, b) => { if (G && G.challenge && G.challenge.phase === 'on') { toast('挑戰期間時間停住：喺地圖拖站'); return; } return _speed24(v, b); };
document.addEventListener('keydown', e => { if (G && G.challenge && G.challenge.phase === 'on' && (e.key === ' ' || ['1', '2', '3', '4'].includes(e.key))) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
const _toTitle24 = ACT.toTitle; ACT.toTitle = function () { if (G) G.challenge = null; const r = _toTitle24.apply(this, arguments); brandApply(); return r; };
const _startGame24 = startGame; startGame = function (sc, g) { const r = _startGame24.apply(this, arguments); if (G) { if (!g && G.s.aiMaint === undefined) G.s.aiMaint = 'staff'; G.challenge = null; } brandApply(); return r; };

/* 英文 */
Object.assign(EN_D, { '用你間公司開局': 'Start with your company', '三分鐘挑戰': '3-minute challenge', '崗位診斷': 'AI role check', 'AI 崗位診斷': 'AI role check', '開始診斷': 'Run check', '下載報告（HTML）': 'Download report (HTML)', '下載成績卡（圖片）': 'Download score card (image)', '重新診斷': 'Re-run', 'AI 持續維護': 'AI maintenance', '冇人理': 'Nobody', '員工兼顧': 'Staff part-time', '外判維護': 'Outsourced', 'ERP 系統': 'ERP system', '有': 'Yes', '冇': 'No', '單據流': 'Document flow', '銷售單': 'Sales order', '送貨單': 'Delivery note', '發票': 'Invoice', '收款': 'Payment', '換店名同主色': 'Shop name and colour', '套用店名': 'Apply name', '還原': 'Reset', '同同行比': 'Versus peers', '完成': 'Done', '放棄': 'Give up', '開局': 'Start', '取消': 'Cancel', '想喺你真間公司試？': 'Try it in your real company?' });

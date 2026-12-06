/* v0.14.0：生意 › 客點解揀我哋（每樣優勢喺遊戲點計）、營業做乜（工時拆開）、售價水平。
   用戶 12-04：「營業是幹嘛的，而且爲什麽人家會買我們的產品/有什麽優勢會令人去買」 */
const PM_MIN = 0.94, PM_MAX = 1.06;   /* 售價水平可以調嘅範圍（同沙盒一樣） */
function whyRow(name, now, rule, who) { return '<div class="spc why"><div class="sh"><b>' + name + '</b></div><div class="wnow">' + now + '</div><p class="hint">' + rule + '</p><p class="who">' + who + '</p></div>'; }
function pmHTML() { const pm = G.s.pm || 1, d = Math.round((pm - 1) * 100);
  return '<span class="pmset"><button class="mini" data-act="pmSet" data-v="-1"' + (pm <= PM_MIN + 1e-6 ? ' disabled title="最平 94%"' : '') + '>平 1%</button><b class="num">' + Math.round(pm * 100) + '%</b><button class="mini" data-act="pmSet" data-v="1"' + (pm >= PM_MAX - 1e-6 ? ' disabled title="最貴 106%"' : '') + '>貴 1%</button></span>' +
    '<small>' + (d === 0 ? '同市價一樣' : d < 0 ? '比市價平 ' + (-d) + '%' : '比市價貴 ' + d + '%') + (G.s.pmBack ? '；事件嘅臨時減價 ' + G.s.pmBack.w + ' 週還原' : '') + '</small>'; }
function whyHTML() {
  const s = G.s, H = s.hist || [], h = H[H.length - 1], pc = v => Math.round(v * 1000) / 10 + '%';
  const nSales = s.staff.filter(p => p.role === 'sales').length, lvCs = lvlOf(s, 'cs');
  const intro = '<div class="stcard"><b>餐廳揀批發行睇咩</b><p>行內同研究最常講五樣：<b>價錢</b>、<b>貨嘅質素同穩定</b>、<b>準時送到</b>、<b>數期</b>（月結幾多日），同埋<b>有冇人跟</b>（出事點處理、記唔記得主廚要乜）。' +
    '一間餐廳通常有一兩間主要供應商，個別貨先格價分開買；冇大問題唔會轉，因為轉供應商要重新傾價、試貨、開戶。所以批發行嘅優勢唔係一樣嘢，係「平得嚟、送得準、貨唔錯、出事有人搞」。</p>' +
    '<p class="hint">下面每一樣喺遊戲點樣影響客走同新客，數字係遊戲設定（估），唔係調查結果。</p></div>';
  if (!h) return intro + '<p class="hint">第一個星期未有數，下星期一再睇。</p>';
  const tg = {}; CTYPE.filter(t => (s.cust[t.id] || 0) > 0.5).forEach(t => { const k = termOf(s, t.id); (tg[k] = tg[k] || []).push(t.name.replace(/／.*/, '')); }); const terms = Object.keys(tg).sort((a, b) => a - b).map(k => '<b>' + (+k ? k + ' 日' : '現金') + '</b> ' + tg[k].join('、')).join('<br>');
  const fcs = h.f && h.f.cs !== undefined ? h.f.cs : 1;
  const rows = [
    whyRow('價錢', pmHTML(), '每貴 1%：每週走嘅客多 8%、新客少 4%；平 1%：每張單少收 1%，毛利跟住薄。', '老闆定；「定價」AI（增加收入）幫手睇邊樣貨可以加'),
    whyRow('準時', pc(1 - h.lateRate) + ' 準時', '每 1 成單遲到：體驗分 −10。酒樓 07:00 前、茶餐廳 10:30 前要收到貨。', '司機、送貨排程；「送貨路線」AI'),
    whyRow('齊貨', pc(h.fill) + ' 齊', '每缺 1 成貨：體驗分 −12；缺咗主廚要自己出街買。', '採購、存貨；「採購」AI'),
    whyRow('貨啱、唔錯單', '錯單 ' + pc(h.errRate), '每 1% 錯單：體驗分 −1.8，另外要退換同賠錢。', '倉務執貨、文員入單；「倉務同冷鏈」「收單」AI'),
    whyRow('落單方便、覆得快', '覆單等約 ' + (Math.round(h.wait * 10) / 10) + ' 個鐘；漏單 ' + pc(h.missRate), '覆單每等 1 個鐘：體驗分 −2（最多 −12）；每漏 1 成單：−10。', '文員；「收單」AI'),
    whyRow('數期', terms || '–', '月結係行規，數期長啲客鍾意，但你要墊錢。收緊數期少咗壞帳，但有客會走（客戶 › 信用風險）。', '會計、老闆'),
    whyRow('有人跟', '跟客嘅工夫做到 ' + Math.round(fcs * 100) + '%', '營業做唔晒：體驗分最多 −12、走嘅客最多多 1.5 倍；有空就去搵新客（見下面）。', (nSales ? nSales + ' 個營業' : '老闆自己跟') + '；「銷售同客服」AI' + (lvCs ? ' L' + lvCs : '（未用）')),
    whyRow('口碑', Math.round(h.rep), '口碑每週行 5% 去體驗分；新客數跟口碑升跌（口碑 60 當正常）。', '上面全部加埋')
  ].join('');
  const tbl = '<h3>你嘅優勢（上星期）</h3><div class="spcards whyc">' + rows + '</div>' +
    '<p class="hint">結果：體驗分 <b class="num">' + Math.round(h.exp) + '</b>，上星期走咗 <b class="num">' + (Math.round(h.lostC * 10) / 10) + '</b> 間客、執笠 <b class="num">' + (Math.round((h.closedC || 0) * 10) / 10) + '</b> 間、新客 <b class="num">' + (Math.round(h.newC * 10) / 10) + '</b> 間。遊戲當你九類貨都有（一站式），所以冇另外計「貨種齊唔齊」。</p>';
  return intro + tbl + salesHTML(h); }
function salesHTML(h) {
  const s = G.s, nS = s.staff.filter(p => p.role === 'sales').length, custN = h.cust || 0, keep = h.need0 && h.need0.cs ? h.need.cs / h.need0.cs : 1;
  const hKeep = custN * 0.22 * keep, hComp = (h.compl || 0) * 0.42 * keep, need = hKeep + hComp, fcs = h.f && h.f.cs !== undefined ? h.f.cs : 1, done = need * fcs, over = Math.max(0, need - done);
  const cap = h.cap ? h.cap.cs : 0, byO = h.ownerBy && h.ownerBy.cs || 0, byC = h.cov && h.cov.cs || 0, spare = Math.max(0, cap - need);
  const W = Math.max(need + spare, 1), bar = (v, c, t) => v > 0.05 ? '<i class="' + c + '" style="width:' + (v / W * 100).toFixed(1) + '%" title="' + t + ' ' + Math.round(v) + ' 個鐘"></i>' : '';
  const card = (t, v, d) => '<div class="spc"><div class="sh"><b>' + t + '</b><span class="num">' + Math.round(v) + ' 個鐘</span></div><p class="hint">' + d + '</p></div>';
  const who = (nS ? nS + ' 個營業共 ' + Math.round(cap) + ' 個鐘（扣咗行政、雜務）' : '冇請營業，跟客要老闆自己做') + (byO > 0.5 ? '；老闆頂咗 ' + Math.round(byO) + ' 個鐘' : '') + (byC > 0.5 ? '；其他同事頂咗 ' + Math.round(byC) + ' 個鐘' : '') + '。';
  return '<h3>營業做乜</h3><div class="stcard"><p>營業（Sales）係批發行對住餐廳嗰個人：<b>攞生意、留住生意</b>。日常：朝早覆客 WhatsApp、處理投訴同退貨；下晝探客，帶新貨畀主廚試、傾價、傾數期；記住每間客嘅老闆、主廚、採購要乜；邊間落單少咗就打去問；有新開嘅餐廳就上門報價。' +
    '佢唔使執貨、揸車，但餐廳覺得「呢間批發行有人理」，好多時就係靠佢。細公司冇營業，就係老闆自己做。</p>' +
    '<p class="hint">AI 幫到：草擬回覆同投訴處理建議、記低每間客嘅喜好、提早標出落單減少嘅客（「銷售同客服」L2–L3）。AI 做唔到：上門見主廚、試菜、飲茶傾生意、喺價錢同賠償上拍板。</p></div>' +
    '<div class="spcards">' + card('跟熟客', hKeep, custN.toFixed(0) + ' 間客，每間每週約 13 分鐘' + (keep < 0.99 ? '（AI 慳咗 ' + Math.round((1 - keep) * 100) + '%）' : '')) + card('處理投訴', hComp, (h.compl || 0).toFixed(0) + ' 宗，每宗約 25 分鐘') +
    (over > 0.5 ? card('做唔切', over, '冇人跟嘅熟客走得多啲，口碑都跌；多請營業、減老闆其他工夫，或者用 AI 慳時間') : card('有空搵新客', spare, '探新開嘅餐廳、試貨、報價；營業同老闆有空時間越多，新客越多（最多多六成）')) + '</div>' +
    '<div class="salesbar">' + bar(Math.min(hKeep, done), 'k', '跟熟客') + bar(Math.max(0, done - hKeep), 'c', '處理投訴') + bar(over, 'x', '做唔切') + bar(spare, 's', '搵新客') + '</div><p class="hint">上星期' + who + '</p>'; }
const _bizSubs13 = PDEF.biz.subs; PDEF.biz.subs = () => { const L = _bizSubs13(), i = L.findIndex(x => x[0] === 'what'); L.splice(i + 1, 0, ['why', '客點解揀我哋', '']); return L; };
const _bizBody13 = PBODY.biz; PBODY.biz = sub => sub === 'why' ? whyHTML() : _bizBody13(sub);
ACT.pmSet = v => { const s = G.s, n = Math.round(((s.pm || 1) + (+v) / 100) * 100) / 100; s.pm = Math.min(PM_MAX, Math.max(PM_MIN, n)); s.pmBack = null;
  glog('售價水平改做 ' + Math.round(s.pm * 100) + '%（下星期一起計）', 'misc', { toast: 1 }); renderPanel(true); };

/* v0.14.1：知道真實出車時間先排次序；有新車、新人到位就重新排。
   用戶 12-04：「重新幫我設計規則解決一下這2個問題，有的餐廳要求送到的時間晚，但我卻提前送了，導致後面有些餐廳遲到（要求有新貨車和人手到位就重新排）」
   以前截單嗰下排次序時當車 05:00 前後出，之後等上落貨位、等執貨，真係出車晏咗，早要嘅站就遲；而家執貨時間表定咗（pickSched）再用真實出車時間排多次。 */
function resequence(P) { if (!P) return; P.trucks.forEach((tk, ti) => { const L = tk.stops.map(oById); if (L.length < 2 || L.some(o => !o || !custOf(o))) return; tk.stops = realRepair(L, seqTools(ti, tk.dep), typeof rrMs === 'function' ? rrMs() : 120).map(o => o.id); }); planEta(); }   /* 用真實出車時間同真實路線執一次（`realRepair`，每架車最多 0.12 秒） */
const _pickSched13 = pickSched; pickSched = function (day) { const r = _pickSched13.apply(this, arguments); const P = G.plan; if (P && P.day === day && P.auto !== 0) resequence(P); return r; };
/* 聽朝啲車未開始裝就可以重新排（截單之後至裝車前 5 分鐘） */
function canReplan() { const P = G.plan; if (!P) return false; const D = P.day; return (G.day === D && G.t >= CUTOFF) || (G.day === D + 1 && G.t < loadStart() - 5); }
function replanIf(why) { if (!canReplan()) return false; const P = G.plan, nOut = p => p.trucks.filter(t => t.stops.length).length, n0 = nOut(P);
  if (P.auto === 0) { glog(why + '：你手動改過排程（自動排程關），冇重新排；想用就撳「重新自動排」', 'order', { toast: 1 }); return false; }
  buildPlan(P.day); resequence(G.plan); const n1 = nOut(G.plan); if (n0 || n1) glog(why + '：聽朝啲車未開始裝，重新排過送貨（' + n0 + ' → ' + n1 + ' 架車出）', 'order', { toast: n0 !== n1 || !/設定生效/.test(why) ? 1 : 0 }); return true; }   /* 冇車出（放假）唔寫；車數冇變嘅星期一例行重排唔彈提示 */
const _buyVeh13 = buyVeh; buyVeh = function (k) { _buyVeh13(k); replanIf('買咗新車'); };
const _dismiss13 = dismiss; dismiss = function (i) { const p = G.s.staff[i]; _dismiss13(i); if (p && (p.role === 'driver' || p.role === 'helper')) replanIf(p.name + ' 走咗'); };
const _sellVeh13 = ACT.sellVeh; ACT.sellVeh = function (v, b) { const n = G.s.veh.length; _sellVeh13(v, b); if (G.s.veh.length < n) replanIf('賣咗一架車'); };
const _replan13 = ACT.replan; ACT.replan = function () { _replan13(); resequence(G.plan); };
/* 星期一 00:00：新同事返工、外判同租車等設定生效，未裝車就重新排 */
const _dayStart13 = dayStart; dayStart = function () { const n0 = G.s.staff.length, w = G.day % 7 === 0; _dayStart13(); if (w && G.plan && G.plan.day === G.day - 1) replanIf(G.s.staff.length > n0 ? '新同事今日返工' : '新一星期設定生效'); };

/* v0.14.1：落手做期間（時間鎖住、介面收埋）唔彈升級等視窗，排隊等做完先出（以前升級視窗會蓋住落手做，撳唔到「返去做老闆」） */
const _modal13 = modal; modal = function (h) { if (G && document.body.classList.contains('m-hands')) { (G.mq = G.mq || []).push(h); return; } _modal13(h); };
const _hClose13 = hClose; hClose = function () { const r = _hClose13.apply(this, arguments); if (G && G.mq && G.mq.length && !G.modal && !document.body.classList.contains('m-hands')) { const h = G.mq.shift(); setTimeout(() => { if (G.modal) (G.mq = G.mq || []).unshift(h); else modal(h); }, 60); } return r; };   /* 呢 60 毫秒入面有其他視窗彈咗（例如事件），就排返隊，唔好蓋咗佢 */

/* v0.14.2：財務加「總成本」；每月盈虧拆成「保本達成」同「預計淨利潤」。
   用戶 12-04：「此外，財務缺少總成本一欄，而且你看能不能把每月盈虧拆成目前保本達成收入和預計净利潤」
   變動成本（跟生意多少行）：入貨、損耗、錯單補送、壞帳、柴油、告票、按公里保養同維修、外判、平台佣金、雜項；其餘當固定成本（人工、租金、保險、車牌、AI 月費……）。
   保本營業額 ＝ 固定成本 ÷（1 − 變動成本 ÷ 營業額）。 */
const VAR_COST = ['fuel', 'tick', 'vsvc', 'vrep', 'out', 'comm', 'misc'];
function totCost(r) { return r.cogs + r.spoil + r.coldLoss + r.errCost + r.bad + r.opex; }
function beOf(rows) { const S = k => rows.reduce((a, r) => a + k(r), 0), rev = S(r => r.rev), vc = S(r => r.cogs + r.spoil + r.coldLoss + r.errCost + r.bad + VAR_COST.reduce((a, k) => a + (r.cost[k] || 0), 0)), tc = S(totCost), fc = tc - vc, n = rows.length || 1;
  const cm = rev > 0 ? 1 - vc / rev : 0, be = cm > 0.001 ? fc / cm : Infinity;
  return { rev: rev / n * WPM, vc: vc / n * WPM, fc: fc / n * WPM, tc: tc / n * WPM, cm, be: be / n * WPM, pct: be > 0 && isFinite(be) ? rev / be : 0, profit: (rev - tc) / n * WPM }; }
function netMonth(p) { if (p <= 0) return p; const sc = SCEN[G.sc]; return p - profitsTax(p * 12, sc.corp) / 12; }
hudTR = function () {
  const h = G.wk, c = cashNow(), d = todayDelta(), L4 = G.s.hist.slice(-4), b = L4.length ? beOf(L4) : null, net = b ? netMonth(b.profit) : 0;
  const k = (l, v, i, cls, tip) => '<div class="kpi' + (cls ? ' ' + cls : '') + '"' + (tip ? ' title="' + tip + '"' : '') + '><span>' + l + '</span><b class="num">' + v + '</b>' + (i ? '<i>' + i + '</i>' : '') + '</div>';
  return '<div class="hudbox glass kpis">' + k('現金', fmtK(c), '今日 ' + (d >= 0 ? '+' : '') + fmtK(d), c < 0 ? 'neg' : '') + k('活躍客', (G.visit ? Math.round(custTotal(G.s)) : liveCusts().length) + ' 間', G.visit ? '隔籬行' : '過去 4 週有落單') + k('口碑', Math.round(G.s.rep), '體驗分 ' + Math.round(h ? h.exp : 0)) + k('人手', G.s.staff.length + ' 人', G.s.veh.length + ' 架車') + k('應收帳', fmtK(h ? h.ar : 0), '收數 ' + Math.round(h ? h.dso : 0) + ' 日') +
    k('保本達成', b && isFinite(b.be) ? Math.round(b.pct * 100) + '%' : '–', !b ? '未有數' : isFinite(b.be) ? '保本要月入 ' + fmtK(b.be) : '入貨同變動成本高過營業額', b && b.pct < 1 ? 'neg' : '', b ? '每月營業額 ' + fmtK(b.rev) + '；固定成本 ' + fmtK(b.fc) + '，每賺 $100 營業額扣變動成本後剩 $' + Math.round(b.cm * 100) + '（近 ' + L4.length + ' 週平均）' : '') +
    k('預計淨利潤', fmtK(net), '每月，' + (b && b.profit > 0 ? '扣咗利得稅' : '蝕錢唔使交稅') + '；未計意外', net < 0 ? 'neg' : '') + '</div>'; };
function beHTML() { const H = G.s.hist; if (!H.length) return ''; const L4 = H.slice(-4), b = beOf(L4), net = netMonth(b.profit), W = Math.max(b.rev, b.be, 1) * 1.08, X = v => (Math.min(v, W) / W * 100).toFixed(1) + '%';
  return '<h3>保本（近 ' + L4.length + ' 週平均，折做每月）</h3><div class="kcs"><div class="kc"><span>保本營業額</span><b>' + (isFinite(b.be) ? fmtK(b.be) : '做唔到') + '</b><i>每月最少要做到</i></div><div class="kc"><span>而家營業額</span><b>' + fmtK(b.rev) + '</b><i>保本達成 ' + (isFinite(b.be) ? Math.round(b.pct * 100) + '%' : '–') + '</i></div>' +
    '<div class="kc"><span>總成本</span><b>' + fmtK(b.tc) + '</b><i>固定 ' + fmtK(b.fc) + '＋變動 ' + fmtK(b.vc) + '</i></div><div class="kc"><span>預計淨利潤</span><b class="' + (net < 0 ? 'down' : '') + '">' + fmtK(net) + '</b><i>' + (b.profit > 0 ? '稅前 ' + fmtK(b.profit) + '，扣利得稅' : '蝕錢唔使交稅') + '</i></div></div>' +
    '<div class="bebar"><i class="rev" style="width:' + X(b.rev) + '"></i>' + (isFinite(b.be) ? '<em style="left:' + X(b.be) + '" title="保本線 ' + fmtK(b.be) + '"></em>' : '') + '</div><div class="belg"><span><i class="rev"></i>每月營業額</span><span><i class="be"></i>保本線</span></div>' +
    '<p class="hint">固定成本：人工、強積金、老闆底薪、租金、水電、保險、宣傳、車牌保險同凍櫃機保養、車位、AI 月費等，生意少咗都要畀。變動成本：入貨（約 ' + Math.round((1 - b.cm) * 100) + '% 營業額，包埋損耗、錯單、壞帳、柴油、外判）。每多做 $100 生意，扣變動成本後淨返 $' + Math.round(b.cm * 100) + ' 去頂固定成本。' + (!isFinite(b.be) ? '近幾週變動成本（入貨、損耗、壞帳等）高過營業額，做多啲生意都唔會保本，要先提高毛利或者減損耗壞帳。' : b.pct < 1 ? '要保本：多做 ' + fmtK(Math.max(0, b.be - b.rev)) + ' 生意、或者減固定成本 ' + fmtK(Math.max(0, (b.be - b.rev) * b.cm)) + '、或者提高毛利。' : '已經過咗保本線 ' + fmtK(b.rev - b.be) + '。') + '利得稅按有限公司兩級制估（首 $200 萬 8.25%，之後 16.5%）。</p>'; }
const _money13 = PBODY.money; PBODY.money = sub => {
  const H = G.s.hist, h = G.wk;
  if (sub === 'month') { const rows = []; for (let m = 0; m * WPM < H.length; m++) { const sl = H.slice(Math.round(m * WPM), Math.round((m + 1) * WPM)); if (!sl.length) break; const S = f => sl.reduce((a, r) => a + f(r), 0);
      rows.push('<tr><td>第 ' + (m + 1) + ' 月</td><td>' + fmt$(S(r => r.rev)) + '</td><td>' + fmt$(S(totCost) - S(r => r.oneoff)) + '</td><td>' + fmt$(S(r => r.profit + r.oneoff)) + '</td><td>' + fmt$(S(r => r.cf + r.oneoff)) + '</td><td>' + fmt$(sl[sl.length - 1].cash) + '</td></tr>'); }
    return beHTML() + '<h3>每月</h3><div class="tw"><table><tr><th>月</th><th>營業額</th><th>總成本</th><th>利潤</th><th>現金流</th><th>月尾現金</th></tr>' + rows.join('') + '</table></div><p class="hint">總成本＝入貨、損耗、壞帳、錯單補送同全部開支，加埋一次性開支（請人、買車、遣散費、AI 建置費、利得稅）；利潤＝營業額 − 總成本。未完嘅月份按已結算週數計。</p>'; }
  const out = _money13(sub);
  if (sub === 'week' && h) { const tc = totCost(h), add = '<div class="kc"><span>總成本</span><b>' + fmtK(tc) + '</b><i>入貨 ' + fmtK(h.cogs) + '＋開支 ' + fmtK(h.opex) + '＋其他 ' + fmtK(tc - h.cogs - h.opex) + '</i></div>';
    return out.replace('<div class="kc"><span>利潤</span>', add + '<div class="kc"><span>利潤</span>').replace('</table></div><p class="hint">一次性收支', '<tr class="tot"><td class="lft"><b>開支合計</b></td><td><b>' + fmt$(h.opex + h.errCost) + '</b></td></tr></table></div>' + beHTML() + '<p class="hint">一次性收支'); }
  return out; };
/* v0.14.2：右上數字多咗一格，可能變兩行；面板頂跟住右上框嘅高度，唔會遮住「預計淨利潤」 */
const _rgu13 = renderGameUI; renderGameUI = function () { const r = _rgu13.apply(this, arguments); const tr = document.getElementById('hud-tr'); if (tr && innerWidth > 860) { const v = Math.round(tr.getBoundingClientRect().bottom + 10) + 'px'; if (document.documentElement.style.getPropertyValue('--trh') !== v) document.documentElement.style.setProperty('--trh', v); } return r; };

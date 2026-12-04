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

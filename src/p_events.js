/* p_events (v0.4)：事件彈窗、追數、每週挑戰、里程碑、等級解鎖、保險同法規、士氣、隔籬行同步、年度總結。
   錢一律經 oneOff；暫時效果經 s.tmp（引擎 tmpF）；長期效果經 s.fx（引擎 fxOf）。 */
const SH_NAME = { solo: '明記食材', family: '永興隆凍肉', mid: '大昌源食品', allai: '大昌源食品' };
function shopName() { return G && G.visit ? SH_NAME[G.sc] : SCEN[G.sc].shop; }
function tmpAdd(k, v, weeks) { G.s.tmp = G.s.tmp || []; G.s.tmp.push({ k: k, v: v, until: G.s.week + weeks }); }
function fxSet(k, v) { G.s.fx = G.s.fx || {}; G.s.fx[k] = v; }
function fxGet(k, d) { return G.s.fx && G.s.fx[k] !== undefined ? G.s.fx[k] : d; }
function gs() { G.xp = G.xp || 0; G.morale = G.morale === undefined ? 62 : G.morale; G.ms = G.ms || {}; G.unl = G.unl || {}; G.ins = G.ins || { pl: 0, stock: 0 }; G.cases = G.cases || []; G.evDone = G.evDone || {}; return G; }
function moraleAdd(d, why) { gs(); G.morale = clamp(G.morale + d, 5, 98); if (why) glog('士氣 ' + (d >= 0 ? '+' : '') + d + '：' + why, 'staff'); }
function xpAdd(n, why) { gs(); const lv0 = levelOf(); G.xp += n; if (why) glog('經驗 +' + n + '：' + why, 'week'); const lv1 = levelOf(); if (lv1 > lv0) unlockPop(lv1); }
function levelOf() { return Math.min(6, 1 + Math.floor((G.xp || 0) / 500)); }
function pickCust(f, k) { const cs = liveCusts().filter(f); return cs.length ? cs[Math.floor(grng(G.s.week * 71 + (k || 1) + G.day)() * cs.length)] : null; }
function loseCust(c, why) { if (!c || c.closed) return; c.closed = G.s.week; c.why = why; G.s.cust[c.t] = Math.max(0, G.s.cust[c.t] - 1); custStory(c, why); }
/* 追返嘅數：仲做緊嘅客 → 應收帳變現金（唔係利潤）；已撇帳嘅客 → 壞帳收回（一次性收入） */
function arCollect(t, x, why) { const arr = G.s.ar[t], tot = arr.reduce((a, v) => a + v, 0); x = Math.min(x, tot); if (x <= 0) return 0; const k = 1 - x / tot; for (let i = 0; i < arr.length; i++) arr[i] *= k; G.s.cash += x; if (G.cash0 !== undefined) G.cash0 += x; G.s.xColl = (G.s.xColl || 0) + x; glog(why + '：' + fmt$(x) + ' 應收帳變現金', 'money'); return x; }
function badRecover(x, why) { x = Math.max(0, Math.round(x)); if (x) oneOff(G.s, x, why); return x; }

/* ---------- 事件 ---------- */
/* 每個事件：when() 篩走唔啱嘅（冇做嘅生意唔出），make() 出內容；opt.f() 回傳結果文字 */
const EVENTS = [
  { id: 'typhoon', w: 3, when: () => { const wk = ((G.s.week - 1) % 52) + 1; return wk >= 27 && wk <= 39; }, make: () => ({
    t: '八號風球', b: '天文台話今晚落八號波，聽朝 08:00 前未必除波。車隊聽朝 05:00 本來要出車。', ai: lvlOf(G.s, 'drv') >= 2 ? '路線 AI 會自動 WhatsApp 每間客改送貨時間，司機唔使逐間打。' : '有送貨 L2，系統會自動通知每間客改時間；而家要文員逐間打。',
    o: [{ l: '停送，改除波後送', pro: '司機安全', con: '酒樓早市可能冇貨', f: () => { tmpAdd('late', 0.05, 1); tmpAdd('churn', 1.08, 2); return '聽朝停送，除波後先出車，有啲酒樓早市冇貨用。'; } },
      { l: '除波即刻加班送', pro: '大部分客趕得切', con: '要畀司機加班錢', f: () => { oneOff(G.s, -3500 * Math.max(1, G.s.veh.length / 2), '颱風後加班津貼'); tmpAdd('late', 0.025, 1); moraleAdd(-2); return '除波即刻出車，補咗加班錢，大部分客趕得切午市。'; } },
      { l: '照出車唔理風球', pro: '準時率唔跌', con: '人車都有意外風險', f: () => { if (grng(G.s.week * 7)() < 0.35) { oneOff(G.s, -22000, '颱風送貨撞車維修'); moraleAdd(-8, '颱風照要出車'); return '有架車喺天橋被風吹到撞欄，修車 $22,000，司機好嬲。'; } moraleAdd(-5, '颱風照要出車'); return '冇出事，但員工覺得公司唔理佢哋安全。'; } }] }) },
  { id: 'closure', w: 4, when: () => liveCusts().some(c => (c.t === 'cha' || c.t === 'jau' || c.t === 'west') && custAR(c) > 8000), make: () => { const c = pickCust(c => (c.t === 'cha' || c.t === 'jau' || c.t === 'west') && custAR(c) > 8000, 3), x = Math.round(custAR(c)); G.evCtx = { cid: c.id, x: x };
    return { t: '熟客執笠', b: c.name + '（' + c.dist + '）今朝冇開門，閘口貼咗結業告示。佢估計仲欠你 ' + fmt$(x) + '（引擎已經按執笠率計咗大部分做壞帳）。', ai: lvlOf(G.s, 'ar') >= 3 ? '收數 L3 嘅信貸風險分兩個月前已經標咗佢「找數越嚟越慢」，如果當時收緊數期，欠款會少好多。' : '收數 L3 會按找數快慢、落單量跌幅出信貸風險分，提早收緊。',
      o: [{ l: '入稟小額錢債審裁處', pro: '費用低，唔使請律師', con: '老闆要用時間，執咗笠未必收到', dis: x > 75000 ? '欠款超過 $75,000，要去區域法院' : '', f: () => { oneOff(G.s, -170, '小額錢債審裁處入稟費（估）'); gs(); G.cases.push({ cid: c.id, t: c.t, x: x, w: G.s.week + 6, k: 'scc' }); loseCust(c, '結業，你入咗稟小額錢債審裁處'); return '入咗稟，大約六週後聆訊。'; } },
        { l: '交畀收數公司代追', pro: '唔使自己跟', con: '佣金三至四成，手法有風險', f: () => { gs(); G.cases.push({ cid: c.id, t: c.t, x: x, w: G.s.week + 4, k: 'agent' }); loseCust(c, '結業，交咗畀收數公司'); return '交咗畀收數公司，四週後有結果。'; } },
        { l: '撇帳，唔再追佢', pro: '唔使再用時間', con: '筆錢冇得收返', f: () => { loseCust(c, '結業，筆數撇帳'); return '撇咗帳，專心做其他客。'; } }] }; } },
  { id: 'supplier', w: 3, when: () => true, make: () => ({
    t: '供應商加價', b: '巴西凍雞翼同澳洲牛主要供應商通知下個月起加價 6%，話運費同匯率升。', ai: lvlOf(G.s, 'buy') >= 2 ? '採購 AI 已經比咗另外兩間嘅報價，有一間平 2% 但送貨慢一日。' : '採購 L2 會自動比三間報價同歷史價；而家要採購逐間打。',
    o: [{ l: '接受，即刻同客加價', pro: '毛利保得住', con: '有啲客會轉供應商', f: () => { tmpAdd('churn', 1.18, 4); return '跟住加價，毛利保住，但有幾間茶餐廳話考慮轉第二間。'; } },
      { l: '接受，兩個月後先加', pro: '客唔會即刻走', con: '兩個月毛利被食', f: () => { tmpAdd('cogs', 1.012, 8); return '自己食住兩個月，之後先慢慢加。'; } },
      { l: '轉第二間供應商', pro: '入貨價平返啲', con: '新供應商送貨未穩定', f: () => { tmpAdd('cogs', 1.004, 8); tmpAdd('late', 0.012, 4); tmpAdd('err', 1.1, 4); return '轉咗供應商，頭一個月有幾次貨遲到、規格唔同。'; } }] }) },
  { id: 'wrong', w: 3, when: () => liveCusts().some(c => c.t === 'jau' || c.t === 'hotel'), make: () => { const c = pickCust(c => c.t === 'jau' || c.t === 'hotel', 5); G.evCtx = { cid: c.id };
    return { t: '大客投訴錯單', b: c.name + ' 主廚打嚟：要 20 公斤去骨雞髀，收到係帶骨，午市好快開。', ai: lvlOf(G.s, 'ord') >= 2 ? '收單 AI 讀單時信心分低嘅會交文員覆核；今次張單係手寫「去/帶」好難分，可惜冇標出嚟。' : '收單 L2 會將讀唔清嘅字標低信心分交人睇。',
      o: [{ l: '即刻派車補送', pro: '午市趕得切', con: '多一轉車同人手', f: () => { oneOff(G.s, -900, '錯單補送'); c.stars.push(4); custStory(c, '錯單，即刻補送，主廚收貨'); return '一個鐘內補到，主廚冇再出聲。'; } },
        { l: '聽朝一齊補', pro: '唔使特登出車', con: '大客可能轉供應商', f: () => { if (grng(G.s.week * 13)() < 0.3) { loseCust(c, '錯單冇即刻補，轉咗供應商'); return c.name + ' 轉咗另一間供應商。'; } c.stars.push(2); custStory(c, '錯單，第二日先補，主廚好唔滿意'); return '補咗，但主廚好唔滿意。'; } },
        { l: '叫佢自己出去買', pro: '慳時間同車', con: '口碑一定受損', f: () => { G.s.rep = Math.max(5, G.s.rep - 2); c.stars.push(1); custStory(c, '錯單，叫佢自己出去買'); return '口碑跌咗。'; } }] }; } },
  { id: 'aiUpdate', w: 3, when: () => ALLD.some(d => G.s.ai[d.id].lvl >= 2), make: () => ({
    t: 'AI 模型更新', b: '用緊嘅 AI 供應商推出新版本模型，舊版會喺三個月後停用。今朝有文員話讀手寫單同廣東話語音嘅準確度好似唔同咗。', ai: '呢個就係 AI 嘅限制：模型係人哋嘅，佢更新你就要跟住測試。實際做法係鎖定版本、用舊單做測試集再轉。',
    o: [{ l: '開兩週人手全數覆核', pro: '錯單唔會多', con: '文員工時多', f: () => { tmpAdd('err', 1.05, 2); moraleAdd(-1); return '兩週人手全數覆核，錯單冇升。'; } },
      { l: '照用新版本唔理', pro: '唔使額外人手', con: '錯單可能多幾成', f: () => { tmpAdd('err', 1.6, 2); return '頭兩週錯單明顯多咗。'; } },
      { l: '鎖舊版先測試再轉', pro: '最穩陣', con: '要畀顧問測試費', f: () => { oneOff(G.s, -2500, 'AI 版本測試（顧問）'); tmpAdd('err', 1.08, 2); return '用 200 張舊單做測試，準確度確認冇跌先轉。'; } }] }) },
  { id: 'coldFail', w: 0, when: () => false, make: () => { const loss = G.evCtx.x; return {
    t: '凍房壞機', b: '凍房壓縮機半夜停咗，朝早先發現，報廢咗約 ' + fmt$(loss) + ' 貨。' + (G.ins && G.ins.stock ? '你有買存貨保險，可以索償（自負額 $10,000）。' : '你冇買存貨保險。'), ai: lvlOf(G.s, 'wh') >= 3 ? '倉務 L3 嘅遠端溫度警報半夜已經 WhatsApp 老闆，救返大部分。' : '倉務 L3 嘅遠端溫度監察：溫度一升就半夜通知人。',
    o: [{ l: '裝遠端溫度警報', pro: '下次半夜就知', con: '一次過 $4,500', f: () => { oneOff(G.s, -4500, '遠端溫度警報'); fxSet('coldK', Math.min(fxGet('coldK', 1), 0.5)); return '裝咗溫度警報，之後壞機損失約減一半。'; } },
      { l: '簽凍房保養合約', pro: '少啲壞機', con: '每月 $1,800', f: () => { G.s.maint = (G.s.maint || 0) + 1800; G.s.insAdd = G.s.maint + insPrem(); fxSet('coldK', Math.min(fxGet('coldK', 1), 0.7)); return '簽咗保養，每季檢查。'; } },
      { l: '維修好就算', pro: '唔使額外開支', con: '下次可能再壞', f: () => '修好部壓縮機，照舊。' }] }; } },
  { id: 'inspect', w: 2, when: () => SCEN[G.sc].coldRoom, make: () => ({
    t: '食環署巡查', b: '衞生督察突擊巡查凍房，要睇溫度紀錄同食物進出紀錄（《食物安全條例》要求分銷商備存）。', ai: lvlOf(G.s, 'wh') >= 1 ? '倉務 L1 有每日溫度紀錄表，L3 有自動紀錄，督察睇完冇問題。' : '倉務 L1 已經有溫度紀錄表範本；而家紀錄唔齊。',
    o: [{ l: '即刻同督察解釋補交', pro: '態度好', con: '老闆半日做唔到嘢', f: () => { if (lvlOf(G.s, 'wh') >= 1) return '紀錄齊，督察冇問題。'; tmpAdd('lead', 0.95, 2); return '收咗口頭警告，要兩星期內補齊紀錄。'; } },
      { l: '叫倉務主管應付', pro: '老闆唔使停', con: '講唔清楚會有警告', f: () => { if (lvlOf(G.s, 'wh') >= 1) return '紀錄齊，冇問題。'; return '收咗書面警告，再犯可能被檢控（估）。'; } },
      { l: '請顧問做食安系統', pro: '以後唔使驚', con: '顧問費 $15,000', f: () => { oneOff(G.s, -15000, '食物安全管理顧問'); fxSet('fill', fxGet('fill', 0) + 0.002); return '顧問幫你做咗食安紀錄同流程。'; } }] }) },
  { id: 'quit', w: 2, when: () => (G.morale || 62) < 48 && G.s.staff.some(p => p.role === 'picker' || p.role === 'driver'), make: () => { const p = G.s.staff.filter(p => p.role === 'picker' || p.role === 'driver')[0]; G.evCtx = { name: p.name };
    return { t: p.name + ' 想辭工', b: p.name + '（' + ROLES[p.role].name + '）話最近日日超時、搬到腰痛，想做到月尾就走。', ai: 'AI 幫唔到搬貨同揸車。倉務 L2 嘅掃碼同電子磅可以減少執錯返工，間接減少超時。',
      o: [{ l: '加人工 8% 留佢', pro: '唔使請新人', con: '人工開支升', f: () => { const q = G.s.staff.find(x => x.name === G.evCtx.name); if (q) q.pay = Math.round(q.pay * 1.08 / 100) * 100; moraleAdd(4, '肯加人工'); return '加咗人工，佢留低。'; } },
        { l: '減佢超時再傾', pro: '留到人', con: '其他人要頂', f: () => { G.s.ot = 0; moraleAdd(6, '停咗超時'); return '停咗超時，佢肯留低，但貨可能執唔切。'; } },
        { l: '由佢走，請過新人', pro: '人工唔使加', con: '新人要四週先熟手', f: () => { const i = G.s.staff.findIndex(x => x.name === G.evCtx.name); if (i >= 0) G.s.staff.splice(i, 1); moraleAdd(-3, '有同事走咗'); return '佢做到月尾走咗（員工辭職唔使遣散費），要去員工面板請人。'; } }] }; } },
  { id: 'bigCust', w: 2, when: () => G.s.rep > 58 && !G.s.noNew, make: () => ({
    t: '酒店集團查詢', b: '一間觀塘酒店嘅採購部問可唔可以做佢哋早餐自助餐供應：每週約 $1.4 萬貨，06:30 前送到，數期 60 日。', ai: lvlOf(G.s, 'cs') >= 2 ? '銷售 AI 已經按佢要求出咗報價初稿，營業改兩句就可以發。' : '銷售 L2 可以按客要求自動出報價初稿。',
    o: [{ l: '接，跟足佢要求', pro: '大客穩定', con: '要早啲出車，60 日先收錢', f: () => { G.s.cust.hotel += 1; syncCusts(G.wk); return '接咗新酒店客，要留意 06:30 時間窗。'; } },
      { l: '接，但要 30 日數期', pro: '現金流好啲', con: '佢可能唔肯', f: () => { if (grng(G.s.week * 3)() < 0.5) { G.s.cust.hotel += 1; syncCusts(G.wk); return '佢肯 30 日，接咗。'; } return '佢唔肯，搵咗第二間。'; } },
      { l: '唔接，人手唔夠', pro: '唔會做爛現有客', con: '少咗生意', f: () => '婉拒咗。' }] }) },
  { id: 'terms', w: 2, when: () => liveCusts().some(c => c.t === 'jau'), make: () => { const c = pickCust(c => c.t === 'jau', 9); G.evCtx = { cid: c.id };
    return { t: '酒樓要求延長數期', b: c.name + ' 老闆話生意差，想由 60 日找數改做 90 日，唔得就考慮轉供應商。', ai: lvlOf(G.s, 'ar') >= 3 ? '收數 AI 嘅風險分顯示佢近三個月找數越嚟越慢。' : '收數 L3 嘅信貸風險分可以幫你判斷應唔應該答應。',
      o: [{ l: '答應改 90 日', pro: '留住大客', con: '收錢再慢一個月', f: () => { tmpAdd('col', 0.995, 10); return '答應咗，佢嗰份數遲一個月先收到。'; } },
        { l: '答應但要先清舊數', pro: '風險細啲', con: '佢未必肯', f: () => { if (grng(G.s.week * 5)() < 0.55) { arCollect('jau', custAR(c) * 0.5, c.name + ' 清舊數'); return '佢清咗一半舊數，之後改 90 日。'; } loseCust(c, '要求延長數期唔成，轉咗供應商'); return '佢唔肯，轉咗供應商。'; } },
        { l: '唔答應', pro: '現金流唔受影響', con: '可能失去呢個客', f: () => { if (grng(G.s.week * 11)() < 0.4) { loseCust(c, '要求延長數期唔成，轉咗供應商'); return c.name + ' 轉咗供應商。'; } return '佢冇走，照 60 日。'; } }] }; } },
  { id: 'crash', w: 0, when: () => false, make: () => ({
    t: '貨車意外', b: '一架凍車早上喺貨車上落區倒後撞到燈柱，司機話連續幾日超時好攰。修車同賠燈柱約 $18,000。' + (G.ins && G.ins.pl ? '公眾責任保險唔包車損，汽車保險要自負額。' : ''), ai: '送貨 L3 嘅車隊系統可以睇到每個司機每日揸咗幾耐，超時會提醒；但真係減工時要老闆決定請人或者減單。',
    o: [{ l: '停超時，請替工', pro: '安全', con: '替工一日 $1,200', f: () => { oneOff(G.s, -18000, '貨車意外維修同賠償'); oneOff(G.s, -3600, '替工司機三日'); G.s.ot = 0; moraleAdd(4, '停咗超時'); return '停咗超時，請咗三日替工。'; } },
      { l: '其他司機頂住先', pro: '慳替工錢', con: '再攰再出事', f: () => { oneOff(G.s, -18000, '貨車意外維修同賠償'); tmpAdd('late', 0.04, 1); moraleAdd(-4, '司機要頂更'); return '其他司機頂更，遲到多咗。'; } },
      { l: '扣司機人工', pro: '阻嚇作用', con: '可能違法兼士氣大跌', f: () => { oneOff(G.s, -18000, '貨車意外維修同賠償'); moraleAdd(-12, '老闆扣人工'); return '《僱傭條例》唔准隨便扣人工，司機去勞工處投訴，士氣大跌。'; } }] }) },
  { id: 'damage', w: 2, when: () => true, make: () => { const c = pickCust(c => true, 21); G.evCtx = { cid: c.id };
    return { t: '送貨撞爛客嘅玻璃門', b: '跟車用手推車入貨時撞爛咗 ' + c.name + ' 嘅玻璃門，維修報價 $12,000。' + (G.ins && G.ins.pl ? '你有公眾責任保險，自負額 $2,000。' : '你冇買公眾責任保險。'), ai: 'AI 幫唔到搬貨，呢類意外只可以靠保險同培訓。',
      o: [{ l: '照價賠償', pro: '客關係保得住', con: G.ins && G.ins.pl ? '畀自負額 $2,000' : '要畀 $12,000', f: () => { oneOff(G.s, G.ins && G.ins.pl ? -2000 : -12000, G.ins && G.ins.pl ? '公眾責任保險自負額' : '賠償客戶玻璃門'); custStory(c, '送貨撞爛玻璃門，照價賠償'); return '賠咗，客冇怪你。'; } },
        { l: '同客傾分擔一半', pro: '慳啲錢', con: '客可能唔開心', f: () => { oneOff(G.s, -6000, '賠償客戶玻璃門（分擔一半）'); c.stars.push(2); custStory(c, '撞爛玻璃門，只肯賠一半'); return '分擔咗一半，客唔多開心。'; } },
        { l: '話門本身有裂', pro: '唔使賠', con: '口碑同客都冇咗', f: () => { loseCust(c, '撞爛玻璃門唔肯賠，轉供應商'); G.s.rep = Math.max(5, G.s.rep - 3); return '客轉咗供應商，喺行家之間講咗你。'; } }] }; } }
];
const EVN = {}; EVENTS.forEach(e => EVN[e.id] = e);
function evPlanDay() {
  /* 每日開工時決定今日有冇事件（大約一週一次），示範、主選單背景、落手做期間唔出 */
  G.evAt = null; if (G.title || G.demo) return;
  const r = grng(G.day * 977 + 13); if (r() > 0.16) return;
  const pool = EVENTS.filter(e => e.w > 0 && e.when() && !((G.evDone || {})[e.id] > G.s.week - 6)); if (!pool.length) return;
  let tot = pool.reduce((a, e) => a + e.w, 0), u = r() * tot, e = pool[0]; for (const x of pool) { u -= x.w; if (u <= 0) { e = x; break; } }
  G.evAt = { t: 600 + Math.floor(r() * 420), id: e.id };
}
function evFire(id) {
  const e = EVN[id]; if (!e) return; gs(); G.evDone[id] = G.s.week;
  const m = e.make();
  if (G.autoEv || G.title) { const ok = m.o.filter(o => !o.dis); const res = ok[0].f(); glog('事件：' + m.t + ' → ' + ok[0].l + '（自動揀）。' + res, 'event'); return; }
  G.evCur = m;
  if (typeof sfx === 'function') sfx('alert');
  modal('<p class="evtag">事件 · ' + hm(G.t) + '</p><h2>' + m.t + '</h2><p>' + esc(m.b) + '</p><div class="evai"><b>如果有 AI</b><p>' + esc(m.ai) + '</p></div><div class="evopts">' + m.o.map((o, i) => '<button class="evopt" data-act="evPick" data-v="' + i + '"' + (o.dis ? ' disabled' : '') + '><b>' + o.l + '</b><span class="pro">＋ ' + o.pro + '</span><span class="con">－ ' + o.con + '</span>' + (o.dis ? '<em>' + o.dis + '</em>' : '') + '</button>').join('') + '</div>');
  glog('事件：' + m.t, 'event', { toast: 1 });
}
Object.assign(ACT, { evPick: v => { const m = G.evCur, o = m && m.o[+v]; if (!o || o.dis) return; const res = o.f(); closeModal(); glog('你揀：' + o.l + '。' + res, 'event', { toast: 1 }); G.evCur = null; } });

/* ---------- 追數（財務 › 應收帳） ---------- */
function dunHTML(c) {
  const x = custAR(c), cool = c.dun && G.s.week - c.dun < 4;
  if (cool) return '<span class="hint">第 ' + c.dun + ' 週已經追過</span>';
  return '<span class="dun"><button class="mini" data-act="dun" data-k="call" data-v="' + c.id + '">打電話追</button><button class="mini" data-act="dun" data-k="stop" data-v="' + c.id + '">停貨</button><button class="mini" data-act="dun" data-k="scc" data-v="' + c.id + '"' + (x > 75000 ? ' disabled title="超過 $75,000 要去區域法院"' : '') + '>入稟</button></span>';
}
Object.assign(ACT, { dun: (v, b) => {
  const c = G.custs.find(x => x.id === +v); if (!c) return; const k = b.dataset.k, x = custAR(c), r = grng(G.s.week * 53 + c.id)(); c.dun = G.s.week; gs();
  if (k === 'call') { if (r < 0.45) { const got = arCollect(c.t, x * 0.3, '追數：' + c.name + ' 找咗部分'); glog('打電話追 ' + c.name + '：佢即日轉咗 ' + fmt$(got) + '，下週一入帳', 'money', { toast: 1 }); custStory(c, '老闆打電話追數，找咗部分'); } else { glog('打電話追 ' + c.name + '：佢話月尾先找', 'money', { toast: 1 }); custStory(c, '老闆打電話追數，佢話月尾先找'); } }
  if (k === 'stop') { if (r < 0.6) { const got = arCollect(c.t, x * 0.7, '停貨追數：' + c.name); glog('停咗 ' + c.name + ' 嘅貨：佢找咗 ' + fmt$(got) + '，恢復送貨', 'money', { toast: 1 }); custStory(c, '被停貨，找咗大部分數'); } else { loseCust(c, '被停貨，轉咗供應商（數未清）'); glog(c.name + ' 被停貨之後轉咗供應商，數未清', 'cust', { toast: 1 }); } }
  if (k === 'scc') { oneOff(G.s, -170, '小額錢債審裁處入稟費（估）'); G.cases.push({ cid: c.id, t: c.t, x: x, w: G.s.week + 6, k: 'scc', live: 1 }); loseCust(c, '被入稟追數，唔再幫襯'); glog('入咗稟小額錢債審裁處追 ' + c.name + ' ' + fmt$(x) + '，約六週後聆訊', 'money', { toast: 1 }); }
} });
function casesStep() {
  gs(); G.cases = G.cases.filter(cs => { if (G.s.week < cs.w) return true; const c = G.custs.find(x => x.id === cs.cid), r = grng(cs.cid * 17 + cs.w)();
    if (cs.k === 'scc') { if (r < 0.4) { const got = cs.live ? arCollect(cs.t, cs.x * 0.85, '審裁處判勝，' + (c ? c.name : '') + ' 找數') : badRecover(cs.x * 0.85, '壞帳收回：審裁處判勝，' + (c ? c.name : '') + ' 找數'); glog('小額錢債審裁處：判你勝訴，' + (c ? c.name : '') + ' 找咗 ' + fmt$(got), 'money', { toast: 1 }); } else if (r < 0.75) glog('小額錢債審裁處：判你勝訴，但對方已經冇資產，收唔到錢', 'money', { toast: 1 }); else glog('小額錢債審裁處：對方提出貨品質素抗辯，審裁官押後', 'money'); }
    else { if (r < 0.55) { const got = badRecover(cs.x * 0.6, '壞帳收回：收數公司追回（扣佣金後）'); glog('收數公司追返 ' + fmt$(got) + '（已扣三至四成佣金）', 'money', { toast: 1 }); } else glog('收數公司話搵唔到負責人，追唔到', 'money'); }
    return false; });
}

/* ---------- 每週挑戰、里程碑、等級解鎖 ---------- */
const CHAL = [
  { id: 'ontime', n: '準時率', f: h => 1 - h.lateRate, tgt: v => Math.min(0.99, v + 0.012), ok: (v, t) => v >= t, fmt: v => (v * 100).toFixed(1) + '%', dir: '≥' },
  { id: 'err', n: '錯單率', f: h => h.errRate, tgt: v => v * 0.92, ok: (v, t) => v <= t, fmt: v => (v * 100).toFixed(2) + '%', dir: '≤' },
  { id: 'miss', n: '漏單率', f: h => h.missRate, tgt: v => v * 0.9, ok: (v, t) => v <= t, fmt: v => (v * 100).toFixed(2) + '%', dir: '≤' },
  { id: 'exp', n: '體驗分', f: h => h.exp, tgt: v => Math.min(99, v + 0.8), ok: (v, t) => v >= t, fmt: v => v.toFixed(1), dir: '≥' },
  { id: 'dso', n: '收數日數', f: h => h.dso, tgt: v => v - 1, ok: (v, t) => v <= t, fmt: v => v.toFixed(1) + ' 日', dir: '≤' },
  { id: 'lost', n: '每週流失客', f: h => h.lostC + h.closedC, tgt: v => v * 0.9, ok: (v, t) => v <= t, fmt: v => v.toFixed(2) + ' 間', dir: '≤' }
];
function chalNew() { const h = G.wk, c = CHAL[Math.floor(grng(G.s.week * 19 + 2)() * CHAL.length)], v = c.f(h); G.ch = { id: c.id, w: G.s.week, v0: v, tgt: c.tgt(v) }; }
function chalCheck() {
  if (!G.ch || G.ch.w >= G.s.week) return; const c = CHAL.find(x => x.id === G.ch.id), v = c.f(G.wk), ok = c.ok(v, G.ch.tgt);
  G.chHist = (G.chHist || []).concat([{ w: G.ch.w, n: c.n, tgt: c.fmt(G.ch.tgt), got: c.fmt(v), ok: ok }]).slice(-20);
  if (ok) { xpAdd(100, '每週挑戰完成：' + c.n + ' ' + c.fmt(v)); moraleAdd(3, '挑戰完成'); toast('每週挑戰完成：' + c.n + ' ' + c.fmt(v)); } else glog('每週挑戰未完成：' + c.n + ' ' + c.fmt(v) + '（目標 ' + c.dir + ' ' + c.fmt(G.ch.tgt) + '）', 'week');
}
const MILES = [
  { id: 'ai1', n: '第一次部署 AI', ok: () => ALLD.some(d => G.s.ai[d.id].lvl >= 1 || G.s.ai[d.id].p) },
  { id: 'l3', n: '第一個崗位上到 L3', ok: () => ALLD.some(d => G.s.ai[d.id].lvl >= 3) && !SCEN[G.sc].preAI },
  { id: 'ot95', n: '一週準時率 95% 以上', ok: () => 1 - G.wk.lateRate >= 0.95 },
  { id: 'dso45', n: '收數日數 45 日以內', ok: () => G.wk.dso <= 45 },
  { id: 'exp80', n: '體驗分 80 以上', ok: () => G.wk.exp >= 80 },
  { id: 'save100', n: '寫字樓每週慳出 100 個鐘', ok: () => G.wk.office0 - G.wk.office >= 100 },
  { id: 'w13', n: '撐過一季（13 週）', ok: () => G.s.week >= 13 },
  { id: 'w52', n: '撐過一年', ok: () => G.s.week >= 52 },
  { id: 'cash', n: '現金比開局多五成', ok: () => G.s.cash >= SCEN[G.sc].cash * 1.5 }
];
function milesCheck() { gs(); MILES.forEach(m => { if (!G.ms[m.id] && m.ok()) { G.ms[m.id] = G.s.week; xpAdd(200, '里程碑：' + m.n); toast('里程碑：' + m.n); if (typeof sfx === 'function') sfx('chime'); } }); }
const UNLOCKS = [
  { lv: 2, id: 'fair', n: '食品展銷會攤位', d: '喺業界食品展租攤位見餐廳老闆：$25,000，之後六週新客多六成（估）。', cost: 25000, go: () => { tmpAdd('lead', 1.6, 6); return '租咗攤位，之後六週多咗新客查詢。'; } },
  { lv: 3, id: 'cut', n: '切肉加工服務', d: '買切肉機、真空包裝機（$60,000），替餐廳切好分好：毛利加 0.6 個百分點，倉務工時多 8%（估）。', cost: 60000, go: () => { fxSet('gm', fxGet('gm', 0) + 0.006); fxSet('whK', fxGet('whK', 1) * 1.08); return '開始做切肉加工。'; } },
  { lv: 4, id: 'cold2', n: '加建第二個冷房', d: '$180,000 加建 0–4°C 冷房，可以放多啲冰鮮貨：齊貨率加 1 個百分點（估）。', cost: 180000, go: () => { fxSet('fill', fxGet('fill', 0) + 0.01); return '第二個冷房落成。'; } },
  { lv: 5, id: 'group', n: '同行聯合入貨', d: '同三間細批發行一齊向海外供應商落大單：入貨成本低 0.4 個百分點，要分享部分客戶資料（估）。', cost: 8000, go: () => { fxSet('gm', fxGet('gm', 0) + 0.004); return '加入聯合入貨。'; } }
];
function unlockPop(lv) {
  const u = UNLOCKS.filter(x => x.lv === lv); glog('升到第 ' + lv + ' 級' + (u.length ? '，解鎖：' + u.map(x => x.n).join('、') : ''), 'week', { toast: 1 });
  if (G.title || G.autoEv || G.demo) return; if (!u.length) return;
  G.seen.grow = 0; modal('<p class="evtag">升級 · 第 ' + lv + ' 級</p><h2>解鎖：' + u[0].n + '</h2><p>' + u[0].d + '</p><p class="hint">喺 dock「成長」面板「解鎖」可以隨時開始。掣上面有「新」字，撳過就會消失。</p><div class="mbtns"><button class="pill" data-act="closeM">遲啲先</button><button class="pill pri" data-act="openGrow">去睇</button></div>');
}
Object.assign(ACT, {
  openGrow: () => { closeModal(); openP('grow', 'unl'); },
  unl: v => { const u = UNLOCKS.find(x => x.id === v); gs(); if (!u || G.unl[v] || levelOf() < u.lv) return; if (G.s.cash + G.s.od < u.cost) { toast('現金唔夠'); return; } oneOff(G.s, -u.cost, u.n); G.unl[v] = G.s.week; glog(u.n + '：' + u.go(), 'money', { toast: 1 }); }
});
PDEF.grow = { t: '成長', subs: () => { gs(); return [['ch', '每週挑戰', G.ch ? '進行中' : ''], ['ms', '里程碑', Object.keys(G.ms).length + '/' + MILES.length], ['unl', '解鎖', '第 ' + levelOf() + ' 級']]; } };
PBODY.grow = sub => {
  gs(); const lv = levelOf(), nx = lv >= 6 ? null : lv * 500;
  const head = '<div class="kcs"><div class="kc"><span>等級</span><b>' + lv + '</b><i>經驗 ' + G.xp + (nx ? '／' + nx : '') + '</i></div><div class="kc"><span>員工士氣</span><b>' + Math.round(G.morale) + '</b><i>' + (G.morale < 45 ? '偏低：做嘢慢啲、易辭工' : G.morale > 75 ? '好：做嘢快少少' : '一般') + '</i></div></div>';
  if (sub === 'ms') return head + '<div class="mslist">' + MILES.map(m => '<div class="ms' + (G.ms[m.id] ? ' on' : '') + '"><b>' + m.n + '</b><span>' + (G.ms[m.id] ? '第 ' + G.ms[m.id] + ' 週達成' : '未達成') + '</span></div>').join('') + '</div><p class="hint">每個里程碑 +200 經驗。獎勵係經驗同士氣，唔係錢。</p>';
  if (sub === 'unl') return head + '<div class="ulist">' + UNLOCKS.map(u => { const can = lv >= u.lv, done = G.unl[u.id]; return '<div class="ucard' + (can ? '' : ' dim') + '"><b>' + u.n + '</b><p>' + u.d + '</p>' + (done ? '<span class="chip st-ready">第 ' + done + ' 週開始</span>' : '<button class="pill' + (can ? ' pri' : '') + '" data-act="unl" data-v="' + u.id + '"' + (can ? '' : ' disabled') + '>' + (can ? '開始（' + fmt$(u.cost) + '）' : '第 ' + u.lv + ' 級解鎖') + '</button>') + '</div>'; }).join('') + '</div>';
  const c = G.ch ? CHAL.find(x => x.id === G.ch.id) : null;
  return head + (c ? '<div class="chal"><small>今週挑戰（第 ' + G.ch.w + ' 週定，下週一結算）</small><b>' + c.n + ' ' + c.dir + ' ' + c.fmt(G.ch.tgt) + '</b><span>上週係 ' + c.fmt(G.ch.v0) + '。完成 +100 經驗、士氣 +3。</span></div>' : '<p class="empty">下週一先有挑戰。</p>') + (G.chHist && G.chHist.length ? '<div class="tw"><table><tr><th>週</th><th>挑戰</th><th>目標</th><th>結果</th></tr>' + G.chHist.slice().reverse().map(x => '<tr><td>' + x.w + '</td><td class="lft">' + x.n + '</td><td>' + x.tgt + '</td><td class="' + (x.ok ? 'up' : 'down') + '">' + x.got + '</td></tr>').join('') + '</table></div>' : '') + '<p class="hint">目標跟你間行上週實際數字定，大約四成機會做到。</p>';
};

/* ---------- 保險同法規 ---------- */
const INS = { pl: { n: '公眾責任保險', m: 0, d: '送貨撞爛客戶嘢、有人喺你倉跌親。自負額 $2,000。' }, stock: { n: '存貨（凍貨）保險', m: 0, d: '凍房壞機、火警報廢嘅貨，賠七成，自負額 $10,000。' } };
/* v0.9.1 自選保險跟規模：公眾責任按每月營業額 0.03% 加每架車 $60（送貨多、車多，出事機會多），存貨保險按存貨值每月 0.12%（有凍房加三成），全部估 */
function insOf(k) { const s = G.s, revM = (G.wk ? G.wk.rev : 0) * WPM, inv = s.inv || 0;
  if (k === 'pl') return { m: Math.round(250 + revM * 0.0003 + s.veh.length * 60), why: '按每月營業額約 ' + fmtK(revM) + '、' + s.veh.length + ' 架車計' };
  return { m: Math.round(Math.max(200, inv * 0.0012 * (SCEN[G.sc].coldRoom ? 1.3 : 1))), why: '按存貨值約 ' + fmtK(inv) + (SCEN[G.sc].coldRoom ? '、有凍房' : '') + '計' }; }
function insPrem() { gs(); let m = 0; for (const k in INS) if (G.ins[k]) m += insOf(k).m; return m; }
const RULES = [
  { n: '商業登記', law: '《商業登記條例》（第 310 章）', st: '已辦', d: '每年續期，約 $2,200（包括徵費）。', k: 'ok' },
  { n: '食物分銷商登記', law: '《食物安全條例》（第 612 章）', st: '已辦', d: '以批發供應食物要向食環署登記，三年 $195。冇登記最高罰 $50,000 同監禁 6 個月。要備存食物進出紀錄，出事要可以追溯。', k: 'ok' },
  { n: '凍房牌照', law: '食環署食物業牌照（凍房）', st: '老店、中型已持有', d: '大型凍房要領牌，巡查會睇溫度紀錄。一人公司用凍櫃（估：唔使）。', k: 'ok' },
  { n: '僱員補償保險', law: '《僱員補償條例》（第 282 章）', st: '強制，已買', d: '有請人就一定要買，搬貨、揸車受傷由保險賠。已計入每月保險開支。', k: 'ok' },
  { n: '汽車第三者保險', law: '《汽車保險（第三者風險）條例》', st: '強制，已買', d: '每架車都要，已計入車嘅牌費保險。', k: 'ok' },
  { n: '強積金', law: '《強制性公積金計劃條例》', st: '已供', d: '僱主供 5%，每人每月上限 $1,500。', k: 'ok' },
  { n: '個人資料私隱', law: '《個人資料（私隱）條例》（第 486 章）', st: '要留意', d: '客戶資料用嚟推廣要另外同意；畀 AI 處理亦要講清楚。客戶檔案入面三項同意分開記。', k: 'warn' },
  { n: '司機工時', law: '冇法例上限', st: '老闆決定', d: '香港冇法例限制貨車司機工時；運輸署只係對專線小巴有指引（每日駕駛唔多過 11 小時）。員工面板「准超時」開咗會多啲意外同辭工。', k: 'warn' },
  { n: '小額錢債審裁處', law: '《小額錢債審裁處條例》（第 338 章）', st: '追數用', d: '$75,000 以內嘅欠款，唔可以請律師代表，入稟費幾十至百幾蚊。超過要去區域法院。', k: 'info' }
];
PDEF.law = { t: '保險同法規', subs: () => [['ins', '保險', insPrem() ? fmt$(insPrem()) + '／月' : ''], ['law', '法規', '']] };
PBODY.law = sub => {
  gs();
  if (sub === 'law') return '<div class="lawcards">' + RULES.map(r => '<div class="lawc k-' + r.k + '"><b>' + r.n + '</b><small>' + r.law + '</small><span class="chip">' + r.st + '</span><p>' + r.d + '</p></div>').join('') + '</div><p class="hint">費用同罰則以政府最新公佈為準；標「估」嘅係示範估算。</p>';
  const B = insBase(G.s), nd = G.s.staff.filter(p => p.role === 'driver' || p.role === 'helper').length, np = G.s.staff.filter(p => p.role === 'picker').length, no = G.s.staff.length - nd - np, vy = G.s.veh.reduce((a, k) => a + VEH[k].lic + VEH[k].ins, 0);
  const must = '<div class="stcard"><b>強制保險（已經計入開支，跟規模變）</b><div class="insrows"><div><span>僱員補償</span><b class="num">' + fmt$(B.ec) + '／月</b><small>按每人人工同工種：' + nd + ' 個司機跟車 2.2%、' + np + ' 個倉務 1.5%、' + no + ' 個寫字樓 0.25%（估）。請多人、加人工就升。</small></div><div><span>財物同火險</span><b class="num">' + fmt$(B.prop) + '／月</b><small>按倉 ' + spaceOf(G.s).ft.toLocaleString() + ' 呎' + (SCEN[G.sc].coldRoom ? '、有凍房' : '') + '（估）。</small></div><div><span>汽車保險（第三者）</span><b class="num">已計入車費</b><small>' + G.s.veh.length + ' 架車，牌費加保險每年約 ' + fmt$(vy) + '；買車賣車跟住變。</small></div></div></div>';
  return '<p class="sub">保費跟你嘅規模：人多、車多、營業額大、存貨多，保費就高。下面兩樣係自己揀，金額按而家規模，每週一重計。</p>' + must + '<div class="lawcards">' + Object.keys(INS).map(k => { const x = INS[k], q = insOf(k), m = q.m; return '<div class="lawc"><b>' + x.n + '</b><span class="chip ' + (G.ins[k] ? 'st-ready' : '') + '">' + (G.ins[k] ? '而家：有買' : '而家：冇買') + '</span><p>' + x.d + '</p><ul class="pc"><li class="pro">＋ 出事唔使自己畀晒</li><li class="con">－ 每月 ' + fmt$(m) + '（估，' + q.why + '）</li></ul><button class="pill' + (G.ins[k] ? '' : ' pri') + '" data-act="ins" data-v="' + k + '">' + (G.ins[k] ? '退保' : '買') + '</button></div>'; }).join('') + '</div>' + (G.claims && G.claims.length ? '<h3>索償</h3><div class="tw"><table><tr><th>週</th><th>項目</th><th>賠償</th></tr>' + G.claims.map(c => '<tr><td>' + c.w + '</td><td class="lft">' + c.n + '</td><td>' + fmt$(c.x) + '</td></tr>').join('') + '</table></div>' : '');
};
Object.assign(ACT, { ins: v => { gs(); G.ins[v] = G.ins[v] ? 0 : 1; G.s.insAdd = (G.s.maint || 0) + insPrem(); glog((G.ins[v] ? '買咗' : '退咗') + INS[v].n, 'money', { toast: 1 }); } });

/* ---------- 每週鈎 ---------- */
function weekHooks(when) {
  if (!G) return; gs();
  if (when === 'pre') {
    G.s.moraleK = 1 + (G.morale - 62) / 100 * 0.07;   /* 士氣 62 係中性，同隔籬一樣 */
    G.s.insAdd = (G.s.maint || 0) + insPrem();
    return;
  }
  const h = G.wk;
  /* 隔籬行：同一個隨機數、同一個社會背景，冇 AI、做唔切就請人 */
  if (G.sh && !G.sh.dead) shopStep(G.sh, { d: 0.92 + 0.16 * grng((G.s.week - 1) * 17 + 3)(), r: grng((G.s.week - 1) * 29 + 5) });
  if (G.title) return;
  chalCheck(); chalNew(); milesCheck(); casesStep();
  /* 士氣：超時、做唔晒會跌；慢慢返去 62 */
  const over = DEPTS.filter(d => h.f[d.id] < 0.97).length;
  G.morale = clamp(G.morale + (62 - G.morale) * 0.08 - (h.fatigue || 0) * 40 - over * 0.8, 5, 98);
  /* 凍房壞機 → 事件同保險索償 */
  if (h.coldLoss > 0) { G.evCtx = { x: h.coldLoss }; if (G.ins.stock) { const pay = Math.max(0, h.coldLoss * 0.7 - 10000); if (pay > 0) { oneOff(G.s, pay, '存貨保險賠償（凍房壞機）'); (G.claims = G.claims || []).push({ w: G.s.week, n: '凍房壞機', x: pay }); glog('存貨保險賠 ' + fmt$(pay), 'money'); } } if (!G.autoEv && !G.demo) setTimeout(() => { if (G && !G.modal) evFire('coldFail'); }, 50); else evFire('coldFail'); }
  /* 超時太多：意外 */
  if ((h.fatigue || 0) > 0.04 && grng(G.s.week * 61)() < (h.fatigue - 0.03) * 4) { if (!G.autoEv && !G.demo) setTimeout(() => { if (G && !G.modal) evFire('crash'); }, 80); else evFire('crash'); }
  /* 月結提示 */
  if (G.s.week % 4 === 1 && G.s.week > 1) { if (typeof sfx === 'function') sfx('chime'); toast('新一個月：上月結算已入財務'); }
  /* 年度總結 */
  if (G.s.week % 52 === 1 && G.s.week > 1) { G.yearDue = 1; if (!G.autoEv && !G.demo) setTimeout(() => yearModal(), 120); }
}
function evTick(t0) { if (G.evAt && t0 < G.evAt.t && G.t >= G.evAt.t && !G.lock) { const id = G.evAt.id; G.evAt = null; evFire(id); } }

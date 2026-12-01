/* p_v08：客戶信用風險（燈號、早察覺、收緊數期）、平價來歷不明凍肉事件、讀單場景多啲真實樣本（v0.8）
   用戶 12-01：「開始做吧」（之前問批發行最在意乜：收唔收到錢、客執笠走數） */

/* ---------- 客戶信用風險 ----------
   做法：引擎每類客每週有執笠率；遊戲提前幾週揀定邊間客會出事（c.dis），出事前會有訊號：拖數、單量跌、要求延期。
   健康嘅客間中都會有假訊號（老闆去旅行遲咗找數）。收數 AI 令你早啲、準啲見到訊號。
   玩家可以收緊數期、改現金交收、設信貸上限：出事時欠你少啲（壞帳少），但健康嘅客會唔開心，有機會轉第二間。 */
const CRED_ACT = {
  tight: { n: '數期縮到 7 日', k: 0.5, leave: 0.12, d: '欠你嘅會慢慢少一半；健康嘅客有一成二機會唔開心轉第二間' },
  cod: { n: '改現金交收', k: 0.85, leave: 0.35, d: '以後即找，舊數要分期清；健康嘅客三成半會走' },
  limit: { n: '信貸上限', k: 0.35, leave: 0.05, d: '欠到上限就停貨，少少影響' }
};
function credLag() { return [3, 3, 1, 0][lvlOf(G.s, 'ar')]; }   /* 人手要等月尾對數先發現；L2 每週標異常；L3 即時 */
/* 每週：按每類客執笠率，預先揀定之後幾週會出事嘅客（另外有少數係搞唔掂但最後捱得過） */
function credPlan() {
  const s = G.s, so = typeof socAt === 'function' ? socAt(s.soc, s.week) : { haz: 1 }, r = grng(s.week * 211 + 9);
  CTYPE.forEach(ct => {
    const L = liveCusts().filter(c => c.t === ct.id && !c.dis), n = s.cust[ct.id] || 0; if (!L.length) return;
    const p = ct.haz / 52 * (SCEN[G.sc].hazF || 1) * (so.haz || 1) * 1.35;   /* 1.35：有啲出事但捱得過（估） */
    L.forEach(c => { if (r() < p) c.dis = { w: s.week, close: s.week + 4 + Math.floor(r() * 7), ok: r() < 0.26 }; });
  });
}
/* 每週記低每間客嘅真實訊號；玩家睇到嘅係 credLag 週之前嘅 */
function credSignals() {
  const s = G.s, r = grng(s.week * 97 + 31);
  liveCusts().forEach(c => {
    const st = c.dis ? clamp((s.week - c.dis.w + 1) / Math.max(1, c.dis.close - c.dis.w), 0, 1) : 0;
    let late = Math.max(0, 3 + (r() - 0.5) * 8 + st * 48), vol = clamp(st * 0.38 + (r() - 0.5) * 0.12, 0, 0.6), ask = st > 0.45 && r() < 0.35 ? 1 : 0;
    if (!c.dis && r() < 0.04) { late += 20 + r() * 15; c.noise = s.week; }   /* 假訊號 */
    if (c.noise && s.week - c.noise <= 1) late = Math.max(late, 22);
    (c.sig = c.sig || []).push({ w: s.week, late: Math.round(late), vol: vol, ask: ask }); if (c.sig.length > 8) c.sig.shift();
    if (ask && !c.askLog) { c.askLog = 1; custStory(c, '老闆問可唔可以延長數期'); }
  });
}
function credSeen(c) { const L = c.sig || [], lag = credLag(); const v = L.filter(x => x.w <= G.s.week - lag); return v.slice(-3); }
function credRisk(c) {
  const v = credSeen(c); if (!v.length) return 0; const l3 = lvlOf(G.s, 'ar') >= 3;
  const late = l3 ? v.reduce((a, x) => a + x.late, 0) / v.length : v[v.length - 1].late, vol = v.reduce((a, x) => a + x.vol, 0) / v.length, ask = v.some(x => x.ask);
  const lateSeen = lvlOf(G.s, 'ar') >= 2 ? late : (late >= 25 ? late : 0);   /* 人手要拖到月尾先察覺 */
  return clamp(Math.round(lateSeen * 1.05 + vol * 110 + (ask ? 22 : 0) - 4), 0, 100);
}
function credLight(x) { return x >= 60 ? ['紅', 'bad'] : x >= 32 ? ['黃', 'warn'] : ['綠', 'st-ready']; }
/* 減少欠款：改每間客嘅應收權重（總數由引擎計，唔會憑空多咗錢） */
const _arW8 = arW; arW = function (c) { return _arW8(c) * (c.credK === undefined ? 1 : c.credK); };
function credTick() {
  liveCusts().forEach(c => { if (!c.cred) return; const a = CRED_ACT[c.cred.k], wk = G.s.week - c.cred.w; c.credK = 1 - a.k * Math.min(1, wk / 3); });
}
function credDo(c, k) {
  if (!c || c.closed) return; const a = CRED_ACT[k], r = grng(c.id * 31 + G.s.week)();
  if (k === 'none') { if (c.cred && c.cred.t0 !== undefined) c.term = c.cred.t0; c.cred = null; c.credK = 1; glog(c.name + '：回復正常數期', 'money'); return; }
  const t0 = c.cred ? c.cred.t0 : c.term; c.cred = { k: k, w: G.s.week, x0: custAR(c), t0: t0 }; c.term = k === 'cod' ? 0 : k === 'tight' ? Math.min(t0, 7) : t0; custStory(c, '我哋改咗佢嘅數期：' + a.n);
  const healthy = !c.dis || c.dis.ok;
  if (k === 'cod') { const got = arCollect(c.t, custAR(c) * (healthy ? 0.35 : 0.2), '改現金交收：' + c.name + ' 先清部分舊數'); }
  if (healthy && r < a.leave) { loseCust(c, '唔滿意我哋收緊數期，轉咗供應商'); glog(c.name + ' 唔滿意你收緊數期，轉咗第二間（佢其實冇事）', 'cust', { toast: 1 }); G.credFalse = (G.credFalse || 0) + 1; return; }
  glog(c.name + '：' + a.n + '。' + (healthy ? '佢有啲唔開心，但接受咗' : '佢冇出聲就答應咗'), 'money', { toast: 1 });
}
/* 執笠揀邊間：引擎決定每類執幾多間；先由「出咗事兼到期」嘅客執，餘下先交返原本隨機揀。佢出事前你減少咗嘅欠款，當壞帳少咗 */
const _syncCusts8 = syncCusts; syncCusts = function (h) {
  if (!G || !G.s || !G.custs) return _syncCusts8(h);
  /* 引擎每週已經按執笠率減客同加新客（淨數），所以呢度執咗嘅客唔再減 s.cust：佢個位會由新客補返，總數同引擎一致；壞帳引擎已經計咗 */
  liveCusts().filter(c => c.dis && !c.dis.ok && G.s.week >= c.dis.close).forEach(c => { const full = custARraw(c), now = custAR(c); c.closed = G.s.week; c.why = '執笠';
    glog('客戶執笠：' + c.name + '（' + c.dist + '）結業，欠約 ' + fmt$(now) + ' 收唔返大部分' + (c.cred ? '（你早咗收緊數期）' : credRisk(c) >= 32 ? '（之前已經亮燈）' : ''), 'cust', { cid: c.id, toast: 1 }); custStory(c, '結業，欠款大部分收唔返');
    G.credClosed = (G.credClosed || 0) + 1; if (credRisk(c) >= 32 || c.redW) G.credWarned = (G.credWarned || 0) + 1;
    const saved = c.cred ? Math.max(0, (full - now) * 0.85) : 0;
    if (saved > 1) { badRecover(saved, '早察覺：' + c.name + ' 執笠前收緊數期，少咗壞帳'); G.credSaved = (G.credSaved || 0) + saved; glog('早察覺：因為你早咗收緊 ' + c.name + ' 嘅數期，少蝕 ' + fmt$(saved), 'money', { toast: 1 }); } });
  _syncCusts8(h);
  /* 出咗事但捱得過嘅客：到期就恢復正常 */
  liveCusts().forEach(c => { if (c.dis && c.dis.ok && G.s.week >= c.dis.close) { custStory(c, '最難捱嗰排過咗，找數正常返'); c.dis = null; } });
};
function custARraw(c) { const k = c.credK; c.credK = 1; const v = custAR(c); c.credK = k; return v; }
/* 每週鈎 */
const _weekHooks8 = weekHooks; weekHooks = function (when) {
  _weekHooks8(when); if (!G || G.title || when !== 'post') return;
  credPlan(); credSignals(); credTick();
  const red = liveCusts().filter(c => credRisk(c) >= 60 && !c.cred && !c.redW);
  red.forEach(c => { c.redW = G.s.week; });
  if (red.length) { glog('信用紅燈：' + red.slice(0, 3).map(c => c.name).join('、') + (red.length > 3 ? ' 等 ' + red.length + ' 間' : '') + '（拖數、單量跌或者要求延期）', 'money', { toast: 1 }); if (typeof sfx === 'function') sfx('alert'); }
  if (G.credAuto) red.forEach(c => credDo(c, G.credAuto === 2 ? 'cod' : 'tight'));
};
/* 客戶面板：信用風險 */
const _custSubs8 = PDEF.cust.subs; PDEF.cust.subs = () => { const a = _custSubs8(), n = liveCusts().filter(c => credRisk(c) >= 60).length; a.splice(1, 0, ['cred', '信用風險', n ? n + ' 紅燈' : '']); return a; };
const _custBody8 = PBODY.cust; PBODY.cust = sub => {
  if (sub !== 'cred') return _custBody8(sub);
  const L = liveCusts().map(c => ({ c: c, r: credRisk(c), ar: custAR(c) })).sort((a, b) => b.r - a.r || b.ar - a.ar).slice(0, 24), l = lvlOf(G.s, 'ar');
  const ai = '<div class="needai' + (l >= 2 ? ' ok' : '') + '">' + (l >= 2 ? '收數 AI L' + l + '：' + (l >= 3 ? '即時睇每間客嘅找數同落單規律，標出異常，擬好傾數訊息（要人去傾）' : '每週標出拖數同單量跌嘅客（遲一週）') : '而家靠人手：月尾對數先發現邊間拖數（遲三週），單量跌要老闆自己留意。收數 L2 每週標異常，L3 即時。<button class="mini" data-act="aiDo" data-k="ar" data-v="2">用 L2</button>') + '</div>';
  const pol = '<div class="prow"><span>紅燈自動做</span>' + seg2('credAuto', G.credAuto || 0, [[0, '每次我決定'], [1, '縮數期'], [2, '改現金']]) + '<span class="hint">執笠 ' + (G.credClosed || 0) + ' 間，之前有亮燈 ' + (G.credWarned || 0) + ' 間 · 早察覺少咗壞帳 ' + fmtK(G.credSaved || 0) + ' · 收緊之後走咗嘅健康客 ' + (G.credFalse || 0) + ' 間</span></div>';
  return '<p class="sub">每間客嘅燈號由佢最近嘅找數、落單量同有冇要求延期計出嚟。紅燈唔一定會執笠（有假訊號），綠燈都可能突然出事。收緊數期會令出事時欠你少啲，但健康嘅客會唔開心。</p>' + ai + pol +
    '<div class="crlist">' + L.map(x => { const c = x.c, lt = credLight(x.r), v = credSeen(c), last = v[v.length - 1] || { late: 0, vol: 0 }, act = c.cred ? CRED_ACT[c.cred.k].n : '';
      return '<div class="crrow"><span class="chip ' + lt[1] + '">' + lt[0] + ' ' + x.r + '</span><div class="crn"><b>' + esc(c.name) + '</b><small>' + CT[c.t].name + ' · ' + c.dist + ' · 數期 ' + c.term + ' 日</small></div>' +
        '<div class="crs"><span>拖數 ' + last.late + ' 日</span><span>單量 ' + (last.vol > 0.05 ? '跌 ' + Math.round(last.vol * 100) + '%' : '正常') + '</span>' + (v.some(s => s.ask) ? '<span class="bad">要求延期</span>' : '') + (l < 2 && v.length && credLag() > 1 ? '<small>（' + credLag() + ' 週前嘅資料）</small>' : '') + '</div>' +
        '<div class="cra"><b>欠 ' + fmtK(x.ar) + '</b>' + (act ? '<small>' + act + '</small>' : '') + '</div>' +
        '<div class="crb">' + ['tight', 'cod', 'limit'].map(k => '<button class="mini' + (c.cred && c.cred.k === k ? ' on' : '') + '" data-act="credDo" data-k="' + k + '" data-v="' + c.id + '" title="' + CRED_ACT[k].d + '">' + CRED_ACT[k].n + '</button>').join('') + '<button class="mini ghost" data-act="credDo" data-k="none" data-v="' + c.id + '"' + (c.cred ? '' : ' style="visibility:hidden"') + '>還原</button></div></div>'; }).join('') + '</div><p class="hint">燈號、出事機率同假訊號比例係估算。「少咗壞帳」按出事前你減少咗嘅欠款計（八成半收唔返嘅部分）。</p>';
};
Object.assign(ACT, { credDo: (v, b) => credDo(G.custs.find(x => x.id === +v), b.dataset.k) });
const _setV8 = ACT.set; ACT.set = (v, b) => { if (b.dataset.k === 'credAuto') { G.credAuto = +v; glog('信用紅燈自動：' + ['每次我決定', '縮數期', '改現金'][+v], 'money'); return; } _setV8(v, b); };
/* 年結：加一行早察覺 */
const _yearHTML8 = yearHTML; yearHTML = function () { const h = _yearHTML8(); if (G.visit) return h; return h.replace('<div class="charts2">', '<div class="credy"><b>早察覺少咗嘅壞帳：' + fmtK(G.credSaved || 0) + '</b><span>隔籬行冇做信用管理：0 · 因為收緊數期走咗嘅健康客：' + (G.credFalse || 0) + ' 間</span></div><div class="charts2">'); };
/* 顧問、AI 嘅一日：收數 AI 嘅新工作 */
const _dayStart8 = dayStart; dayStart = function () { _dayStart8(); if (!G || G.title) return; if (lvlOf(G.s, 'ar') >= 2 && G.day % 7 === 0) { const n = liveCusts().filter(c => credRisk(c) >= 32).length; G.aiDay.push({ day: G.day, t: 600, k: 'ar', txt: '每週信用檢查：標出 ' + n + ' 間黃燈或者紅燈嘅客，列出拖數同單量變化，等會計睇' }); } };

/* ---------- 平價來歷不明凍肉 ---------- */
const CHEAPV = [
  ['有人推銷平價凍肉', '一個自稱「冷鏈直送」嘅人 WhatsApp 你，話有內地凍豬扒同牛肋條，平市價四成，冇單據、要現金。'],
  ['熟客問你點解咁貴', '一間茶餐廳老闆話街市有人賣「半價凍肉」畀佢，問你跟唔跟價，唔跟就轉。'],
  ['同行話佢入平貨', '隔籬一間細批發行話佢喺網上搵到平貨，叫你一齊入，分攤運費。']
];
EVENTS.push({ id: 'cheapMeat', w: 2, when: () => G.s.week > 6, make: () => { const v = CHEAPV[Math.floor(grng(G.day * 29 + 3)() * CHEAPV.length)]; return {
  t: v[0], b: v[1] + '（2025 年海關破獲過經沙頭角走私、冇冷藏運送嘅平價凍肉，買家同街市肉檔都有人被捕）', ai: lvlOf(G.s, 'buy') >= 2 ? '採購 AI 有齊每批貨嘅來源同溫度紀錄，可以即刻出一份「冷鏈同溯源」畀客睇。' : '採購 L2 會記低每批貨嘅來源、到貨溫度同食環署證明，同客講價嗰陣有證據。',
  o: [{ l: '入嚟賣，跟市價', pro: '毛利高好多', con: '違法，被查會釘牌兼口碑大跌', f: () => { if (grng(G.s.week * 13)() < 0.4) { oneOff(G.s, -50000, '來歷不明凍肉：充公同罰款（估）'); G.s.rep = Math.max(5, G.s.rep - 8); moraleAdd(-6, '公司俾海關查'); return '海關同食環署上門，貨被充公、要罰款，報紙都有報。'; } tmpAdd('cogs', 0.97, 4); return '暫時冇事，但每次送貨都驚。'; } },
    { l: '唔入，畀客睇溯源紀錄', pro: '守住口碑同牌照', con: '有幾間客會轉', f: () => { tmpAdd('churn', lvlOf(G.s, 'buy') >= 2 ? 1.02 : 1.08, 4); return lvlOf(G.s, 'buy') >= 2 ? '採購 AI 出咗溯源紀錄，大部分客明白，留低。' : '你逐間打電話解釋，有幾間仍然轉咗。'; } },
    { l: '唔入，同熟客減少少', pro: '大部分客留低', con: '毛利少一個百分點', f: () => { G.s.pmBack = { v: G.s.pm, w: G.s.week + 6 }; G.s.pm *= 0.99; tmpAdd('churn', 1.03, 4); return '減咗一個百分點，六週後還原。'; } }] }; } });
EVN.cheapMeat = EVENTS[EVENTS.length - 1];

/* ---------- 讀單：多啲真實樣本（潦草、英文夾雜、相影唔清、AI 好有信心咁讀錯） ---------- */
const READX = [
  c => ({ q: 'AI 讀咗張手寫單：「雞翼 20」，信心 96%。原相嗰隻字好潦草。', card: '收單 AI：雞翼 20 公斤（信心 96%）\n客戶檔案：佢通常落「雞扒 20」', anim: 'paper',
    o: [['照 AI 入雞翼', false, 'AI 信心高唔等於啱。潦草字同佢平時落開嘅貨唔同，就要人睇返原相。'], ['睇原相再對紀錄', true, '「扒」同「翼」潦草時好似。對返佢平時落開雞扒，再影相問主廚確認。'], ['兩樣各送一半', false, '一半錯貨一樣要補送，仲浪費。']] }),
  c => ({ q: '語音講：「Ribeye 三 kg，要 US 嗰隻，唔要澳洲」。', card: '語音轉文字：「Ribeye 三 kg，要 US 嗰隻」\n倉存：美國肉眼 2 kg、澳洲肉眼 8 kg', anim: 'paper',
    o: [['補澳洲肉眼三公斤', false, '佢講明唔要澳洲。換貨要先問。'], ['先送兩公斤再問', true, '有幾多送幾多，同時即刻問佢少一公斤點算，或者幾時補。'], ['照入三公斤美國', false, '倉得兩公斤，入咗三公斤執貨就會漏。']] }),
  c => ({ q: '張相反光，「凍蝦仁」嗰行數字睇唔到。', card: '收單 AI：凍蝦仁 ？包（信心 41%，已標黃）\n上兩週：每週 6 包', anim: 'paper',
    o: [['照上兩週入六包', false, '兩週紀錄唔算規律，估錯就多送或者少送。'], ['即刻請佢再影過', true, 'AI 標咗低信心就係要人跟。WhatsApp 請佢再影一張最快。'], ['唔入呢行等佢問', false, '冇講就唔送，聽朝廚房冇蝦仁用。']] })
];
const _hBuild8 = hBuild; hBuild = function (k) { const b = _hBuild8(k); if (k !== 'read' || !b || !b.steps) return b; const r = grng(G.day * 7 + 3); const i = Math.floor(r() * READX.length), j = (i + 1 + Math.floor(r() * (READX.length - 1))) % READX.length;
  const add = [READX[i](b.c)]; if (lvlOf(G.s, 'ord') >= 2) add.push(READX[j](b.c)); b.steps.splice(Math.max(1, b.steps.length - 1), 0, ...add); return b; };

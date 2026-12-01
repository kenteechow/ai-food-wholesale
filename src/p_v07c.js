/* p_v07c：每張單工時拆解（而家 vs 冇 AI，邊段人做、人＋AI、AI 做人覆核）；生意面板每條收入線流程圖（v0.7） */

/* 一張單由落單到收錢嘅每一段：分鐘數按引擎公式（收單渠道、執貨行數、送貨落貨、開發票收數） */
function orderSteps(o) {
  const s = G.s, ch = CHAN[o.ch], c = G.custs.find(x => x.id === o.cid) || {}, ct = CT[c.t] || {};
  const k = id => keepOf(s, id), L = id => lvlOf(s, id);
  const mode = (id, ai) => { const l = L(id); if (!l) return ['人做', 'h']; if (l === 1) return ['人＋工具', 'h']; return ai ? ['AI 做、人覆核', 'a'] : ['人＋AI', 'm']; };
  const helpers = s.staff.filter(p => p.role === 'helper').length, unload = 8 * (1 - 0.3 * Math.min(1, helpers / Math.max(1, s.veh.length)));
  const ordAI = o.ai, ordNow = o.ai ? ch.min * (1 - (1 - k('ord')) * ch.ai) + 0.5 * k('ord') : ch.min + 0.5;
  const S = [
    { n: '收單', who: '文員', dept: 'ord', m0: ch.min + 0.5, m: ordNow, md: ordAI ? ['AI 讀單、人覆核', 'a'] : mode('ord'), why: ch.name + (o.ai ? '：AI 讀咗出草稿，文員撳確認' : L('ord') >= 2 ? '：呢張 AI 讀唔到（' + (ch.ai < 0.5 ? '電話要人聽' : '客未同意或者太亂') + '），人手入' : '') },
    { n: '對貨、開送貨單', who: '文員', dept: 'buy', m0: 1.5, m: 1.5 * k('buy'), md: mode('buy', 1), why: L('buy') >= 2 ? '系統對存貨，缺貨即刻提議代替品' : '人手對存貨表' },
    { n: '執貨', who: '倉務', dept: 'wh', m0: 2.5 + o.lines * 0.9, m: (2.5 + o.lines * 0.9) * k('wh'), md: L('wh') >= 2 ? ['人＋AI（掃碼、執貨路線）', 'm'] : mode('wh'), why: o.lines + ' 行貨；搬貨一定要人' },
    { n: '驗貨上車', who: '倉務', dept: 'wh', m0: 1.2, m: 1.2 * (L('wh') >= 2 ? 0.7 : 1), md: L('wh') >= 2 ? ['人＋AI（掃碼驗數）', 'm'] : ['人做', 'h'], why: '冷鏈貨要驗溫' },
    { n: '送貨落貨', who: '司機', dept: 'drv', m0: 8 + unload, m: 8 * lv(s, 'drv', DEPT.drv.keep) + unload, md: L('drv') >= 2 ? ['人＋AI（路線、到達通知）', 'm'] : ['人做', 'h'], why: (ct.name || '') + '；揸車同搬貨 AI 做唔到' },
    { n: '開發票、對數', who: '會計', dept: 'ar', m0: 2.4, m: 2.4 * k('ar'), md: mode('ar', 1), why: L('ar') >= 2 ? 'AI 自動開票、對銀行入數' : '人手開票、逐筆對' },
    { n: '追數', who: '會計', dept: 'ar', m0: c.term ? 1.2 : 0, m: c.term ? 1.2 * k('ar') : 0, md: c.term ? mode('ar', 1) : ['現金', 'h'], why: c.term ? '數期 ' + c.term + ' 日；打電話要人，AI 出提醒' : '即找唔使追' }
  ];
  return S;
}
function orderDetailHTML(id) {
  const o = G.orders.find(x => x.id === +id); if (!o) return '<p class="empty">張單已經過咗期。</p>';
  const c = G.custs.find(x => x.id === o.cid) || {}, S = orderSteps(o), t0 = S.reduce((a, x) => a + x.m0, 0), t1 = S.reduce((a, x) => a + x.m, 0), mx = Math.max(...S.map(x => x.m0));
  return '<div class="odh"><button class="mini" data-act="ordBack">← 返訂單列表</button><b>' + esc(c.name || '') + '</b><small>' + hm(o.at) + ' · ' + CHAN[o.ch].name + ' · ' + o.lines + ' 行 · ' + fmt$(o.val) + ' · ' + STN[o.st] + '</small></div>' +
    '<div class="kcs"><div class="kc"><span>呢張單總工時</span><b>' + t1.toFixed(1) + ' 分鐘</b><i>冇 AI：' + t0.toFixed(1) + ' 分鐘</i></div><div class="kc"><span>慳咗</span><b class="' + (t0 - t1 > 0.05 ? 'up' : '') + '">' + Math.round((1 - t1 / t0) * 100) + '%</b><i>' + (t0 - t1).toFixed(1) + ' 分鐘</i></div></div>' +
    '<div class="legend"><span><i style="background:var(--good)"></i>人做</span><span><i style="background:var(--k-time)"></i>人＋AI</span><span><i style="background:var(--c4)"></i>AI 做、人覆核</span><span><i style="background:var(--line)"></i>冇 AI 嘅時間</span></div>' +
    '<div class="osteps">' + S.filter(x => x.m0 > 0).map(x => '<div class="ostep"><div class="osn"><b>' + x.n + '</b><small>' + x.who + ' · <span class="md ' + x.md[1] + '">' + x.md[0] + '</span></small></div><div class="osb"><span class="ob0" style="width:' + Math.round(x.m0 / mx * 100) + '%"></span><span class="ob1 ' + x.md[1] + '" style="width:' + Math.round(x.m / mx * 100) + '%"></span></div><div class="osm"><b>' + x.m.toFixed(1) + '</b><small>冇 AI ' + x.m0.toFixed(1) + '</small></div><small class="osw">' + x.why + '</small></div>').join('') + '</div>' +
    '<p class="hint">分鐘數按遊戲引擎嘅平均公式計（估），唔包括等車、塞車。灰色係冇 AI 要幾耐，顏色係而家。</p>';
}
const _ordSubs7 = PDEF.orders.subs; PDEF.orders.subs = () => { const a = _ordSubs7(); if (G.ordSel) a.push(['one', '一張單', '']); return a; };
const _ordBody7 = PBODY.orders; PBODY.orders = sub => { if (sub === 'one' && G.ordSel) return orderDetailHTML(G.ordSel); return _ordBody7(sub).replace(/<tr><td>(\d\d:\d\d)<\/td>/g, (m, t) => m); };
/* 訂單列表：落單時間變做「拆解」掣 */
const _orderRows7 = orderRows; orderRows = function (os) { let h = _orderRows7(os); os.forEach(o => { h = h.replace('<tr><td>' + hm(o.at) + '</td><td class="lft"><button class="lnk" data-act="custOpen" data-v="' + o.cid + '">', '<tr><td><button class="lnk" data-act="ordSel" data-v="' + o.id + '" title="睇呢張單每段工時">' + hm(o.at) + ' ›</button></td><td class="lft"><button class="lnk" data-act="custOpen" data-v="' + o.cid + '">'); }); return h; };
Object.assign(ACT, { ordSel: v => { G.ordSel = +v; G.panel.sub = 'one'; }, ordBack: () => { G.panel.sub = 'tonight'; } });

/* 收入線流程圖：每類客一條；每格寫數量、工時、負責崗位、成本；綠人手、藍 AI 協助、紅塞（寫原因）、灰未開始；最耗時嗰格有框 */
function lineFlow(t) {
  const h = G.wk, s = G.s, n = s.cust[t.id] || 0; if (n < 0.5) return '';
  const ordN = n * t.freq, share = ordN / Math.max(1, h.orders), L = id => lvlOf(s, id);
  const cell = (id, nm, qty, hrs, cost) => { const f = h.f ? h.f[id] : 1, l = L(id), u = h.need[id] / Math.max(1, h.cap[id] + (h.cov[id] || 0) + (h.ownerBy[id] || 0));
    const st = f < 0.98 ? 'stuck' : l >= 2 ? 'ai' : 'man'; return { id: id, nm: nm, qty: qty, hrs: hrs, cost: cost, st: st, why: f < 0.98 ? '做唔晒 ' + Math.round((1 - f) * 100) + '%（' + (h.need[id] > h.cap[id] ? '人手唔夠' : '時間唔夠') + '）' : u > 0.9 ? '就嚟做唔切' : '', who: DEPT[id].who + (l ? ' · AI L' + l : '') }; };
  const hrOf = id => h.need[id] * share, wage = id => { const ppl = s.staff.filter(p => ROLES[p.role].dept === id); return ppl.length ? ppl.reduce((a, p) => a + p.pay, 0) / ppl.length / (WPM * 44) : 120; };
  const C = [cell('cs', '接觸同報價', Math.round(n) + ' 間客', hrOf('cs'), hrOf('cs') * wage('cs')), cell('ord', '收單', Math.round(ordN) + ' 張', hrOf('ord'), hrOf('ord') * wage('ord')), cell('buy', '入貨', fmtK(h.cogs * share), hrOf('buy'), h.cogs * share * 0), cell('wh', '執貨', Math.round(ordN * (t.lines || 8)) + ' 行', hrOf('wh'), hrOf('wh') * wage('wh')), cell('drv', '送貨', Math.round(ordN) + ' 站', hrOf('drv'), hrOf('drv') * wage('drv')), cell('ar', '收數', t.term ? t.term + ' 日數期' : '現金', hrOf('ar'), hrOf('ar') * wage('ar'))];
  const mx = C.reduce((a, x) => x.hrs > a.hrs ? x : a, C[0]);
  const rev = (h.revT && h.revT[t.id]) || 0;
  return '<div class="lflow"><div class="lfh"><b>' + t.name + '</b><small>' + Math.round(n) + ' 間 · 每週 ' + Math.round(ordN) + ' 張單 · 營業額約 ' + fmtK(rev || h.rev * share) + '</small></div><div class="lfc">' + C.map((x, i) => (i ? '<i class="arr"></i>' : '') + '<div class="lfn ' + x.st + (x === mx ? ' top' : '') + '"><b>' + x.nm + '</b><span>' + x.qty + '</span><span>' + x.hrs.toFixed(1) + ' 小時／週</span><small>' + x.who + '</small>' + (x.cost > 1 ? '<small>人工約 ' + fmtK(x.cost) + '</small>' : '') + (x.why ? '<small class="bad">' + x.why + '</small>' : '') + '</div>').join('') + '</div></div>';
}
const _bizSub7c = PBODY.biz; PBODY.biz = sub => {
  if (sub !== 'flow') return _bizSub7c(sub);
  return '<p class="sub">每類客一條收入線：由接觸到收錢，每格係呢類客每週用幾多工時（按單量攤分，估）。</p><div class="legend"><span><i style="background:var(--good)"></i>人手</span><span><i style="background:var(--k-time)"></i>AI 協助（L2 或以上）</span><span><i style="background:var(--crit)"></i>塞住</span><span><i style="border:2px solid var(--ink);background:transparent"></i>最耗時</span></div>' + CTYPE.map(lineFlow).join('') + '<p class="hint">入貨嘅成本係貨價（唔計喺人工）。工時按呢類客佔總單量嘅比例攤分，唔係逐張單計。</p>';
};

/* p_v07d：示範模式跟返 v0.7（AI 三組、顧問、帳單、轉崗、存貨、收入線、工時拆解、年結對比） */
DEMO.length = 0;
DEMO.push(
  { t: '福昌隆糧油凍肉', d: '深水埗家族食材批發，做咗三十年，供應 120 間茶餐廳、酒樓同飯堂。12 個員工、4 架車，但每月蝕緊錢。睇下一日點運作。', go: () => { G.paused = true; G.panel = null; camFocus(); } },
  { t: '14:00 至 23:00 收單', d: '餐廳收工前用 WhatsApp、語音、手寫單相、電話、傳真落單。三個文員逐張抄入系統。撳任何一張單，可以睇佢由收單到收錢每段用幾多分鐘、邊段係人做。', go: () => { ffTo(1230); const o = G.orders.find(x => x.day === G.day && x.st !== 'wait'); if (o) { G.ordSel = o.id; openP('orders', 'one'); } else openP('orders', 'tonight'); } },
  { t: '夜更執貨', d: '倉務半夜喺凍房、冷房、乾貨區執貨，沿住貨架通道行。搬貨、驗溫一定要人做。', go: () => { ffTo(120); G.panel = null; const D = DIM[G.sc]; camTo(UX0 + D.w / 2, -D.d + 4, 12, 0.6); } },
  { t: '05:00 出車', d: '四架凍車出車，司機跟車一齊落貨。AI 只可以幫手排路線同通知客幾時到。', go: () => { ffTo(310); G.panel = null; camFocus(); } },
  { t: '邊個做唔切', d: '司機同倉務做到爆，寫字樓文員卻有空閒。每個人都有自己嘅性格同士氣，做到爆嘅人會病、會走。', go: () => { openP('staff', 'people'); } },
  { t: '每條收入線邊度塞', d: '茶餐廳、酒樓、酒店、飯堂，每條線由接觸到收錢。紅色係做唔晒、有框嘅係最耗時。', go: () => { openP('biz', 'flow'); } },
  { t: '存貨：壓錢定缺貨', d: '每類貨存幾多日由你定。農曆新年前要早啲入貨，存多咗壓現金、冰鮮會變壞、凍房會爆。', go: () => { openP('stock', 'plan'); } },
  { t: '問 AI 顧問', d: '每個崗位每一級都試行 12 週同一年，同唔郁比較。AI 分三組：節省時間、增加收入、慳成本。', go: () => { advRun(); openP('ai', 'adv'); } },
  { t: '部署收數同收單 AI', d: '收數 L2 自動對數、擬追數訊息；收單 L2 讀 WhatsApp 同手寫單相出草稿，文員確認先入單。有建置費、月費、部署週數。', go: () => { ['ar', 'ord'].forEach(id => { if (G.s.ai[id].lvl < 2 && !G.s.ai[id].p) deployAI(G.s, id, 2); }); glog('示範：部署收數 L2 同收單 L2', 'ai'); openP('ai', 'ov'); } },
  { t: '快進五週', d: '部署要幾週，上線頭四週係磨合期，效率由一半慢慢升到足額。', go: () => { advance(35); ffTo(1200); openP('ai', 'ov'); } },
  { t: 'AI 帳單', d: '每週按三組列：節省時間（折合人工，唔係現金）、增加收入、慳成本，再減月費、建置費攤分同 AI 出錯。', go: () => { openP('ai', 'bill'); } },
  { t: '慳出嚟嘅時間點用', d: '文員空咗，可以請走（遣散費、士氣跌、口碑跌）、減鐘，或者轉崗做營業去搵新客。示範揀轉崗。', go: () => { const i = G.s.staff.findIndex(p => p.role === 'clerk'); if (i >= 0 && G.s.staff[i].role === 'clerk') ACT.retrainDo('sales', { dataset: { k: i } }); openP('staff', 'list'); } },
  { t: 'AI 嘅一日', d: '逐條睇 AI 今日做咗咩：讀單、入單、對數、擬追數訊息。每樣都有人確認。', go: () => { advance(7); ffTo(1385); openP('ai', 'day'); } },
  { t: '同隔籬比較', d: '隔籬行同一個社會背景、同樣嘅價錢同事件，但唔用 AI、做唔切就請人。睇現金差幾遠，同埋每個數點計。', go: () => { advance(21); openP('money', 'year'); } },
  { t: '成果報告', d: '慳到幾多工時、回覆快咗幾多、AI 月費、AI 做唔到嘅嘢。慳出嚟嘅時間要老闆決定點用，先會變成錢。', go: () => { openP('ai', 'rep'); } }
);

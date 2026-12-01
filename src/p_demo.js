/* p_demo (v0.5)：參觀隔籬行、年度總結、AI 成果報告、示範模式、音效。 */

/* ---------- 參觀隔籬行 ---------- */
function visitStart() {
  if (!G || !G.sh || G.hands) return; closeModal();
  G.vSave = { s: G.s, wk: G.wk, panel: G.panel }; G.visit = 1; G.lock = 1; G.panel = null;
  G.s = G.sh; G.wk = G.sh.hist[G.sh.hist.length - 1]; document.body.classList.add('m-visit');
  if (W3.ok) { buildShop(); camFocus(); } for (const k in UIC) delete UIC[k]; glog('參觀隔籬行：' + SH_NAME[G.sc], 'misc');
}
function visitEnd() {
  if (!G.visit) return; G.s = G.vSave.s; G.wk = G.vSave.wk; G.visit = 0; G.lock = 0; G.vSave = null; document.body.classList.remove('m-visit');
  if (W3.ok) { buildShop(); camFocus(); } for (const k in UIC) delete UIC[k];
}
function avg4(H, f) { const l = H.slice(-4); return l.reduce((a, r) => a + f(r), 0) / Math.max(1, l.length); }
const CMPR = [
  ['現金', s => s.cash, '$'], ['每月利潤（近 4 週）', s => avg4(s.hist, r => r.profit + r.oneoff) * WPM, '$'], ['每月營業額', s => avg4(s.hist, r => r.rev) * WPM, '$'],
  ['每月人工（連強積金、超時、老闆底薪）', s => avg4(s.hist, r => r.cost.wage + r.cost.mpf + (r.cost.ot || 0) + r.cost.owner) * WPM, '$'], ['AI 月費', s => avg4(s.hist, r => r.cost.ai) * WPM, '$'],
  ['員工', s => s.staff.length, 'n'], ['車', s => s.veh.length, 'n'], ['客', s => custTotal(s), 'n'], ['體驗分', s => s.exp, 'n'],
  ['準時率', s => 1 - avg4(s.hist, r => r.lateRate), 'p'], ['寫字樓每週工時', s => avg4(s.hist, r => r.office), 'n'], ['應收帳', s => arTotal(s), '$']
];
function cmpV(v, t) { return t === '$' ? fmtK(v) : t === 'p' ? (v * 100).toFixed(1) + '%' : Math.round(v).toLocaleString('en-US'); }
function visitHTML() {
  const me = G.vSave.s, sh = G.sh;
  return '<div class="hudbox glass vcmp"><div class="hhead"><b>你 vs 隔籬</b><span>' + SH_NAME[G.sc] + '：唔用 AI，做唔切就請人</span></div><div class="tw"><table><tr><th></th><th>你</th><th>隔籬</th></tr>' + CMPR.map(c => '<tr><td class="lft">' + c[0] + '</td><td>' + cmpV(c[1](me), c[2]) + '</td><td>' + cmpV(c[1](sh), c[2]) + '</td></tr>').join('') + '</table></div><p class="hint">兩間行同一個社會背景、同一套隨機數，人工同老闆底薪用同一個口徑。隔籬做唔切會請人買車，所以規模可能唔同。</p><button class="pill pri" data-act="visitEnd">返去自己間行（時間停咗）</button></div>';
}
Object.assign(ACT, { visit: () => visitStart(), visitEnd: () => visitEnd() });

/* ---------- 年度總結 ---------- */
function yearHTML() {
  const me = G.visit ? G.vSave.s : G.s, sh = G.sh, n = Math.min(52, me.hist.length);
  if (n < 4) return '<p class="empty">做多幾週先有總結。</p>';
  const sl = (s, f) => s.hist.slice(-n).reduce((a, r) => a + f(r), 0);
  const rows = [['營業額', s => sl(s, r => r.rev), '$'], ['利潤（連一次性支出）', s => sl(s, r => r.profit + r.oneoff), '$'], ['現金流', s => sl(s, r => r.cf + r.oneoff), '$'], ['人工（連強積金、超時、老闆底薪）', s => sl(s, r => r.cost.wage + r.cost.mpf + (r.cost.ot || 0) + r.cost.owner), '$'], ['AI 月費合共', s => sl(s, r => r.cost.ai), '$'], ['壞帳', s => sl(s, r => r.bad), '$'], ['錯單', s => sl(s, r => r.errs), 'n'], ['平均準時率', s => 1 - sl(s, r => r.lateRate) / n, 'p'], ['平均體驗分', s => sl(s, r => r.exp) / n, 'n'], ['年尾現金', s => s.cash, '$'], ['年尾員工', s => s.staff.length, 'n'], ['年尾客', s => custTotal(s), 'n']];
  return '<p class="sub">最近 ' + n + ' 週，你同隔籬行（' + SH_NAME[G.sc] + '）比較。口徑一樣：人工、強積金、老闆底薪都計。</p><div class="tw"><table><tr><th></th><th>你</th><th>隔籬</th><th>差</th></tr>' + rows.map(c => { const a = c[1](me), b = c[1](sh); return '<tr><td class="lft">' + c[0] + '</td><td>' + cmpV(a, c[2]) + '</td><td>' + cmpV(b, c[2]) + '</td><td class="' + ((a - b) >= 0 ? 'up' : 'down') + '">' + (c[2] === 'p' ? ((a - b) * 100).toFixed(1) + ' 點' : (a - b >= 0 ? '+' : '') + cmpV(a - b, c[2])) + '</td></tr>'; }).join('') + '</table></div><p class="hint">「差」綠色唔一定係好：例如人工差係負數代表你人工開支少過隔籬。隔籬做唔切會請人，所以規模可能唔同。</p>';
}
function yearModal() { if (!G || G.modal) return; G.yearDue = 1; modal('<p class="evtag">年度總結 · 第 ' + Math.floor((G.s.week - 1) / 52) + ' 年</p><h2>一年過去</h2>' + yearHTML() + '<div class="mbtns"><button class="pill pri" data-act="closeM">繼續做</button></div>'); }

/* ---------- AI 成果報告 ---------- */
const _aiSubs = PDEF.ai.subs; PDEF.ai.subs = () => { const a = _aiSubs(); a.splice(4, 0, ['rep', '成果報告', '']); return a; };
const _aiBody = PBODY.ai; PBODY.ai = sub => sub === 'rep' ? aiReport() : _aiBody(sub);
function aiReport() {
  const s = G.s, H = s.hist, on = ALLD.filter(d => s.ai[d.id].lvl > 0);
  if (!on.length) return '<p class="empty">未有上線嘅 AI。部署之後先有報告。</p>';
  const w0 = Math.min.apply(null, on.map(d => s.ai[d.id].since || 1)), post = H.filter(r => r.w >= w0), pre = H.filter(r => r.w < w0).slice(-4), n = post.length || 1;
  const sum = f => post.reduce((a, r) => a + f(r), 0), av = (L, f) => L.length ? L.reduce((a, r) => a + f(r), 0) / L.length : null;
  const saved = sum(r => DEPTS.reduce((a, d) => a + Math.max(0, r.need0[d.id] - r.need[d.id]), 0)), aiOrd = sum(r => r.orders * clamp(1 - r.need.ord / Math.max(1, r.need0.ord), 0, 1));
  const fee = av(post.slice(-4), r => r.cost.ai) * WPM, cust = custTotal(s);
  const k = (l, v, i) => '<div class="kc"><span>' + l + '</span><b>' + v + '</b>' + (i ? '<i>' + i + '</i>' : '') + '</div>';
  const wPre = av(pre, r => r.wait), wNow = av(post.slice(-4), r => r.wait), ePre = av(pre, r => r.errRate), eNow = av(post.slice(-4), r => r.errRate);
  return '<p class="sub">由第 ' + w0 + ' 週第一個 AI 上線起計，' + n + ' 週。數字由引擎每週結果加埋，「估」係按工時比例推算。</p><div class="kcs">' +
    k('AI 處理單量（估）', Math.round(aiOrd).toLocaleString('en-US') + ' 張', '收單崗位') + k('慳到工時', Math.round(saved).toLocaleString('en-US') + ' 小時', '六個崗位合計') +
    k('回覆等候', (wNow || 0).toFixed(1) + ' 小時', wPre !== null ? '上線前 ' + wPre.toFixed(1) + ' 小時' : '') + k('錯單率', ((eNow || 0) * 100).toFixed(2) + '%', ePre !== null ? '上線前 ' + (ePre * 100).toFixed(2) + '%' : '') +
    k('人手把關', s.review ? '有' : '冇', s.review ? 'AI 草稿經人確認先生效' : '錯單同答錯會多') + k('AI 月費', fmt$(fee), '每間客每月 ' + fmt$(fee / Math.max(1, cust))) + '</div>' +
    '<h3>AI 做唔到嘅嘢</h3><ul class="help"><li>搬貨、執貨、揸車、落貨：要人，AI 只可以排程同提示。</li><li>驗貨：溫度可以自動記，但雪痕、包裝、氣味要人睇。</li><li>同主廚、老闆建立信任，傾數期、處理投訴。</li><li>追數最後一步：停貨、入稟要老闆決定。</li><li>模型更新、讀錯手寫字同廣東話口語：要人覆核。</li></ul><p class="hint">前後對比唔可以全部歸因於 AI；季節、社會背景、人手變動都有影響。</p>';
}

/* ---------- 示範模式（拍片用：快進到重點，期間唔出隨機事件） ---------- */
function ffTo(min) { const a = G.autoEv; G.autoEv = 1; let n = 0; while (Math.abs(G.t - min) > 0.5 && n++ < 2900) tick(1); G.autoEv = a; }
function camTo(x, z, d, p) { if (!W3.ok) return; Object.assign(W3.c, { tx: x, tz: z, dist: d, pitch: p || 0.7 }); W3.cv = null; }
const DEMO = [
  { t: '福昌隆糧油凍肉', d: '深水埗家族食材批發，做咗三十年，供應 120 間茶餐廳、酒樓同飯堂。12 個員工、4 架車，但每月蝕緊錢。睇下一日點運作。', go: () => { G.paused = true; camFocus(); } },
  { t: '14:00 至 23:00 收單', d: '餐廳收工前用 WhatsApp、語音、手寫單相、電話、傳真落單。三個文員逐張抄入系統，高峰時覆唔切就漏單。', go: () => { ffTo(1230); openP('orders', 'tonight'); } },
  { t: '23:00 截單，排車', d: '截單之後按地區同時間窗排車。酒樓 07:00 前、茶餐廳 10:00 前要到。黃色閃嘅站會遲。', go: () => { ffTo(1385); openP('sched', 'deliver'); } },
  { t: '夜更執貨', d: '倉務半夜喺凍房、冷房、乾貨區執貨。凍貨最後先拎，冷鏈唔可以斷。', go: () => { ffTo(120); G.panel = null; const D = DIM[G.sc]; camTo(UX0 + D.w / 2, -D.d + 4, 12, 0.6); } },
  { t: '05:00 出車', d: '四架車出車，司機跟車一齊落貨。呢度係人做嘅嘢，AI 只可以幫手排路線同通知客。', go: () => { ffTo(310); G.panel = null; camFocus(); } },
  { t: '月尾收數', d: '餐廳月結 30 至 60 日先找數。帳面賺錢，現金未到手，部分客執笠走數。', go: () => { openP('money', 'ar'); } },
  { t: '邊個做唔切', d: '司機同倉務做到爆，寫字樓文員卻有空閒。人手過多同人手不足同時存在。', go: () => { openP('staff', 'hours'); } },
  { t: '部署收單 AI 同收數 AI', d: '收單 L2：你用緊嘅 AI 模型服務 讀 WhatsApp 同手寫單相，出草稿畀文員確認。收數 L2：自動對數、擬追數訊息。有建置費、月費、部署週數。', go: () => { ['ord', 'ar'].forEach(id => { if (G.s.ai[id].lvl < 2 && !G.s.ai[id].p) deployAI(G.s, id, 2); }); glog('示範：部署收單 L2 同收數 L2', 'ai'); openP('ai', 'ov'); } },
  { t: '快進五週', d: '部署要幾週，上線頭四週係磨合期，效率由一半慢慢升到足額。', go: () => { advance(35); ffTo(1200); openP('ai', 'ov'); } },
  { t: 'AI 嘅一日', d: '逐條睇 AI 今日做咗咩：讀單、入單、對數、擬追數訊息。每樣都有人確認。', go: () => { ffTo(1385); openP('ai', 'day'); } },
  { t: '效果：前後對比', d: '收單崗位部署前四週同最近四週比較。唔可以全部歸因於 AI。', go: () => { advance(7); openP('ai', 'ord'); } },
  { t: '成果報告', d: '慳到幾多工時、回覆快咗幾多、AI 月費、AI 做唔到嘅嘢。慳出嚟嘅時間要老闆決定點用，先會變成錢。', go: () => { openP('ai', 'rep'); } }
];
function demoStart() { TSEL = 'family'; TSOC = 'now'; newGame('family', { seed: 2027, soc: 'now' }); startGame('family', G); G.demo = { i: 0 }; closeModal(); DEMO[0].go(); demoRender(); }
function demoRender() { if (!G || !G.demo) { setHTML('demo', ''); return; } const i = G.demo.i, s = DEMO[i]; setHTML('demo', '<div class="dcard glass"><small>示範 ' + (i + 1) + '／' + DEMO.length + '</small><b>' + s.t + '</b><p>' + s.d + '</p><div class="drow"><button class="mini" data-act="demoGo" data-v="-1"' + (i ? '' : ' disabled') + '>上一步</button><button class="mini" data-act="demoEnd">結束示範</button><button class="pill pri" data-act="demoGo" data-v="1">' + (i + 1 < DEMO.length ? '下一步' : '完成') + '</button></div></div>'); }
Object.assign(ACT, {
  demo: () => demoStart(),
  demoGo: v => { const i = G.demo.i + (+v); if (i >= DEMO.length) { ACT.demoEnd(); return; } if (i < 0) return; G.demo.i = i; if (+v > 0) DEMO[i].go(); demoRender(); },
  demoEnd: () => { G.demo = null; setHTML('demo', ''); toast('示範完。可以繼續玩落去'); }
});

/* ---------- 音效（WebAudio 合成；冇用戶音樂所以冇背景音樂） ---------- */
let SND = { on: 1, vol: 0.5 }; try { const x = JSON.parse(localStorage.getItem('aiws_snd') || 'null'); if (x) SND = x; } catch (e) { }
let ACX = null;
function sfx(kind) {
  if (!SND.on || (G && G.title)) return; try { ACX = ACX || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  const notes = { click: [[880, 0.04]], close: [[520, 0.05], [390, 0.06]], alert: [[660, 0.12], [520, 0.16]], chime: [[523, 0.14], [659, 0.14], [784, 0.24]], good: [[660, 0.08], [880, 0.12]], bad: [[300, 0.16]] }[kind] || [[700, 0.05]];
  let t = ACX.currentTime; notes.forEach(n => { const o = ACX.createOscillator(), g = ACX.createGain(); o.type = 'sine'; o.frequency.value = n[0]; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12 * SND.vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + n[1]); o.connect(g); g.connect(ACX.destination); o.start(t); o.stop(t + n[1] + 0.02); t += n[1] * 0.9; });
}
function sndSave() { try { localStorage.setItem('aiws_snd', JSON.stringify(SND)); } catch (e) { } }
Object.assign(ACT, { snd: v => { SND.on = +v; sndSave(); }, sndVol: v => { SND.vol = +v; sndSave(); sfx('click'); } });
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-act]'); if (!b || b.disabled || MODE === 'sandbox') return; const a = b.dataset.act; if (a === 'closeM' || a === 'closeP' || a === 'hEnd') sfx('close'); else if (a !== 'hPick' && a !== 'hTime') sfx('click'); }, true);

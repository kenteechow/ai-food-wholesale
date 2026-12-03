/* p_v10：車種（凍車、常溫貨車、van）同裝貨規則（乾貨唔入凍車）
   用戶 12-03：「而且盡量是按不同貨物類型優先安排不同車的吧，乾貨不能和凍車混裝之類的規則也要定，讓老闆按需要調整凍車和常溫車（5.5t /van )的比例等」
   - 分單去邊類車喺 buildPlan（p_game），乾貨另送嘅部分喺 G.plan.parts（id 係負數，oById 識讀）
   - 呢度：乾貨部分嘅送貨狀態、每日統計（分兩架車送幾多、乾貨入凍車幾多）→ 每週一寫入 G.s.splitF、G.s.violF 畀引擎 */

/* 乾貨部分跟車出、送到 */
const _tick10 = tick; tick = function (dt) { _tick10.apply(this, arguments); const P = G.plan; if (!P || !P.parts || !planLive()) return;
  for (const k in P.parts) { const o = P.parts[k], tk = P.trucks[o.truck]; if (!tk) continue;
    if (/ok|picked|in|wait|work|ready/.test(o.st) && G.t >= tk.dep) o.st = 'out';
    if (o.st === 'out' && G.t >= (o.eta || 900)) { o.st = o.lateW ? 'late' : 'done'; const c = G.custs.find(x => x.id === o.cid); if (c && o.lateW) custStory(c, '乾貨遲咗到（' + hm(o.eta) + '，要求 17:00 前）'); } } };

/* 每次正式排車（唔係估算）記低當日統計 */
const _buildPlan10 = buildPlan; buildPlan = function (day) { const p = _buildPlan10(day); if (p && !G._fleetN) { const os = G.orders.filter(o => o.day === day && !o.miss && !o.out);
    (G.vstat = G.vstat || {})[day] = { n: os.length, split: Object.keys(p.parts || {}).length, viol: os.filter(o => o.viol || o.mixd).length }; } return p; };
const _weekHooks10 = weekHooks; weekHooks = function (when) { if (G && when === 'pre' && G.s && G.vstat) { let n = 0, sp = 0, vi = 0; for (const d in G.vstat) { if (+d >= G.day - 8) { n += G.vstat[d].n; sp += G.vstat[d].split; vi += G.vstat[d].viol; } else delete G.vstat[d]; }
    if (n > 20) { G.s.splitF = sp / n; G.s.violF = vi / n; } } _weekHooks10(when); };

/* 排程表：乾貨部分加標籤；每架車寫車種 */
const _schedBody10 = PBODY.sched; PBODY.sched = sub => { let h = _schedBody10(sub); if (sub === 'pick' || !G.plan) return h;
  h = h.replace(/(<li draggable="true" data-oid="-\d+" class="[^"]*"><b>[^<]*<\/b> )/g, '$1<span class="vt dry">乾貨</span> ');
  const P = G.plan, nS = Object.keys(P.parts || {}).length, nV = G.orders.filter(o => o.day === P.day && (o.viol || o.mixd)).length;
  if (nS || nV) h = h.replace('<div class="trucks">', '<p class="hint">' + (nS ? nS + ' 張有冷有乾嘅單分兩架車送：冷嗰份上凍車，乾嗰份（標「乾貨」）由常溫車或者 van 17:00 前送。' : '') + (nV ? '<span class="bad">' + nV + ' 張單嘅乾貨入咗凍車</span>（' + (P.rule === 'mix' ? '你揀咗准混裝' : '冇常溫車或者 van') + '）。' : '') + '<button class="lnk" data-act="openP" data-v="space">車種同規則</button></p><div class="trucks">');
  return h; };

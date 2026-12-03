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
    (G.vstat = G.vstat || {})[day] = { n: os.length, split: Object.keys(p.parts || {}).length, viol: os.filter(o => o.viol).length + Object.values(p.parts || {}).filter(o => o.viol).length }; } return p; };
const _weekHooks10 = weekHooks; weekHooks = function (when) { if (G && when === 'pre' && G.s && G.vstat) { let n = 0, sp = 0, vi = 0; for (const d in G.vstat) { if (+d >= G.day - 8) { n += G.vstat[d].n; sp += G.vstat[d].split; vi += G.vstat[d].viol; } else delete G.vstat[d]; }
    if (n > 20) { G.s.splitF = sp / n; G.s.violF = vi / n; } } _weekHooks10(when); };

/* 排程表：乾貨部分加標籤；每架車寫車種 */
const _schedBody10 = PBODY.sched; PBODY.sched = sub => { let h = _schedBody10(sub); if (sub === 'pick' || !G.plan) return h;
  h = h.replace(/(<li draggable="true" data-oid="(-\d+)" class="[^"]*"><b>[^<]*<\/b> )/g, (m, a, id) => { const o = oById(+id); return a + '<span class="vt ' + (o && o.part === 'dry' ? 'dry' : o && o.part === 'chl' ? 'chl' : 'frz') + '">分單</span> '; });
  const P = G.plan, nS = Object.keys(P.parts || {}).length, nV = G.orders.filter(o => o.day === P.day && o.viol).length + Object.values(P.parts || {}).filter(o => o.viol).length;
  if (nS || nV) h = h.replace('<div class="trucks">', '<p class="hint">' + (nS ? nS + ' 份貨要分開另一架車送（標「分單」）：每個溫度一格，凍、冷、乾唔同車；乾貨 17:00 前到。' : '') + (nV ? '<span class="bad">' + nV + ' 份違規混裝</span>（冇啱溫度嘅車）。' : '') + '<button class="lnk" data-act="openP" data-v="space">車種同規則</button></p><div class="trucks">');
  return h; };

/* ---------- v0.10.1 養車成本同保養策略、壞車事件 ----------
   用戶 12-03：「要加上車輛保養，冷凍機等維持一輛車的成本」 */
function vehYear(k, i) { const s = G.s, v = VEH[k], age = vAgeOf(s, i), ak = vAgeK(age), pol = s.vPol || 'plan', polK = pol === 'cheap' ? 0.6 : 1, brK = (1 + Math.max(0, age - 5) * 0.25) * (pol === 'cheap' ? 3 : 1);
  const h = G.wk, kmY = h && h.km !== undefined ? h.km / Math.max(1, Math.min(h.nUse || s.veh.length, s.veh.length)) * 52 : 26000, fuelY = kmY * v.lpk * DIESEL * (v.rf ? 1 + v.rf.fuel : 1);
  const L = [['牌費（運輸署）', v.lic], ['第三者連車身保險（估）', v.ins], ['驗車', v.insp], ['GPS 同溫度記錄', v.gps]];
  if (v.box) L.push([v.rf ? '箱身保溫、門膠' : '保溫箱、冰種同乾冰', v.box]);
  if (v.rf) { L.push(['凍櫃機定期保養（每季）' + (k === 'dual' ? '，兩部' : ''), v.rf.svc * (pol === 'cheap' ? 0.5 : 1)]); L.push(['凍櫃機維修儲備（壓縮機、雪種）', v.rf.rsv * ak]); }
  L.push(['定期保養（機油、剎車、離合，按公里）', kmY * v.svcKm * ak * polK]); L.push(['輪胎（按公里）', kmY * v.tyreKm * ak * polK]);
  L.push(['壞車維修（期望值）', 52 * (VBREAK.p * brK * VBREAK.cost + (v.rf ? VBREAK.rp * brK * VBREAK.rcost : 0))]);
  L.push(['柴油' + (v.rf ? '（凍櫃機多食 ' + Math.round(v.rf.fuel * 100) + '%）' : ''), fuelY]);
  return { L, tot: L.reduce((a, x) => a + x[1], 0), age, kmY }; }
function vehCostHTML() { const s = G.s, pol = s.vPol || 'plan', h = G.wk, types = ['dual', 'truck', 'chill', 'dry', 'van'].filter(k => s.veh.includes(k));
  const cols = types.map(k => { const i = s.veh.indexOf(k), y = vehYear(k, i); return '<div class="vcost"><b><span class="vt ' + VCLS[k] + '">' + CNAME[VCLS[k]] + '</span> ' + VEH[k].name + '</b><small>以第 ' + (i + 1) + ' 架（' + y.age + ' 年車、一年約 ' + Math.round(y.kmY / 1000) + ' 千公里）計</small>' + y.L.map(x => '<div class="vcl"><span>' + x[0] + '</span><span class="num">' + fmtK(x[1]) + '</span></div>').join('') + '<div class="vcl tot"><span>一年合共</span><span class="num">' + fmtK(y.tot) + '</span></div><div class="vcl"><span>即係每月</span><span class="num">' + fmtK(y.tot / 12) + '</span></div></div>'; }).join('');
  const wk = h && h.cost ? '<p class="hint">上星期全隊：固定 ' + fmt$(h.cost.veh || 0) + '、保養輪胎 ' + fmt$(h.cost.vsvc || 0) + '、壞車維修 ' + fmt$(h.cost.vrep || 0) + '、油 ' + fmt$(h.cost.fuel || 0) + '。</p>' : '';
  return '<div class="stcard"><b>養一架車要幾錢</b><div class="prow"><span>保養策略</span>' + seg2('vPol', pol, [['plan', '定期保養（建議）'], ['cheap', '壞先整']]) + '</div><p class="hint">' + (pol === 'cheap' ? '壞先整：保養同輪胎慳四成、凍櫃機少做一半保養，但壞車多三倍；車齡越大越易壞，壞喺路上要拖車、租車頂、遲送，凍櫃機壞仲會整壞啲貨。' : '定期保養：按公里換油、剎車、輪胎，凍櫃機每季保養。車齡超過 5 年，保養同維修每年貴大約 8%，壞車機會高四分一。') + '停喺倉嘅車都要交牌費、保險、驗車。</p><div class="vcosts">' + cols + '</div>' + wk + '</div>'; }
const _fleetHTML10 = fleetHTML; fleetHTML = function () { const h = _fleetHTML10(); return h.replace('<div class="stcard est">', vehCostHTML() + '<div class="stcard est">'); };
const _setV10 = ACT.set; ACT.set = (v, b) => { if (b.dataset.k === 'vPol') { G.s.vPol = v; glog(v === 'cheap' ? '車隊改做「壞先整」：慳保養，但易壞車' : '車隊改返定期保養', 'money', { toast: 1 }); return; } _setV10(v, b); };
const _shadowSync10 = shadowSync; shadowSync = function () { _shadowSync10(); if (G.sh) G.sh.vPol = G.s.vPol; };

/* 壞車事件：車齡大、壞先整就多；三款：凍櫃機停、波箱離合壞、爆胎 */
function vbreakP() { const s = G.s; let p = 0; s.veh.forEach((k, i) => { const bk = (1 + Math.max(0, vAgeOf(s, i) - 5) * 0.25) * (s.vPol === 'cheap' ? 3 : 1); p += VBREAK.p * bk + (VEH[k].rf ? VBREAK.rp * bk : 0); }); return p; }
EVENTS.push({ id: 'vbreak', w: 2, when: () => G.s.veh.length > 0 && delivDay(G.day) && grng(G.day * 53 + 11)() < Math.min(0.9, vbreakP() * 4), make: () => {
  const s = G.s, r = grng(G.day * 29 + 3), hasT = s.veh.some(x => VEH[x].rf), ix = s.veh.map((k, i) => [i, vAgeOf(s, i) + r() * 4]).sort((a, b) => b[1] - a[1])[0][0], k = s.veh[ix], age = vAgeOf(s, ix), cheap = s.vPol === 'cheap', m = cheap ? 1.3 : 1;
  let v = Math.floor(r() * 3); if (v === 0 && !VEH[k].rf) v = hasT ? 0 : 1; const ti = v === 0 && !VEH[k].rf ? s.veh.findIndex(x => VEH[x].rf) : ix, nm = (ti + 1) + ' 號' + CNAME[VCLS[s.veh[ti]]] + '（' + vAgeOf(s, ti) + ' 年車）';
  const why = cheap ? '你揀咗「壞先整」，呢架車已經過咗保養期。' : vAgeOf(s, ti) >= 10 ? '車齡大，零件老化。' : '定期保養都會有機會壞。';
  const ai = '送貨 L3 嘅車隊系統會即時見到邊架車停咗、提醒其他車去接貨；倉務 L3 嘅溫度感應器會喺凍櫃溫度升嗰陣即刻通知。AI 整唔到車。';
  if (v === 0) return { t: '凍櫃機停咗', b: nm + ' 送到一半，凍櫃機壓縮機停咗，車廂溫度由 −18°C 升到 −8°C。' + why + '車上仲有十幾個站嘅凍肉。', ai,
    o: [{ l: '叫另一架凍車過貨', pro: '貨保得住', con: '維修 ' + fmt$(4000 * m) + '，後面嘅站遲', f: () => { oneOff(s, -4000 * m, '凍櫃機維修'); tmpAdd('late', 0.02, 1); return '另一架車過咗貨，後面幾個站遲咗。'; } },
      { l: '照送，同客講清楚', pro: '唔使停', con: '貨溫唔合格，客可能退貨投訴', f: () => { oneOff(s, -4000 * m, '凍櫃機維修'); oneOff(s, -4000, '凍貨退貨'); tmpAdd('err', 1.15, 2); return '有兩間客驗溫唔收貨，退咗貨，投訴多咗。'; } },
      { l: '返倉換貨', pro: '食安冇問題', con: '貨報廢約 ' + fmt$(8000) + '，全車遲', f: () => { oneOff(s, -4000 * m, '凍櫃機維修'); oneOff(s, -8000, '凍貨報廢（凍櫃機壞）'); tmpAdd('late', 0.04, 1); return '報廢咗啲貨，換貨再出車，成架車嘅站都遲咗。'; } }] };
  if (v === 1) return { t: '貨車壞喺路中', b: nm + ' 喺' + pick2(r, ['荔枝角道', '觀塘道', '屯門公路', '大埔道', '彌敦道']) + '離合器燒咗，停喺路邊。' + why + '拖車同維修大約 ' + fmt$(9500 * m) + '，要整三日。', ai,
    o: [{ l: '叫拖車，租車頂三日', pro: '送貨唔停', con: '租車每日 ' + fmt$(HIRE_DAY), f: () => { oneOff(s, -9500 * m, '貨車維修同拖車'); oneOff(s, -HIRE_DAY * 3, '租車頂三日'); return '租咗車頂住，客冇乜感覺。'; } },
      { l: '其他車分擔', pro: '慳租車錢', con: '三日都遲多啲', f: () => { oneOff(s, -9500 * m, '貨車維修同拖車'); tmpAdd('late', 0.05, 1); moraleAdd(-3, '司機要分擔壞咗架車嘅站'); return '其他車分擔，呢個星期遲到多咗。'; } },
      { l: '賣咗佢買過架', pro: '唔使再整舊車', con: '買二手車 ' + fmt$(BUY[s.veh[ti]]), f: () => { oneOff(s, -2500, '拖車'); oneOff(s, SELL[s.veh[ti]] * 0.6, '壞車賣去拆'); oneOff(s, -BUY[s.veh[ti]], '買二手車換'); if (s.vAge) s.vAge[ti] = VAGE_BUY; return '換咗一架 ' + VAGE_BUY + ' 年車。'; } }] };
  return { t: '爆胎', b: nm + ' 喺' + pick2(r, ['青衣', '葵涌', '長沙灣', '九龍灣', '沙田']) + '爆咗後胎。' + why + '補胎車過嚟要一個鐘。', ai,
    o: [{ l: '叫補胎車', pro: '快，安全', con: fmt$(1800 * m), f: () => { oneOff(s, -1800 * m, '補胎同換胎'); tmpAdd('late', 0.01, 1); return '一個鐘之後再出發。'; } },
      { l: '司機自己換後備胎', pro: '平', con: '慢、司機攰', f: () => { oneOff(s, -900 * m, '換胎'); tmpAdd('late', 0.02, 1); moraleAdd(-2, '司機路邊自己換胎'); return '司機自己換咗胎，遲咗啲。'; } },
      { l: '全隊換新胎', pro: '之後少爆胎', con: fmt$(1300 * 6 * s.veh.length), f: () => { oneOff(s, -1300 * 6 * s.veh.length, '全隊換胎'); tmpAdd('late', 0.01, 1); return '全隊換咗新胎。'; } }] }; } });
if (typeof EVN !== 'undefined') EVN.vbreak = EVENTS.find(e => e.id === 'vbreak');

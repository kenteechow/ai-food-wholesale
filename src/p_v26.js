/* v0.26.0：營運真實（上落貨禁區時段、司機食飯、下晝更司機、錯單補送、出事客落單減、逐間客合約價、供應商斷貨、天氣同繁忙塞車、逐件存貨）
   用戶：「這是14，15以後再説，你把全部做了吧」（我列嘅 2–10 項） */

/* ---------- 上落貨禁區時段（估） ----------
   旺角、尖沙咀、油麻地、深水埗部分街道繁忙時段唔准停車上落貨；車要泊遠啲，跟車／司機用手推車搬過去，每站多大約 4 分鐘，告票機會高五成。 */
const RESTR = { '旺角': [[480, 600], [1020, 1140]], '尖沙咀': [[480, 600], [1020, 1140]], '油麻地': [[480, 570]], '深水埗': [[480, 540]] }, RESTR_MIN = 4;
function inRestr(c, t) { const R = c && RESTR[c.dist]; return !!(R && R.some(w => t >= w[0] && t < w[1])); }
function stopXtra(o, c, t, tk) { o.restr = inRestr(c, t) ? 1 : 0; return o.restr ? RESTR_MIN : 0; }
const _stopHard26 = stopHard; stopHard = function (o) { const p = _stopHard26(o); return o && o.restr ? p * 1.5 : p; };

/* ---------- 司機食飯休息（估） ----------
   出車 6 個鐘後，下一站之前停 30 分鐘食飯（勞工處建議連續工作唔好超過 5 小時冇休息；貨車司機冇法定規定）。 */
const MEAL_AFTER = 360, MEAL_MIN = 30;
function mealGap(tk, t, k) { return t - tk.dep >= MEAL_AFTER && k < tk.stops.length ? MEAL_MIN : 0; }

/* ---------- 下晝更司機 ----------
   第二轉改由下晝更司機（12:00–21:00）揸：朝早司機返倉就收工，唔使做 13–14 個鐘，亦冇補水；但要多請人（每月 $22,000，估）。 */
const PM_PAY = 22000;
function pmDrivers() { return G.s.staff.filter(p => p.role === 'driver' && p.pm); }
const _assignDrivers26 = assignDrivers; assignDrivers = function (trucks) { const keep = G.restToday, R = Object.assign({}, keep || {}); pmDrivers().forEach(p => R[p.name] = 1); G.restToday = R; try { return _assignDrivers26.apply(this, arguments); } finally { G.restToday = keep; } };
const _driversFor26 = driversFor; driversFor = function () { const r = _driversFor26.apply(this, arguments), n = pmDrivers().length; if (n) { r.n = Math.max(0, r.n - n); r.pm = n; } return r; };
const _drvEnd26 = drvEnd; drvEnd = function (tk) { return tk && tk.pmD ? 1e9 : _drvEnd26.apply(this, arguments); };
const _trip2Assign26 = trip2Assign; trip2Assign = function (P) { const L = pmDrivers(); P.trucks.forEach(tk => { delete tk.pmD; delete tk.pmAt; });
  if (L.length) P.trucks.map((tk, i) => ({ tk, i })).filter(x => !x.tk.hire && x.tk.stops.length).sort((a, b) => (a.tk.ret || 1e9) - (b.tk.ret || 1e9)).slice(0, L.length).forEach((x, j) => x.tk.pmD = L[j].name);
  const r = _trip2Assign26.apply(this, arguments); P.trucks.forEach(tk => { if (tk.pmD && tk.t2 === undefined) delete tk.pmD; }); return r; };
const _drvShift26 = drvShift; drvShift = function (tk) { const x = _drvShift26.apply(this, arguments); if (!x || !tk.pmD) return x; const sw = (tk.tl || []).find(y => y.k === 'w' && /裝/.test(y.lab || ''));
  if (!sw) return x; tk.pmAt = sw.t0; const end = sw.t0, s0 = x.s0, otH = Math.max(0, end - s0 - BH_SHIFT) / 60; return Object.assign({}, x, { end, h: (end - s0) / 60, otH, ot$: otH * drvPay(tk) / 26 / 8.25 * OT_K, over: end > _drvEnd26(tk) + 1, pm: tk.pmD, fat: tk.stops.map(oById).filter(o => o && !o.undel && o.arr < end && o.arr - s0 > FAT_H * 60).length }); };
const _fatTick26 = fatTick; fatTick = function () { const P = G.plan; if (P && P.day === G.day - 1) G.orders.forEach(o => { if (o.day === G.day - 1 && o.st === 'out' && !o.fatC && o.eta && G.t >= o.eta - 20) { const tk = P.trucks[o.truck]; if (tk && tk.pmD && tk.pmAt && o.eta >= tk.pmAt) o.fatC = 1; } }); return _fatTick26.apply(this, arguments); };
function pmDrvHTML() { const L = pmDrivers(), P = G.plan, used = P ? P.trucks.filter(tk => tk.pmD) : [];
  return '<div class="stcard"><b>下晝更司機</b><p class="hint">第二轉由下晝更司機（12:00–21:00）接手：朝早嗰個返倉就收工，唔使做十三四個鐘、冇補水、冇攰站；不過要多請一個人（每月 $' + PM_PAY.toLocaleString() + '，估）。冇下晝更，第二轉就要朝早司機做，受每日上限限制。</p>' +
    '<small>而家有 ' + L.length + ' 個下晝更司機' + (used.length ? '；聽朝接手：' + used.map(tk => (P.trucks.indexOf(tk) + 1) + ' 號車（' + tk.pmD + '）').join('、') : '') + '</small><div class="mbtnsx"><button class="mini" data-act="pmHire">請一個下晝更司機</button>' + (L.length ? '<button class="mini ghost" data-act="pmFire">少一個</button>' : '') + '</div></div>'; }
Object.assign(ACT, { pmHire: () => { const n = pmDrivers().length + 1; G.s.staff.push(P('下晝司機 ' + n, 'driver', PM_PAY, 4, { pm: 1 })); oneOff(G.s, -2000, '請人：下晝更司機（估）'); glog('請咗下晝更司機 ' + n + '（12:00–21:00），今晚排車起接手第二轉', 'staff', { toast: 1 }); if (G.plan && canReplan()) replanIf('多咗下晝更司機'); },
  pmFire: () => { const L = pmDrivers(), p = L[L.length - 1]; if (!p) return; G.s.staff.splice(G.s.staff.indexOf(p), 1); oneOff(G.s, -PM_PAY, '下晝更司機代通知金（一個月）'); glog(p.name + ' 走咗（代通知金一個月）', 'staff', { toast: 1 }); if (G.plan && canReplan()) replanIf('少咗下晝更司機'); } });
const _drvHTML26 = drvHTML; drvHTML = function () { const h = _drvHTML26(), i = h.indexOf('<details>'); return i < 0 ? h + pmDrvHTML() + wxHTML() : h.slice(0, i) + pmDrvHTML() + wxHTML() + h.slice(i); };

/* ---------- 天氣同繁忙時段塞車（估） ----------
   夏天（大約 5 月至 9 月）三成日子落雨、其他月一成；落雨每段車程慢一成，茶餐廳同小店落單少大約 6%。繁忙時段（07:30–09:30、17:00–19:00）市區車程慢 5%。天氣係預先知（好似天文台預報）。 */
function wxRain(day) { const wk = Math.floor(day / 7) % 52, p = wk >= 17 && wk <= 39 ? 0.3 : 0.1; return grng(day * 97 + 13)() < p; }
function planDelivDay() { return G.plan ? G.plan.day + 1 : G.day; }
const _tunQ26 = tunQ; tunQ = function (p, q, t) { const base = _tunQ26.apply(this, arguments), m = legMin(p, q); return base + (wxRain(planDelivDay()) ? m * 0.1 : 0) + ((t >= 450 && t < 570) || (t >= 1020 && t < 1140) ? m * 0.05 : 0); };
function wxHTML() { const d = planDelivDay(), r = wxRain(d), r2 = wxRain(d + 1); return '<div class="stcard"><b>天氣同塞車</b><p class="hint">聽朝（' + dateStr(d) + '）：' + (r ? '有雨，每段車程慢大約一成，茶餐廳同小店落單少啲' : '天晴') + '；後日：' + (r2 ? '有雨' : '天晴') + '。繁忙時段（07:30–09:30、17:00–19:00）市區車程再慢 5%。全部估算，地圖時間線已經計埋。</p></div>'; }
const _genOrders26 = genOrders; genOrders = function (day) { let L = _genOrders26.apply(this, arguments); const rain = wxRain(day + 1), wk = G.s.week;
  L = L.filter(o => { const c = custOf(o); if (!c || o.redo || o.fix) return true;
    if (rain && (c.t === 'cha' || c.t === 'fast') && grng(o.id * 61 + 7)() < 0.06) return false;
    if (c.dis) { const st = clamp((wk - c.dis.w + 1) / Math.max(1, c.dis.close - c.dis.w), 0, 1); if (grng(o.id * 67 + 3)() < st * 0.5) return false; if (st > 0) { o.val = Math.round(o.val * (1 - st * 0.3)); o.lines = Math.max(1, Math.round(o.lines * (1 - st * 0.3))); o.disK = st; } }   /* v0.26.0：出事嘅客真係落少咗單 */
    return true; }); return L; };
const _dayStart26 = typeof dayStart === 'function' ? dayStart : null; if (_dayStart26) dayStart = function () { const r = _dayStart26.apply(this, arguments); try { if (delivDay(G.day) && wxRain(G.day) && !(G.stormDay >= G.day)) { G.stormDay = G.day; glog('今日落雨：車程慢啲，茶餐廳同小店落單少啲', 'misc'); } } catch (e) { } return r; };

/* ---------- 錯單補送 ----------
   送錯貨唔止扣錢：聽朝要再送一次（同一間客聽朝有單就併埋，冇就多一個站，唔收錢）。 */
function fixOrder(o) { const day = delivDay(G.day + 1) ? G.day : G.day + 1; const x = G.orders.find(y => y.day === day && y.cid === o.cid && !y.miss && y.st !== 'miss' && !y.out);
  if (x) { x.lines += 1; x.fixM = (x.fixM || 0) + 1; return x; } if (day !== G.day) return null;
  const n = { id: G.oid++, day, cid: o.cid, at: Math.max(Math.ceil(G.t), 840) + 1, ch: o.ch, lines: 1, val: 0, st: 'wait', proc: Math.max(Math.ceil(G.t), 840) + 6, by: '你', fix: o.id, miss: false, err: false, short: false, late: false, undel: false }; G.orders.push(n); return n; }
const _dayLog26 = dayLog22; dayLog22 = function (day) { if (delivDay(day) && G.dLog22 !== day) { let k = 0; G.orders.forEach(o => { if (o.day !== day - 1 || !o.err || o.fix2 || !['done', 'late'].includes(o.st)) return; o.fix2 = 1; k++; fixOrder(o); const c = custOf(o); if (c) custStory(c, '送錯貨，聽朝補送（唔收錢）'); }); if (k) glog('今日 ' + k + ' 張錯單，聽朝補送（併入嗰間客嘅單或者多一個站）', 'order'); } return _dayLog26.apply(this, arguments); };

/* ---------- 逐間客合約價 ----------
   大客可以畀合約價（折 2% 或者 4%）：走嘅機會低啲（每 1% 少 8%，估），營業額按佢佔幾多扣。對照店跟你。 */
const PD_OPT = [[0, '牌價'], [0.02, '合約價 98 折'], [0.04, '合約價 96 折']];
const _churnW26 = churnW; churnW = function (c, close) { const w = _churnW26.apply(this, arguments); return close ? w : w * Math.max(0.3, 1 - (c.pd || 0) * 8); };
function custDiscCalc() { const L = liveCusts(); let a = 0, b = 0; L.forEach(c => { const v = (CTYPE.find(t => t.id === c.t) || {}).spend || 1; a += (c.pd || 0) * v; b += v; }); return b ? a / b : 0; }
const _wh26 = weekHooks; weekHooks = function (when) { _wh26(when); if (when !== 'pre' || !G || G.title) return; try { G.s.custDisc = custDiscCalc(); if (G.sh) G.sh.custDisc = G.s.custDisc; skuWeek(); } catch (e) { console.warn('wh26', e); } };
const _custBody26 = PBODY.cust; PBODY.cust = sub => { const h = _custBody26(sub); if (sub !== 'file') return h; const c = G.custs.find(x => x.id === G.cSel); if (!c) return h;
  return h + '<div class="stcard"><b>價錢</b> <span class="seg">' + PD_OPT.map(x => '<button data-act="cPrice" data-v="' + x[0] + '" aria-pressed="' + ((c.pd || 0) === x[0]) + '">' + x[1] + '</button>').join('') + '</span><p class="hint">合約價：少收 ' + ((c.pd || 0) * 100) + '%，佢轉第二間嘅機會少大約 ' + Math.round((c.pd || 0) * 800) + '%（估）。全公司平均折扣而家 ' + (custDiscCalc() * 100).toFixed(2) + '%，下星期一入帳。</p></div>'; };
Object.assign(ACT, { cPrice: v => { const c = G.custs.find(x => x.id === G.cSel); if (!c) return; c.pd = +v; custStory(c, +v ? '改咗合約價（' + PD_OPT.find(x => x[0] === +v)[1] + '）' : '返做牌價'); glog(c.name + (+v ? ' 改合約價' : ' 返牌價'), 'cust'); } });

/* ---------- 供應商斷貨、進口延遲、匯率（新事件，三個版本） ---------- */
EVENTS.push({ id: 'supShort', w: 2, when: () => true, make: () => { const i = Math.floor(grng(G.day * 17 + 3)() * 3), ai2 = lvlOf(G.s, 'buy') >= 2;
  const V = [{ t: '進口凍雞貨櫃遲到', b: '巴西凍雞翼貨櫃喺鹽田港塞咗，代理話遲兩星期先到，你凍房只夠用五日。' }, { t: '澳洲牛扣關檢疫', b: '一批澳洲牛腩同牛坑腩被抽查，扣咗喺海關一星期，酒樓下星期要用。' }, { t: '泰銖升值米價加', b: '泰銖一個月升咗 6%，泰國香米代理話下批貨每包加 $18，仲要現金先出貨。' }][i];
  return Object.assign(V, { ai: ai2 ? '採購 AI 已經比咗三間本地代理嘅現貨價同交貨期，最平嗰間貴 4%、聽日有貨。' : '採購 L2 會即刻比幾間代理現貨價；而家要採購逐間打電話問。',
    o: [{ l: '搵本地代理現貨頂', pro: '唔會斷貨', con: '呢批貨貴 6–8%（三星期，之後回復正價）', f: () => { tmpAdd('cogs', ai2 ? 1.006 : 1.012, 3); return ai2 ? '採購 AI 搵到最平嗰間，頂住咗，貴少少。' : '採購打咗一朝電話，搵到現貨，但貴咗。'; } },
      { l: '同客講缺貨，等正貨', pro: '唔使貴價入貨', con: '有啲客會搵第二間補貨（三星期內流失高啲）', f: () => { tmpAdd('churn', 1.12, 3); tmpAdd('dem', 0.98, 2); return '同客講咗要等，幾間茶餐廳自己搵第二間補貨。'; } },
      { l: '建議客用代替品', pro: '保住生意、少少折', con: '要營業逐間解釋', f: () => { tmpAdd('cogs', 1.004, 2); tmpAdd('churn', 1.04, 2); return '營業逐間打電話建議代替品，大部分客肯轉。'; } }] }); } });
if (typeof EVN === 'object') EVN.supShort = EVENTS[EVENTS.length - 1];

/* ---------- 逐件存貨（貨號、批次、到期日、先入先出） ----------
   遊戲揀 16 款代表貨，逐批記入貨日同到期日。每日按單量用貨；冇掃碼（倉務 L2）只有大約七成半做到先入先出，舊批次容易過期。
   呢度係睇得見嘅版本：帳目嘅損耗仍然由引擎按類別計（估）。 */
const SKU = [
  ['wing', '凍雞翼（中翼）', 'frozen', '箱', 180, 420, 0.10], ['pork', '凍豬扒', 'frozen', '箱', 180, 560, 0.08], ['beef', '凍牛腩', 'frozen', '箱', 270, 980, 0.05], ['shrimp', '凍蝦 31/40', 'frozen', '盒', 240, 160, 0.06],
  ['chick', '冰鮮雞', 'chill', '隻', 3, 68, 0.12], ['fish', '冰鮮魚柳', 'chill', '箱', 4, 380, 0.04], ['milk', '鮮奶', 'dairy', '打', 7, 180, 0.08], ['egg', '雞蛋（360 隻）', 'dairy', '箱', 21, 420, 0.07],
  ['veg', '菜心', 'veg', '斤', 3, 9, 0.6], ['tofu', '豆腐', 'veg', '盒', 4, 6, 0.3], ['rice', '泰國香米', 'dry', '包', 365, 260, 0.06], ['oil', '粟米油', 'dry', '罐', 540, 190, 0.04],
  ['soy', '生抽', 'sauce', '箱', 540, 210, 0.04], ['spam', '午餐肉', 'dry', '箱', 720, 480, 0.04], ['milke', '淡奶', 'dairy', '箱', 365, 300, 0.05], ['box', '外賣盒', 'supply', '箱', 9999, 150, 0.05]
].map(a => ({ id: a[0], n: a[1], cat: a[2], u: a[3], life: a[4], val: a[5], k: a[6] }));
function skuInit() { if (G.sku) return; G.sku = { b: {}, waste: 0, wl: [], fifo: [0, 0] }; SKU.forEach(x => G.sku.b[x.id] = []); skuArrive(true); }
function skuDay() { const L = G.orders.filter(o => o.day === G.day - 1 && ['done', 'late'].includes(o.st)).length; return Math.max(5, L); }
function skuDem(x, n) { return Math.max(1, Math.round(n * x.k)); }
function skuArrive(first) { const S = G.sku, n = Math.max(20, ((G.wk && G.wk.orders) || 120) / 6), inv = G.inv || {};
  SKU.forEach(x => { const d = skuDem(x, n), days = x.life <= 4 ? 2 : x.life <= 21 ? 4 : 9, have = S.b[x.id].reduce((a, b) => a + b.q, 0), need = Math.max(0, d * days - have); if (need <= 0) return;
    const r = grng((G.day + 1) * 131 + x.id.length * 17)(), age = first ? Math.floor(r * Math.min(10, x.life / 3)) : 0; S.b[x.id].push({ q: need, in: G.day - age, exp: G.day - age + Math.round(x.life * (0.85 + r * 0.3)) }); }); }
function skuUse() { const S = G.sku, n = skuDay(), wh = lvlOf(G.s, 'wh') >= 2, fifo = wh ? 0.97 : 0.75;
  SKU.forEach(x => { let need = skuDem(x, n); const B = S.b[x.id].sort((a, b) => a.exp - b.exp); while (need > 0 && B.length) { const ok = grng(G.day * 7 + need + x.id.length)() < fifo, bt = ok ? B[0] : B[B.length - 1]; S.fifo[0]++; if (ok) S.fifo[1]++; const u = Math.min(need, bt.q); bt.q -= u; need -= u; S.b[x.id] = B.filter(y => y.q > 0); B.splice(0, B.length, ...S.b[x.id]); } });
  SKU.forEach(x => { const B = S.b[x.id], dead = B.filter(b => b.exp <= G.day && b.q > 0); dead.forEach(b => { const v = b.q * x.val; S.waste += v; S.wl.unshift({ day: G.day, n: x.n, q: b.q, u: x.u, v }); if (S.wl.length > 30) S.wl.pop(); glog(x.n + ' ' + b.q + ' ' + x.u + '過期報廢（' + fmtK(v) + '）' + (wh ? '' : '：冇掃碼，舊貨冇先出'), 'stock'); }); S.b[x.id] = B.filter(b => !(b.exp <= G.day)); }); }
function skuWeek() { if (!G.sku) return; G.sku.wkWaste = G.sku.waste; G.sku.waste = 0; }
const _dayLog26b = dayLog22; dayLog22 = function (day) { const run = delivDay(day) && G.dLog22 !== day; const r = _dayLog26b.apply(this, arguments); if (run) { try { skuInit(); skuUse(); if (G.day % 7 === 3 || G.day % 7 === 0) skuArrive(false); } catch (e) { console.warn('sku', e); } } return r; };
function skuHTML() { skuInit(); const S = G.sku, f = S.fifo[0] ? S.fifo[1] / S.fifo[0] : 0, soon = [];
  SKU.forEach(x => S.b[x.id].forEach(b => { const d = b.exp - G.day; if (d <= Math.max(2, Math.round(x.life * 0.1)) && b.q > 0) soon.push({ x, b, d }); }));
  return '<h3>逐件存貨</h3><p class="hint">16 款代表貨逐批記入貨日同到期日。每日按單量出貨；冇掃碼（倉務 L2）只有大約七成半做到「先入先出」，舊批次容易過期。呢度係睇得見嘅版本，帳目損耗仍然按類別計（估）。</p>' +
    '<div class="kcs"><div class="kc"><span>先入先出做到</span><b>' + (f * 100).toFixed(0) + '%</b><i>' + (lvlOf(G.s, 'wh') >= 2 ? '有掃碼' : '冇掃碼（倉務 L2 先有）') + '</i></div><div class="kc"><span>今個星期過期</span><b>' + fmtK(S.waste) + '</b><i>上星期 ' + fmtK(S.wkWaste || 0) + '</i></div><div class="kc"><span>就快過期</span><b>' + soon.length + ' 批</b><i>可以減價清</i></div></div>' +
    (soon.length ? '<div class="sksoon">' + soon.sort((a, b) => a.d - b.d).slice(0, 8).map(s => '<span>' + s.x.n + ' ' + s.b.q + ' ' + s.x.u + ' · ' + (s.d <= 0 ? '今日到期' : s.d + ' 日後到期') + '<button class="mini" data-act="skuClear" data-k="' + s.x.id + '" data-v="' + s.b.exp + '">七折清貨</button></span>').join('') + '</div>' : '') +
    '<div class="tw"><table><tr><th>貨</th><th>溫度</th><th>存量</th><th>批次</th><th>最早到期</th><th>每日用</th></tr>' + SKU.map(x => { const B = S.b[x.id], q = B.reduce((a, b) => a + b.q, 0), e = B.length ? Math.min(...B.map(b => b.exp)) : null;
      return '<tr><td>' + x.n + '</td><td>' + ((CAT.find(c => c.id === x.cat) || {}).temp || '') + '</td><td>' + q + ' ' + x.u + '</td><td>' + B.length + '</td><td>' + (e === null ? '–' : e - G.day <= 1 ? '<b class="dn">' + dateStr(e) + '</b>' : dateStr(e)) + '</td><td>' + skuDem(x, skuDay()) + ' ' + x.u + '</td></tr>'; }).join('') + '</table></div>' +
    (S.wl.length ? '<h3>最近報廢</h3><p class="hint">' + S.wl.slice(0, 6).map(w => dateStr(w.day) + ' ' + w.n + ' ' + w.q + ' ' + w.u + '（' + fmtK(w.v) + '）').join('；') + '</p>' : ''); }
Object.assign(ACT, { skuClear: (v, b) => { const x = SKU.find(y => y.id === b.dataset.k), B = G.sku && G.sku.b[b.dataset.k]; if (!x || !B) return; const bt = B.find(y => y.exp === +v); if (!bt) return; const amt = Math.round(bt.q * x.val * 0.7); B.splice(B.indexOf(bt), 1); G.sku.clr = (G.sku.clr || 0) + amt; glog(x.n + ' ' + bt.q + ' ' + x.u + ' 七折清貨，估收返 ' + fmtK(amt) + '（帳目損耗由引擎按類別計，呢度唔另外入帳）', 'stock', { toast: 1 }); } });
const _stockSubs26 = PDEF.stock.subs; PDEF.stock.subs = () => { const a = _stockSubs26(); let n = 0; if (G.sku) SKU.forEach(x => G.sku.b[x.id].forEach(b => { if (b.exp - G.day <= 1) n++; })); a.splice(1, 0, ['sku', '逐件存貨', n ? n + ' 批就過期' : '']); return a; };
const _stockBody26 = PBODY.stock; PBODY.stock = sub => sub === 'sku' ? skuHTML() : _stockBody26(sub);
if (typeof FKW === 'object') { FKW['stock.sku'] = '逐件 貨號 批次 到期 過期 先入先出 報廢 清貨'; }

Object.assign(EN_D, { '逐件存貨': 'Stock by item', '下晝更司機': 'Afternoon driver', '請一個下晝更司機': 'Hire an afternoon driver', '少一個': 'One fewer', '天氣同塞車': 'Weather and traffic', '價錢': 'Price', '牌價': 'List price', '合約價 98 折': 'Contract 2% off', '合約價 96 折': 'Contract 4% off', '七折清貨': 'Clear at 30% off', '最近報廢': 'Recently written off', '司機食飯休息': 'Driver meal break' });

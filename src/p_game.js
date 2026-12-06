/* p_game: 遊戲狀態、時鐘、每日節奏、逐間客、訂單、送貨排程、員工、存檔。
   錢以引擎 shopStep 每週結果為準（AI_HANDOFF 第 2、4 條）；訂單同客戶檔案係顯示同劇情用，機率跟返嗰週嘅引擎結果。
   每日節奏：14:00–23:00 收單 → 23:00 截單 → 23:00–05:00 夜更執貨 → 05:00 出車 → 送到廚房 → 返倉。星期日唔送貨。 */
let MODE = 'title', G = null;
const SAVE_KEY = 'aiws_wholesale_v08';
const DAYN = ['一', '二', '三', '四', '五', '六', '日'], START_DATE = Date.UTC(2027, 0, 4);
const CUTOFF = 1380, PICK0 = 1380, DEP0 = 300;
const DIST = { solo: ['葵涌', '荃灣', '青衣', '葵芳'], family: ['長沙灣', '深水埗', '荔枝角', '旺角', '油麻地', '美孚'], mid: ['葵涌', '荃灣', '深水埗', '觀塘', '旺角', '尖沙咀', '九龍灣', '黃大仙', '沙田'], allai: ['葵涌', '荃灣', '深水埗', '觀塘', '旺角', '尖沙咀', '九龍灣', '黃大仙', '沙田'] };
const NM1 = ['興', '祥', '發', '利', '福', '金', '華', '好', '新', '合', '永', '美', '安', '泰', '強', '德', '雅', '旺', '昌', '豐', '樂', '富', '源', '寶'];
const NMT = { cha: ['記茶餐廳', '冰室', '茶餐廳', '餐室'], jau: ['滿樓酒家', '海鮮酒家', '酒樓', '宴會廳'], jp: ['屋日本料理', '亭居酒屋', '丼飯', '燒肉'], west: [' Café', '扒房', '西餐廳', '小館'], fast: ['小廚', '兩餸飯', '車仔麵', '燒味'], canteen: ['中學飯堂', '護老院', '小學飯堂', '社福中心'], hotel: ['酒店', '會所', '酒店自助餐', '賓館'] };
const SURN = ['陳', '李', '張', '黃', '何', '林', '梁', '吳', '鄭', '劉', '麥', '譚', '羅', '馮', '葉', '蔡'];
const PREFS = { cha: ['雞翼要中翼', '午餐肉要細罐', '唔要冰水', '蛋要 360 裝', '奶要淡奶唔要花奶'], jau: ['牛腩要切件', '凍蝦要大隻', '07:00 前一定要到', '酒席前一日加單', '紅棗要甜身'], jp: ['三文魚要冰鮮唔要急凍', '米要日本米', '醬油要指定牌子'], west: ['牛油要無鹽', '薯條要粗身', '朝早 10 點前到'], fast: ['現金找數', '份量要細包', '燒味用叉燒肉要肥瘦'], canteen: ['學期內每日送', '要附送貨單影印本', '假期停送'], hotel: ['每批要溫度紀錄', '要過磅單', '06:30 前到後門'] };

function grng(n) { return RNG((G.seed || 1) * 7919 + n); }
function dateOf(day) { const d = new Date(START_DATE + day * 864e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), wd: day % 7 }; }
function dateStr(day) { const x = dateOf(day); return x.y + ' 年 ' + x.m + ' 月 ' + x.d + ' 日（星期' + DAYN[x.wd] + '）'; }
function hm(t) { t = ((Math.floor(t) % 1440) + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); }
function glog(t, k, extra) { G.log.unshift(Object.assign({ day: G.day, t: Math.floor(G.t), k: k || 'misc', txt: t }, extra || {})); if (G.log.length > 600) G.log.length = 600; G.unread = (G.unread || 0) + 1; if (extra && extra.toast && !G.title && typeof toast === 'function') toast(t); }

/* ---------- 客戶 ---------- */
function makeCust(t, i, r) {
  const sc = G.sc, ds = DIST[sc], ct = CT[t];
  const name = pick2(r, NM1) + (t === 'cha' || t === 'jau' || t === 'fast' ? pick2(r, NM1) : '') + pick2(r, NMT[t]);
  const mix = ct.mix, u = r(); let a = 0, ch = 0; for (let k = 0; k < mix.length; k++) { a += mix[k]; if (u <= a) { ch = k; break; } }
  return {
    id: G.cid++, name: name, t: t, dist: pick2(r, ds), win: ct.win, chan: ch, term: termOf(G.s, t),
    boss: pick2(r, SURN) + (r() < 0.5 ? '生' : '太'), chef: '阿' + pick2(r, ['明', '強', '輝', '光', '基', 'Sam', '雄', '偉']) + '（主廚）',
    pref: pick2(r, PREFS[t]), since: G.s.week, n: 0, spend: 0, err: 0, late: 0, stars: [], consent: { note: 1, promo: r() < 0.6 ? 1 : 0, ai: r() < G.s.consent ? 1 : 0 },
    story: [], closed: 0
  };
}
function custStory(c, txt) { c.story.push({ day: G.day, t: Math.floor(G.t), txt: txt }); if (c.story.length > 60) c.story.shift(); }
function syncCusts(h) {
  const live = G.custs.filter(c => !c.closed), share = h ? h.closedC / Math.max(0.01, h.closedC + h.lostC) : 0.5;
  CTYPE.forEach(ct => {
    const want = Math.round(G.s.cust[ct.id]), have = live.filter(c => c.t === ct.id);
    const r = grng(G.s.week * 131 + ct.id.length);
    for (let i = have.length; i > want; i--) {
      const close = r() < share, c = have.splice(typeof churnPick === 'function' ? churnPick(have, r, close) : Math.floor(r() * have.length), 1)[0]; c.closed = G.s.week;   /* v0.20.0：轉走嘅客按風險同跟進揀 */
      const arT = G.s.ar[ct.id].reduce((a, v) => a + v, 0) / Math.max(1, want + 1);
      if (close) { c.why = '執笠'; glog('客戶執笠：' + c.name + '（' + c.dist + '）結業，欠約 ' + fmt$(arT) + ' 收唔返大部分', 'cust', { cid: c.id }); custStory(c, '結業，欠款大部分收唔返'); }
      else { c.why = '轉咗第二間'; glog('流失客：' + c.name + ' 轉咗第二間供應商' + (c.err + c.late > 2 ? '（之前錯單、遲到多咗）' : ''), 'cust', { cid: c.id }); custStory(c, '轉咗用第二間供應商'); }
    }
    for (let i = have.length; i < want; i++) { const c = makeCust(ct.id, i, r); G.custs.push(c); custStory(c, '第一次落單，' + (r() < 0.5 ? '熟客介紹' : '營業上門傾') + '。'); if (G.s.week > 1) glog('新客：' + c.name + '（' + CT[ct.id].name + '，' + c.dist + '）', 'cust', { cid: c.id }); }
  });
}
function liveCusts() { return G.custs.filter(c => !c.closed); }

/* ---------- 訂單：今晚收（聽朝送） ---------- */
function delivDay(day) { return day % 7 !== 6; }
function genOrders(day) {
  const h = G.wk; if (!h || !delivDay(day + 1)) return [];
  const r = grng(day * 977 + 13), cs = liveCusts(), out = [];
  const per = h.orders / Math.max(4, (G.s.days7 ? 7 : 6) - (G.s.holClose || 0) * 0.85), wsum = cs.reduce((a, c) => a + CT[c.t].freq * seasonOf(G.s.week, c.t), 0) || 1;
  const valPer = {}; CTYPE.forEach(c => { valPer[c.id] = c.spend / c.freq * (h.rev / Math.max(1, h.delivered)) / (CTYPE.reduce((a, x) => a + x.spend * (G.s.cust[x.id] || 0), 0) / Math.max(1, CTYPE.reduce((a, x) => a + x.freq * (G.s.cust[x.id] || 0), 0))); });
  const ordL = lvlOf(G.s, 'ord'), clerks = G.s.staff.filter(p => p.role === 'clerk');
  cs.forEach(c => {
    const lam = per * CT[c.t].freq * seasonOf(G.s.week, c.t) / wsum;
    let n = Math.floor(lam) + (r() < lam - Math.floor(lam) ? 1 : 0); if (c.t === 'canteen' && seasonOf(G.s.week, 'canteen') < 0.4) n = 0;
    for (let k = 0; k < n; k++) {
      const at = 840 + Math.floor(Math.pow(r(), 0.8) * 540), ch = r() < 0.7 ? c.chan : Math.floor(r() * 5);
      const lines = Math.max(2, Math.round(CT[c.t].lines * (0.6 + r() * 0.8))), val = Math.round(valPer[c.t] * (0.6 + r() * 0.8));
      const o = { id: G.oid++, day: day, cid: c.id, at: at, ch: ch, lines: lines, val: val, st: 'wait' };
      { const T = TIERS[G.s.tier || 'flat'], f = TFLEX[c.t] || 0.2, u = grng(o.id * 7 + 3)(); let acc = 0; if (T && winOfC(c) <= 630) for (const x of T.slots) { acc += Math.min(0.9, f * x.m); if (u < acc) { o.slot = x.k; o.winT = x.t; o.disc = x.d; o.val = Math.round(o.val * (1 - x.d)); break; } } }   /* v0.16.0：客揀咗慢送，收貨時限改晏、價錢打折 */
      o.miss = r() < h.missRate; o.err = !o.miss && r() < h.errRate; o.short = !o.miss && r() < (1 - h.fill) * 2.2; o.late = r() < lv(G.s, 'drv', DEPT.drv.late) * 1.1;   /* 塞車等排程以外嘅遲到；排程造成嘅遲到由 planEta 嘅 lateW 決定 */ o.undel = !o.miss && r() < (1 - h.f.drv);
      const autoP = ordL >= 3 ? 0.82 * (CHAN[ch].id === 'phone' ? 0.4 : 1) : ordL === 2 ? 0.6 * CHAN[ch].ai : 0;
      o.ai = r() < autoP && c.consent.ai; o.by = o.ai ? 'AI' : clerks.length ? clerks[Math.floor(r() * clerks.length)].name : '你';
      o.proc = o.miss ? CUTOFF + 5 : Math.min(CUTOFF - 2, at + (o.ai ? 1 + r() * 4 : 60 * h.wait * (0.4 + r() * 1.2)));
      out.push(o);
    }
  });
  return out.sort((a, b) => a.at - b.at);
}
/* 送貨排程：按區分車，站序按時間窗；手動改過嘅唔郁（G.plan.lock） */
/* v0.8.11 用戶：「司機我只有10個，爲什麽即使我員工下星期一上班，我即使買了車，新的2台還是正常出車？」
   聽朝出幾多架車＝有幾多個司機返工（扣咗嗰日放假嘅；未返工嘅新人唔計），識揸車嘅老闆（一人公司、家族老店）可以頂一架。車多過司機嘅就停喺倉。 */
/* v0.8.12 用戶：「怎麽休息日只是星期一到六，星期天不是都放假嗎，正常日子除了特殊事件是不會請假的吧，除非我安排5日工作周」
   - 預設：六日工作周，星期日全部人放假（法定休息日），星期一至六全部返工。
   - 「7 日都送」：要輪休（《僱傭條例》每 7 日 1 日休息），每人一個休息日 p.rest（0–6，可以係星期日）。
   - 「5 日工作周」：每人喺星期一至六之間多一日輪休（p.rest）；7 日都送嘅話就輪休兩日。總工時唔變（每日返長啲），士氣加。
   星期：0＝星期一 … 6＝星期日。 */
function isRest(p, dow) { const s = G.s, sun = dow === 6;
  if (!s.days7) { if (sun) return true; return !!s.week5 && (p.rest % 6) === dow; }
  if (p.rest === dow) return true; return !!s.week5 && (p.rest + 3) % 7 === dow; }
function driversFor(day) { const dow = (day + 1) % 7, ds = G.s.staff.filter(p => p.role === 'driver'), rest = ds.filter(p => isRest(p, dow) && !(dow === 6 && !G.s.days7)).map(p => p.name), owner = SCEN[G.sc].owner.drive ? 1 : 0;
  return { n: ds.length - rest.length + owner, rest, owner, q: G.hireQ.filter(q => q.p.role === 'driver').length }; }
/* 地區繞倉一圈嘅次序：按每區中心相對個倉嘅方位角排，喺最大空隙嗰度開始（v0.13.3） */
function distSweep() { const ds = (DIST[G.sc] || []).slice(); if (typeof KM !== 'object' || typeof DEPOT_LL !== 'object') { const r = {}; ds.forEach((d, i) => r[d] = i); return r; }
  const dp = DEPOT_LL[DEPOT[G.sc] || '葵涌'] || DEPOT_LL['葵涌'], c0 = ll2km(dp[0], dp[1]), an = d => { const c = KM[d] || c0; return Math.atan2(c[1] - c0[1], c[0] - c0[0]); };
  const L = ds.map(d => [d, an(d)]).sort((a, b) => a[1] - b[1]); let gi = 0, gb = -1; L.forEach((x, i) => { const nx = L[(i + 1) % L.length], g = ((nx[1] - x[1]) + Math.PI * 4) % (Math.PI * 2) || Math.PI * 2; if (g > gb) { gb = g; gi = (i + 1) % L.length; } });
  const r = {}; L.slice(gi).concat(L.slice(0, gi)).forEach((x, i) => r[x[0]] = i); return r; }
function buildPlan(day) {
  /* v0.9：外判區嘅單交冷鏈公司（outIds）；日租凍車連司機（hire）；出車上限 useV；估算車數用 G._fleetN = { cls, n }
     v0.10：車分三類（cold 凍車、dry 常溫貨車、van 保溫箱 van）。乾貨唔入凍車（G.s.dryRule 'sep'，預設）：有冷有乾嘅單，冷嗰份上凍車，乾嗰份另外由常溫車送（P.parts，id 係負數），
     細單（8 行或以下）可以成張上 van。冇得分就照入凍車，記 o.viol。准混裝（'mix'）就成張上凍車，記 o.mixd。 */
  const os0 = G.orders.filter(o => o.day === day && !o.miss), isOut = o => typeof outOrder === 'function' && !G._fleetNoOut && outOrder(o), outIds = os0.filter(isOut).map(o => o.id), os = os0.filter(o => !isOut(o)), dv = driversFor(day);
  const FN = G._fleetN, parts = {};
  /* v0.12：每個溫度一個格，唔混裝。雙溫車一架車兩格（凍＋冷）；凍車淨凍貨、冷車淨冷貨、常溫車乾貨同常溫貨；van 分格保溫箱（細單） */
  const own = {}; CLSS.forEach(k => own[k] = []); G.s.veh.forEach((k, i) => own[VCLS[k] || 'frz'].push(i));
  const avail = {}; CLSS.forEach(k => avail[k] = own[k].length); if (FN) avail[FN.cls] = FN.n;
  const nH = FN ? 0 : G.s.dayAuto ? (G.dayHire && G.dayHire.day === day ? G.dayHire.n : 0) : (G.s.hireV || 0), drvN = FN ? 999 : Math.min(dv.n, G.s.useV || 99);
  const U = {}; CLSS.forEach(k => U[k] = []); const hireCls = avail.dual > 0 ? 'dual' : avail.chl > 0 && !avail.frz ? 'chl' : 'frz', has = k => avail[k] > 0 || (k === hireCls && nH > 0), anyCold = COLD_CLS.some(has), vanCap = avail.van * VAN_CAP;
  os.forEach(o => { o.split = 0; o.viol = 0; o.mixd = 0; o.take = null; });
  const cgOf = o => typeof ordCargo === 'function' ? ordCargo(o) : { box: { frz: 1, chl: 1, dry: 1, amb: 0 }, kg: { frz: 10, chl: 10, dry: 10, amb: 0 } };
  /* 細單（8 行或以下）成張上 van：要裝得落（凍、冷保溫箱、箱數、重量） */
  const small = os.filter(o => o.lines <= VAN_LINES).sort((a, b) => (ordTmp(b) === 'M') - (ordTmp(a) === 'M') || a.lines - b.lines), toVan = new Set();
  if (has('van')) { const cp = VCAP.van, nv = Math.max(1, avail.van); let bx = 0, bf = 0, bc = 0, ba = 0, kg = 0, n = 0;
    for (const o of small) { if (anyCold && n >= vanCap) break; const c = cgOf(o), f = c.box.frz, ch = c.box.chl, a = c.box.dry + c.box.amb + Math.ceil((c.frag || 0) * 0.5), b = f + ch + a, w = c.kg.frz + c.kg.chl + c.kg.dry + c.kg.amb;
      if (anyCold && (bx + b > cp.box * nv || bf + f > cp.frz * nv || bc + ch > cp.chl * nv || ba + a > cp.amb * nv || kg + w > cp.kg * nv)) continue; toVan.add(o.id); bx += b; bf += f; bc += ch; ba += a; kg += w; n++; } }
  /* 一張單按溫度拆：第一份跟主單（正數 id），其餘做分單（負數 id，G.plan.parts） */
  /* 每類車大約送得幾多站（司機夠先計）；邊類車可以載呢啲溫度：先揀啱溫度又未滿嘅單溫車，再雙溫車，再 van；全部都滿就揀最鬆嗰類 */
  const STOPB = { dual: 34, frz: 36, chl: 36, dry: 45, van: VAN_CAP }, bud = {}, cntK = {}; CLSS.forEach(k => { bud[k] = Math.min(avail[k] + (k === hireCls ? nH : 0), drvN + (k === hireCls ? nH : 0)) * STOPB[k]; cntK[k] = 0; });
  const swR = distSweep(), swK = o => { const c = G.custs.find(x => x.id === o.cid); return c && swR[c.dist] !== undefined ? swR[c.dist] : 99; };
  /* v0.13.3：單溫車（冷車、凍車）有自己一片相連嘅區（`terr`）；區外嘅單交雙溫車送（雙溫車仲有位先），唔使一架冷車成個九龍兜 */
  const terr = {}, dOf = o => { const c = G.custs.find(x => x.id === o.cid); return c ? c.dist : ''; };
  if (has('dual')) { const nCold = (avail.dual || 0) + (avail.frz || 0) + (avail.chl || 0), dsx = [...new Set(os.map(dOf))].filter(d => d).sort((a, b) => (swR[a] !== undefined ? swR[a] : 99) - (swR[b] !== undefined ? swR[b] : 99));
    [['frz', c => c.box.frz > 0 && !c.box.chl], ['chl', c => c.box.chl > 0 && !c.box.frz]].forEach(([k, only]) => { if (!avail[k] || dsx.length < 3) return; const W = Math.min(dsx.length, Math.ceil(dsx.length * avail[k] / nCold * 2) + 1), cnt = dsx.map(d => os.filter(o => dOf(o) === d && !toVan.has(o.id) && only(cgOf(o))).length);
      let bi = 0, bv = -1; for (let i = 0; i + W <= dsx.length; i++) { const v = cnt.slice(i, i + W).reduce((a, b) => a + b, 0); if (v > bv) { bv = v; bi = i; } } terr[k] = new Set(dsx.slice(bi, bi + W)); }); }
  const pick = (temps, o) => { let cand = ['frz', 'chl', 'dry', 'dual', 'van'].filter(k => has(k) && temps.every(t => ALLOW[k].includes(t))); if (!cand.length) return null; if (cand.length > 1) cand = cand.filter(k => k !== 'van');   /* van 只收揀咗嘅細單 */
    if (o && cand.includes('dual') && cntK.dual < bud.dual) cand = cand.filter(k => !terr[k] || terr[k].has(dOf(o)));
    const k = cand.find(x => cntK[x] < bud[x]) || cand.slice().sort((a, b) => cntK[a] / Math.max(1, bud[a]) - cntK[b] / Math.max(1, bud[b]))[0]; cntK[k]++; return k; };
  let pn = 0; const addPart = (o, take, cls, tag) => { const pid = o.id * 10 + tag; parts[pid] = { id: -pid, part: take.includes('frz') ? 'frz' : take.includes('chl') ? 'chl' : 'dry', of: o.id, take, day: o.day, cid: o.cid, lines: Math.max(1, Math.round(o.lines * 0.4)), val: 0, st: o.st === 'in' ? 'ok' : o.st, late: 0, undel: false, winT: take.includes('frz') || take.includes('chl') ? (o.winT || 0) : DRY_WIN, ch: o.ch, at: o.at }; if (!parts[pid].winT) delete parts[pid].winT; U[cls].push(-pid); pn++; };
  /* v0.13.3：按地區繞倉一圈嘅次序分（`distSweep`），單溫車（例如得一架冷車）就會攞到相連幾區，唔會成個香港兜 */
  os.slice().sort((a, b) => swK(a) - swK(b) || a.id - b.id).forEach(o => { if (toVan.has(o.id)) { U.van.push(o.id); o.take = ['frz', 'chl', 'dry', 'amb']; return; }
    const c = cgOf(o), F = c.box.frz > 0, C = c.box.chl > 0, D = c.box.dry + c.box.amb > 0, groups = [];
    if (F && C && has('dual') && (cntK.dual < bud.dual || !(has('frz') || has('chl')))) groups.push(['frz', 'chl']); else { if (F) groups.push(['frz']); if (C) groups.push(['chl']); }
    if (D) groups.push(['dry', 'amb']);
    if (!groups.length) groups.push(['frz', 'chl', 'dry', 'amb']);
    groups.forEach((g, gi) => { let k = pick(g, o), viol = 0;
      if (!k) { /* 冇啱嘅車：塞去有嘅車，記違規（例如蔬果入咗凍車會凍壞、乾貨入凍車會受潮） */ k = CLSS.find(has) || 'frz'; viol = g.includes('dry') ? 1 : 2; o.viol = viol; }
      if (gi === 0) { U[k].push(o.id); o.take = g; } else { o.split = 1; addPart(o, g, k, gi); if (viol) parts[o.id * 10 + gi].viol = viol; } }); });
  /* 司機分畀每類車：有單嘅類先每類一架，再按每架車站數最多嗰類加 */
  const use = {}; CLSS.forEach(k => use[k] = 0); let left = drvN;
  CLSS.forEach(k => { if (U[k].length && avail[k] && left > 0) { use[k] = 1; left--; } });
  while (left > 0) { let bk = null, bv = 0; CLSS.forEach(k => { if (use[k] < avail[k] && U[k].length) { const v = U[k].length / (use[k] + (k === hireCls ? nH : 0) || 0.5) * (k === 'van' ? 0.7 : 1); if (v > bv) { bv = v; bk = k; } } }); if (!bk) break; use[bk]++; left--; }
  const trucks = [], B = typeof bayN === 'function' ? bayN(G.s) : 99, nV = CLSS.reduce((a, k) => a + use[k], 0) + (U[hireCls].length ? nH : 0), L0 = LOAD_FIX + (os.length + pn) / Math.max(1, nV) * LOAD_STOP;
  const VK = { dual: 'dual', frz: 'truck', chl: 'chill', dry: 'dry', van: 'van' };
  CLSS.forEach(k => { for (let j = 0; j < use[k]; j++) trucks.push({ cls: k, vi: own[k][j] !== undefined ? own[k][j] : -1, vk: VK[k], stops: [] }); });
  if (U[hireCls].length) for (let j = 0; j < nH; j++) trucks.push({ cls: hireCls, vi: -1, vk: VK[hireCls], hire: 1, stops: [] });   /* 日租車跟你主要嘅車種（有雙溫車就租雙溫車） */
  trucks.forEach((tk, i) => { tk.dep = Math.round(loadStart() + (Math.floor(i / B) + 1) * L0); tk.ret = DEP0 + 60; tk.hire = tk.hire || 0; });
  /* 冇車可以送嗰類（例如冇司機）：塞去有車嘅類，記違規 */
  CLSS.forEach(k => { if (U[k].length && !trucks.some(t => t.cls === k)) { const alt = trucks.find(t => COLD_CLS.includes(t.cls)) || trucks[0]; if (alt) { U[k].forEach(id => { const o = oById(id) || parts[-id]; if (o) o.viol = o.viol || 1; }); U[alt.cls] = U[alt.cls].concat(U[k]); U[k] = []; } } });
  G.drvNote = { day, veh: G.s.veh.length, n: dv.n, rest: dv.rest, owner: dv.owner, q: dv.q, own: trucks.filter(t => !t.hire && t.vi >= 0).length, useV: G.s.useV || 0 };
  G.plan = { day: day, trucks: trucks, auto: 1, outIds: outIds, parts: parts, rule: 'sep' };
  /* 每類車入面：文員按地區分車。v0.13.3 起按「繞倉一圈」嘅地區次序（`distSweep`）逐架車填，相鄰嘅區上同一架車；
     以前每區分畀當時最少站嗰架車，一架車會攞到荃灣、觀塘、沙田咁散，喺地圖上兜來兜去。一區太多就拆去下一架。 */
  CLSS.forEach(k => { const T = trucks.filter(t => t.cls === k); if (!T.length || !U[k].length) return; const byD = {};
    U[k].forEach(id => { const o = oById(id), c = o && G.custs.find(x => x.id === o.cid); if (c) (byD[c.dist] = byD[c.dist] || []).push(id); });
    const tgt = Math.ceil(U[k].length / T.length), fit = (x, id) => typeof capFits !== 'function' || capFits(x, oById(id));
    const dl = Object.keys(byD).sort((a, b) => (swR[a] !== undefined ? swR[a] : 99) - (swR[b] !== undefined ? swR[b] : 99));
    let ti = 0;
    dl.forEach(d => { const list = byD[d];
      list.forEach((id, q) => { const rest = list.length - q;
        /* 呢架車夠數就轉下一架；但一區淨返幾站唔好拆開（容許多 4 站） */
        if (ti < T.length - 1 && T[ti].stops.length >= tgt && !(q > 0 && rest <= 4 && T[ti].stops.length < tgt + 4)) ti++;
        let tk = T[ti]; if (!fit(tk, id)) { const alt = T.slice(ti).concat(T.slice(0, ti)).find(x => fit(x, id)) || trucks.find(x => x.cls !== k && !x.hire && stopFits(oById(id), x) && fit(x, id));   /* 同類車全部滿：試其他啱溫度又有位嘅車（例如冷貨上雙溫車） */
        tk = alt || T.reduce((m, x) => x.stops.length < m.stops.length ? x : m, T[0]); }   /* 裝唔落就揀第二架；全部都滿就照放最少站嗰架，標「超載」 */
        tk.stops.push(id); }); }); });
  /* v0.14.1：分完車，超載嘅車將站搬去其他啱溫度又有位嘅車（凍格滿咗，冷貨可以搬去第二架雙溫車） */
  if (typeof loadOK === 'function') trucks.forEach(t => { for (let g = 0; g < 60 && !loadOK(t, truckLoad(t)); g++) { let mv = false;
    for (const id of t.stops.slice().reverse()) { const o = oById(id), x = trucks.find(y => y !== t && stopFits(o, y) && capFits(y, o)); if (x) { t.stops.splice(t.stops.indexOf(id), 1); x.stops.push(id); mv = true; break; } }
    if (!mv) break; } });
  trucks.forEach(tk => tk.stops.sort((a, b) => winOf(oById(a)) - winOf(oById(b))));
  G.planAuto = 1;
  if (typeof assignDrivers === 'function') assignDrivers(trucks);
  if (typeof loadSched === 'function') loadSched(G.plan);   /* 先按上落貨位定出車時間，人手同 AI 排法比較先公平 */
  planEta(); return G.plan;
}
/* 一張單係淨冷（C）、淨乾（D）定有冷有乾（M）：按客類型同單號固定 */
function ordTmp(o) { if (o.tmp) return o.tmp; const c = G.custs.find(x => x.id === o.cid), p = CTMP[c ? c.t : 'cha'] || [0.6, 0.3], r = grng(o.id * 31 + 5)(); o.tmp = r < p[0] ? 'M' : r < p[0] + p[1] ? 'C' : 'D'; return o.tmp; }
/* 呢個站可唔可以上呢架車 */
function stopFits(o, tk) { if (!o || !tk || !tk.cls) return true; if (o.viol) return true; const a = ALLOW[tk.cls] || ALLOW.van, take = o.take || ['frz', 'chl', 'dry', 'amb'], cg = typeof ordCargo === 'function' ? ordCargo(o.part ? (G.orders.find(x => x.id === o.of) || o) : o) : null;
  return take.every(t => a.includes(t) || (cg && !(cg.box[t] > 0))); }
function oById(id) { if (id < 0) return G.plan && G.plan.parts ? G.plan.parts[-id] : null; return G.orders.find(o => o.id === id); }
function winOfC(c) { const m = /(\d\d):(\d\d)/.exec(c && c.win ? c.win : '10:00'); return +m[1] * 60 + +m[2]; }
function winOf(o) { if (o.winT) return o.winT; const c = G.custs.find(x => x.id === o.cid), m = /(\d\d):(\d\d)/.exec(c ? c.win : '10:00'); return +m[1] * 60 + +m[2]; }
function planEta() {
  if (!G.plan) return; const h = G.wk || {}, drvK = lv(G.s, 'drv', DEPT.drv.keep), helpers = G.s.staff.filter(p => p.role === 'helper').length;
  G.plan.trucks.forEach((tk, i) => {
    const un = 8 * (1 - (i < helpers ? 0.3 : 0)); let t = tk.dep + 10;
    tk.stops.forEach(id => { const o = oById(id); if (!o) return; t += 8 * drvK + un + (o.late ? 20 : 0); o.eta = Math.round(t); o.truck = i; o.lateW = o.eta > winOf(o) + 15; if (G.planAuto) o.lw0 = o.lateW; });
    tk.ret = Math.round(t + 25); tk.over = tk.stops.some(id => { const o = oById(id); return o && o.lateW; });
  });
  G.planAuto = 0;
}

/* ---------- 新遊戲、每週、每日 ---------- */
function newGame(sc, opt) {
  opt = opt || {};
  G = { sc: sc, seed: opt.seed || 1 + Math.floor(Math.random() * 9999), day: 0, t: 600, speed: 1, paused: false, log: [], unread: 0, custs: [], cid: 1, oid: 1, orders: [], plan: null, hireQ: [], cvs: null, rest: {}, autoSub: 1, upVis: 'hide', title: !!opt.title, soc: opt.soc || 'now', aiDay: [], seen: {} };
  G.s = newShop(sc, { staffing: 'keep', soc: G.soc, review: true });
  if (SCEN[sc].preAI) for (const id in SCEN[sc].preAI) { G.s.ai[id].lvl = SCEN[sc].preAI[id]; G.s.ai[id].prev = SCEN[sc].preAI[id]; }
  G.s.autoSub = 1;
  /* 隔籬行：同規模、唔用 AI、做唔切就請人（v0.5 參觀隔籬） */
  G.sh = newShop(sc, { staffing: 'hire', soc: G.soc, review: true }); if (sc === 'allai') G.sh.staff = JSON.parse(JSON.stringify(SCEN.mid.staff)); ALLD.forEach(d => { G.sh.ai[d.id].lvl = 0; G.sh.ai[d.id].prev = 0; });
  G.s.staff.forEach((p, i) => { p.rest = i % 6; });
  startWeek(); G.custs.forEach(c => c.story = [{ day: 0, t: 600, txt: '開局時已經係熟客。' }]);
  G.orders = genOrders(-1).map(o => Object.assign(o, { day: -1, st: 'picked' })); buildPlan(-1);
  G.orders.push.apply(G.orders, []);
  if (W3.ok) { buildShop(); camFocus(); }
  return G;
}
function startWeek() {
  G.cash0 = G.s.cash; const n0 = G.s.log.length;
  G.hireQ.forEach(q => { G.s.staff.push(q.p); glog(q.p.name + ' 今日返工（' + ROLES[q.p.role].name + '），頭四週未熟手', 'staff', { toast: 1 }); }); G.hireQ = [];
  /* 上週手動排程同自動排程嘅遲到站差距回饋入引擎：排得好真係有用，唔郁就同引擎一樣 */
  if (G.wkDel && G.wkDel.n >= 12) G.s.playAdj = ((G.wkDel.lw || 0) - (G.wkDel.b || 0)) / G.wkDel.n; G.wkDel = { n: 0, lw: 0, b: 0 };
  if (typeof weekHooks === 'function') weekHooks('pre');
  shopStep(G.s, { d: 0.92 + 0.16 * grng(G.s.week * 17 + 3)(), r: grng(G.s.week * 29 + 5) });
  G.wk = G.s.hist[G.s.hist.length - 1];
  G.s.log.slice(n0).forEach(l => glog(l.t + (l.amt ? '（' + fmt$(l.amt) + '）' : ''), l.soc ? 'soc' : /AI|L\d/.test(l.t) ? 'ai' : /離職|遣散|請|招聘/.test(l.t) ? 'staff' : 'money', l.soc ? { toast: 1 } : null));
  syncCusts(G.wk);
  const h = G.wk; glog('第 ' + G.s.week + ' 週開始：預計每週 ' + Math.round(h.orders) + ' 張單，準時率 ' + Math.round((1 - h.lateRate) * 100) + '%，體驗分 ' + Math.round(h.exp), 'week');
  G.s.staff.forEach(p => { if (p.rest === undefined) p.rest = Math.floor(grng(p.name.length * 13)() * 6); });
  G.weekDone = 0;
  if (typeof weekHooks === 'function') weekHooks('post');
}
function cashNow() { const d = G.day % 7, part = G.t >= 1080 ? d + 1 : d; return G.cash0 + (G.s.cash - G.cash0) * part / 7; }
function todayDelta() { return (G.s.cash - G.cash0) / 7; }

/* 每分鐘推一步。dm 可以係小數 */
function tick(dm) {
  const t0 = G.t; G.t += dm;
  const cross = x => t0 < x && G.t >= x;
  if (typeof evTick === 'function') evTick(t0);
  /* 14:00 開始收今晚嘅單 */
  if (cross(840)) { G.orders = G.orders.filter(o => o.day >= G.day - 1); const os = genOrders(G.day); G.orders.push.apply(G.orders, os); if (os.length) glog('開始收單：今晚預計 ' + os.length + ' 張（聽朝送）', 'order'); G.aiDay = G.aiDay.filter(a => a.day === G.day); }
  G.orders.forEach(o => {
    if (o.day !== G.day) return;
    if (o.st === 'wait' && G.t >= o.at) { o.st = 'in'; }
    if (o.st === 'in' && G.t >= o.proc) {
      if (o.miss) { o.st = 'miss'; const c = G.custs.find(x => x.id === o.cid); if (c) custStory(c, '張單冇人覆到，轉咗搵第二間'); glog('漏單：' + (c ? c.name : '') + ' 嘅 ' + CHAN[o.ch].name + '截單前冇人處理', 'order'); }
      else { o.st = 'ok'; if (o.ai) G.aiDay.push({ day: G.day, t: Math.floor(o.proc), k: 'ord', txt: '讀咗 ' + (G.custs.find(x => x.id === o.cid) || {}).name + ' 嘅' + CHAN[o.ch].name + '，' + o.lines + ' 行自動入單' }); }
    }
  });
  if (cross(CUTOFF)) { const n = G.orders.filter(o => o.day === G.day && o.st === 'ok').length; glog('截單：' + n + ' 張單入咗系統，夜更開始執貨', 'order'); if (!G.plan || G.plan.day !== G.day || G.plan.auto) buildPlan(G.day); if (lvlOf(G.s, 'drv') >= 2) G.aiDay.push({ day: G.day, t: CUTOFF, k: 'drv', txt: '路線優化：' + G.plan.trucks.length + ' 架車排咗 ' + n + ' 個站，按時間窗' }); pickSched(G.day); }
  G.orders.forEach(o => { if (o.st === 'ok' && o.pickAt !== undefined && ((o.day === G.day && G.t >= o.pickAt) || (o.day === G.day - 1 && G.t + 1440 >= o.pickAt))) { o.st = 'picked'; if (o.short) shortSub(o); } });
  if (G.t >= 1440) { G.t -= 1440; endDay(); G.day++; dayStart(); }
  /* 送貨：昨晚收嘅單今朝送 */
  if (delivDay(G.day)) G.orders.forEach(o => {
    if (o.day !== G.day - 1 || o.miss) return;
    const tk = G.plan && G.plan.day === o.day ? (o.out ? { dep: o.outPick || OUT_PICK } : G.plan.trucks[o.truck || 0]) : null;
    if (o.st === 'picked' && tk && G.t >= tk.dep) o.st = 'out';
    if (o.st === 'out' && G.t >= (o.eta || 600)) {
      const c = G.custs.find(x => x.id === o.cid);
      if (o.undel) { o.st = 'undel'; if (c) { custStory(c, o.rej ? '今朝冇收到貨（' + o.rej + '），要改聽日' : '今朝冇送到（車做唔切）'); c.late++; } }
      else { o.st = o.lateW ? 'late' : 'done';   /* v0.27.2：只睇真正到達時間 */ G.wkDel = G.wkDel || { n: 0, lw: 0, b: 0 }; if (!o.out) G.wkDel.n++; if (o.lateW && !o.out) G.wkDel.lw = (G.wkDel.lw || 0) + 1; if (o.lw0 && !o.out) G.wkDel.b = (G.wkDel.b || 0) + 1; if (c) { c.n++; c.spend += o.val; if (o.err) { c.err++; custStory(c, '錯單：' + (o.err ? '數量或者貨唔啱，要補送' : '')); } if (o.st === 'late') { c.late++; custStory(c, '遲咗到（' + hm(o.eta) + '，要求 ' + c.win + '）' + (o.jam ? '：附近塞車／搵唔到位泊，遲咗 ' + o.jam + ' 分鐘' : '')); } c.stars.push(Math.max(1, (o.err ? 2 : o.st === 'late' ? (o.notified ? 4 : 3) : o.short ? 4 : 5) - (o.busy ? 1 : 0))); if (c.stars.length > 20) c.stars.shift(); } }
    }
  });
  if (cross(1080)) { glog('收工結數：現金 ' + fmt$(cashNow()) + '（今日 ' + (todayDelta() >= 0 ? '+' : '') + fmt$(todayDelta()) + '）', 'money'); if (lvlOf(G.s, 'ar') >= 2) G.aiDay.push({ day: G.day, t: 1080, k: 'ar', txt: '自動對數：銀行入帳同發票對好，逾期客擬好追數訊息等會計批' }); if (lvlOf(G.s, 'buy') >= 2) G.aiDay.push({ day: G.day, t: 1050, k: 'buy', txt: '補貨建議：按落單同天氣預計聽日用量，出咗採購單草稿' }); }
}
function pickSched(day) {
  const os = G.orders.filter(o => o.day === day && o.st === 'ok'), pk = G.s.staff.filter(p => p.role === 'picker'), n = Math.max(1, pk.length + (G.sc === 'solo' ? 1 : 0)), k = keepOf(G.s, 'wh');
  const lanes = new Array(n).fill(PICK0); os.forEach((o, i) => { const j = lanes.indexOf(Math.min.apply(null, lanes)); lanes[j] += (2.5 + o.lines * 0.9) * k; o.pickAt = lanes[j]; o.picker = pk[j] ? pk[j].name : '你'; });
}
function shortSub(o) {
  const c = G.custs.find(x => x.id === o.cid); if (!c) return;
  if (G.autoSub) { const ok = grng(o.id * 3)() < 0.6; glog('缺貨：' + c.name + ' 有一樣貨冇齊，' + (lvlOf(G.s, 'ord') >= 3 ? 'AI ' : '文員') + '建議代替品，主廚' + (ok ? '接受' : '唔要'), 'order'); custStory(c, '缺貨，建議代替品，' + (ok ? '主廚接受' : '主廚唔要，少咗一樣')); if (lvlOf(G.s, 'ord') >= 3) G.aiDay.push({ day: G.day, t: Math.floor(G.t), k: 'ord', txt: '缺貨即刻搵代替品，問咗 ' + c.name }); }
  else custStory(c, '缺貨，少咗一樣冇補');
}
function dayStart() {
  if (G.day % 7 === 0) { startWeek(); }
  if (typeof evPlanDay === 'function') evPlanDay();
  const x = G.day % 7; G.restToday = {}; G.s.staff.forEach(p => { if (isRest(p, x)) G.restToday[p.name] = 1; });
  if (!delivDay(G.day)) glog((G.day % 7 === 6 ? '星期日' : '今日休息') + '唔送貨，司機同倉務放假', 'misc');
  save();
}
function endDay() { /* 預留：每日挑戰、事件（v0.4 起） */ }

/* 跳到下一個重點（唔會跳過任何結算：逐分鐘行） */
const KEYT = [[840, '開始收單'], [CUTOFF, '截單'], [DEP0, '出車'], [1080, '收工結數']];
function nextKey() { const t = G.t; let best = null; KEYT.forEach(k => { const d = (k[0] - t + 1440) % 1440 || 1440; if (!best || d < best.d) best = { d: d, k: k }; }); return best; }
function jumpKey() { if (G.lock) return; const b = nextKey(); let n = Math.ceil(b.d); while (n-- > 0 && !G.modal) tick(1); glog('跳到：' + b.k[1] + '（' + hm(b.k[0]) + '）', 'misc'); }
function advance(days) { const a = G.autoEv; G.autoEv = 1; const n = Math.round(days * 1440); for (let i = 0; i < n; i++) tick(1); G.autoEv = a; }

/* ---------- 員工 ---------- */
const TRAITS = [['勤力', '做嘢快一成', 0.1], ['細心', '錯少啲', 0], ['識揸貨車', '中型貨車牌', 0], ['怕新嘢', '學 AI 慢啲', 0], ['遲到王', '間中遲到', -0.05], ['人緣好', '同事鍾意佢', 0], ['識講普通話', '方便同內地供應商傾', 0], ['腰唔好', '搬重容易受傷', -0.05]];
function genCVs(role) {
  const r = grng(G.day * 41 + role.length * 7 + (G.cvN = (G.cvN || 0) + 1)), base = ROLES[role].pay;
  return [0, 1, 2].map(i => { const yrs = Math.floor(r() * 12), pay = Math.round((base * (0.92 + r() * 0.16) + yrs * 150) / 500) * 500, tr = pick2(r, TRAITS), tr2 = pick2(r, TRAITS);
    return { name: pick2(r, SURN) + pick2(r, ['生', '小姐', '仔', '姐', '哥']) + pick2(r, ['（阿' + pick2(r, ['明', '芬', '強', '詩', '豪', '欣']) + '）', '']), role: role, pay: pay, exp: yrs, edu: pick2(r, ['中五', '中七', 'DSE', '副學士', '中三']), seen: tr, hid: tr2, hours: role === 'driver' || role === 'helper' ? '04:15–12:30' : role === 'picker' ? '22:00–05:00' : role === 'clerk' ? '13:00–23:00' : '09:00–18:00' }; });
}
function hireCV(cv) {
  const p = P(cv.name, cv.role, cv.pay, 0, { ramp: 4, trait: cv.seen[0], hid: cv.hid[0], exp: cv.exp, rest: Math.floor(grng(G.day + cv.pay)() * 6) });
  oneOff(G.s, -3000, '招聘：' + ROLES[cv.role].name); G.hireQ.push({ p: p }); G.cvs = null;
  glog('請咗 ' + cv.name + '（' + ROLES[cv.role].name + '，月薪 ' + fmt$(cv.pay) + '），下星期一返工', 'staff', { toast: 1 });
  if (cv.role === 'driver' && G.s.staff.filter(p => p.role === 'driver').length + G.hireQ.filter(q => q.p.role === 'driver').length > G.s.veh.length) glog('提醒：司機多過車，要買車先有得揸', 'staff', { toast: 1 });
}
function dismiss(i) {
  const p = G.s.staff[i]; if (!p) return; G.s.staff.splice(i, 1);
  oneOff(G.s, -p.pay, p.name + ' 離職：一個月代通知金'); const sv = severance(p); if (sv) oneOff(G.s, -sv, p.name + ' 遣散費（年資 ' + p.yrs + ' 年）');
  glog(p.name + ' 離職：代通知金 ' + fmt$(p.pay) + (sv ? '、遣散費 ' + fmt$(sv) : '') + '，下週一結算', 'staff', { toast: 1 });
}
function buyVeh(k) { G.s.veh.push(k); if (G.s.vAge) G.s.vAge.push(VAGE_BUY); oneOff(G.s, -BUY[k], '買車：二手' + VEH[k].name); glog('買咗一架二手' + VEH[k].name, 'money', { toast: 1 }); const nd = G.s.staff.filter(p => p.role === 'driver').length + (SCEN[G.sc].owner.drive ? 1 : 0); if (nd < G.s.veh.length) glog('提醒：而家 ' + G.s.veh.length + ' 架車，得 ' + nd + ' 個人揸得；冇司機嘅車唔會出車，要請司機（新人下星期一先返工）', 'staff', { toast: 1 }); }
function staffLoad(p) {
  const h = G.wk; if (!h) return { use: 0, cap: p.h }; const d = ROLES[p.role].dept, same = G.s.staff.filter(q => ROLES[q.role].dept === d && q.role === p.role).length || 1;
  const need = p.role === 'helper' ? Math.min(p.h, h.need.drv / Math.max(1, G.s.staff.filter(q => q.role === 'driver').length) * 0.8) : h.need[d] / same;
  const mx = p.h * (G.s.ot && (d === 'wh' || d === 'drv') && p.role !== 'helper' ? 1.12 : 1);
  return { use: Math.min(mx, need), cap: p.h, short: Math.max(0, need - mx) };
}

/* ---------- 存檔 ---------- */
function save() { if (!G || G.title || G.visit || G.hands) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); } catch (e) { } }
function loadGame() { try { const t = localStorage.getItem(SAVE_KEY); if (!t) return null; const g = JSON.parse(t); if (!g || !g.s || !SCEN[g.sc]) return null; return g; } catch (e) { return null; } }
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }

/* ---------- 主循環（只開一個） ---------- */
let LOOP = 0, LAST = 0, UIT = 0;
function clockLoop(ts) {
  LOOP = requestAnimationFrame(clockLoop);
  const dt = Math.min(0.1, (ts - (LAST || ts)) / 1000); LAST = ts;
  if (!G) return;
  const run = !G.paused && !G.modal && !G.lock && (MODE === 'game' || MODE === 'title');
  if (run) { let dm = dt * 12 * G.speed; while (dm > 0) { const s = Math.min(1, dm); tick(s); dm -= s; } }
  update3D(dt, run);
  UIT += dt; if (UIT > 0.25) { UIT = 0; if (typeof renderGameUI === 'function') renderGameUI(); }
  if (typeof clockEl === 'function') clockEl();
}
function startLoop() { if (LOOP) cancelAnimationFrame(LOOP); LAST = 0; LOOP = requestAnimationFrame(clockLoop); }

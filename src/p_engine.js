/* p_engine: 批發行引擎。shopStep(s, nz) 每次推一週；simulate(cfg) 跑一段時間連對照店「隔籬行」。
   冇用任何 DOM，可以喺 node 直接跑。隨機數只用 nz.r。
   金錢有兩條線：利潤（應計，賣咗就計收入）同現金（收到錢先算）。批發行死，通常係死喺現金。 */

const OBS_W = 0.7;   /* v0.22.0：遊戲實際結果佔幾多（估） */
const MOD0 = { demand: 1, price: 1, cogs: 1, rent: 1, wage: 1, aifee: 1, fuel: 1, haz: 1, col: 1, spoil: 1 };
const AR_N = 26;                       /* 應收帳按週齡分 26 格，最後一格係 25 週或以上 */
function dueWeeks(term) { return term <= 0 ? 0 : term <= 7 ? 1 : term <= 30 ? 5 : 9; }   /* 月結：月尾出單再加數期，平均幾多週到期（估） */
function termOf(s, t) { const sc = SCEN[s.sc]; if (s.model === 'cashcarry') return 0; if (s.model === 'platform') return 7; return sc.term[t] !== undefined ? sc.term[t] : CT[t].term; }

function newShop(scId, cfg) {
  cfg = cfg || {};
  const sc = SCEN[scId];
  const s = {
    sc: scId, week: 0, cash: sc.cash, od: sc.od, rep: sc.rep, exp: sc.rep, soc: cfg.soc || 'now',
    cust: Object.assign({}, sc.cust), staff: JSON.parse(JSON.stringify(sc.staff)), veh: sc.veh.slice(), vAge: (sc.vAge || sc.veh.map(() => 6)).slice(),
    ai: {}, review: cfg.review !== false, pm: cfg.pm || 1, staffing: cfg.staffing || 'keep', model: cfg.model || 'deliver',
    dataQ: sc.dataQ, consent: sc.consent, erp: sc.erp || 0, mod: Object.assign({}, MOD0, cfg.mod || {}),
    ar: {}, oldAR: sc.oldAR || 0, ap: new Array(8).fill(0), inv: 0, cogsAvg: 0, lastCompl: 0, overdueN: 0,
    cnt: {}, oneoff: 0, ooBy: {}, ytd: 0, dead: 0, hist: [], log: []
  };
  CTYPE.forEach(c => { s.ar[c.id] = new Array(AR_N).fill(0); if (!s.cust[c.id]) s.cust[c.id] = 0; });
  ALLD.forEach(d => { const l = sc.preAI ? sc.preAI[d.id] || 0 : 0; s.ai[d.id] = { lvl: l, prev: l, since: -99, p: null }; });
  if (s.model === 'cashcarry') { s.staff = s.staff.filter(p => p.role !== 'driver' && p.role !== 'helper'); s.veh = []; s.vAge = []; }
  /* 起步存貨、應收、應付：老店同中型店當已經做咗好耐（穩定狀態）；一人公司由零開始 */
  let rev0 = 0; CTYPE.forEach(c => rev0 += s.cust[c.id] * c.spend * sc.spendF);
  const cogs0 = rev0 * (1 - GM0 - sc.gm);
  s.cogsAvg = cogs0; s.inv = cogs0 * sc.invWk;
  if (sc.warm) {
    CTYPE.forEach(c => {
      const sales = s.cust[c.id] * c.spend * sc.spendF, d = dueWeeks(termOf(s, c.id)), col = 0.55 * c.col;
      if (!sales || !d) return;
      /* 週初狀態：第 a 格係 a 週前開嘅單；1 至 d 週未收過，之後每週收返 col */
      for (let a = 1; a < AR_N; a++) s.ar[c.id][a] = a <= d ? sales : sales * Math.pow(1 - col, a - d);
      s.ar[c.id][AR_N - 1] = sales * Math.pow(1 - col, AR_N - 1 - d) / col;
    });
    for (let a = 0; a < sc.supW; a++) s.ap[a] = cogs0 * (1 - sc.supCOD);
  }
  if (s.model === 'process') oneOff(s, -60000, '加工：食物製造廠牌照同裝修');
  return s;
}

/* 一次性收支一律經呢度，按字眼分類入 ooBy，月結同現金流用 */
function ooCat(amt, why) {
  why = why || '';
  if (/部署 L/.test(why)) return 'aiBuild';
  if (/老闆注資|老闆提款/.test(why)) return 'owner';
  if (/買車|車/.test(why) && amt < 0) return 'veh';
  if (/招聘|代通知金|遣散|長期服務金|離職|培訓/.test(why)) return 'staff';
  if (/利得稅|核數/.test(why)) return 'tax';
  if (/牌照|裝修|搬倉/.test(why)) return 'space';
  if (/賠償|罰款|回收|報廢/.test(why)) return 'loss';
  return amt >= 0 ? 'inX' : 'outX';
}
function ooAdd(s, k, amt) { (s.ooBy = s.ooBy || {})[k] = (s.ooBy[k] || 0) + amt; }
function oneOff(s, amt, why) { s.oneoff += amt; ooAdd(s, ooCat(amt, why), amt); s.log.push({ w: s.week, t: why, amt: amt }); }

function buildCost(id, from, to) { let c = 0; for (let l = from + 1; l <= to; l++) c += DEPT[id].levels[l - 1].build; return c; }
/* 可以由任何級數直接跳去目標級（好似買套餐）：週數＝目標級週數，每跳過一級多一週 */
function deployAI(s, id, lvl) {
  const a = s.ai[id]; const cur = a.p ? a.p.lvl : a.lvl;
  if (lvl <= cur) return false;
  const adv = s.aiMaint === 'adv', d = DEPT[id], wk = Math.max(1, d.levels[lvl - 1].wk + (lvl - cur - 1) - (adv ? ADV.wk : 0));
  const bc = Math.round(buildCost(id, cur, lvl) * (adv ? ADV.buildK : 1)); oneOff(s, -bc, d.name + ' 部署 L' + lvl); s.buildTot = (s.buildTot || 0) + bc;
  a.p = { lvl: lvl, ready: s.week + wk };
  return true;
}

/* 磨合：上線頭 4 週由一半升到足額 */
/* 降級或者停用（v0.6）：部署緊就改低或者取消；已上線就即刻收月費少啲，效果四週內退返；建置費唔退 */
function downAI(s, id, lvl) {
  if (!s.ai[id]) return false; const a = s.ai[id];
  if (a.p) { if (lvl > a.lvl) { a.p.lvl = lvl; return true; } a.p = null; if (lvl >= a.lvl) return true; }
  if (lvl >= a.lvl) return false; a.prev = a.lvl; a.lvl = lvl; a.since = s.week; return true;
}
function aiRamp(s, id) { const a = s.ai[id]; return clamp(0.5 + (s.aiMaint === 'adv' ? ADV.ramp : 0.125) * (s.week - a.since), 0.5, 1); }   /* v0.31.1：兼職 AI 顧問陪住上線，磨合由 4 週縮到 2 週（估） */
function lv(s, id, arr) { const a = s.ai[id]; return lerp(arr[a.prev], arr[a.lvl], aiRamp(s, id)); }
function lvx(s, id, arr) { return s.ai[id] ? lv(s, id, arr) : arr[0]; }
function lvlOf(s, id) { return s.ai[id] ? s.ai[id].lvl : 0; }
/* 上線頭兩週員工學新流程，嗰個崗位工時反而多三成 */
function learnTax(s, id) { const a = s.ai[id]; return a.lvl > a.prev && s.week - a.since < 2 ? 1.3 : 1; }
function keepOf(s, id) { const d = DEPT[id]; return lv(s, id, s.review ? d.keep : d.keepN) * learnTax(s, id); }
/* 資料質素：AI 嘅改善只有一部分做得到（舊資料差就打折） */
function dqLv(s, id, arr) { return lerp(arr[0], lv(s, id, arr), (0.4 + 0.6 * s.dataQ) * (1 - aiDrift(s, id))); }
/* v0.24.0：AI 冇人維護會慢慢變差（菜單、貨名、客人寫法轉咗，供應商更新模型）。部署或者大檢查後 8 週開始，冇人理每週跌 1.5%、員工兼顧 0.6%，最多一半（估）；沙盒同對照店冇設定就唔跌 */
function aiDrift(s, id) { const m = s.aiMaint; if (!m || m === 'pro' || m === 'adv') return 0; const a = s.ai[id]; if (!a || !a.lvl) return 0; const w = s.week - Math.max(a.since, s.aiFix === undefined ? -99 : s.aiFix); return clamp((w - 8) * (m === 'none' ? 0.015 : 0.006), 0, 0.5); }
/* v0.24.0：ERP（對存貨開送貨單、開發票自動）。中型分銷商本身有舊 ERP（`erpBase`），校正已經計咗 */
const ERP_K = { buy: 0.75, ar: 0.65 }, ERP_USER = 250;
const AIM_FEE = 800, AIM_FEE2 = 400, AIM_STAFF_H = 1;   /* v0.25.0：外判維護跟 HOS LAB 收費：每月 $800 起（第一個崗位），之後每個 $400（估）；員工兼顧每個崗位每週 1 個鐘（估） */
function aimFee(s) { const n = aiOnN(s); if (s.aiMaint === 'adv') return ADV.fee + ADV.per * n; return n ? AIM_FEE + AIM_FEE2 * (n - 1) : 0; }
/* v0.31.1 兼職 AI 顧問（例如 HOS LAB 呢類小型 AI 實作服務）：每月 $3,000 底（估：大約每月兩至三個半日）＋ 每個 L2 以上崗位 $300。
   做嘅嘢：簡單工作分流去平價模型、加提示快取同批量處理、刪走用唔著嘅軟件座位（AI 月費 ×0.8）；用現成範本部署（建置費 ×0.85、部署少一週）；
   陪住上線教同事（磨合 4 週 → 2 週）；定期更新貨品表同測試（效果唔跌）。全部估 */
const ADV = { fee: 3000, per: 300, feeK: 0.8, buildK: 0.85, wk: 1, ramp: 0.25 };
function aiOnN(s) { return ALLD.filter(d => lvlOf(s, d.id) >= 2).length; }
function erpK(s, k) { const base = SCEN[s.sc] && SCEN[s.sc].erpBase; return s.erp ? (base ? 1 : ERP_K[k]) : (base ? 1 / ERP_K[k] : 1); }
function effH(p) { return Math.max(0, p.h - (p.absH || 0)) * (p.spd || 1) * (p.train > 0 ? 0.5 : 1) * (p.ramp > 0 ? 0.7 : 1); }   /* absH 病假遲到（v0.7）、spd 特質同士氣 */

function staffCost(s) {
  let wage = 0, mpf = 0;
  s.staff.forEach(p => { wage += p.pay; mpf += mpfEmployer(p.pay); });
  return { wage: wage * s.mod.wage, mpf: mpf * s.mod.wage };
}
/* v0.9.1 強制保險跟規模：僱員補償按每人人工同工種（司機跟車 2.2%、倉務 1.5%、寫字樓 0.25%，估）；財物火險按倉面積（每呎每月 $0.25，有凍房加兩成，最少 $300，估）；車險喺每架車嘅 VEH.fix */
const EC_RATE = { driver: 0.022, helper: 0.022, picker: 0.015 };
function insBase(s) { const sp = spaceOf(s), ec = s.staff.reduce((a, p) => a + p.pay * (EC_RATE[p.role] || 0.0025), 0), prop = Math.max(300, sp.ft * 0.25 * (SCEN[s.sc].coldRoom ? 1.2 : 1)); return { ec: ec, prop: prop, tot: ec + prop }; }
/* v0.10.1 養車：固定（牌費、保險、驗車、GPS、箱身、凍櫃機保養同儲備）每架都計；保養同輪胎按出車嗰幾架行幾多公里；壞車按車齡同保養策略計期望值 */
function vAgeOf(s, i) { return s.vAge && s.vAge[i] !== undefined ? s.vAge[i] : 6; }
function vehCostW(s, km, nUse) { const pol = s.vPol || 'plan', polK = pol === 'cheap' ? 0.6 : 1, brK = pol === 'cheap' ? 3 : 1, n = Math.max(1, Math.min(nUse, s.veh.length)), kmEach = km / n; let fix = 0, svc = 0, rep = 0;
  s.veh.forEach((k, i) => { const v = VEH[k] || VEH.truck, age = vAgeOf(s, i), ak = vAgeK(age), used = i < n; fix += vehFixY(k, age, pol) / 52;
    if (used) { svc += kmEach * (v.svcKm + v.tyreKm) * ak * polK; const bk = (1 + Math.max(0, age - 5) * 0.25) * brK; rep += VBREAK.p * bk * VBREAK.cost + (v.rf ? VBREAK.rp * bk * VBREAK.rcost : 0); } });
  return { fix, svc, rep }; }
function spaceOf(s) { return SPACE[s.sc] || SPACE.family; }
function bayN(s) { return Math.min(spaceOf(s).bayMax, spaceOf(s).bays + (s.baysAdd || 0)); }
/* 上落貨位唔夠：每架車裝車 LOAD_FIX + 每站 LOAD_STOP 分鐘，一轉轉咁裝；第二轉之後嘅車遲出。平均遲出超過 20 分鐘先開始影響遲到率（估） */
function bayPen(s, ownW, outW, nOut) { if (nOut <= 0) return 0; const dd = s.days7 ? 7 : 6, L = LOAD_FIX + ownW / dd / nOut * LOAD_STOP, jobs = nOut + Math.ceil(outW / dd / OUT_CAP), waves = Math.ceil(jobs / bayN(s)); return Math.max(0, L * (waves - 1) / 2 - 20) * 0.003; }
function vehCount(s, k) { return s.veh.filter(v => !k || v === k).length; }
function aiFeeOf(s, id, lvl, orders) {
  if (!lvl) return 0; const d = DEPT[id], usage = 0.6 + 0.4 * orders / 500;
  const src = AI_SRC[s.aiSrc] || AI_SRC.pro, sh = LLM_SHARE[id] === undefined ? 0.3 : LLM_SHARE[id];   /* v0.31.0：模型部分跟模型種類打折 */
  return d.levels[lvl - 1].fee * usage * (sh * src.k + (1 - sh) * (src.saas || 1)) + (d.perVeh ? d.perVeh[lvl] * vehCount(s) : 0);
}
function aiFee(s, orders) { let f = 0; ALLD.forEach(d => { if (s.ai[d.id]) f += aiFeeOf(s, d.id, s.ai[d.id].lvl, orders); }); return f * s.mod.aifee * (s.aiFeeK || 1) * (s.aiMaint === 'adv' ? ADV.feeK : 1) + (s.aiPerOrd ? orders * WPM * s.aiPerOrd * aiOnN(s) : 0) + (s.aiSrc === 'local' && aiOnN(s) ? AI_SRC.local.elec : 0); }   /* v0.31.0：自建模型每月電費 */   /* v0.25.0：AI 成本測試（月費倍數、按單收費） */
/* 附加崗位每週額外工時（按規模） */
function xH(s, id) { return lvx(s, id, DEPT[id].hrs) * clamp(custTotal(s) / 120, 0.35, 2.5); }
function custTotal(s) { let n = 0; CTYPE.forEach(c => n += s.cust[c.id]); return n; }
function arTotal(s) { let a = s.oldAR || 0; CTYPE.forEach(c => s.ar[c.id].forEach(v => a += v)); return a; }
function arAging(s) {
  const b = [0, 0, 0, 0];   /* 0–30、31–60、61–90、90 日以上 */
  CTYPE.forEach(c => s.ar[c.id].forEach((v, a) => { b[a < 5 ? 0 : a < 9 ? 1 : a < 13 ? 2 : 3] += v; }));
  b[3] += s.oldAR || 0; return b;
}
/* 遣散費（《僱傭條例》）：連續受僱滿兩年，(月薪 × 2/3，月薪上限 $22,500) × 年資，總額上限 $390,000 */
function severance(p) { return p.yrs >= 2 ? Math.min(SEV_CAP, Math.min(p.pay, SEV_CAP_M) * 2 / 3 * p.yrs) : 0; }

/* 遊戲事件、解鎖、保險嘅效果（沙盒唔用，冇設定就等於 1／0）
   s.tmp：[{k, v, until}] 暫時（dem 需求、late 遲到加、col 收數、cogs 入貨價、churn 流失、err 錯單、lead 新客）
   s.fx：長期（gm 毛利加、whK 倉務工時、fill 齊貨加、lead 新客、coldK 凍房損失） */
function tmpF(s, k) { let v = k === 'late' ? 0 : 1; (s.tmp || []).forEach(x => { if (x.k === k && s.week <= x.until) v = k === 'late' ? v + x.v : v * x.v; }); return v; }
function fxOf(s, k, d) { return s.fx && s.fx[k] !== undefined ? s.fx[k] : d; }

function shopStep(s, nz) {
  nz = nz || { d: 1, r: Math.random };
  const sc = SCEN[s.sc], M = s.mod, model = s.model;
  s.week++; const w = s.week;
  if (s.dead) { const l = s.hist[s.hist.length - 1]; s.hist.push(Object.assign({}, l, { w: w, profit: 0, rev: 0, cf: 0, oneoff: 0, dead: 1 })); return; }

  /* 培訓、新人熟手、AI 上線 */
  const rampK = lvx(s, 'train', DEPT.train.ramp); s.staff.forEach(p => { if (p.train > 0) p.train--; if (p.ramp > 0) p.ramp = Math.max(0, p.ramp - rampK); });
  ALLD.forEach(d => { const a = s.ai[d.id]; if (!a) return; if (a.p && w >= a.p.ready) { a.prev = a.lvl; a.lvl = a.p.lvl; a.since = w; a.p = null; s.log.push({ w: w, t: d.name + ' L' + a.lvl + ' 上線，磨合四週' }); } });

  /* v0.17.0 客人心理：參考價（損失厭惡：加價嘅痛大過減價嘅好）、關係深度（習慣同轉換成本） */
  if (s.pmRef === undefined) s.pmRef = s.pm; if (s.bond === undefined) s.bond = s.sc === 'solo' ? 0.35 : 0.55;
  const pGap = s.pm - s.pmRef, lossK = clamp(1 + Math.max(0, pGap) * 12 + Math.min(0, pGap) * 3, 0.85, 2), bondK = 1.25 - 0.5 * s.bond;
  const dq = s.dataQ, pm = s.pm, so = socAt(s.soc, w), tst = typeof tierStats === 'function' ? tierStats(s) : { shift: 0, disc: 0 };   /* v0.16.0 分段收費 */
  (SOC[s.soc] || SOC.now).news.forEach(n => { if (((w - 1) % 52) + 1 === n[0]) s.log.push({ w: w, t: '社會：' + n[1], soc: 1 }); });
  /* 入貨價升，大約遲兩個月先轉嫁到售價，期間毛利被蠶食 */
  const inflC = 1 + so.infl, inflP = 1 + so.infl * clamp((w - 8) / Math.max(1, w), 0, 1) * 0.85;
  const mDem = model === 'cashcarry' ? 0.45 : model === 'platform' ? 1.10 : model === 'process' ? 1.05 : 1;
  const mGM = model === 'cashcarry' ? -0.03 : model === 'platform' ? -0.01 : model === 'process' ? 0.3 * 0.12 : 0;
  const basket = lv(s, 'cs', DEPT.cs.basket);

  /* 1 落單：每類客幾多張單、值幾多錢、幾多行、文員要幾多分鐘 */
  const ordK = keepOf(s, 'ord'), ordL = lvlOf(s, 'ord');
  let orders = 0, value = 0, lineN = 0, minAI = 0, min0 = 0, nHotel = 0; const ordT = {}, valT = {};
  CTYPE.forEach(c => {
    const n = s.cust[c.id]; if (n <= 0.01) { ordT[c.id] = 0; valT[c.id] = 0; return; }
    const se = seasonOf(w, c.id), dem = se * M.demand * nz.d * mDem * socDem(so, c.id, w) * tmpF(s, 'dem') * (1 - (s.holClose || 0) * 0.12) * (s.days7 ? 1.05 : 1);
    const o = n * c.freq * dem; ordT[c.id] = o; orders += o; lineN += o * c.lines;
    const v = n * c.spend * sc.spendF * dem * basket * pm * M.price * inflP; valT[c.id] = v; value += v;
    if (c.strict) nHotel += n;
    c.mix.forEach((m, i) => {
      const ch = CHAN[i], aiOK = ch.id === 'phone' && ordL < 3 ? 0 : ch.ai;
      const k = 1 - (1 - ordK) * aiOK * (1 - (1 - s.consent) * 0.5);   /* 未同意 AI 處理嘅客，一半要人手 */
      minAI += o * m * ch.min * k; min0 += o * m * ch.min;
    });
  });
  const custN = custTotal(s), cogsW = s.cogsAvg, nVeh = vehCount(s), nTruck = s.veh.filter(v => VEH[v] && VEH[v].rf).length;
  /* v0.9：外判送貨（outF 份單由冷鏈公司送）、日租凍車連司機（hireV）、出車上限（useV） */
  const dd = s.days7 ? 7 : 6, outF = model === 'cashcarry' ? 0 : clamp(s.outF || 0, 0, 1), hireV = model === 'cashcarry' ? 0 : (s.hireV || 0), nUse = Math.min(nVeh, s.useV || nVeh), ordOwn = orders * (1 - outF);

  /* 2 每個崗位要幾多工時（AI 之後同冇 AI） */
  const helpers = s.staff.filter(p => p.role === 'helper').length;
  const helpShare = nTruck ? Math.min(1, helpers / nTruck) : 0, dvs = s.staff.filter(p => p.role === 'driver'),
    expK = dvs.length ? 1 + 0.2 * dvs.filter(p => p.ramp > 0).length / dvs.length - 0.1 * dvs.filter(p => (p.yrs || 0) >= 5 && !(p.ramp > 0)).length / dvs.length : 1,   /* v0.11 司機年資：新人落貨慢兩成，五年以上快一成（估） */
    unload = 8 * (1 - 0.3 * helpShare) * expK;
  const drvK = lv(s, 'drv', DEPT.drv.keep);
  /* v0.10：有冷有乾嘅單分兩架車送多一個站（splitF）；引擎原本已經當約 25% 單分兩程（SPLIT0），多過先加工時，准混裝就少咗 */
  const splitF = s.splitF === undefined ? SPLIT0 : s.splitF, violF = s.violF || 0, splitH = ordOwn * (splitF - SPLIT0) * (3 + unload * 0.6) / 60;
  const ordMul = model === 'platform' ? 0.35 : model === 'cashcarry' ? 0.8 : 1;
  const need0 = {
    ord: (min0 + orders * 0.5) / 60 * ordMul,
    cs: custN * 0.22 + s.lastCompl * 0.42,
    buy: 3 + cogsW / 10000 * 0.6,
    wh: (orders * (2.5 + (lineN / Math.max(1, orders)) * 0.9) / 60) * (model === 'process' ? 1.25 : 1) + 2 + cogsW / 10000 * 0.35 + nHotel * 0.3 + (sc.coldRoom ? 3 : 0),
    drv: model === 'cashcarry' ? 0 : ordOwn * (8 + unload) / 60 + nUse * dd * 0.75 + splitH,
    ar: (orders * 0.04 + custN * 0.30 / WPM + s.overdueN * 0.25) * (model === 'cashcarry' ? 0.3 : 1)
  };
  const recK = lv(s, 'wh', DEPT.wh.rec);
  const need = {
    ord: (minAI + orders * 0.5 * ordK) / 60 * ordMul * learnTax(s, 'ord') + (s.aiMaint === 'staff' ? aiOnN(s) * AIM_STAFF_H : 0),
    cs: need0.cs * keepOf(s, 'cs') + (s.segH || 0),   /* v0.18.0：分級跟進要營業時間 */
    buy: need0.buy * keepOf(s, 'buy') * erpK(s, 'buy') + (s.bhH || 0),   /* v0.21.0：約供應商提貨要採購時間 */
    wh: (orders * (2.5 + (lineN / Math.max(1, orders)) * 0.9) / 60) * (model === 'process' ? 1.25 : 1) * keepOf(s, 'wh') * fxOf(s, 'whK', 1) + (2 + cogsW / 10000 * 0.35 + nHotel * 0.3 + (sc.coldRoom ? 3 : 0)) * recK,
    drv: model === 'cashcarry' ? 0 : ordOwn * (8 * drvK + unload) / 60 + nUse * dd * 0.75 + splitH,
    ar: need0.ar * keepOf(s, 'ar') * erpK(s, 'ar')
  };
  /* v0.6 附加崗位嘅額外工時：開發新客 → 營業；定價 → 採購；對單索償 → 會計；凍房用電 → 倉務 */
  const needX = { cs: xH(s, 'lead'), buy: xH(s, 'price'), ar: xH(s, 'returns'), wh: xH(s, 'energy') };
  if (s.aiSrc === 'local' && aiOnN(s)) needX.ord = (needX.ord || 0) + AI_SRC.local.maint;   /* v0.31.0：自建模型要人睇住（更新、重開、備份），每星期約 2 個鐘（估） */
  for (const k in needX) need[k] += needX[k];

  /* 3 人手：每個崗位先由自己職位做；寫字樓四個崗位可以互相頂（慢一成半）；再唔夠老闆頂；司機要有車先揸得 */
  const cap = { ord: 0, cs: 0, buy: 0, wh: 0, drv: 0, ar: 0 };
  const mk = s.moraleK || 1;
  s.staff.forEach(p => { const d = ROLES[p.role].dept; if (p.role === 'helper') cap.wh += effH(p) * 0.25 * mk; else cap[d] += effH(p) * mk; });
  const vehH = (nUse + hireV) * dd * 8.5; cap.drv = Math.min(cap.drv + hireV * dd * 8.5, vehH);
  const def = {}, done = {}; let slack = 0, defOff = 0;
  DEPTS.forEach(d => { done[d.id] = Math.min(need[d.id], cap[d.id]); def[d.id] = need[d.id] - done[d.id]; });
  ['ord', 'cs', 'buy', 'ar'].forEach(k => { slack += Math.max(0, cap[k] - need[k]); defOff += def[k]; });
  const cover = Math.min(defOff, slack * 0.85);
  const cov = {};
  if (defOff > 0) ['ord', 'cs', 'buy', 'ar'].forEach(k => { const g = cover * def[k] / defOff; done[k] += g; def[k] -= g; cov[k] = g; });
  /* 老闆：管理、見大客、傾銀行（mgmt）唔可以交畀人，剩低先頂其他崗位 */
  const mgmtH = sc.owner.mgmt * lvx(s, 'mgmt', DEPT.mgmt.keep), ownX = xH(s, 'tender') + xH(s, 'train');
  const ltE = s.loadT || LOAD0, earlyE = ltE < EARLY_T && model !== 'cashcarry', rideE = s.ride || 'self', nEarly = s.staff.filter(p => p.role === 'driver' || p.role === 'helper').length, rideH = earlyE && rideE === 'boss' ? BOSS_RIDE_H * (s.days7 ? 7 : 6) : 0;   /* v0.13 老闆揸車接凌晨班 */
  let oh = Math.max(0, sc.owner.h - mgmtH - ownX - (s.ownXH || 0) - rideH);   /* ownXH：限期任務（例如準備標書）用咗老闆幾多鐘（v0.7） */ const ownerBy = {};
  sc.owner.pri.forEach(k => {
    if (k === 'drv' && !sc.owner.drive) return;
    const room = k === 'drv' ? Math.max(0, vehH - done.drv) : 1e9;
    const g = Math.min(def[k], oh, room); if (g <= 0) return;
    done[k] += g; def[k] -= g; oh -= g; ownerBy[k] = g;
  });
  /* 超時（遊戲「准超時」）：倉務同司機最多每人多做一成二，補水按時薪 1.2 倍（估；香港冇法定超時補水，亦冇法例限制貨車司機工時） */
  const otH = { wh: 0, drv: 0 }; let otPay = 0;
  if (s.ot) ['wh', 'drv'].forEach(k => { const room = k === 'drv' ? Math.max(0, vehH - done.drv) : 1e9, g = Math.min(def[k], cap[k] * 0.12, room); if (g <= 0) return;
    done[k] += g; def[k] -= g; otH[k] = g; const ppl = s.staff.filter(p => ROLES[p.role].dept === k && p.role !== 'helper'), hr = ppl.length ? ppl.reduce((a, p) => a + p.pay, 0) / ppl.length / (WPM * 48) : 0; otPay += g * hr * 1.2; });
  s.fatigue = (otH.wh + otH.drv) / Math.max(1, cap.wh + cap.drv);
  const ownerH = sc.owner.h - oh;   /* 包埋管理時間 */
  const f = {}; DEPTS.forEach(d => f[d.id] = need[d.id] > 0.01 ? clamp(done[d.id] / need[d.id], 0, 1) : 1);
  const utilDrv = need.drv > 0 ? need.drv / Math.max(1, Math.min(vehH, cap.drv + (sc.owner.drive ? sc.owner.h : 0))) : 0;

  /* 4 結果：漏單、錯單、缺貨、送唔到、遲到 */
  const missRate = clamp(lv(s, 'ord', DEPT.ord.miss) + (1 - f.ord) * 0.25, 0, 0.6);
  const captured = orders * (1 - missRate);
  const errE = dqLv(s, 'ord', s.review ? DEPT.ord.err : DEPT.ord.errN) * (lvlOf(s, 'ord') >= 2 ? (AI_SRC[s.aiSrc] || AI_SRC.pro).err : 1) * (1 + (1 - f.ord) * 2) * tmpF(s, 'err') * (s.staff.some(p => p.aiRev) && lvlOf(s, 'ord') >= 1 ? 0.75 : 1);   /* v0.25.0：有受訓 AI 覆核員，AI 出錯少四分一（估） */
  const newPk = s.staff.filter(p => p.role === 'picker' && p.ramp > 0).length, misp = dqLv(s, 'wh', DEPT.wh.mispick) * (1 + (1 - f.wh) * 2) * (1 + ((s.fatigue || 0) + (s.fatX || 0)) * 3) * (newPk ? lvx(s, 'train', DEPT.train.misp) : 1);
  const fill = clamp((dqLv(s, 'buy', DEPT.buy.fill) - (1 - f.buy) * 0.06 + fxOf(s, 'fill', 0)) * (s.fillK || 1), 0.5, 0.99);   /* fillK：遊戲存貨計劃（v0.7） */
  /* v0.22.0：遊戲地圖上星期實際冇送到（客唔要咗）嘅比例，同引擎估算撈埋（OBS_W），用完清走 */
  const fD = s.obsUnd !== undefined && s.obsUnd !== null ? clamp(f.drv * (1 - OBS_W) + (1 - s.obsUnd) * OBS_W, 0, 1) : f.drv;
  const delivered = captured * (model === 'cashcarry' ? 1 : fD);
  let lateRate = model === 'cashcarry' ? 0 : clamp(lv(s, 'drv', DEPT.drv.late) + (1 - f.wh) * 0.5 + Math.max(0, Math.min(1, utilDrv) - 0.92) * 1.5 + tmpF(s, 'late'), 0, 0.6);
  /* 遊戲：上週玩家手動排程比自動排程多（正）或者少（負）咗幾多個遲到站，直接加減 */
  if (s.playAdj && model !== 'cashcarry') { lateRate = clamp(lateRate + s.playAdj, 0, 0.6); s.playAdj = 0; }
  /* v0.9：外判嗰份單用外判遲到率；上落貨位唔夠，後面幾轉車遲出 */
  const nDrvP = s.staff.filter(p => p.role === 'driver').length + (sc.owner.drive ? 1 : 0), bayP = model === 'cashcarry' ? 0 : bayPen(s, ordOwn, orders * outF, Math.min(nUse, nDrvP) + hireV);
  if (model !== 'cashcarry') lateRate = clamp(lateRate * (1 - outF) + (s.outLate === undefined ? 0.15 : s.outLate) * outF + bayP, 0, 0.6);
  /* v0.13 提早裝車：早幾個鐘出車，趕得切酒店酒樓嘅早更；但夜更要執得切貨（倉務做唔晒就冇用）；員工自己搞交通會有人遲到（估） */
  const earlyHr = clamp((LOAD0 - ltE) / 60, 0, 1.5), pickOK = clamp(1 - (need.wh / Math.max(1, cap.wh) - 0.75) * 2.5, 0, 1);
  if (model !== 'cashcarry' && tst.shift > 0) lateRate = clamp(lateRate * (1 - Math.min(0.9, tst.shift * 1.2)), 0, 0.6);   /* 有啲單轉咗去慢送，繁忙時段嘅車做得切（估） */
  if (model !== 'cashcarry' && earlyHr > 0) lateRate = clamp(lateRate - earlyHr * 0.03 * pickOK * (earlyE && rideE === 'self' ? 0.6 : 1), 0, 0.6);
  /* v0.22.0：畫面同錢對得上：遊戲有上星期地圖實際遲到率就撈埋；冇（例如對照店）就用第二轉嘅估計效果 */
  if (model !== 'cashcarry') { s.lateEng = lateRate; if (s.obsLate !== undefined && s.obsLate !== null) lateRate = clamp(lateRate * (1 - OBS_W) + s.obsLate * OBS_W, 0, 0.6); else if (s.trip2Gain) lateRate = clamp(lateRate * (1 - s.trip2Gain), 0, 0.6); }
  s.obsLate = null; s.obsUnd = null;
  const onTime = delivered * (1 - lateRate), complete = onTime * fill;
  let rev = 0; const revT = {};
  CTYPE.forEach(c => { const v = valT[c.id] * (1 - missRate) * (model === 'cashcarry' ? 1 : fD) * fill; revT[c.id] = v; rev += v; });
  const errs = delivered * (errE + misp + violF * 0.012), errCost = errs * ERR_COST;
  const undelivered = captured - delivered;
  const compl = errs + delivered * lateRate * 0.15 + captured * (1 - fill) * 0.1 + undelivered * 0.5 + captured * (s.supDef || 0) * 0.2;
  s.lastCompl = compl;

  /* 5 毛利、損耗、凍房壞機 */
  const gmUp = dqLv(s, 'buy', DEPT.buy.gmUp);
  const gmPx = lvx(s, 'price', DEPT.price.gm) * f.buy, retK = lvx(s, 'returns', DEPT.returns.cogs);
  const cogs = rev / (pm * M.price * inflP) * inflC * (1 - GM0 - sc.gm - gmUp - mGM - fxOf(s, 'gm', 0) - gmPx) * M.cogs * tmpF(s, 'cogs') * (1 - (1 - retK) * f.ar) * (s.supCogs || 1) * (1 - (s.bhCogs || 0));   /* v0.21.0：回程自己去供應商提貨，攞自提價 */
  const tierCut = rev * (tst.disc + (s.custDisc || 0)); rev -= tierCut;   /* v0.26.0：加埋逐間客合約價折扣（`custDisc`，按營業額加權） */   /* 慢送嘅折扣喺計完入貨成本之後先扣，唔會令入貨平咗 */
  const spoil = cogs * PERISH * 0.06 * dqLv(s, 'buy', DEPT.buy.spoil) * (1 + (1 - f.buy)) * M.spoil * (s.invSpK || 1) + cogs * (s.supDef || 0) * 0.3;
  let coldLoss = 0;
  if (nz.r() < (sc.coldRoom ? 0.02 : 0.012)) {
    coldLoss = s.inv * 0.4 * (sc.coldRoom ? 0.35 : 0.2) * lv(s, 'wh', DEPT.wh.cold) * fxOf(s, 'coldK', 1);
    s.log.push({ w: w, t: (sc.coldRoom ? '凍房壓縮機半夜壞咗' : '一個凍櫃壞咗') + '，報廢 ' + fmt$(coldLoss) + ' 貨' + (lvlOf(s, 'wh') >= 3 ? '（溫度警報救返大部分）' : '') });
  }

  /* 6 執笠走數：每類客按執笠率走，佢欠嘅數收唔返（收返一成半）；信貸風險分可以提早收緊 */
  let bad = 0, closed = 0; const badX = lv(s, 'ar', DEPT.ar.bad);
  CTYPE.forEach(c => {
    const n = s.cust[c.id]; if (n <= 0.01) return;
    const k = c.haz / 52 * sc.hazF * M.haz * so.haz * (0.6 + 0.8 * nz.r());
    const frac = Math.min(0.5, k) * 0.85 * badX;
    const arT = s.ar[c.id].reduce((a, v) => a + v, 0);
    bad += arT * frac; s.ar[c.id] = s.ar[c.id].map(v => v * (1 - frac));
    s.cust[c.id] = n * (1 - k); closed += n * k;
  });

  /* 7 應收帳：當週賣嘅貨入應收；到期之後每週收返一部分 */
  const colB = lv(s, 'ar', DEPT.ar.col) * M.col * so.col * (0.6 + 0.4 * f.ar) * tmpF(s, 'col');
  let coll = 0, cod = 0, overdue = 0, overdueN = 0;
  CTYPE.forEach(c => {
    const term = termOf(s, c.id), d = dueWeeks(term), arr = s.ar[c.id], v = revT[c.id];
    if (d === 0) { cod += v; } else arr[0] += v;
    const ce = clamp(colB * c.col, 0.05, 0.95);
    let od = 0;
    for (let a = d; a < AR_N && d > 0; a++) { const x = arr[a] * ce; coll += x; arr[a] -= x; od += arr[a]; }
    for (let a = AR_N - 1; a > 0; a--) { if (a === AR_N - 1) arr[a] += arr[a - 1]; else arr[a] = arr[a - 1]; }
    arr[0] = 0;
    const tot = arr.reduce((x, y) => x + y, 0); overdue += od;
    if (tot > 0) overdueN += s.cust[c.id] * clamp(od / tot, 0, 1);
  });
  const oldCol = s.oldAR * (0.006 + (lvlOf(s, 'ar') >= 2 ? 0.008 : 0)); s.oldAR -= oldCol; coll += oldCol;
  s.overdueN = overdueN;
  const collections = coll + cod;

  /* 8 入貨同應付帳 */
  s.cogsAvg = s.cogsAvg * 0.7 + cogs * 0.3;
  s.inv -= coldLoss;
  const invT = (s.invW || sc.invWk * lv(s, 'buy', DEPT.buy.inv)) * s.cogsAvg, dInv = (invT - s.inv) * 0.5;
  const purch = Math.max(0, cogs + spoil + dInv);
  s.inv += purch - cogs - spoil;
  const supW = sc.supW, cod0 = s.supCOD === undefined ? sc.supCOD : s.supCOD, apPay = purch * cod0 + s.ap[supW - 1];
  for (let a = supW - 1; a > 0; a--) s.ap[a] = s.ap[a - 1];
  s.ap[0] = purch * (1 - cod0); s.lastPurch = purch;

  /* 9 每週開支 */
  const st = staffCost(s), stops = model === 'cashcarry' ? 0 : delivered;
  const lpk = nVeh ? s.veh.reduce((a, v) => a + VEH[v].lpk, 0) / nVeh : 0;
  const km = stops * (1 - outF) * sc.kmStop * (0.6 + 0.4 * drvK) + nUse * 6 * 25;
  const vc = vehCostW(s, km, nUse);
  const cost = {
    wage: st.wage / WPM, mpf: st.mpf / WPM, owner: OWNER_PAY / WPM,
    rent: sc.rent * M.rent / WPM, util: sc.util / WPM * (1 - (1 - lvx(s, 'energy', DEPT.energy.util)) * (sc.coldRoom ? 1 : 0.5)), ins: (insBase(s).tot + (s.insAdd || 0)) / WPM, mk: sc.mk / WPM, ot: otPay + (s.xOT || 0),
    veh: vc.fix, vsvc: vc.svc, vrep: vc.rep, fuel: km * lpk * DIESEL * M.fuel * (1 + (nVeh ? s.veh.reduce((a, v) => a + (VEH[v] && VEH[v].rf ? VEH[v].rf.fuel : 0), 0) / nVeh : 0)),
    tick: stops * (1 - outF) * lv(s, 'drv', DEPT.drv.tick) * TICKET * (s.tickK || 1), toll: stops * (1 - outF) * (s.tollPer || 0), vx: s.xVeh || 0, erp: s.erp ? s.staff.filter(p => ROLES[p.role] && ROLES[p.role].pool === 'office').length * ERP_USER / WPM + ERP_USER / WPM : 0, aim: s.aiMaint === 'pro' || s.aiMaint === 'adv' ? aimFee(s) / WPM : 0,   /* v0.22.0：隧道費（按遊戲路線每站平均）、第二轉同回程提貨油錢 */
    ride: earlyE && rideE === 'taxi' ? nEarly * dd * TAXI_NIGHT : 0,   /* 凌晨返工報銷的士（放工有車坐） */
    out: (outF > 0 ? Math.max(OUT_MIN / WPM, orders * outF * OUT_DROP) : 0) + hireV * dd * HIRE_DAY, park: Math.max(0, nVeh - spaceOf(s).park) * PARK_M / WPM + (s.baysAdd || 0) * BAY_M / WPM, ai: aiFee(s, orders) / WPM,
    comm: model === 'platform' ? rev * 0.04 : 0, rec: s.recover ? compl * REC_COST : 0, hol: (s.holOpen || 0) * st.wage / 26, cold: s.extCold || 0, staffx: s.staffX || 0, misc: rev * 0.005, int: s.cash < 0 ? -s.cash * OD_RATE / 52 : 0
  };
  let opex = 0; for (const k in cost) opex += cost[k];
  const profit = rev - cogs - spoil - coldLoss - errCost - bad - opex;
  const cf = collections - apPay - opex - errCost;

  /* 10 客人體驗分、口碑、客戶流失同新客 */
  const w0 = 1.2 * (1 + (1 - f.ord) * 6);
  const wait = lv(s, 'ord', [w0, w0 * 0.8, 0.3 + 0.1 * w0, 0.08]);
  const errRate = delivered > 0 ? errs / delivered : 0;
  const exp = clamp(94 - lateRate * 100 - (1 - fill) * 120 - errRate * 180 * (s.recover ? 0.6 : 1) - missRate * 100 - Math.min(12, wait * 2) - (1 - f.cs) * 12 + lv(s, 'drv', DEPT.drv.eta), 0, 100);
  s.exp = exp; s.rep = clamp(s.rep + (exp - s.rep) * 0.05, 5, 98);
  const churnR = 0.0035 * clamp(1 + (68 - exp) / 45, 0.6, 2.2) * lv(s, 'cs', DEPT.cs.churn) * clamp(1 + (pm - 1) * 8, 0.5, 3) * (1 + (1 - f.cs) * 1.5) * tmpF(s, 'churn') * lvx(s, 'price', DEPT.price.churnK) * lossK * bondK * (s.segChurnK || 1);   /* v0.18.0 客戶分級策略；v0.17.0：加價嗰陣客特別敏感；關係深嘅客唔易走 */
  let lost = 0; CTYPE.forEach(c => { const x = s.cust[c.id] * churnR; s.cust[c.id] -= x; lost += x; });
  const csSpare = Math.max(0, cap.cs - need.cs);
  const nNew = sc.lead * Math.pow(s.rep / 60, 0.7) * (1 + 0.6 * clamp((csSpare + oh * 0.7) / Math.max(20, cap.cs + sc.owner.h), 0, 0.6)) * (model === 'cashcarry' ? 0.5 : model === 'platform' ? 1.4 : 1) * clamp(1 - (pm - 1) * 4, 0.3, 1.5);
  const leadM = 1 + (lvx(s, 'lead', DEPT.lead.leadK) - 1) * f.cs;
  const nNewX = s.noNew ? 0 : nNew * fxOf(s, 'lead', 1) * tmpF(s, 'lead') * leadM * (s.capLeadK || 1) + (s.segLead || 0);   /* v0.18.0：營業只承諾保障運力會少啲新客；滿意客介紹新客 */
  for (const t in sc.newMix) s.cust[t] += nNewX * sc.newMix[t];
  /* 機構合約：投中就多飯堂同酒店客（老闆冇時間就打折） */
  const tendN = s.noNew ? 0 : lvx(s, 'tender', DEPT.tender.win) * (oh > 1 ? 1 : 0.4) * (custN > 40 ? 1 : 0.4);
  s.cust.canteen += tendN * 0.6; s.cust.hotel += tendN * 0.4;

  /* v0.6 AI 帳單：按三組計（估）。節省時間係工時估值，唔係現金 */
  const gpC = custN > 0 ? (rev - cogs) / custN : 0, hrOf = r => { const pp = s.staff.filter(p => p.role === r); return pp.length ? pp.reduce((a, p) => a + p.pay, 0) / pp.length / (WPM * 44) : OWNER_PAY / (WPM * 55); };
  s.xc = s.xc || { kept: 0, lead: 0, tend: 0 }; const xc = s.xc, dec = 1 - churnR;
  xc.kept = xc.kept * dec + Math.max(0, (DEPT.cs.churn[0] - lv(s, 'cs', DEPT.cs.churn)) * 0.0035 * custN); xc.lead = xc.lead * dec + Math.max(0, nNewX - nNewX / leadM); xc.tend = xc.tend * dec + tendN;
  const errE0 = DEPT.ord.err[0] * (1 + (1 - f.ord) * 2) * tmpF(s, 'err'), spoil0 = cogs * PERISH * 0.06 * (1 + (1 - f.buy)) * M.spoil;
  const bill = {
    time: {
      ord: [Math.max(0, need0.ord - need.ord), hrOf('clerk')], wh: [Math.max(0, need0.wh - (need.wh - needX.wh)), hrOf('picker')],
      drv: [Math.max(0, need0.drv - need.drv), hrOf('driver')], ar: [Math.max(0, need0.ar - (need.ar - needX.ar)), hrOf('acct')], mgmt: [Math.max(0, sc.owner.mgmt - mgmtH), OWNER_PAY / (WPM * 55)]
    },
    earn: { cs: rev * (1 - 1 / basket) * (gpC * custN / Math.max(1, rev)) + xc.kept * gpC, lead: xc.lead * gpC, price: rev * gmPx, tender: xc.tend * gpC * 1.4 },
    cut: { buy: rev * gmUp + Math.max(0, spoil0 - spoil), energy: sc.util / WPM - 0, returns: cogs / Math.max(0.0001, 1 - (1 - retK) * f.ar) - cogs, train: newPk ? delivered * DEPT.wh.mispick[0] * (1 - lvx(s, 'train', DEPT.train.misp)) * ERR_COST : 0,
      drv: Math.max(0, stops * (TICKET * (DEPT.drv.tick[0] - lv(s, 'drv', DEPT.drv.tick)))) + stops * sc.kmStop * 0.4 * (1 - drvK) * lpk * DIESEL * M.fuel, ar: bad * (1 / Math.max(0.05, badX) - 1) },
    fee: cost.ai, build: (s.buildTot || 0) / 52, err: Math.max(0, delivered * (errE - errE0) * ERR_COST)
  };
  bill.cut.energy = sc.util / WPM - cost.util;
  if (s.tmp) s.tmp = s.tmp.filter(x => x.until >= w);
  s.dataQ = clamp(s.dataQ + 0.004 * (lvlOf(s, 'ord') + lvlOf(s, 'wh')), 0, 0.5 + 0.12 * Math.max(lvlOf(s, 'ord'), lvlOf(s, 'wh')));

  /* 11 人手自動調整（只限沙盒 adjust 同隔籬行 hire；遊戲入面由玩家決定） */
  if (s.staffing === 'adjust' || s.staffing === 'hire') {
    DEPTS.forEach(d => {
      const k = d.id, c = s.cnt; c[k + 'H'] = f[k] < 0.93 ? (c[k + 'H'] || 0) + 1 : 0;
      c[k + 'L'] = cap[k] > need[k] * 1.6 && cap[k] > 30 ? (c[k + 'L'] || 0) + 1 : 0;
      if (c[k + 'H'] >= 3 && s.cash > -s.od * 0.5) {
        if (k === 'drv' && s.staff.filter(p => p.role === 'driver').length >= nVeh) { s.veh.push(nTruck ? 'truck' : 'van'); if (s.vAge) s.vAge.push(VAGE_BUY); oneOff(s, -(nTruck ? 280000 : 120000), '買車：二手' + (nTruck ? '凍車' : '客貨 van')); }
        s.staff.push(P('新' + ROLES[d.role].name, d.role, ROLES[d.role].pay, 0, { ramp: 4 })); oneOff(s, -3000, '招聘：' + ROLES[d.role].name);
        c[k + 'H'] = 0;
      }
      if (s.staffing === 'adjust' && c[k + 'L'] >= 6) {
        const pool = s.staff.map((p, i) => [p, i]).filter(x => x[0].role === d.role);
        if (pool.length >= 2) {
          pool.sort((a, b) => a[0].yrs - b[0].yrs); const p = pool[0][0];
          s.staff.splice(pool[0][1], 1); oneOff(s, -p.pay, p.name + ' 離職：一個月代通知金');
          const sv = severance(p); if (sv) oneOff(s, -sv, p.name + ' 遣散費（年資 ' + p.yrs + ' 年）');
        }
        c[k + 'L'] = 0;
      }
    });
  }

  /* 12 年結：核數同利得稅 */
  s.ytd += profit;
  if (w % 52 === 0) { if (s.vAge) s.vAge = s.vAge.map(a => a + 1); oneOff(s, -AUDIT_FEE, '年度核數'); const tx = profitsTax(s.ytd, sc.corp); if (tx) oneOff(s, -tx, '利得稅'); s.ytd = 0; }

  const oo = s.oneoff, ooBy = s.ooBy || {}; s.oneoff = 0; s.ooBy = {};
  s.cash += cf + oo;
  if (s.cash < -(s.od + 30000)) { s.dead = w; s.log.push({ w: w, t: '現金斷流：透支額用晒，結業' }); }

  /* v0.17.0：關係深度跟體驗分慢慢行；出錯即刻補救（道歉、補送、細禮）有少少加分（服務補救）；送禮加一次；參考價每週行 15% 去而家嘅價 */
  s.bond = clamp(s.bond + (exp - 66) / 800 + (s.recover ? Math.min(0.01, compl / Math.max(1, custN) * 0.05) : 0) + (s.giftB || 0), 0.1, 0.92); s.giftB = 0; s.pmRef += (s.pm - s.pmRef) * 0.15;
  const arT = arTotal(s), apT = s.ap.reduce((a, v) => a + v, 0);
  s.hist.push({
    w: w, so: so, cash: s.cash, rev: rev, profit: profit, cf: cf, oneoff: oo, ooBy: ooBy, cost: cost, opex: opex, cogs: cogs, spoil: spoil, coldLoss: coldLoss, errCost: errCost, bad: bad,
    orders: orders, outF: outF, hireV: hireV, bayP: bayP, nUse: nUse, km: km, captured: captured, delivered: delivered, onTime: onTime, complete: complete, missRate: missRate, fill: fill, lateRate: lateRate, errs: errs, errRate: errRate, compl: compl,
    wait: wait, exp: exp, rep: s.rep, cust: custTotal(s), custBy: Object.assign({}, s.cust), lostC: lost, closedC: closed, newC: nNewX, tendN: tendN, otH: otH, fatigue: s.fatigue, bill: bill, mgmtH: mgmtH,
    need: need, need0: need0, cap: cap, f: f, cov: cov, ownerH: ownerH, ownerBy: ownerBy, utilDrv: utilDrv,
    office: need.ord + need.cs + need.buy + need.ar, office0: need0.ord + need0.cs + need0.buy + need0.ar,
    ar: arT, aging: arAging(s), ap: apT, inv: s.inv, coll: collections, apPay: apPay, purch: purch, overdue: overdue,
    dso: rev > 0 ? arT / rev * 7 : 0, bond: s.bond, lossK: lossK, pmRef: s.pmRef, staffN: s.staff.length, vehN: s.veh.length, dataQ: s.dataQ, revT: revT
  });
}

/* cfg: {sc, weeks, seed, ai:{id:lvl}, pre, review, pm, staffing, model, mod, noShadow} */
function simulate(cfg) {
  const weeks = cfg.weeks || 52;
  const s = newShop(cfg.sc, cfg);
  const sh = cfg.noShadow ? null : newShop(cfg.sc, { staffing: 'hire', mod: cfg.mod, model: 'deliver', soc: cfg.soc });
  if (sh) ALLD.forEach(d => { sh.ai[d.id].lvl = 0; sh.ai[d.id].prev = 0; });
  if (sh && cfg.sc === 'allai') sh.staff = JSON.parse(JSON.stringify(SCEN.mid.staff));
  if (cfg.pre) for (const id in cfg.pre) { s.ai[id].lvl = cfg.pre[id]; s.ai[id].prev = cfg.pre[id]; }
  if (cfg.ai) for (const id in cfg.ai) deployAI(s, id, cfg.ai[id]);
  const r1 = RNG(cfg.seed || 7), r2 = RNG((cfg.seed || 7) + 1000), r3 = RNG((cfg.seed || 7) + 2000);
  for (let i = 0; i < weeks; i++) {
    const d = 0.92 + 0.16 * r1();
    shopStep(s, { d: d, r: r2 });
    if (sh) shopStep(sh, { d: d, r: r3 });
  }
  return { s: s, sh: sh, sum: summarize(s), shSum: sh ? summarize(sh) : null };
}

function summarize(s) {
  const h = s.hist, n = h.length, alive = h.filter(r => !r.dead), na = alive.length || 1;
  const sum = k => h.reduce((a, r) => a + (r[k] || 0), 0), avg = k => alive.reduce((a, r) => a + (r[k] || 0), 0) / na;
  return {
    cash: s.cash, profit: sum('profit'), net: sum('profit') + sum('oneoff'), cf: sum('cf') + sum('oneoff'), rev: sum('rev'),
    exp: avg('exp'), orders: avg('orders'), office: avg('office'), office0: avg('office0'), ownerH: avg('ownerH'),
    errs: sum('errs'), bad: sum('bad'), spoil: sum('spoil'), ar: arTotal(s), dso: avg('dso'), late: avg('lateRate'), fill: avg('fill'),
    aiMonthly: alive.reduce((a, r) => a + r.cost.ai, 0) / na * WPM, dead: s.dead, staffN: s.staff.length, vehN: s.veh.length,
    cust: custTotal(s), rep: s.rep, minCash: Math.min.apply(null, h.map(r => r.cash)), weeks: n
  };
}

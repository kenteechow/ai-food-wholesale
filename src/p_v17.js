/* v0.17.2：交通唔再卡死、自己幢工廈封頂、時段運力改善建議 */

/* ---------- 交通防卡 ----------
   1. 打燈佔位（vehMark）只可以屬於一架仲喺「睇車」嘅自己車；車已經走咗或者重砌咗個倉，佔位即刻清走。
   2. 保險：街車停咗超過 60 秒（遊戲畫面秒，正常紅燈最長約 15 秒）而唔係喺停車線等燈，就當司機兜路走咗，喺地圖另一頭重新出現。
   3. 自己架車返倉停喺路上超過 60 秒，直接擺返車位。 */
const STUCK_MAX = 60;
const _trafficStep172 = trafficStep;
trafficStep = function (dts, dt, sp) {
  for (let i = W3.cars.length - 1; i >= 0; i--) { const u = W3.cars[i].userData; if (!u.mk) continue; const o = u.owner; if (!o || W3.vehs.indexOf(o) < 0 || o.st !== 'look' || o.mk !== W3.cars[i]) W3.cars.splice(i, 1); }
  _trafficStep172(dts, dt, sp);
  W3.cars.slice().forEach(c => { const u = c.userData; if (u.mk || u.hold) { u.stuckT = 0; return; }
    if (u.v > 0.05) { u.stuckT = 0; return; }
    const d = u.dir, front = c.position.x + d * (u.half || 2), sl = d > 0 ? SIG.stopE : SIG.stopW, s = (sl - front) * d;
    const atLight = s > -0.6 && s < 2 && sigState().car !== 'G';
    u.stuckT = atLight ? 0 : (u.stuckT || 0) + dts;
    if (u.stuckT < STUCK_MAX) return;
    u.stuckT = 0; W3.unstuckN = (W3.unstuckN || 0) + 1;
    if (u.ownV) { const v = (W3.vehs || []).find(o => o.m === c); if (v) vehReset(v, false); return; }
    const nx = d > 0 ? -95 : 95; if (W3.cars.some(o => o !== c && o.userData.dir === d && Math.abs(lapX(nx, o.position.x)) < 8)) return;
    c.position.x = nx; u.v = u.vmax || 8; u.stopX = undefined; u.bus = 0;
  });
};

/* ---------- 自己幢工廈封頂 ----------
   用戶：「幫我把這個建築封頂」。樓上收起或者半透明時，以前成幢樓嘅地下（自己單位以外）冇頂，見到一大片灰色空地。
   而家砌一個平台（podium）：自己單位同一人公司嘅上落貨區留空（望得入），其餘地下封實，頂有女兒牆、冷氣機、水箱。 */
function podiumBuild(g) {
  const D = DIM[G.sc], W = D.w, Dd = D.d, LB = G.sc === 'solo' ? 7.2 : 0, X1 = SLOT - W / 2, H = 3.85;
  const pg = new THREE.Group(); g.add(pg); W3.podium = pg;
  const rm = new THREE.MeshLambertMaterial({ map: concreteTex(8, 8), color: 0xc9c5bc }), wm = new THREE.MeshLambertMaterial({ color: 0xa9a6a0 });
  /* [x0, x1, 前面留空到幾深] */
  const seg = [[-W / 2, W / 2, Dd + 0.11]]; if (LB) seg.push([W / 2, W / 2 + 0.2 + LB, 7.15]);
  const xs = seg.length ? seg[seg.length - 1][1] : W / 2; if (X1 - xs > 0.3) seg.push([xs, X1, 0]);
  seg.forEach(s => { const w = s[1] - s[0], cx = (s[0] + s[1]) / 2;
    if (s[2] > 0) { const dz = BLD_D - s[2]; if (dz > 0.2) { box(pg, w, H, dz, wm, cx, 0, -s[2] - dz / 2); box(pg, w, 0.06, dz, rm, cx, H, -s[2] - dz / 2); } }
    else { /* 鄰舖：舖頭後面封實，舖頂再鋪一塊 */ const z0 = 3.05, dz = BLD_D - z0; box(pg, w - 0.02, H, dz, wm, cx, 0, -z0 - dz / 2); box(pg, w, 0.25, z0 - 0.45, wm, cx, 3.6, -0.45 - (z0 - 0.45) / 2); box(pg, w, 0.06, BLD_D - 0.45, rm, cx, H, -0.45 - (BLD_D - 0.45) / 2); }
  });
  /* 女兒牆：後面、左右兩邊（前面留空，唔擋招牌） */
  const x0 = -W / 2, pw = '#b7b3aa', ph = 0.45, zb = -BLD_D + 0.1;
  box(pg, X1 - x0, ph, 0.2, pw, (x0 + X1) / 2, H, zb);
  const zf = Math.max(Dd + 0.11, 0.45); box(pg, 0.2, ph, BLD_D - zf, pw, x0 + 0.1, H, -zf - (BLD_D - zf) / 2); box(pg, 0.2, ph, BLD_D - 0.45, pw, X1 - 0.1, H, -0.45 - (BLD_D - 0.45) / 2);
  /* 平台上嘅冷氣機同水箱（隨機但固定） */
  const r = RNG(7 + W), back = BLD_D - Math.max(Dd, LB ? 7 : 0) - 0.4;
  if (back > 3) for (let i = 0; i < Math.min(6, Math.floor((X1 - x0) / 6)); i++) { const ax = x0 + 2 + r() * (X1 - x0 - 4), az = -BLD_D + 1.2 + r() * Math.min(back - 2, 4);
    box(pg, 1.1, 0.8, 0.7, '#d9d8d2', ax, H + 0.06, az); box(pg, 0.7, 0.05, 0.5, '#6f7277', ax, H + 0.86, az); }
  if (back > 5) { box(pg, 2.2, 1.6, 2.2, '#cfcbc0', x0 + 2.4, H + 0.06, -BLD_D + 2); box(pg, 2.4, 0.12, 2.4, '#9e9a90', x0 + 2.4, H + 1.66, -BLD_D + 2); }
  return pg;
}
const _buildShop172 = buildShop;
buildShop = function () { _buildShop172.apply(this, arguments); if (W3.shop) podiumBuild(W3.shop); };

/* ---------- 時段運力：改善建議 ----------
   用戶：「在運力 tab 幫我給出改善建議」。按聽朝張排程逐站搵遲到原因，再對應遊戲入面撳得到嘅做法：
   等裝車 → 提早裝車；朝早太擠 → 跟車、提早出車；車唔夠 → 每日自動調車、租車、外判；某架車太多站 → 重新排、AI 送貨路線；
   下晝閒車 → 分段收費。每張卡寫數字同點計，數字係估算。 */
function slotAdvice() {
  const P = G.plan, s = G.s; if (!P || !P.trucks) return [];
  const T = P.trucks.filter(k => k.stops.length), have = T.length, N = truckNeed(P.day), dep0 = N.dep0, out = [];
  const stopsOf = k => k.stops.map(oById).filter(Boolean), all = [].concat(...T.map(stopsOf)), avg = have ? all.length / have : 0;
  const cause = { load: [], early: [], heavy: [], route: [] };
  T.forEach(k => stopsOf(k).forEach(o => { if (!o.lateW) return;
    if (k.dep > dep0 + 20) cause.load.push([o, k]); else if (winOf(o) <= 450) cause.early.push([o, k]); else if (k.stops.length > avg * 1.25) cause.heavy.push([o, k]); else cause.route.push([o, k]); }));
  const late = all.filter(o => o.lateW).length, helpers = s.staff.filter(p => p.role === 'helper').length;
  const go = (v, t) => '<button class="mini" data-act="finderGo" data-v="' + v + '">' + t + '</button>', btn = (a, k, v, t) => '<button class="mini" data-act="' + a + '"' + (k ? ' data-k="' + k + '"' : '') + ' data-v="' + v + '">' + t + '</button>';
  const card = (lv, t, p, b, n) => out.push({ lv, n: n || 0, h: '<div class="sgc ' + lv + '"><b>' + t + '</b><p>' + p + '</p>' + (b ? '<div class="sgb">' + b + '</div>' : '') + '</div>' });
  /* 1. 車唔夠 */
  if (N.need > have) card('bad', '車唔夠：要 ' + N.need + ' 架，得 ' + have + ' 架出車', '按收貨時限計，最緊嗰批要 ' + N.need + ' 架車先送得切（估），差 ' + (N.need - have) + ' 架。日租凍車連司機每架每日 ' + fmt$(HIRE_DAY) + '（估）。',
    (s.dayAuto ? '' : btn('set', 'dayAuto', 1, '開每日自動調車')) + go('space|fleet', '去車隊租車／買車') + go('space|out', '外判部分單'), 100 + (N.need - have) * 10);
  /* 2. 等裝車 */
  if (cause.load.length) { const ks = [...new Set(cause.load.map(x => x[1]))], dl = Math.round(ks.reduce((a, k) => a + k.dep, 0) / ks.length);
    card('bad', '等裝車：' + cause.load.length + ' 站遲係因為架車出得晏', ks.length + ' 架車平均 ' + hm(dl) + ' 先出（最早可以 ' + hm(dep0) + '），即係遲咗 ' + (dl - dep0) + ' 分鐘先起步。原因多數係夜更執貨未完或者上落貨位唔夠。',
      go('space|load', '睇上落貨位同提早裝車') + (curLv('wh') < 2 ? btn('aiDo', 'wh', 2, 'AI 倉務升 L2（' + fmtK(buildCost('wh', curLv('wh'), 2)) + '）') : ''), 90 + cause.load.length); }
  /* 3. 朝早太擠 */
  if (cause.early.length) { const e = all.filter(o => winOf(o) <= 450).length, need = Math.max(0, Math.min(have, T.length) - helpers);
    card('warn', '朝早太擠：07:30 前要送 ' + e + ' 站，' + cause.early.length + ' 站會遲', '最早 ' + hm(dep0) + ' 出車，到 07:30 得 ' + Math.max(0, 450 - dep0) + ' 分鐘。可以：' + (need ? '請跟車（有跟車嘅車每站落貨快大約三成，而家 ' + have + ' 架車得 ' + helpers + ' 個跟車）；' : '') + '提早裝車，令頭班車早啲出；同呢幾間客傾遲半個鐘收貨。',
      (need ? go('staff|hire', '請跟車') : '') + go('space|load', '提早裝車') + go('cust|list', '睇客戶收貨時間'), 70 + cause.early.length); }
  /* 4. 某啲車太多站 */
  if (cause.heavy.length) { const mx = Math.max(...T.map(k => k.stops.length));
    card('warn', '有車站數太多：' + cause.heavy.length + ' 站遲喺最忙嗰幾架車', '平均每架 ' + avg.toFixed(0) + ' 站，最多嗰架 ' + mx + ' 站。重新排一次會試下分返俾閒啲嘅車' + (curLv('drv') < 2 ? '；AI 送貨路線 L2 用真實路程同收貨時間排，通常遲到少啲' : '') + '。',
      btn('replan', '', 1, '重新排車') + (curLv('drv') < 2 ? btn('aiDo', 'drv', 2, 'AI 送貨路線升 L2（' + fmtK(buildCost('drv', curLv('drv'), 2)) + '）') : ''), 60 + cause.heavy.length); }
  /* 5. 路線遠／收貨時間撞 */
  if (cause.route.length) card('warn', '路程同時間撞：' + cause.route.length + ' 站遲', '呢啲站嘅車唔算多站、出車都準時，遲係因為地區分散或者同一架車有幾個收貨時間好近嘅客。' + (curLv('drv') < 3 ? '升 AI 送貨路線可以按實時路況再排；' : '') + '遠區可以考慮外判。',
    (curLv('drv') < 3 ? btn('aiDo', 'drv', Math.max(2, curLv('drv') + 1), 'AI 送貨路線升 L' + Math.max(2, curLv('drv') + 1)) : '') + go('map|', '睇地圖') + go('space|out', '外判遠區'), 50 + cause.route.length);
  /* 6. 下晝閒車：分段收費 */
  const on = t => T.filter(k => k.dep <= t && k.ret > t).length, aft = [660, 720, 780, 840].map(on), aAvg = aft.reduce((a, b) => a + b, 0) / aft.length;
  if (have && aAvg < have * 0.5 && (late > 0 || N.need > have)) {   /* 有遲到或者車唔夠先值得用折扣換時間；冇壓力就唔使蝕價 */ const tier = s.tier || 'flat';
    if (tier === 'flat') { const t2 = tierStats(Object.assign({}, s, { tier: 'two' })), t3 = tierStats(Object.assign({}, s, { tier: 'three' }));
      card('tip', '下晝啲車閒住：11:00 至 14:00 平均得 ' + aAvg.toFixed(1) + ' 架喺路上（共 ' + have + ' 架）', '朝早擠、下晝空，即係同一批車只用咗半日。開分段收費令唔趕嘅客揀慢送：兩段大約 ' + Math.round(t2.shift * 100) + '% 單轉去下晝，營業額少約 ' + (t2.disc * 100).toFixed(1) + '%；三段轉 ' + Math.round(t3.shift * 100) + '%，少約 ' + (t3.disc * 100).toFixed(1) + '%（估）。',
        btn('set', 'tier', 'two', '開兩段收費') + btn('set', 'tier', 'three', '開三段收費'), 40); }
    else if (tier === 'two') card('tip', '下晝仲有閒車', '而家用緊兩段收費，下晝平均得 ' + aAvg.toFixed(1) + ' 架喺路上。三段收費（14:00 後 9 折）可以再推多啲單去下晝。', btn('set', 'tier', 'three', '改三段收費'), 30);
  }
  /* 7. 車多過要：慳錢 */
  if (!late && have > N.need + 1) card('tip', '車多過要：要 ' + N.need + ' 架，出咗 ' + have + ' 架', '聽朝冇站預計遲到，仲有 ' + (have - N.need) + ' 架車嘅餘量。' + (T.some(k => k.hire) ? '日租車可以少租啲；' : '') + '可以考慮少請司機或者賣舊車（留一架後備）。', (s.dayAuto ? '' : btn('set', 'dayAuto', 1, '開每日自動調車')) + go('space|fleet', '去車隊'), 20);
  if (!out.length) card('ok', late ? '遲到唔多' : '聽朝冇站預計遲到', late ? '得 ' + late + ' 站遲，冇明顯單一原因。' : '車數、出車時間同站數都夠。可以留意下晝閒車同成本。', '', 0);
  return out.sort((a, b) => b.n - a.n);
}
function slotAdvHTML() { const L = slotAdvice(); if (!L.length) return '';
  return '<h3>改善建議</h3><div class="sgs">' + L.slice(0, 5).map(x => x.h).join('') + '</div><p class="hint">逐站睇聽朝張排程：架車出得晏（等裝車）、07:30 前嘅站、架車站數多過平均 1.25 倍、其餘當路程同時間撞。數字係估算，撳完掣要等今晚重新排車先見到效果。</p>'; }
const _slotHTML172 = slotHTML; slotHTML = function () { const h = _slotHTML172(); const i = h.indexOf('<div class="slotc">'); return i < 0 ? h : h.slice(0, i) + slotAdvHTML() + h.slice(i); };

/* ---------- 左下工時唔好遮住左上任務 ----------
   左上（時鐘、目標、限期任務）長咗、畫面又矮嘅時候，左下工時面板會疊住任務掣（撳唔到「今日準備」）。
   每次重畫量左上底部，工時面板最高只去到佢下面，多出嘅捲動。 */
function fitHoursBox() { const tl = document.getElementById('hud-tl'), bl = document.getElementById('hud-bl'); if (!tl || !bl) return; const h = bl.querySelector('.hours'); if (!h) return;
  const tb = tl.getBoundingClientRect().bottom, bb = bl.getBoundingClientRect().bottom, room = Math.floor(bb - tb - 10), cap = Math.floor(window.innerHeight * 0.4);
  const mh = Math.max(90, Math.min(cap, room)) + 'px'; if (h.style.maxHeight !== mh) { h.style.maxHeight = mh; h.style.overflowY = 'auto'; } }
const _rgu172 = renderGameUI; renderGameUI = function () { const r = _rgu172.apply(this, arguments); try { fitHoursBox(); } catch (e) { } return r; };
window.addEventListener('resize', () => { try { fitHoursBox(); } catch (e) { } });

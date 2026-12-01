/* 每個開局跑一年：none（唔用 AI、唔調人手）同 smart（全部 L2、有人審核、跟工作量調人手）。
   用法：node tests/balance_test.js [-v] */
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = ['p_consts.js', 'p_depts.js', 'p_engine.js'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(src + '\nthis.API={SCEN,DEPTS,CTYPE,SMART,simulate,newShop,shopStep,deployAI,RNG,WPM,fmt$,arTotal};', ctx);
const { SCEN, DEPTS, SMART, simulate, WPM } = ctx.API;
const V = process.argv.includes('-v');
const L2 = {}; DEPTS.forEach(d => L2[d.id] = 2);
let fail = 0;
const k = v => (Math.round(v / 1000) + 'k').padStart(7);
function row(sc, name, cfg) {
  const out = [];
  for (let seed = 1; seed <= 5; seed++) out.push(simulate(Object.assign({ sc, seed, weeks: 52, noShadow: true }, cfg)).sum);
  const avg = q => out.reduce((a, o) => a + o[q], 0) / out.length;
  const dead = out.filter(o => o.dead).length;
  console.log(sc.padEnd(7), name.padEnd(6), 'cash', k(avg('cash')), 'min', k(avg('minCash')), 'profit/mo', k(avg('profit') / 12), 'rev/mo', k(avg('rev') / 12),
    'ord/wk', avg('orders').toFixed(0).padStart(5), 'exp', avg('exp').toFixed(0), 'late', (avg('late') * 100).toFixed(1) + '%', 'fill', (avg('fill') * 100).toFixed(1) + '%',
    'office', avg('office0').toFixed(0) + '>' + avg('office').toFixed(0), 'ownerH', avg('ownerH').toFixed(0), 'dso', avg('dso').toFixed(0), 'bad', k(avg('bad')),
    'cust', avg('cust').toFixed(0), 'staff', avg('staffN').toFixed(1), 'ai/mo', k(avg('aiMonthly')), 'dead', dead + '/5');
  return { dead, cash: avg('cash'), profit: avg('profit'), ownerH: avg('ownerH') };
}
const R = {};
for (const sc of Object.keys(SCEN)) {
  const a = row(sc, 'none', sc === 'allai' ? { staffing: 'keep', pre: SCEN.allai.preAI, review: false } : { staffing: 'keep' });
  const b = row(sc, 'smart', sc === 'allai' ? { staffing: 'keep', review: true, pre: SCEN.allai.preAI } : { staffing: SMART[sc].staffing, ai: SMART[sc].ai, review: true });
  R[sc] = { a, b };
  if (b.dead > 0) { console.log('  FAIL: smart 策略都會死'); fail++; }
  if (sc !== 'allai' && b.cash <= a.cash) { console.log('  FAIL: 用 AI 冇著數'); fail++; }
  if (sc === 'allai' && b.cash <= a.cash) { console.log('  FAIL: 示範店有人審核應該好過冇人審核'); fail++; }
}
if (R.solo.a.ownerH < 60) { console.log('FAIL: 一人公司唔用 AI 老闆應該做到超過 60 個鐘'); fail++; }
if (R.family.a.profit > 0) { console.log('FAIL: 人手過多嘅老店唔改應該蝕錢'); fail++; }
/* 固定種子可以重現 */
const x = simulate({ sc: 'family', seed: 3 }).sum.cash, y = simulate({ sc: 'family', seed: 3 }).sum.cash;
if (x !== y) { console.log('FAIL: 種子唔可以重現'); fail++; }
/* 漏斗每步唔可以多過上一步；現金對數；應收唔可以負數 */
for (const sc of Object.keys(SCEN)) {
  const r = simulate({ sc, seed: 2, ai: L2, staffing: 'adjust' }); let cash = SCEN[sc].cash;
  const s0 = ctx.API.newShop(sc, { ai: L2 }); cash += s0.oneoff;   /* newShop 入面嘅一次性收支（例如加工牌照）喺第 1 週先入帳 */
  cash = SCEN[sc].cash;
  r.s.hist.forEach(h => {
    if (!h.dead && !(h.orders >= h.captured - 1e-9 && h.captured >= h.delivered - 1e-9 && h.delivered >= h.onTime - 1e-9 && h.onTime >= h.complete - 1e-9)) { console.log('FAIL: 漏斗', sc, h.w); fail++; }
    if (h.ar < -1 || h.ap < -1 || h.inv < -1) { console.log('FAIL: 負數帳', sc, h.w, h.ar, h.ap, h.inv); fail++; }
    cash += (h.cf || 0) + (h.oneoff || 0);
  });
  if (Math.abs(cash - r.s.cash) > 1) { console.log('FAIL: 現金對數', sc, Math.round(cash), Math.round(r.s.cash)); fail++; }
}
/* 商業模式都行得 */
for (const m of ['cashcarry', 'platform', 'process']) { const r = simulate({ sc: 'family', seed: 1, model: m, noShadow: true }).sum; if (V) console.log('model', m, k(r.cash), 'profit/mo', k(r.profit / 12), 'dead', r.dead); }
console.log(fail ? 'FAILED ' + fail : 'balance ok');
process.exit(fail ? 1 : 0);

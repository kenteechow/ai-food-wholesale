/* p_v11：每單貨嘅類型（凍貨、冷貨、乾貨、常溫貨）、重量、箱數；車嘅載重同空間；司機年資；排程顯示貨、空間、收款
   用戶 12-03：「而且送貨排程要給每單貨一個空間單位和説明當前是常溫貨物（不可和凍貨混裝）//乾貨（不可和凍貨混裝）/凍貨（維持某個溫度）/冷貨（維持某個溫度），
   同時要求在那輛車的承受範圍内。排程那裏至少出現不同餐廳要的貨物類型和貨物重量，車輛當前空間，餐廳是用現金結賬還是之後以月算，車輛目前收到的款項等。
   而且你幫我查一下不同貨物的運輸標準，看有需要對車輛成本/空間/上貨時間/工資/員工資歷等做出調整」 */

/* 一張單有乜貨：按單價同客類型分落七類貨，換做四個溫度類別嘅公斤同箱數；淨冷（C）就冇乾貨同常溫貨，淨乾（D）就冇凍貨同冷貨 */
function ordCargo(o) { if (o.cg) return o.cg; const t = ordTmp(o), r = grng(o.id * 17 + 9), parts = []; let tot = 0;
  const noF = r() < 0.2, noC = r() < 0.12;   /* 有啲單淨要蔬果冰鮮、有啲淨要凍肉 */
  CAT.forEach(c => { const v0 = c.share * (0.6 + 0.8 * r()) * ((noF && c.id === 'frozen') || (noC && (c.id === 'chill' || c.id === 'veg')) ? 0 : 1); (CSPLIT[c.id] || [[TEMPC[c.id], 1]]).forEach(x => { const cold = x[0] === 'frz' || x[0] === 'chl'; let v = v0 * x[1]; if ((t === 'C' && !cold) || (t === 'D' && cold)) v = 0; parts.push([x[0], v, c.id, x[2] ? 1 : 0]); tot += v; }); });
  const kg = { frz: 0, chl: 0, dry: 0, amb: 0 }; let fragKg = 0; parts.forEach(p => { const w = (o.val || 900) * (p[1] / (tot || 1)) / KGP[p[2]]; kg[p[0]] += w; if (p[3]) fragKg += w; });
  const box = {}; for (const k in kg) { kg[k] = Math.round(kg[k] * 10) / 10; box[k] = kg[k] > 0.05 ? Math.max(1, Math.round(kg[k] / TBOX[k])) : 0; }
  const frag = fragKg > 0.5 ? Math.max(1, Math.round(fragKg / TBOX.dry)) : 0;
  o.cg = { kg, box, frag: Math.min(frag, box.dry), fragKg: Math.round(fragKg * 10) / 10 }; return o.cg; }
/* 一個站喺呢架車要載幾多：按 o.take（呢個站帶邊幾個溫度）；易碎貨（雞蛋、玻璃樽）唔可以疊重嘢，佔多半個位 */
function stopTake(o) { return o.take || ['frz', 'chl', 'dry', 'amb']; }
function stopLoad(o) { const z = { frz: 0, chl: 0, amb: 0, box: 0, kg: 0, frag: 0 }; if (!o) return z; const src = o.part ? G.orders.find(x => x.id === o.of) : o; if (!src) return z; const cg = ordCargo(src);
  stopTake(o).forEach(k => { const b = cg.box[k] || 0, w = cg.kg[k] || 0; if (k === 'frz') z.frz += b; else if (k === 'chl') z.chl += b; else z.amb += b; z.box += b; z.kg += w; });
  if (stopTake(o).includes('dry') && cg.frag) { z.frag = cg.frag; z.box += Math.ceil(cg.frag * 0.5); z.amb += Math.ceil(cg.frag * 0.5); } return z; }
function truckLoad(tk, extra) { const z = { frz: 0, chl: 0, amb: 0, box: 0, kg: 0, frag: 0 }; tk.stops.forEach(id => { const l = stopLoad(oById(id)); for (const k in z) z[k] += l[k]; }); if (extra) { const l = stopLoad(extra); for (const k in z) z[k] += l[k]; } return z; }
function capOf(tk) { return VCAP[tk.vk || 'truck'] || VCAP.truck; }
function loadOK(tk, z) { const c = capOf(tk); if (z.kg > c.kg + 1e-6 || z.box > c.box) return false; return ['frz', 'chl', 'amb'].every(k => z[k] <= (c[k] || 0)); }
function capFits(tk, o) { return !tk || !tk.vk ? true : (o && o.viol) ? true : loadOK(tk, truckLoad(tk, o)); }
/* 落貨時間跟箱數（平均一張單約 4 箱 ≈ 8 分鐘） */
function stopUnK(o) { if (!o) return 1; const b = stopLoad(o).box; return clamp((3 + b * UNLOAD_BOX * 2.5) / 8, 0.55, 2.4); }
/* 司機分車：年資深嘅先揸凍車；新人（未熟手）落貨慢兩成，五年以上快一成 */
function assignDrivers(trucks) { const ds = G.s.staff.filter(p => p.role === 'driver').sort((a, b) => (b.yrs || 0) - (a.yrs || 0)), rest = G.restToday || {}; let k = 0;
  const avail = ds.filter(p => !rest[p.name]); trucks.forEach(tk => { if (tk.hire) { tk.drv = '租車司機'; tk.drvK = 1; return; } const p = avail[k++];
    if (p) { tk.drv = p.name; tk.yrs = p.yrs || 0; tk.drvK = p.ramp > 0 ? 1.2 : (p.yrs || 0) >= 5 ? 0.9 : 1; } else if (SCEN[G.sc].owner.drive) { tk.drv = '你（老闆）'; tk.yrs = 10; tk.drvK = 1; } else { tk.drv = '–'; tk.drvK = 1; } }); }

function payTxt(c) { const t = c ? c.term : 30; return !t ? '現金（貨到收）' : t <= 7 ? '週結 ' + t + ' 日' : '月結 ' + t + ' 日'; }
/* 排程表：每架車頂加空間同收款，每個站加貨類、重量、付款 */
function loadBarHTML(tk, i) { const z = truckLoad(tk), c = capOf(tk), P = G.plan, bar = (u, m, cls) => '<span class="lb ' + cls + '"><i style="width:' + Math.min(100, Math.round(u / Math.max(1, m) * 100)) + '%"></i></span>';
  const live = P && P.day === G.day - 1, os = tk.stops.map(oById).filter(Boolean), cashC = os.filter(o => { const cu = custOf(o); return cu && !cu.term && !o.part; }), got = cashC.filter(o => /done|late/.test(o.st)).reduce((a, o) => a + (o.val || 0), 0), due = cashC.reduce((a, o) => a + (o.val || 0), 0);
  const over = !loadOK(tk, z);
  const seg = (k, lab, cls) => c[k] ? '<span><em class="tt ' + cls + '">' + lab + '</em>' + z[k] + '／' + c[k] + ' 箱' + bar(z[k], c[k], cls) + '</span>' : (z[k] ? '<span class="bad"><em class="tt ' + cls + '">' + lab + '</em>' + z[k] + ' 箱（唔應該喺呢架車）</span>' : '');
  return '<div class="tload' + (over ? ' over' : '') + '">' + seg('frz', '凍格', 'frz') + seg('chl', '冷格', 'chl') + seg('amb', '乾／常溫', 'dry') + (z.frag ? '<span><em class="tt frag">易碎</em>' + z.frag + ' 箱</span>' : '') +
    '<span>' + Math.round(z.kg).toLocaleString() + '／' + c.kg.toLocaleString() + ' 公斤' + bar(z.kg, c.kg, 'kg') + '</span>' + (over ? '<b class="bad">超載</b>' : '') + '<span class="cash">' + (tk.drv ? '司機 ' + esc(tk.drv) + (tk.yrs !== undefined && !tk.hire ? '（' + tk.yrs + ' 年）' : '') + ' · ' : '') + (cashC.length ? '現金客 ' + cashC.length + ' 間：' + (live ? '收咗 ' + fmt$(got) + '／' : '要收 ') + fmt$(due) : '冇現金客') + ' · 掛數貨值 ' + fmt$(os.filter(o => { const cu = custOf(o); return cu && cu.term && !o.part; }).reduce((a, o) => a + (o.val || 0), 0)) + '</span></div>'; }
function stopInfoHTML(o) { if (!o) return ''; const c = custOf(o), l = stopLoad(o), src = o.part ? (G.orders.find(x => x.id === o.of) || o) : o, cg = ordCargo(src), take = stopTake(o);
  return '<span class="sinfo">' + take.filter(k => cg.kg[k] > 0.05).map(k => '<em class="tt ' + k + '" title="' + TNAME[k] + '：' + TTEMP[k] + '">' + TNAME[k].slice(0, 1) + ' ' + Math.round(cg.kg[k]) + 'kg</em>').join('') + (take.includes('dry') && cg.frag ? '<em class="tt frag" title="雞蛋、玻璃樽：唔可以疊重嘢">易碎 ' + cg.frag + ' 箱</em>' : '') + (o.viol ? '<em class="tt bad">違規混裝</em>' : '') + '<i>' + l.box + ' 箱</i>' + (o.part ? '<i>（同主單一齊收數）</i>' : '<i class="' + (c && !c.term ? 'paycash' : '') + '">' + fmt$(o.val || 0) + ' ' + payTxt(c) + '</i>') + '</span>'; }
const _schedBody11 = PBODY.sched; PBODY.sched = sub => { let h = _schedBody11(sub); const P = G.plan; if (sub === 'pick' || !P) return h;
  h = h.replace(/<div class="truck([^"]*)" data-drop="(\d+)"([^>]*)><div class="th">([\s\S]*?)<\/div>/g, (m, cl, i, at, th) => { const tk = P.trucks[+i]; return tk ? '<div class="truck' + cl + '" data-drop="' + i + '"' + at + '><div class="th">' + th + '</div>' + loadBarHTML(tk, +i) : m; });
  h = h.replace(/(<li draggable="true" data-oid="(-?\d+)"[^>]*>)([\s\S]*?)(<\/li>)/g, (m, a, id, body, z) => a + body + stopInfoHTML(oById(+id)) + z);
  return '<div class="tlegend">' + ['frz', 'chl', 'dry', 'amb'].map(k => '<span><em class="tt ' + k + '">' + TNAME[k] + '</em>' + TTEMP[k] + '</span>').join('') + '<span>1 箱＝' + BOX_STD + '（凍貨約 ' + TBOX.frz + '、冷貨 ' + TBOX.chl + '、乾貨 ' + TBOX.dry + '、常溫貨 ' + TBOX.amb + ' 公斤，估）</span></div>' + h; };
/* 地圖：揀咗架車，右邊站表都加貨同付款 */
const _mapSide11 = mapSide; mapSide = function () { let h = _mapSide11.apply(this, arguments); const P = G.plan; if (!P || MAP.sel === null || MAP.sel === undefined || !P.trucks[MAP.sel]) return h;
  return h.replace(/(<li draggable="[^"]*" data-oid="(-?\d+)"[^>]*>)([\s\S]*?)(<\/li>)/g, (m, a, id, body, z) => a + body + stopInfoHTML(oById(+id)) + z).replace('<ol class="mstops">', loadBarHTML(P.trucks[MAP.sel], MAP.sel) + '<ol class="mstops">'); };
/* 車隊頁：運輸標準同對遊戲嘅影響（查證過嘅寫出處，其餘標估） */
const _fleetHTML11 = fleetHTML; fleetHTML = function () { const h = _fleetHTML11();
  const std = '<details class="how"><summary>運輸標準同遊戲點計</summary><ul class="help">' +
    '<li><b>溫度</b>：食物安全中心指易腐食物要保持冷藏 4°C 或以下、冷凍 −18°C 或以下；4°C 至 60°C 係細菌快速繁殖嘅危險溫度範圍。遊戲：凍貨 −18°C、冷貨 0–4°C，兩個溫度唔可以同一格：凍車淨凍貨、冷車淨冷貨；雙溫車係兩格（中間固定隔熱板、兩部冷氣），凍格 ' + VCAP.dual.frz + ' 箱、冷格 ' + VCAP.dual.chl + ' 箱。</li>' +
    '<li><b>分開放</b>：乾貨同常溫貨唔入凍車（開門結霜、紙箱濕爛、佔凍櫃位）；雞蛋同玻璃樽醬料易碎，唔可以疊重嘢，每箱當佔箱半位（估）；van 凍、冷、常溫分開保溫箱（凍 ' + VCAP.van.frz + '、冷 ' + VCAP.van.chl + '、常溫 ' + VCAP.van.amb + ' 箱）。</li>' +
    '<li><b>載重同空間（估）</b>：1 箱＝' + BOX_STD + '；5.5 噸常溫貨車車斗約 11.5 尺（345 × 190 × 190 厘米），扣疊放空隙網上大約講 110–140 箱，遊戲當疊得密啲、加兩成；凍車、冷車有隔熱牆同要留冷氣流通位，少兩成左右。5.5 噸車總重 5.5 噸，扣車身、凍櫃箱同凍櫃機：凍車約 ' + VCAP.truck.kg.toLocaleString() + ' 公斤／' + VCAP.truck.box + ' 箱、冷車 ' + VCAP.chill.kg.toLocaleString() + '／' + VCAP.chill.box + '、雙溫車 ' + VCAP.dual.kg.toLocaleString() + '／' + VCAP.dual.box + '、常溫車 ' + VCAP.dry.kg.toLocaleString() + '／' + VCAP.dry.box + '、van ' + VCAP.van.kg + '／' + VCAP.van.box + '。排車會避開超載，全部車都滿先標「超載」。</li>' +
    '<li><b>上貨同落貨時間（估）</b>：裝車每箱 ' + LOAD_BOX + ' 分鐘加每架 ' + LOAD_FIX + ' 分鐘；落貨每站約 3 分鐘加每箱 1.25 分鐘。凍車要預冷，夜更倉務提早開凍櫃機（油錢已計入凍櫃機用油）。</li>' +
    '<li><b>牌照</b>：5.5 噸或以下係輕型貨車（2 號牌）；超過 5.5 噸係中型貨車，要另考 18 號牌。遊戲暫時只有 5.5 噸或以下嘅車。</li>' +
    '<li><b>人工同年資</b>：招聘廣告 5.5 噸貨車司機月薪大約 $19,000 至 $24,000，多數要 2 年以上經驗；遊戲司機 $22,000。新人（頭四週）落貨慢兩成，五年以上快一成；年資深嘅先分去揸凍車。</li></ul></details>';
  return h.replace('<div class="stcard est">', std + '<div class="stcard est">'); };

/* ---------- v0.12 生意 › 我哋賣乜：講清楚做乜生意、每類貨點運點放 ----------
   用戶 12-03：「你冷貨也不能和凍貨混裝吧，2個溫度不一樣，而且你在生意面板說清楚你主要供應的是什麽，蔬果要用冷車，凍肉/魚/海鮮用凍貨標準，乾貨(要注意是不是易碎）如鷄蛋/玻璃瓶等等。常溫是調味粉等等，你幫我補充，要清楚知道我們是做什麽生意的」 */
const GOODS = [
  ['frozen', 1, '凍肉、凍魚、急凍海鮮', '急凍豬扒、雞翼、牛腩、豬手、魚柳、急凍蝦仁、魷魚、凍點心', 'frz', '凍房（−18°C）', ''],
  ['chill', 1, '冰鮮肉、冰鮮魚', '冰鮮雞、冰鮮豬肉、三文魚、新鮮魚片', 'chl', '冷房（0–4°C）', '易壞：兩三日內要用'],
  ['veg', 1, '蔬菜、水果', '菜心、生菜、番茄、薯仔、洋蔥、檸檬、橙', 'chl', '冷房（0–4°C），薯仔洋蔥可以常溫', '易壞；葉菜唔可以凍，凍咗會爛'],
  ['dairy', 0.4, '奶類', '鮮奶、忌廉、芝士、牛油', 'chl', '冷房（0–4°C）', ''],
  ['dairy', 0.6, '雞蛋', '雞蛋（盒裝）', 'dry', '乾貨倉，陰涼', '易碎：唔可以疊重嘢，最後上車、放最頂'],
  ['dry', 1, '米、麵、油、罐頭', '絲苗米、公仔麵、通粉、食油（膠桶）、罐頭午餐肉、淡奶（罐裝）', 'dry', '乾貨倉，防潮離地', '重：米同油放車底'],
  ['sauce', 0.5, '醬料（玻璃樽）', '豉油、蠔油、麻油、喼汁', 'dry', '乾貨倉', '易碎：玻璃樽要用原箱、唔疊重嘢'],
  ['sauce', 0.5, '調味粉', '雞粉、味精、生粉、胡椒粉、糖、鹽', 'amb', '乾貨倉，防潮', ''],
  ['supply', 1, '餐廳用品', '外賣盒、膠袋、手套、清潔劑、廚房紙', 'amb', '乾貨倉', '清潔劑唔可以同食物放埋一格（估）']];
function goodsHTML() { const sc = SCEN[G.sc], cs = liveCusts(), ct = {}; cs.forEach(c => ct[c.t] = (ct[c.t] || 0) + 1);
  const car = { frz: '凍車或者雙溫車凍格', chl: '冷車或者雙溫車冷格', dry: '常溫車', amb: '常溫車' };
  const intro = '<div class="stcard"><b>' + esc(sc.shop) + '：香港餐飲食材批發</b><p>' + esc(sc.place) + '。由入口商、代理同本地農場入貨，存喺自己嘅凍房、冷房同乾貨倉；每日 14:00 至 23:00 收餐廳落單，夜更執貨，朝早按溫度分車送去餐廳。主要賺入貨同賣貨嘅差價（平均毛利約 ' + Math.round(GM0 * 100) + '%），大部分客月結，所以要好小心收數。</p>' +
    '<p class="hint">唔做：熟食、活海鮮（要水箱同活魚牌照）、酒類（要酒牌）、零售。數字（佔生意、毛利）係遊戲設定，估算。</p></div>';
  const rows = GOODS.map(g => { const c = CAT.find(x => x.id === g[0]), sh = c.share * g[1];
    return '<tr><td class="l"><b>' + g[2] + '</b><small>' + g[3] + '</small></td><td class="c"><em class="tt ' + g[4] + '">' + TNAME[g[4]] + '</em></td><td class="l">' + (g[4] === 'frz' ? '−18°C 或以下' : g[4] === 'chl' ? '0–4°C，唔可以同凍貨同一格' : '常溫，唔可以入凍車') + '<small>' + car[g[4]] + '</small></td><td class="l">' + g[5] + '</td><td class="r num">' + Math.round(sh * 100) + '%</td><td class="r num">' + Math.round(c.gm * 100) + '%</td><td class="l">' + (g[6] ? '<small>' + g[6] + '</small>' : '–') + '</td></tr>'; }).join('');
  const tbl = '<h3>主要貨品同運送標準</h3><div class="xtab"><table class="xls goods"><thead><tr><th class="l"><span class="thb">貨品</span></th><th class="c"><span class="thb">類別</span></th><th class="l"><span class="thb">溫度同車</span></th><th class="l"><span class="thb">倉存</span></th><th class="r"><span class="thb">佔生意</span></th><th class="r"><span class="thb">毛利</span></th><th class="l"><span class="thb">要注意</span></th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '<p class="hint">溫度跟食物安全中心：易腐食物冷藏 4°C 或以下、冷凍 −18°C 或以下，4°C 至 60°C 係危險溫度。每個溫度一格，唔混裝：雙溫車係兩格各自製冷（中間隔熱板），唔係同一格。</p>';
  const cust = '<h3>客人</h3><div class="spcards">' + CTYPE.filter(t => ct[t.id]).map(t => '<div class="spc"><div class="sh"><b>' + t.name + '</b><span class="num">' + ct[t.id] + ' 間</span></div><p class="hint">每星期大約落 ' + t.freq + ' 次單、每次 ' + t.lines + ' 行；' + t.win + '要收貨；' + payTxt({ term: termOf(G.s, t.id) }) + '</p></div>').join('') + '</div>';
  return intro + tbl + cust; }
const _bizSubs12 = PDEF.biz.subs; PDEF.biz.subs = () => [['what', '我哋賣乜', '']].concat(_bizSubs12());
const _bizBody12 = PBODY.biz; PBODY.biz = sub => sub === 'what' ? goodsHTML() : _bizBody12(sub);

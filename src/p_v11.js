/* p_v11：每單貨嘅類型（凍貨、冷貨、乾貨、常溫貨）、重量、箱數；車嘅載重同空間；司機年資；排程顯示貨、空間、收款
   用戶 12-03：「而且送貨排程要給每單貨一個空間單位和説明當前是常溫貨物（不可和凍貨混裝）//乾貨（不可和凍貨混裝）/凍貨（維持某個溫度）/冷貨（維持某個溫度），
   同時要求在那輛車的承受範圍内。排程那裏至少出現不同餐廳要的貨物類型和貨物重量，車輛當前空間，餐廳是用現金結賬還是之後以月算，車輛目前收到的款項等。
   而且你幫我查一下不同貨物的運輸標準，看有需要對車輛成本/空間/上貨時間/工資/員工資歷等做出調整」 */

/* 一張單有乜貨：按單價同客類型分落七類貨，換做四個溫度類別嘅公斤同箱數；淨冷（C）就冇乾貨同常溫貨，淨乾（D）就冇凍貨同冷貨 */
function ordCargo(o) { if (o.cg) return o.cg; const t = ordTmp(o), r = grng(o.id * 17 + 9), sh = {}; let tot = 0;
  CAT.forEach(c => { const tc = TEMPC[c.id], cold = tc === 'frz' || tc === 'chl'; let v = c.share * (0.6 + 0.8 * r()); if ((t === 'C' && !cold) || (t === 'D' && cold)) v = 0; sh[c.id] = v; tot += v; });
  const kg = { frz: 0, chl: 0, dry: 0, amb: 0 }; CAT.forEach(c => { kg[TEMPC[c.id]] += (o.val || 900) * (sh[c.id] / (tot || 1)) / KGP[c.id]; });
  const box = {}; for (const k in kg) { kg[k] = Math.round(kg[k] * 10) / 10; box[k] = kg[k] > 0.05 ? Math.max(1, Math.round(kg[k] / TBOX[k])) : 0; }
  o.cg = { kg, box }; return o.cg; }
/* 一個站喺呢架車要載幾多：乾貨另送嘅部分只計乾貨同常溫貨；分咗出去嘅主單只計凍貨同冷貨 */
function stopLoad(o) { const z = { frz: 0, chl: 0, amb: 0, box: 0, kg: 0 }; if (!o) return z; const src = o.part === 'dry' ? oById(o.of) || G.orders.find(x => x.id === o.of) : o; if (!src) return z; const cg = ordCargo(src);
  const take = o.part === 'dry' ? ['dry', 'amb'] : o.split ? ['frz', 'chl'] : ['frz', 'chl', 'dry', 'amb'];
  take.forEach(k => { const b = cg.box[k], w = cg.kg[k]; if (k === 'frz') z.frz += b; else if (k === 'chl') z.chl += b; else z.amb += b; z.box += b; z.kg += w; }); return z; }
function truckLoad(tk, extra) { const z = { frz: 0, chl: 0, amb: 0, box: 0, kg: 0 }; tk.stops.forEach(id => { const l = stopLoad(oById(id)); for (const k in z) z[k] += l[k]; }); if (extra) { const l = stopLoad(extra); for (const k in z) z[k] += l[k]; } return z; }
function capOf(tk) { return VCAP[tk.vk || 'truck'] || VCAP.truck; }
function loadOK(tk, z) { const c = capOf(tk); if (z.kg > c.kg + 1e-6 || z.box > c.box) return false; if (c.frz !== undefined && (z.frz > c.frz || z.chl > c.chl || z.amb > c.amb)) return false; if (c.cold !== undefined && z.frz + z.chl > c.cold) return false; return true; }
function capFits(tk, o) { return !tk || !tk.vk ? true : loadOK(tk, truckLoad(tk, o)); }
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
  return '<div class="tload' + (over ? ' over' : '') + '">' + (c.frz !== undefined ? '<span><em class="tt frz">凍</em>' + z.frz + '／' + c.frz + ' 箱' + bar(z.frz, c.frz, 'frz') + '</span><span><em class="tt chl">冷</em>' + z.chl + '／' + c.chl + ' 箱' + bar(z.chl, c.chl, 'chl') + '</span>' + (z.amb ? '<span><em class="tt amb">常溫</em>' + z.amb + '／' + c.amb + '</span>' : '') : c.cold !== undefined ? '<span>保溫箱 ' + (z.frz + z.chl) + '／' + c.cold + ' 箱' + bar(z.frz + z.chl, c.cold, 'chl') + '</span><span>常溫 ' + z.amb + ' 箱</span>' : '<span><em class="tt dry">乾／常溫</em>' + z.box + '／' + c.box + ' 箱' + bar(z.box, c.box, 'dry') + '</span>') +
    '<span>' + Math.round(z.kg).toLocaleString() + '／' + c.kg.toLocaleString() + ' 公斤' + bar(z.kg, c.kg, 'kg') + '</span>' + (over ? '<b class="bad">超載</b>' : '') + '<span class="cash">' + (tk.drv ? '司機 ' + esc(tk.drv) + (tk.yrs !== undefined && !tk.hire ? '（' + tk.yrs + ' 年）' : '') + ' · ' : '') + (cashC.length ? '現金客 ' + cashC.length + ' 間：' + (live ? '收咗 ' + fmt$(got) + '／' : '要收 ') + fmt$(due) : '冇現金客') + ' · 掛數貨值 ' + fmt$(os.filter(o => { const cu = custOf(o); return cu && cu.term && !o.part; }).reduce((a, o) => a + (o.val || 0), 0)) + '</span></div>'; }
function stopInfoHTML(o) { if (!o) return ''; const c = custOf(o), l = stopLoad(o), src = o.part === 'dry' ? (oById(o.of) || {}) : o, cg = ordCargo(src.id ? src : o), take = o.part === 'dry' ? ['dry', 'amb'] : o.split ? ['frz', 'chl'] : ['frz', 'chl', 'dry', 'amb'];
  return '<span class="sinfo">' + take.filter(k => cg.kg[k] > 0.05).map(k => '<em class="tt ' + k + '" title="' + TNAME[k] + '：' + TTEMP[k] + '">' + TNAME[k].slice(0, 1) + ' ' + Math.round(cg.kg[k]) + 'kg</em>').join('') + '<i>' + l.box + ' 箱</i>' + (o.part === 'dry' ? '<i>（同主單一齊收數）</i>' : '<i class="' + (c && !c.term ? 'paycash' : '') + '">' + fmt$(o.val || 0) + ' ' + payTxt(c) + '</i>') + '</span>'; }
const _schedBody11 = PBODY.sched; PBODY.sched = sub => { let h = _schedBody11(sub); const P = G.plan; if (sub === 'pick' || !P) return h;
  h = h.replace(/<div class="truck([^"]*)" data-drop="(\d+)"([^>]*)><div class="th">([\s\S]*?)<\/div>/g, (m, cl, i, at, th) => { const tk = P.trucks[+i]; return tk ? '<div class="truck' + cl + '" data-drop="' + i + '"' + at + '><div class="th">' + th + '</div>' + loadBarHTML(tk, +i) : m; });
  h = h.replace(/(<li draggable="true" data-oid="(-?\d+)"[^>]*>)([\s\S]*?)(<\/li>)/g, (m, a, id, body, z) => a + body + stopInfoHTML(oById(+id)) + z);
  return '<div class="tlegend">' + ['frz', 'chl', 'dry', 'amb'].map(k => '<span><em class="tt ' + k + '">' + TNAME[k] + '</em>' + TTEMP[k] + '</span>').join('') + '<span>1 箱 ≈ 一個標準紙箱（凍貨約 ' + TBOX.frz + '、冷貨 ' + TBOX.chl + '、乾貨 ' + TBOX.dry + '、常溫貨 ' + TBOX.amb + ' 公斤，估）</span></div>' + h; };
/* 地圖：揀咗架車，右邊站表都加貨同付款 */
const _mapSide11 = mapSide; mapSide = function () { let h = _mapSide11.apply(this, arguments); const P = G.plan; if (!P || MAP.sel === null || MAP.sel === undefined || !P.trucks[MAP.sel]) return h;
  return h.replace(/(<li draggable="[^"]*" data-oid="(-?\d+)"[^>]*>)([\s\S]*?)(<\/li>)/g, (m, a, id, body, z) => a + body + stopInfoHTML(oById(+id)) + z).replace('<ol class="mstops">', loadBarHTML(P.trucks[MAP.sel], MAP.sel) + '<ol class="mstops">'); };
/* 車隊頁：運輸標準同對遊戲嘅影響（查證過嘅寫出處，其餘標估） */
const _fleetHTML11 = fleetHTML; fleetHTML = function () { const h = _fleetHTML11();
  const std = '<details class="how"><summary>運輸標準同遊戲點計</summary><ul class="help">' +
    '<li><b>溫度</b>：食物安全中心指易腐食物要保持冷藏 4°C 或以下、冷凍 −18°C 或以下；4°C 至 60°C 係細菌快速繁殖嘅危險溫度範圍。遊戲：凍貨 −18°C、冷貨 0–4°C，凍車有冷凍格同冷藏格（活動間板，最多凍 ' + VCAP.truck.frz + ' 箱、冷 ' + VCAP.truck.chl + ' 箱）。</li>' +
    '<li><b>分開放</b>：乾貨同常溫貨唔入凍車（開門結霜、紙箱濕爛、佔凍櫃位）；van 用保溫箱，冷貨最多 ' + VCAP.van.cold + ' 箱。</li>' +
    '<li><b>載重同空間（估）</b>：5.5 噸車總重 5.5 噸，凍車扣車身、凍櫃箱同凍櫃機約載 ' + VCAP.truck.kg.toLocaleString() + ' 公斤、' + VCAP.truck.box + ' 箱；常溫車 ' + VCAP.dry.kg.toLocaleString() + ' 公斤、' + VCAP.dry.box + ' 箱；van ' + VCAP.van.kg + ' 公斤、' + VCAP.van.box + ' 箱。排車會避開超載，全部車都滿先標「超載」。</li>' +
    '<li><b>上貨同落貨時間（估）</b>：裝車每箱 ' + LOAD_BOX + ' 分鐘加每架 ' + LOAD_FIX + ' 分鐘；落貨每站約 3 分鐘加每箱 1.25 分鐘。凍車要預冷，夜更倉務提早開凍櫃機（油錢已計入凍櫃機用油）。</li>' +
    '<li><b>牌照</b>：5.5 噸或以下係輕型貨車（2 號牌）；超過 5.5 噸係中型貨車，要另考 18 號牌。遊戲暫時只有 5.5 噸或以下嘅車。</li>' +
    '<li><b>人工同年資</b>：招聘廣告 5.5 噸貨車司機月薪大約 $19,000 至 $24,000，多數要 2 年以上經驗；遊戲司機 $22,000。新人（頭四週）落貨慢兩成，五年以上快一成；年資深嘅先分去揸凍車。</li></ul></details>';
  return h.replace('<div class="stcard est">', std + '<div class="stcard est">'); };

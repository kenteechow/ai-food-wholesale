/* v0.33.1：用戶「雙溫車可以裝常溫和乾貨嗎？而且司機如果有下午更會顯示司機名字和正在走的更表嗎，你看要不要重新設計面板」（截圖：排程 1 號雙溫車 09:58 返倉裝下晝轉，下晝站有乾貨、常溫貨）
   1. 下晝轉嘅貨溫規則（`t2Fits`）：雙溫車冇常溫格；朝早轉乾貨唔入凍車（預設），但下晝轉車廂已經清咗，乾貨、常溫貨可以放冷格（0–4°C）空位，當唔係混裝（估，沿用 v0.19.0）。
      凍貨、冷貨就一定要有啱嘅格：常溫車唔接凍冷貨，凍車唔接冷貨，冷車唔接凍貨。以前第二轉同隔日貨搬站只睇箱數，可能將凍貨搬上常溫車，而家要啱溫度先搬。
   2. 下晝更司機（`pmCrew`）：排完車（包括第二轉、隔日貨下晝轉）先分配：揀返倉最遲、做得最長嘅下晝轉車；12:00 前返倉嘅車要等到下晝更 12:00 返工先出（`fromT`）；冇朝早站嘅下晝車直接由下晝更揸。
   3. 排程車卡頂加「更表」：凌晨更司機幾點至幾點，換更後下晝更司機幾點至幾點；下晝轉嗰行寫「換更：下晝更 X 接手」。 */
const PM_START = 12 * 60;
function t2Fits(o, H) { if (!o || !H || !H.cls) return true; const cg = typeof ordCargo === 'function' ? ordCargo(o.part ? (G.orders.find(x => x.id === o.of) || o) : o) : null; if (!cg) return true;
  const a = ALLOW[H.cls] || ALLOW.van, take = o.take || ['frz', 'chl', 'dry', 'amb'], cold = a.includes('frz') || a.includes('chl');
  return take.every(t => !(cg.box[t] > 0) || a.includes(t) || ((t === 'dry' || t === 'amb') && cold)); }
/* 下晝轉每格（凍、冷、常溫）都要裝得落；乾貨放冷格就計入冷格 */
function t2CapOK(H, L) { const z = { frz: 0, chl: 0, amb: 0, box: 0, kg: 0, frag: 0 }; L.forEach(o => { const l = stopLoad(o); for (const k in z) z[k] += l[k] || 0; }); const c = capOf(H), a = ALLOW[H.cls] || ALLOW.van; if (!a.includes('amb') && (a.includes('chl') || a.includes('frz'))) { if (a.includes('chl')) z.chl += z.amb; else z.frz += z.amb; z.amb = 0; } return loadOK(H, z); }
function pmCrew(P) { if (!P || typeof pmDrivers !== 'function') return; const L = pmDrivers(); P.trucks.forEach(tk => { delete tk.pmD; delete tk.pmAt; (tk.ev || []).forEach(e => { if (e.t2) { if (e.lab0 === undefined) e.lab0 = e.lab; e.lab = e.lab0; delete e.fromT; } }); if (tk.drv0) { tk.drv = tk.drv0; delete tk.drv0; } });
  if (!L.length) { planEta(); return; }
  const cand = P.trucks.map((tk, i) => ({ tk, i })).filter(x => !x.tk.hire && x.tk.stops.length && (x.tk.t2 !== undefined || x.tk.pmRun)).sort((a, b) => (b.tk.pmRun ? 1e9 : (b.tk.ret || 0)) - (a.tk.pmRun ? 1e9 : (a.tk.ret || 0)));
  cand.slice(0, L.length).forEach((x, j) => { const tk = x.tk, nm = L[j].name; tk.pmD = nm;
    if (tk.pmRun) { tk.drv0 = tk.drv0 || tk.drv; tk.drv = nm; tk.dep = Math.max(tk.dep || 0, PM_START); return; }
    const e = (tk.ev || []).find(y => y.t2); if (e) { e.lab = (e.lab0 || '返倉裝貨') + '，換更：下晝更 ' + nm + ' 接手'; e.fromT = Math.max(0, PM_START - e.min); } });
  planEta(); }
const _reseq34 = resequence; resequence = function (P) { _reseq34.apply(this, arguments); try { if (P && P.auto !== 0) pmCrew(P); } catch (e) { console.warn('pmCrew', e); } };
/* 舊嘅 v0.26 分配（第二轉之前）已經被 pmCrew 取代：佢清咗 pmD 之後再按最後結果分 */
const _exLi34 = exLi; exLi = function (x) { const s = _exLi34(x); return x && x.k !== 'bh' && /換更/.test(x.name || '') ? s.replace('之後繼續送', '下晝更 12:00 返工接手，之後繼續送') : s; };
/* 更表：排程車卡頂 */
function yrsOf(tk) { return tk.yrs !== undefined && tk.drv && tk.drv !== '–' && !/老闆/.test(tk.drv) ? '（' + tk.yrs + ' 年）' : ''; }
function crewHTML(tk) { if (!tk || tk.hire) return ''; const x = typeof drvShift === 'function' ? drvShift(tk) : null, s0 = x ? x.s0 : (tk.dep || 0) - 35;
  if (tk.pmRun && tk.pmD) return '<div class="crew"><span class="sh pm">下晝更</span><b>' + esc(tk.pmD) + '</b> ' + hm(PM_START) + '–' + hm(tk.ret || PM_START) + '<small>（冇朝早站，淨係行下晝轉）</small></div>';
  if (tk.pmD) { const sw = tk.pmAt || ((tk.tl || []).find(y => y.k === 'w' && /換更/.test(y.lab || '')) || {}).t0 || tk.ret;
    return '<div class="crew"><span class="sh am">凌晨更</span><b>' + esc(tk.drv) + '</b> ' + hm(s0) + '–' + hm(sw) + '<span class="arr">→</span><span class="sh pm">下晝更</span><b>' + esc(tk.pmD) + '</b> ' + hm(PM_START) + '–' + hm(tk.ret || PM_START) + '</div>'; }
  const end = x ? x.end : tk.ret; return '<div class="crew"><span class="sh am">凌晨更</span><b>' + esc(tk.drv || '–') + yrsOf(tk) + '</b> ' + hm(s0) + '–' + hm(end || s0) + (tk.t2 !== undefined ? '<small>（下晝轉都係佢揸' + (x && x.otH > 0.05 ? '，超時約 ' + x.otH.toFixed(1) + ' 個鐘' : '') + '）</small>' : '') + '</div>'; }
const _loadBar34 = loadBarHTML; loadBarHTML = function (tk, i) { const h = _loadBar34.apply(this, arguments); return crewHTML(tk) + (tk && !tk.hire ? h.replace(/司機 [^·<]*· /, '') : h); };   /* 司機名同年資已經喺更表 */
/* 有下晝轉嘅車：車廂載貨按每一轉計（以前朝早同下晝加埋，見到「超載」） */
const _truckLoad34 = truckLoad; truckLoad = function (tk, extra) { if (!tk || extra || tk.t2 === undefined || tk.t2 <= 0 || tk.t2 >= tk.stops.length) return _truckLoad34.apply(this, arguments);
  const a = _truckLoad34(Object.assign({}, tk, { stops: tk.stops.slice(0, tk.t2) })), b = _truckLoad34(Object.assign({}, tk, { stops: tk.stops.slice(tk.t2) })), z = {}; for (const k in a) z[k] = Math.max(a[k], b[k]); z.trips = [a, b]; return z; };
/* 排程版面：貨類說明收埋，車卡早啲見到 */
const _schedBody34 = PBODY.sched; PBODY.sched = sub => { const h = _schedBody34(sub); if (sub && sub !== 'deliver') return h; const m = /<div class="tlegend">[\s\S]*?<\/span><\/div>/.exec(h); if (!m) return h;
  return h.replace(m[0], '<details class="schhelp"><summary>貨類、箱數同點睇呢版</summary>' + m[0] + '<p class="hint">每架車頂有更表：凌晨更司機幾點至幾點；有下晝更嘅車，返倉換更之後由下晝更司機揸。載貨按每一轉計。</p></details>'); };

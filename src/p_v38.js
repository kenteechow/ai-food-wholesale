/* v0.35.2：用戶「合理化貨車能搭載的箱子，你用標準箱來做正常一個箱子，而且小字説明」「同時看能不能加入寫字樓裏面員工的估算和把司機拆成上下午的估算需要多少」
   1. 車廂容量改用標準紙箱計（`VCAP`、`BOX_STD` 喺 p_consts.js）：常溫貨車 130、凍車冷車 110、雙溫車凍 50 冷 55、van 45。
   2. 車廂裝唔落（`overflowFix`）：容量細咗之後，排車照放嘅「超載」車要將多出嘅站拎走：遲要嘅站先拎，搬去 14:00 前返倉、有位、啱貨溫嘅車做第二轉；搬唔到就當冇送到（「車廂裝唔落」）。
   3. 排程頂加一行小字講箱點計；貨類說明、車隊運輸標準都寫明標準紙箱。 */
function overflowFix(P) { if (!P || P.supT || (P === G.plan && typeof planLive === 'function' && planLive() && G.t > Math.min.apply(null, P.trucks.filter(x => x.stops.length).map(x => x.dep || 0).concat([1440])))) return; /* 車出咗門就唔可以再分車（支援、路上改線唔做） */ planEta(); P.cutIds = P.cutIds || []; let moved = 0, cut = 0; const d0 = depotNode();
  P.trucks.forEach(tk => tk.stops.forEach(id => { const o = oById(id); if (o) delete o.ovf; }));
  P.trucks.forEach((tk, ti) => { if (tk.hire || !tk.stops.length) return; const mEnd = tk.t2 !== undefined ? tk.t2 : tk.stops.length, part = () => Object.assign({}, tk, { stops: tk.stops.slice(0, tk.t2 !== undefined ? tk.t2 : tk.stops.length) });
    if (loadOK(tk, coldMerge(tk, _truckLoad34(part())))) return;
    let left = []; const order = tk.stops.slice(0, mEnd).map(oById).filter(Boolean).sort((a, b) => winOf(b) - winOf(a));
    for (const o of order) { if (loadOK(tk, coldMerge(tk, _truckLoad34(part())))) break; tk.stops = tk.stops.filter(x => x !== o.id); if (tk.t2 !== undefined) { tk.t2--; (tk.ev || []).forEach(e => { if (e.t2) e.idx = tk.t2; }); }
      const H = P.trucks.find(h => h !== tk && !h.hire && h.stops.length && (h.t2 !== undefined ? true : (h.ret || 999) <= 14 * 60) && t2Fits(o, h) && t2CapOK(h, (h.t2 !== undefined ? h.stops.slice(h.t2).map(oById).filter(Boolean) : []).concat([o])));
      if (H) { if (H.t2 === undefined) { H.t2 = H.stops.length; H.ev = (H.ev || []).filter(e => !e.t2); H.ev.push({ k: 'load', idx: H.t2, min: T2_LOAD + 3, lab: '返倉裝第二轉', lab0: '返倉裝第二轉', t2: 1 }); }
        H.stops.push(o.id); o.ovf = 1; const e = H.ev.find(x => x.t2); if (e) e.min = Math.round(T2_LOAD + boxesOf(H.stops.slice(H.t2).map(oById).filter(Boolean)).box * 0.3); o.truck = P.trucks.indexOf(H); moved++; }
      else left.push(o); }
    /* 冇第二架車接得到：自己架車早返（14:00 前）就自己返倉裝多轉；仲裝唔落先當冇送到 */
    if (left.length && tk.t2 === undefined) { planEta(); if ((tk.ret || 999) <= 14 * 60) { const mine = []; left.slice().reverse().forEach(o => { if (t2Fits(o, tk) && t2CapOK(tk, mine.concat([o]))) mine.push(o); });
      if (mine.length) { tk.t2 = tk.stops.length; tk.ev = (tk.ev || []).filter(e => !e.t2); mine.forEach(o => { tk.stops.push(o.id); o.truck = ti; o.ovf = 1; }); tk.ev.push({ k: 'load', idx: tk.t2, min: Math.round(T2_LOAD + boxesOf(mine).box * 0.3), lab: '返倉裝第二轉', lab0: '返倉裝第二轉', t2: 1 }); moved += mine.length; left = left.filter(o => !mine.includes(o)); } } }
    left.forEach(o => { o.capCut = 1; o.undel = 1; o.rej = '車廂裝唔落'; o.eta = tk.dep + 60; if (P.cutIds.indexOf(o.id) < 0) P.cutIds.push(o.id); cut++; }); });
  if (moved || cut) { if (typeof helperAssign === 'function') helperAssign(P); planEta(); P.ovf = { moved, cut }; if (!G.title) glog('車廂裝唔落（按標準紙箱計）：' + (moved ? moved + ' 站搬去第二轉' : '') + (cut ? (moved ? '，' : '') + cut + ' 站冇車裝，改聽日' : '') + '。加車、開下晝第二轉或者隔日貨下晝送可以減少', 'order'); } }
/* 喺分下晝更之前做，咁新開嘅第二轉都會有人接更、都計 12 個鐘上限 */
const _pmCrew38 = pmCrew; pmCrew = function (P) { try { overflowFix(P); } catch (e) { console.warn('overflow', e); } return _pmCrew38.apply(this, arguments); };
/* 小字說明 */
function boxNoteHTML() { const v = VCAP; return '<p class="boxnote">1 箱＝' + BOX_STD + '。每架車放幾多箱（估，已扣疊放空隙）：常溫貨車 ' + v.dry.box + '（5.5 噸、車斗約 11.5 尺）、凍車 ' + v.truck.box + '、冷車 ' + v.chill.box + '（有隔熱牆同冷氣流通位）、雙溫車凍格 ' + v.dual.frz + ' 冷格 ' + v.dual.chl + '、van ' + v.van.box + '（保溫箱）。易碎貨一箱當箱半位。</p>'; }
const _schedBody38 = PBODY.sched; PBODY.sched = sub => { const h = _schedBody38(sub); if (sub && sub !== 'deliver') return h; const i = h.indexOf('</details>'); return i >= 0 ? h.slice(0, i + 10) + boxNoteHTML() + h.slice(i + 10) : boxNoteHTML() + h; };
/* 凍車、冷車、雙溫車冇常溫格：第二轉順手送嘅乾貨同常溫貨放冷格（冇冷格就凍格），同 t2CapOK 一樣計法，唔好當超載 */
function coldMerge(tk, z) { if (!z || !tk) return z; const a = ALLOW[tk.cls] || ALLOW.van; if (a.includes('amb') || !(a.includes('chl') || a.includes('frz')) || !(z.amb > 0)) return z; const k = a.includes('chl') ? 'chl' : 'frz'; z[k] = (z[k] || 0) + z.amb; z.amb = 0; return z; }
const _truckLoad38 = truckLoad; truckLoad = function (tk, extra) { const z = _truckLoad38.apply(this, arguments); if (!z) return z;
  if (z.trips) { z.trips.forEach(q => coldMerge(tk, q)); ['frz', 'chl', 'amb', 'box', 'kg'].forEach(k => { z[k] = Math.max.apply(null, z.trips.map(q => q[k] || 0)); }); return z; } return coldMerge(tk, z); };

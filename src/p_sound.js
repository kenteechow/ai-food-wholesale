/* p_sound：用戶畀嘅音效同背景音樂（由「AI 維修店」重用，sound/ 資料夾）。
   音效同背景音樂各自開關同音量（拉條 0–100%，拉嘅時候即時生效、放手存低）；檔案載唔到就用回合成音。
   背景音樂兩首交替，落手做同暫停時細聲啲；瀏覽器要撳過一下先出聲。 */
let SND2 = { sfx: 1, bgm: 1, amb: 1, sv: 0.6, mv: 0.3, av: 0.5 };
try { const x = JSON.parse(localStorage.getItem('aiws_snd2') || 'null'); if (x) SND2 = Object.assign(SND2, x); } catch (e) { }
function snd2Save() { try { localStorage.setItem('aiws_snd2', JSON.stringify(SND2)); } catch (e) { } }
const SFILE = { click: 'click', close: 'close', error: 'error', good: 'good', bad: 'bad', order: 'order', cash: 'cash', alert: 'alert', scale: 'scale', pick: 'pick', put: 'put', scan: 'scan', probe: 'probe', door: 'cold_door', aion: 'ai_on' };
const SBUF = {}, SBAD = {};
function sndBase() { return 'sound/'; }
function sfxLoad(k) { if (SBUF[k] || SBAD[k]) return SBUF[k]; try { const a = new Audio(sndBase() + SFILE[k] + '.mp3'); a.preload = 'auto'; a.addEventListener('error', () => { SBAD[k] = 1; }); SBUF[k] = a; return a; } catch (e) { SBAD[k] = 1; return null; } }
const SLAST = {};
function sfxFile(k) {
  if (!SND2.sfx || !SFILE[k]) return false; if ((k === 'order' || k === 'cash') && G && (G.speed >= 10 || G.hands || G.title || G.demo)) return true;
  const now = performance.now(); if (now - (SLAST[k] || 0) < (k === 'order' ? 1500 : 60)) return true; SLAST[k] = now;
  const a = sfxLoad(k); if (!a || SBAD[k]) return false;
  try { const b = a.cloneNode(); b.volume = clamp(SND2.sv, 0, 1); const p = b.play(); if (p && p.catch) p.catch(() => { }); } catch (e) { return false; }
  return true;
}
const _sfxSynth = sfx; sfx = function (kind) {
  if (!SND2.sfx) return; if (G && G.title && kind !== 'click' && kind !== 'close') return;
  if (sfxFile(kind)) return; SND.on = 1; SND.vol = SND2.sv; const t0 = G && G.title; if (t0) G.title = 0; try { _sfxSynth(kind); } finally { if (t0) G.title = t0; }
};
/* 錯誤提示：toast 字眼有「唔到」「唔夠」「唔可以」就響錯誤聲 */
const _toastS = toast; toast = function (t) { _toastS(t); if (/唔到|唔夠|唔可以|未夠|做唔切/.test(String(t))) sfx('error'); };

/* 背景音樂 */
const BGM = { el: null, i: 0, on: 0 };
const BGMF = ['bgm1', 'bgm2'];
function bgmStart() { if (BGM.on || !SND2.bgm) return; try { if (!BGM.el) { BGM.el = new Audio(); BGM.el.addEventListener('ended', () => { BGM.i = (BGM.i + 1) % BGMF.length; BGM.el.src = sndBase() + BGMF[BGM.i] + '.mp3'; BGM.el.play().catch(() => { }); }); BGM.el.addEventListener('error', () => { BGM.bad = 1; }); BGM.el.src = sndBase() + BGMF[BGM.i] + '.mp3'; } bgmVol(); const p = BGM.el.play(); BGM.on = 1; if (p && p.catch) p.catch(() => { BGM.on = 0; }); } catch (e) { } }
function bgmStop() { if (BGM.el) BGM.el.pause(); BGM.on = 0; }
function bgmVol() { if (!BGM.el) return; const quiet = G && (G.hands || G.paused || G.modal) ? 0.45 : 1; BGM.el.volume = clamp(SND2.mv * quiet, 0, 1); }
document.addEventListener('pointerdown', () => { if (window.NOPOP) return; if (SND2.bgm && !BGM.on) bgmStart(); if (SND2.amb) ambInit(); }, true);
setInterval(bgmVol, 500);

/* 設定介面：開關用掣，音量用拉條（input／change 事件，唔用 data-act） */
function sndHTML() {
  const row = (k, n, vk) => '<div class="sndrow"><span>' + n + '</span><span class="seg">' + [[1, '開'], [0, '關']].map(x => '<button data-act="snd2" data-k="' + k + '" data-v="' + x[0] + '" aria-pressed="' + (SND2[k] === x[0]) + '">' + x[1] + '</button>').join('') + '</span><input type="range" min="0" max="100" step="1" value="' + Math.round(SND2[vk] * 100) + '" data-snd="' + vk + '" aria-label="' + n + '音量"><b class="num" id="sndv-' + vk + '">' + Math.round(SND2[vk] * 100) + '%</b></div>';
  return '<div class="sndbox">' + row('bgm', '背景音樂', 'mv') + row('sfx', '音效', 'sv') + row('amb', '環境聲', 'av') + '<p class="hint">背景音樂：《Sunny Afternoon Repair》兩首（用戶提供，Suno 製作）。音效同環境聲用「AI 維修店」sound 資料夾嘅檔。環境聲包括街道、凍房壓縮機、寫字樓、颱風雨聲同貨車（開車、氣閘、倒車警示），按鏡頭遠近調音量；快進 10× 以上冇貨車聲。</p></div>';
}
Object.assign(ACT, { snd2: (v, b) => { SND2[b.dataset.k] = +v; snd2Save(); if (b.dataset.k === 'bgm') { if (+v) bgmStart(); else bgmStop(); } if (b.dataset.k === 'amb' && +v) ambInit(); } });
document.addEventListener('input', e => { const t = e.target; if (!t.dataset || !t.dataset.snd) return; SND2[t.dataset.snd] = +t.value / 100; const l = document.getElementById('sndv-' + t.dataset.snd); if (l) l.textContent = t.value + '%'; bgmVol(); });
document.addEventListener('change', e => { const t = e.target; if (!t.dataset || !t.dataset.snd) return; snd2Save(); if (t.dataset.snd === 'sv') sfx('good'); });

/* 設定視窗：遊戲入面加聲音同語言；主選單淨係聲音同語言 */
const _settingsHTML = settingsHTML; settingsHTML = function () {
  if (!G || G.title) return '<h2>設定</h2>' + sndHTML() + (typeof langHTML === 'function' ? langHTML() : '') + '<div class="mbtns"><button class="pill pri" data-act="closeM">關閉</button></div>';
  let h = _settingsHTML(); const a = h.indexOf('<div class="prow"><span>音效</span>'), b = h.indexOf('</div>', a);
  if (a >= 0 && b > a) h = h.slice(0, a) + sndHTML() + (typeof langHTML === 'function' ? langHTML() : '') + h.slice(b + 6);
  return h.replace('冇背景音樂（未有授權音樂）。', '');
};
Object.assign(ACT, { titleSet: () => modal(settingsHTML()) });
const _titleRender = titleRender; titleRender = function () { _titleRender(); const t = document.getElementById('title'); if (t && !t.querySelector('.tset')) t.insertAdjacentHTML('beforeend', '<button class="pill tset" data-act="titleSet" title="語言、聲音（Esc）">設定</button>'); };
document.addEventListener('keydown', e => { if (MODE !== 'title' || e.key !== 'Escape' || e.target.tagName === 'INPUT') return; if (document.getElementById('modal').classList.contains('show')) closeModal(); else modal(settingsHTML()); });

/* ---------- 環境聲同貨車聲（v0.6.1）：WebAudio 無縫循環，按鏡頭遠近、時間、天氣調音量 ---------- */
const AMB = { ctx: null, L: {}, ok: 0, prev: new WeakMap(), lastAI: null };
const AMBF = { street: 'amb_street', rain: 'amb_rain', comp: 'amb_comp', office: 'amb_office', rev: 'veh_reverse' };
const VSFX = { start: 'veh_start', brake: 'veh_brake' }, VBUF = {};
function ambInit() {
  if (AMB.ctx || AMB.el || window.NOPOP) return;
  if (location.protocol === 'file:') { /* 本機開檔 fetch 唔到，改用 audio 元素循環（頭尾可能有少少斷） */ AMB.el = {}; Object.keys(AMBF).forEach(k => { const a = new Audio(sndBase() + AMBF[k] + '.mp3'); a.loop = true; a.volume = 0; a.play().catch(() => { }); AMB.el[k] = a; }); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try { AMB.ctx = new AC(); } catch (e) { return; }
  const ld = n => fetch(sndBase() + n + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((res, rej) => AMB.ctx.decodeAudioData(b, res, rej)));
  Object.keys(AMBF).forEach(k => ld(AMBF[k]).then(buf => { const g = AMB.ctx.createGain(); g.gain.value = 0; g.connect(AMB.ctx.destination); const s = AMB.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(g); s.start(0, Math.random() * buf.duration * 0.9); AMB.L[k] = g; AMB.ok = 1; }).catch(() => { }));
  Object.keys(VSFX).forEach(k => ld(VSFX[k]).then(buf => { VBUF[k] = buf; }).catch(() => { }));
}
function vplay(k, vol) { if (AMB.el && vol >= 0.02) { try { const a = new Audio(sndBase() + VSFX[k] + '.mp3'); a.volume = clamp(vol, 0, 1); a.play().catch(() => { }); } catch (e) { } return; } if (!AMB.ctx || !VBUF[k] || vol < 0.02) return; const g = AMB.ctx.createGain(); g.gain.value = vol; g.connect(AMB.ctx.destination); const s = AMB.ctx.createBufferSource(); s.buffer = VBUF[k]; s.connect(g); s.start(); }
const _vtmp = window.THREE ? new THREE.Vector3() : null;
function camNear(p, r) { if (!W3 || !W3.cam || !p) return 0; const d = W3.cam.position.distanceTo(p); return clamp(1 - (d - 12) / r, 0, 1); }
function ambTarget() {
  const T = { street: 0, rain: 0, comp: 0, office: 0, rev: 0 };
  if (!G || MODE !== 'game' || !W3 || !W3.ok || !W3.shop) return T;
  const t = G.t, day = t >= 420 && t < 1200, quiet = G.title ? 0.35 : G.hands ? 0.4 : (G.paused || G.modal) ? 0.6 : 1, sp = W3.shop.position;
  T.street = (day ? 0.9 : 0.35) * quiet * (0.45 + 0.55 * camNear(sp, 160));
  if (G.stormDay !== undefined && G.day <= G.stormDay) { T.rain = 0.9 * quiet; T.street *= 0.4; }
  if (!G.coldOff || G.coldOff < G.day) T.comp = (G.sc === 'solo' ? 0.35 : 0.8) * quiet * camNear(sp, 45);
  if (t >= 540 && t < 1380 && !G.visit) T.office = 0.55 * quiet * camNear(sp, 40);
  if (!G.title && !G.paused && G.speed < 10 && W3.vehs) W3.vehs.forEach(v => { if (v.st === 'rev' || v.st === 'rev2') T.rev = Math.max(T.rev, camNear(v.m.getWorldPosition(_vtmp), 70) * quiet); });
  return T;
}
function ambTick() {
  if (AMB.el) { const T = ambTarget(), m = SND2.amb ? SND2.av : 0; Object.keys(AMB.el).forEach(k => { const a = AMB.el[k], v = clamp(T[k] * m, 0, 1); a.volume += (v - a.volume) * 0.25; }); }
  else if (!AMB.ctx) return; else { if (AMB.ctx.state === 'suspended') AMB.ctx.resume().catch(() => { });
  const T = ambTarget(), m = SND2.amb ? SND2.av : 0, now = AMB.ctx.currentTime;
  Object.keys(AMB.L).forEach(k => { const g = AMB.L[k].gain; g.cancelScheduledValues(now); g.setTargetAtTime(clamp(T[k] * m, 0, 1), now, k === 'rev' ? 0.05 : 0.6); }); }
  /* 貨車狀態一轉就響一下 */
  if (!G || MODE !== 'game' || G.title || G.paused || G.speed >= 10 || !W3 || !W3.vehs || !SND2.amb) { if (W3 && W3.vehs) W3.vehs.forEach(v => AMB.prev.set(v, v.st)); return; }
  W3.vehs.forEach(v => { const p = AMB.prev.get(v); if (p && p !== v.st) { const vol = camNear(v.m.getWorldPosition(_vtmp), 70) * SND2.av; if (v.st === 'turn') vplay('start', vol); if (v.st === 'rev') vplay('brake', vol * 0.8); } AMB.prev.set(v, v.st); });
}
setInterval(ambTick, 150);
/* 颱風嗰日同第二日落大雨；凍房壞機嗰日冇壓縮機聲 */
const _evFireS = evFire; evFire = function (id) { _evFireS(id); if (id === 'typhoon') G.stormDay = G.day + 1; if (id === 'coldFail') G.coldOff = G.day; };
/* AI 崗位上線：開機聲 */
const _weekHooksS = weekHooks; weekHooks = function (when) { if (G && when === 'pre') AMB.lastAI = ALLD.map(d => lvlOf(G.s, d.id)).join(); _weekHooksS(when); if (G && when === 'post' && !G.title && AMB.lastAI !== null && ALLD.some((d, i) => lvlOf(G.s, d.id) > +AMB.lastAI.split(',')[i])) sfxFile('aion'); };
/* 落手做：每步出現時按動作響（掃碼、探針、磅、凍房門） */
const _hRenderS = hRender; hRender = function () { const H = G && G.hands; const key = H ? H.k + ':' + H.i + ':' + (H.ans ? 1 : 0) : ''; _hRenderS(); if (!H || H.done || H._snd === key) return; H._snd = key; if (H.ans) return;
  const s = H.steps[H.i]; if (!s) return; if (H.i === 0 && H.k === 'pick') sfxFile('door'); else if (/掃碼/.test(s.q || '')) sfxFile('scan'); else if (s.anim === 'probe') sfxFile('probe'); else if (s.anim === 'scale') sfxFile('scan'); };

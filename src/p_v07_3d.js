/* p_v07_3d：人物繞貨架、店內設備跟 AI 部署變、颱風落雨畫面、街對面對手店（v0.7） */

/* 人物由 a 行去 b：中間隔住貨架就由貨架尾嘅通道兜過去，唔再穿過貨架 */
function rkRoute(a, b) {
  const R = W3.rk; if (!R || !R.zs.length) return [b];
  const lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]);
  const inX = x => x > R.x0 - 0.3 && x < R.x1 + 0.3;
  const cross = R.zs.some(z => z - 0.5 < hi && z + 0.5 > lo);
  if (!cross || (!inX(a[0]) && !inX(b[0]) && !(Math.min(a[0], b[0]) < R.x0 && Math.max(a[0], b[0]) > R.x1))) return [b];
  const xc = Math.min(R.x1 + 0.6, R.wx - 0.45);
  return [[xc, a[1]], [xc, b[1]], b];
}

/* 店內設備：收單 L2 起多咗 AI 螢幕；倉務 L2 有掃碼槍、L3 凍房門有溫度感應器；客服／收單 L3 寫字樓玻璃有落單 QR 牌；凍房用電 L2 有智能電錶 */
function aiDecoKey() { return ['ord', 'wh', 'cs', 'energy', 'drv'].map(id => lvlOf(G.s, id)).join('') + G.sc + (W3.spots ? W3.spots.desk.length : 0); }
function aiDeco() {
  if (!W3.shop || !W3.spots) return; const k = aiDecoKey(); if (W3.aiK === k && W3.aiG && W3.aiG.parent === W3.shop) return; W3.aiK = k;
  if (W3.aiG && W3.aiG.parent) W3.aiG.parent.remove(W3.aiG); const g = new THREE.Group(); W3.aiG = g; W3.shop.add(g);
  const L = id => lvlOf(G.s, id), scr = () => new THREE.MeshLambertMaterial({ color: 0x1b2a3a, emissive: 0x3f8fe0, emissiveIntensity: 0.55 });
  const flip = G.sc === 'solo' ? -1 : 1, dk = (d, lx, lz) => [d[0] + lx * flip, d[1] - 0.55 + lz * flip];   /* 枱面座標：枱喺座位前面 0.55 米，一人公司張枱轉咗 180 度 */
  if (L('ord') >= 2) W3.spots.desk.forEach(d => { const p = dk(d, -0.45, -0.2); box(g, 0.05, 0.06, 0.05, '#333', p[0], 0.79, p[1]); const m = box(g, 0.36, 0.24, 0.025, scr(), p[0], 0.85, p[1]); m.rotation.y = flip > 0 ? 0.25 : Math.PI + 0.25; });
  if (L('wh') >= 2) W3.spots.pick.slice(0, 4).forEach(p => { box(g, 0.08, 0.06, 0.18, '#f2c21b', p[0] - 0.55, 0.9, p[1] + 0.62); box(g, 0.05, 0.1, 0.05, '#222', p[0] - 0.55, 0.84, p[1] + 0.7); });
  if (L('wh') >= 3 && W3.coldDoor) { const c = W3.coldDoor; box(g, 0.22, 0.3, 0.06, '#e8e8e4', c[0] + 1.0, 1.55, c[1] + 0.04); box(g, 0.05, 0.05, 0.03, new THREE.MeshLambertMaterial({ color: 0x0a3, emissive: 0x2f2, emissiveIntensity: 1 }), c[0] + 1.0, 1.75, c[1] + 0.08); }
  if (L('energy') >= 2 && W3.coldDoor) { const c = W3.coldDoor; box(g, 0.3, 0.4, 0.08, '#cfd3d6', c[0] - 1.1, 1.4, c[1] + 0.05); box(g, 0.16, 0.08, 0.02, scr(), c[0] - 1.1, 1.62, c[1] + 0.1); }
  if ((L('cs') >= 2 || L('ord') >= 3) && W3.spots.desk[0]) { const d = W3.spots.desk[0]; const t = canvasTex(64, 80, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; const r = RNG(7); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (r() < 0.5 || (x < 2 && y < 2) || (x > 5 && y < 2) || (x < 2 && y > 5)) c.fillRect(4 + x * 7, 4 + y * 7, 7, 7); c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.fillText('掃碼落單', w / 2, 76); });
    const p = dk(d, 0.42, 0.24); box(g, 0.16, 0.02, 0.06, '#444', p[0], 0.79, p[1]); const m = plane(g, 0.14, 0.18, t, p[0], 0.9, p[1], true); m.material.side = THREE.DoubleSide; if (flip < 0) m.rotation.y = Math.PI; }
  shadowize(g);
}

/* 颱風：落雨線、天暗啲 */
function rainInit() {
  if (W3.rain) return; const N = 2600, pos = new Float32Array(N * 6), r = RNG(3);
  for (let i = 0; i < N; i++) { const x = (r() - 0.5) * 70, y = r() * 26, z = (r() - 0.5) * 70; pos.set([x, y, z, x - 0.15, y - 1.3, z + 0.08], i * 6); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  W3.rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xd8e4ef, transparent: true, opacity: 0.7 })); W3.rain.frustumCulled = false; W3.scene.add(W3.rain);
}
function rainStep(dt) {
  const on = G && G.stormDay !== undefined && G.day <= G.stormDay && !G.title; if (!on) { if (W3.rain) W3.rain.visible = false; return; }
  rainInit(); const R = W3.rain, c = W3.c; R.visible = true; R.position.set(c.tx, 0, c.tz);
  const a = R.geometry.attributes.position, p = a.array, fall = dt * 28;
  for (let i = 0; i < p.length; i += 6) { p[i + 1] -= fall; p[i + 4] -= fall; if (p[i + 4] < 0) { p[i + 1] += 26; p[i + 4] += 26; } }
  a.needsUpdate = true;
  W3.sun.intensity *= 0.45; W3.hemi.intensity *= 0.7; const sky = W3.scene.background; if (sky && sky.lerp) sky.lerp(new THREE.Color(0x5a6470), 0.55);
}

/* 街對面：對手店（鴻昌連鎖食材），招牌跟對手狀態變 */
function rivalKey() { const R = G.rv; return R ? R.br + '|' + R.ai + '|' + (R.shut ? 1 : 0) : ''; }
function rival3D() {
  if (!W3.street || !G.rv || G.title) return; const k = rivalKey(); if (W3.rvK === k && W3.rvG) return; W3.rvK = k;
  if (W3.rvG && W3.rvG.parent) W3.rvG.parent.remove(W3.rvG); const g = new THREE.Group(); W3.rvG = g; W3.street.add(g);
  const R = G.rv, x = UX0 + SLOT / 2 + 15, z = 13.95, W = 9;
  /* 門面：灰框、紅招牌、大閘 */
  box(g, W, 0.6, 0.35, '#9c2b23', x, 3.0, z - 0.1);
  const sg = plane(g, W - 0.4, 0.5, signTex(R.n, '#b5261e', '#fff4d6'), x, 3.3, z - 0.29, true); sg.rotation.y = Math.PI;
  const sub = plane(g, 4.2, 0.36, signTex(R.shut ? '暫停營業' : R.ai ? '24 小時 AI 落單' : '第 ' + R.br + ' 間分店', R.shut ? '#333' : '#f2c21b', R.shut ? '#fff' : '#222'), x, 2.45, z - 0.3, true); sub.rotation.y = Math.PI;
  box(g, W - 1.2, 2.3, 0.08, R.shut ? '#7d7a74' : '#a7acb2', x, 0, z + 0.05);
  for (let i = 0; i < Math.min(4, R.br - 2); i++) box(g, 1.1, 0.9, 1.1, ['#c9a46a', '#d8c39a', '#b0845a'][i % 3], x - W / 2 + 1.2 + i * 1.4, 0, z - 1.0);   /* 門口疊住啲貨：分店越多越多貨 */
  shadowize(g);
}
function v7Frame(dt, run) { if (!G || G.title && !W3.shop) return; try { aiDeco(); rival3D(); rainStep(run ? dt * Math.min(3, Math.max(1, Math.sqrt(G.speed || 1))) : dt * 0.2); } catch (e) { if (!W3.v7err) { W3.v7err = 1; console.warn('v7Frame', e); } } }

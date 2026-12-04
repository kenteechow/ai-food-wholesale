/* p_3d: 批發行場景。工廈街、倉（上落貨區、凍房、冷房、乾貨架、執貨枱、寫字樓）、凍車出車返車、員工按時間返工。
   座標同維修店一樣：馬路沿 x 軸；我哋嗰邊 z<0，門口向 +z；行人路 z 0–3，馬路 z 3–11。
   我哋單位喺 x ∈ [UX0, UX0 + W]，W 跟開局（DIM）。 */
const UX0 = 2, SLOT = 30, BLD_D = 22;
const DIM = { solo: { w: 10, d: 6.5, load: 3.2 }, family: { w: 18, d: 14, load: 7.8 }, mid: { w: 30, d: 21, load: 7.8 }, allai: { w: 30, d: 21, load: 7.8 } };
SIG.busX = -40;   /* 小巴站搬走，唔好擋住我哋上落貨 */

function concreteTex(w, d) {
  const k = 'cc' + w + 'x' + d; if (TEXC[k]) return TEXC[k];
  const r = RNG(19), t = canvasTex(256, 256, (g) => { g.fillStyle = '#b9b7b1'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(' + (r() < 0.5 ? '0,0,0,' : '255,255,255,') + (0.03 + r() * 0.04) + ')'; g.fillRect(r() * 256, r() * 256, 2 + r() * 5, 2 + r() * 5); } g.strokeStyle = 'rgba(60,60,60,.25)'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256); });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 4, d / 4); return TEXC[k] = t;
}
function panelTex(col) { const k = 'pn' + col; if (TEXC[k]) return TEXC[k]; const t = canvasTex(128, 128, (g) => { g.fillStyle = col; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(0,0,0,.08)'; for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 2, 128); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return TEXC[k] = t; }
function boardTex() {
  return TEXC.board || (TEXC.board = canvasTex(256, 160, (c, W, H) => { c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, W, H); c.strokeStyle = '#8a8f96'; c.lineWidth = 6; c.strokeRect(0, 0, W, H); c.fillStyle = '#1d3f8f'; c.font = 'bold 22px "Noto Sans HK",sans-serif'; c.fillText('今日送貨', 14, 32); c.font = '15px "Noto Sans HK",sans-serif'; c.fillStyle = '#333'; ['1 號車 荃灣 葵涌', '2 號車 深水埗 長沙灣', '3 號車 觀塘 九龍灣', '截單 23:00'].forEach((s, i) => c.fillText(s, 14, 62 + i * 24)); c.fillStyle = '#c0392b'; c.fillText('酒樓 07:00 前', 150, 62); }));
}
/* 凍車：車頭加凍櫃，櫃身有公司名 */
function truckSideTex(name, bl, bh, van) {
  const W = 512, H = Math.max(96, Math.round(W * bh / bl));
  return canvasTex(W, H, (g, w, h) => {
    g.fillStyle = '#f6f7f4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d3f8f'; g.fillRect(0, h * 0.8, w, h * 0.2); g.fillStyle = '#e07a2b'; g.fillRect(0, h * 0.76, w, h * 0.035);
    let fs = Math.round(h * (van ? 0.3 : 0.24)); const ff = '"Noto Sans HK","PingFang HK","Microsoft JhengHei",sans-serif';
    g.font = 'bold ' + fs + 'px ' + ff; while (g.measureText(name).width > w * 0.86 && fs > 10) { fs -= 2; g.font = 'bold ' + fs + 'px ' + ff; }
    g.fillStyle = '#1d3f8f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, w / 2, h * (van ? 0.42 : 0.38));
    g.font = Math.round(fs * 0.42) + 'px ' + ff; g.fillStyle = '#4a5468'; g.fillText(van ? '凍肉 · 冰鮮 · 乾貨' : '凍肉 · 冰鮮 · 乾貨 · 餐廳送貨', w / 2, h * (van ? 0.64 : 0.58));
    g.fillStyle = '#ffffff'; g.font = 'bold ' + Math.round(h * 0.11) + 'px ' + ff; g.fillText(van ? '' : '冷凍 −18°C', w / 2, h * 0.9);
  });
}
function truckBackTex() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#eef0ec'; g.fillRect(0, 0, w, h); g.strokeStyle = '#9aa0a6'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
    g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w / 2, h - 4); g.stroke();
    g.fillStyle = '#6d737a'; [[w / 2 - 14, h * 0.5], [w / 2 + 8, h * 0.5]].forEach(p => g.fillRect(p[0], p[1] - 14, 6, 28));
    g.fillStyle = '#2b2b2b'; g.fillRect(18, 10, 4, h - 20); g.fillRect(w - 22, 10, 4, h - 20);
  });
}
function wheel(c, x, z, r, wd) {
  const t = new THREE.Mesh(GEOs('cyl8'), mat('#1e1e20')); t.scale.set(r, wd, r); t.rotation.x = Math.PI / 2; t.position.set(x, r, z); c.add(t);
  const hb = new THREE.Mesh(GEOs('cyl8'), mat('#b9bcc0')); hb.scale.set(r * 0.5, 0.02, r * 0.5); hb.rotation.x = Math.PI / 2; hb.position.set(x, r, z + Math.sign(z) * (wd / 2 + 0.005)); c.add(hb);
}
function makeTruck(name, van, dry) {
  name = String(name).replace(/（.*?）/g, '');
  const c = new THREE.Group(), L = van ? 4.9 : 6.8, W = van ? 1.85 : 2.25, half = L / 2;
  const glass = mat('#22323f', { emissive: 0x0a1420, emissiveIntensity: 0.25 }), dark = '#26282c', white = '#f1f2ef', blue = '#1d3f8f';
  if (van) {
    /* 客貨 van（類似 Hiace）：短車頭、斜擋風玻璃、前面兩邊窗、後面封板印店名 */
    const bl = L - 0.25, bh = 1.55;
    const side = new THREE.MeshLambertMaterial({ map: truckSideTex(name, bl * 0.62, bh * 0.55, true) }), wm = mat(white);
    box(c, bl, bh - 0.3, W, wm, -0.08, 0.72, 0); { const x0 = -0.08 - bl / 2, x1 = -0.08 + bl / 2, fa = half - 0.85, ra = -half + 0.85, g = 0.4;   /* v0.13.1：轆拱，轆唔再埋喺車身入面 */
      [[x0, ra - g], [ra + g, fa - g], [fa + g, x1]].forEach(q => box(c, q[1] - q[0], 0.3, W, wm, (q[0] + q[1]) / 2, 0.42, 0)); }
    box(c, 0.35, 0.55, W - 0.1, wm, half - 0.2, 0.42, 0);   /* 車頭 */
    const ws = box(c, 0.05, 0.62, W - 0.24, glass, half - 0.42, 1.2, 0); ws.rotation.z = 0.35;
    [-1, 1].forEach(sd => { box(c, 0.95, 0.5, 0.02, glass, half - 1.05, 1.3, sd * (W / 2 + 0.005)); const p = new THREE.Mesh(geoBox(), side); p.scale.set(bl * 0.62, bh * 0.55, 0.02); p.position.set(-half + 0.25 + bl * 0.31, 0.42 + 0.18 + bh * 0.275, sd * (W / 2 + 0.006)); if (sd < 0) p.rotation.y = Math.PI; c.add(p); });
    box(c, 0.02, 0.9, 0.02, '#b8bbbf', half - 1.75, 0.55, W / 2 + 0.01);   /* 趟門線 */
    box(c, 0.16, 0.26, W, dark, half + 0.02, 0.3, 0); box(c, 0.16, 0.22, W, dark, -half - 0.02, 0.32, 0);
    [-1, 1].forEach(sd => box(c, 0.08, 0.18, 0.06, dark, half - 0.55, 1.2, sd * (W / 2 + 0.12)));
    [half - 0.85, -half + 0.85].forEach(x => [-1, 1].forEach(sd => wheel(c, x, sd * (W / 2 - 0.12), 0.33, 0.22)));
  } else {
    /* 5.5 噸凍車：車頭 1.75 米，凍櫃箱身 2.3 米高，凍櫃機喺箱頭頂，後面兩扇門，後軸雙轆 */
    const cabL = 1.75, bl = L - cabL - 0.12, bx = -half + bl / 2, by = 0.98, bh = 2.3;   /* v0.13.1：箱底高過轆頂（0.9），以前轆插入箱 */
    const side = new THREE.MeshLambertMaterial({ map: truckSideTex(name, bl, bh, false) }), back = new THREE.MeshLambertMaterial({ map: truckBackTex() }), wm = mat('#f4f5f2');
    const bm = new THREE.Mesh(geoBox(), [wm, back, wm, wm, side, side]); bm.scale.set(bl, bh, W); bm.position.set(bx, by + bh / 2, 0); c.add(bm);
    [-1, 1].forEach(sd => box(c, bl, 0.1, 0.04, '#9aa0a6', bx, by - 0.04, sd * (W / 2 + 0.01)));   /* 箱底邊 */
    [-half + 0.03, bx + bl / 2 - 0.03].forEach(x => [-1, 1].forEach(sd => box(c, 0.06, bh, 0.06, '#c9ccd0', x, by, sd * (W / 2 - 0.02))));   /* 角柱 */
    box(c, L - 0.5, 0.24, W - 1.3, dark, -0.1, 0.48, 0); box(c, bl - 0.2, 0.26, W - 1.1, dark, bx, 0.72, 0);   /* 車架（兩條大樑喺轆之間）同箱底副架 */
    /* 凍櫃機：箱頭頂、伸出喺車頭上面 */
    if (!dry) { box(c, 0.42, 0.72, 1.5, '#d5d8db', bx + bl / 2 + 0.2, by + bh - 0.95, 0); box(c, 0.02, 0.5, 1.2, '#3a3f44', bx + bl / 2 + 0.42, by + bh - 0.85, 0); }   /* 常溫貨車冇凍櫃機 */
    /* 車頭 */
    const cx = half - cabL / 2;
    box(c, cabL, 0.62, W - 0.04, white, cx, 0.95, 0); box(c, 0.36, 0.33, W - 0.04, white, half - 0.18, 0.62, 0); box(c, 0.4, 0.33, W - 0.04, white, half - cabL + 0.2, 0.62, 0); [-1, 1].forEach(sd => box(c, 1.0, 0.06, 0.3, dark, half - 0.85, 0.92, sd * (W / 2 - 0.15)));   /* v0.13.1：車頭下面留轆拱，前轆唔再插入車頭 */ box(c, cabL - 0.2, 0.92, W - 0.08, white, cx - 0.1, 1.57, 0);
    box(c, cabL - 0.1, 0.12, W - 0.02, blue, cx, 1.1, 0);   /* 藍色腰線 */
    box(c, 0.04, 0.72, W - 0.32, glass, half - 0.18, 1.66, 0);   /* 擋風玻璃 */
    [-1, 1].forEach(sd => { box(c, 0.75, 0.62, 0.02, glass, cx + 0.05, 1.68, sd * (W / 2 - 0.03)); box(c, 0.06, 0.06, 0.28, dark, half - 0.3, 1.95, sd * (W / 2 + 0.1)); box(c, 0.06, 0.34, 0.08, dark, half - 0.3, 1.62, sd * (W / 2 + 0.22)); box(c, 0.34, 0.06, 0.3, dark, half - cabL + 0.2, 0.45, sd * (W / 2 - 0.1)); });
    box(c, 0.75, 0.32, W - 0.3, '#e3e5e2', cx - 0.25, 2.49, 0);   /* 頂部導風罩 */
    box(c, 0.03, 0.34, 1.1, '#3a3d42', half + 0.005, 0.78, 0);   /* 水箱罩 */
    box(c, 0.18, 0.3, W, dark, half + 0.04, 0.33, 0); box(c, 0.14, 0.18, W - 0.2, dark, -half - 0.03, 0.42, 0);   /* 前後保險槓 */
    [-1, 1].forEach(sd => box(c, 1.05, 0.05, 0.62, dark, -half + 1.5, 0.92, sd * (W / 2 - 0.31)));   /* 後泥擋（喺雙轆頂、箱底下） */
    [-1, 1].forEach(sd => { wheel(c, half - 0.85, sd * (W / 2 - 0.15), 0.45, 0.26); wheel(c, -half + 1.5, sd * (W / 2 - 0.15), 0.45, 0.26); wheel(c, -half + 1.5, sd * (W / 2 - 0.45), 0.45, 0.26); });
  }
  const hl = new THREE.MeshLambertMaterial({ color: 0xffffee, emissive: 0xffffcc, emissiveIntensity: 0 }); W3.lamps.push(hl);
  [-1, 1].forEach(sd => box(c, 0.06, 0.16, 0.34, hl, half + 0.02, van ? 0.75 : 0.62, sd * (W / 2 - 0.3)));
  box(c, 0.04, 0.12, 0.45, '#f7f7f2', half + 0.06, van ? 0.48 : 0.36, 0); box(c, 0.04, 0.12, 0.45, '#f2c230', -half - 0.06, 0.45, 0);
  carLights(c, half);
  return c;
}

function crate(g, x, y, z, col) { box(g, 0.55, 0.3, 0.38, col, x, y, z); box(g, 0.5, 0.02, 0.33, '#00000022'.slice(0, 7), x, y + 0.29, z); }
function pallet(g, x, z, n, cols, seed) { box(g, 1.2, 0.14, 1.0, '#b08a5c', x, 0, z); const r = RNG(seed); for (let i = 0; i < n; i++) box(g, 1.1, 0.42, 0.9, pick2(r, cols), x, 0.14 + i * 0.44, z); }
function rack(g, x, z, len, seed) {
  const o = '#e2722b', bl = '#2f5f9f';
  for (let i = 0; i <= Math.round(len / 2.6); i++) { const xx = x - len / 2 + i * len / Math.round(len / 2.6); box(g, 0.08, 3.0, 0.9, bl, xx, 0, z); }
  [0.1, 1.05, 2.0].forEach(y => { box(g, len, 0.08, 0.06, o, x, y + 0.75, z - 0.42); box(g, len, 0.08, 0.06, o, x, y + 0.75, z + 0.42); goods(g, x, z, len - 0.3, 0.7, ['#c0392b', '#e9d6a5', '#2f6f8f', '#d9a441', '#6f9c6a', '#f1e6d6'], seed + Math.round(y * 3), 0.8).position.y = y + 0.83 + 0.35; });
}
function coldRoom(g, x, z, w, d, label, tint) {
  const pm = new THREE.MeshLambertMaterial({ map: panelTex(tint) }); pm.map.repeat.set(w / 1.2, 1);
  const pm2 = new THREE.MeshLambertMaterial({ map: panelTex(tint) }); pm2.map.repeat.set(d / 1.2, 1);
  const H = 3.0, t = 0.12;
  box(g, w, H, t, pm, x, 0.02, z - d / 2 + t / 2); box(g, t, H, d, pm2, x - w / 2 + t / 2, 0.02, z); box(g, t, H, d, pm2, x + w / 2 - t / 2, 0.02, z);
  box(g, (w - 1.4) / 2, H, t, pm, x - w / 2 + (w - 1.4) / 4, 0.02, z + d / 2 - t / 2); box(g, (w - 1.4) / 2, H, t, pm, x + w / 2 - (w - 1.4) / 4, 0.02, z + d / 2 - t / 2);
  box(g, 1.4, H - 2.3, t, pm, x, 2.32, z + d / 2 - t / 2);
  box(g, w, 0.12, d, mat('#eef3f6'), x, H, z);   /* 有頂：凍房係密封 */
  const sm = new THREE.MeshLambertMaterial({ color: 0x9fd0e8, transparent: true, opacity: 0.45, depthWrite: false }); for (let i = 0; i < 6; i++) box(g, 0.2, 2.26, 0.01, sm, x - 0.55 + i * 0.22, 0.04, z + d / 2 + 0.03);
  plane(g, 1.6, 0.42, txtTex('cr' + label, [label], '#1d3f8f', '#fff', 256, 64, 26), x, 2.68, z + d / 2 + 0.07, true);
  const lm = new THREE.MeshLambertMaterial({ color: 0x334455, emissive: 0xff3322, emissiveIntensity: 0.8 }); box(g, 0.08, 0.08, 0.02, lm, x + 0.95, 2.4, z + d / 2 + 0.07);
}
function chest(g, x, z) { box(g, 1.4, 0.85, 0.7, '#f2f4f5', x, 0, z); box(g, 1.38, 0.05, 0.68, '#d9dde0', x, 0.85, z); box(g, 0.3, 0.06, 0.04, '#8a9299', x, 0.75, z + 0.36); }
function desk(g, x, z, rot) {
  const d = new THREE.Group(); d.position.set(x, 0, z); d.rotation.y = rot || 0; g.add(d);
  box(d, 1.3, 0.05, 0.65, '#d8c7a6', 0, 0.74, 0); [-0.6, 0.6].forEach(sx => box(d, 0.05, 0.74, 0.6, '#8a8f96', sx, 0, 0));
  box(d, 0.5, 0.33, 0.04, '#222428', 0, 0.86, -0.18); box(d, 0.08, 0.1, 0.08, '#555', 0, 0.78, -0.18);
  const sc = mat('#5c7da8', { emissive: 0x2a4d7a, emissiveIntensity: 0.6 }); box(d, 0.46, 0.28, 0.01, sc, 0, 0.885, -0.155);
  box(d, 0.4, 0.02, 0.14, '#e6e6e2', 0, 0.78, 0.05); box(d, 0.16, 0.06, 0.2, '#2b2d31', 0.48, 0.78, -0.05);
  box(d, 0.45, 0.45, 0.45, '#3a3d42', 0, 0, 0.55);
  return d;
}

/* ---------- 街 ---------- */
function buildStreet() {
  const S = W3.scene, g = new THREE.Group(); S.add(g); W3.street = g;
  box(g, 260, 0.1, 260, '#7b7a75', 0, -0.12, 0);
  box(g, 200, 0.06, 8, '#4a4c50', 0, -0.03, 7);
  const pv = canvasTex(64, 64, (c) => { c.fillStyle = '#c8c3bb'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#bdb7ae'; c.fillRect(0, 0, 32, 32); c.fillRect(32, 32, 32, 32); c.strokeStyle = '#ddd8d0'; c.strokeRect(0, 0, 64, 64); }); pv.wrapS = pv.wrapT = THREE.RepeatWrapping; pv.repeat.set(100, 1.5);
  const pvm = new THREE.MeshLambertMaterial({ map: pv }); box(g, 200, 0.2, 3, pvm, 0, -0.02, 1.5); box(g, 200, 0.2, 3.2, pvm, 0, -0.02, 12.6);
  /* 雙黃線：我哋門口一段都係（上落貨一樣會食牛肉乾） */
  [3.25, 3.5, 10.5, 10.75].forEach(z => box(g, 200, 0.02, 0.1, '#d6b01c', 0, 0.035, z));
  for (let x = -96; x < 100; x += 6) { if (Math.abs(x + 10.8) < 4.6) continue; box(g, 2.4, 0.02, 0.12, '#d9dbd8', x, 0.035, 7); }
  zebra(g, -13.3, -8.3);
  /* 我哋嗰邊：工廈地舖（單位位置留空，由 buildShop 起） */
  const rr = RNG(91), IND = ['#b9bcc0', '#c8c4ba', '#a9b0b6', '#cfcac0', '#b4b0a6'];
  const side = (x0, x1) => { let x = x0; while (x < x1 - 4) { const w = Math.min(x1 - x, 8 + Math.floor(rr() * 5)); const nb = NEIGH[Math.floor(rr() * NEIGH.length)]; const sf = shopFace(nb, w - 0.3, Math.floor(rr() * 99)); sf.position.set(x + w / 2, 0, 0); g.add(sf); x += w; } };
  side(-98, UX0 - 0.02); side(UX0 + SLOT + 0.02, 98);
  { let x = -98; while (x < 98) { const w = 12 + Math.floor(rr() * 6), h = 3 * (8 + Math.floor(rr() * 6)), wall = pick2(rr, IND), sd = Math.floor(rr() * 999); const x1 = Math.min(98, x + w);
      if (!(x1 > UX0 && x < UX0 + SLOT)) { const ww = x1 - x - 0.3; const b = new THREE.Mesh(geoBox(), bldMats(wall, '#8a8f96', sd, ww, h, BLD_D)); b.scale.set(ww, h, BLD_D); b.position.set(x + (x1 - x) / 2, h / 2 + 3.6, -BLD_D / 2); g.add(b); bldReg(W3.bldN0 = W3.bldN0 || [], b, roofBits(g, x + (x1 - x) / 2, h + 3.6, -BLD_D / 2, ww, BLD_D, RNG(sd))); x = x1; }
      else x = UX0 + SLOT; } }
  /* 對面：工廈加地舖 */
  let x = -98;
  while (x < 98) {
    const w = 8 + Math.floor(rr() * 6), h = 3 * (7 + Math.floor(rr() * 8)), wall = pick2(rr, IND.concat(FACADE)), sd = Math.floor(rr() * 999);
    const b = new THREE.Mesh(geoBox(), bldMats(wall, pick2(rr, BANDS), sd, w - 0.3, h, 10)); b.scale.set(w - 0.3, h, 10); b.position.set(x + w / 2, h / 2 + 3.6, 19.2); g.add(b);
    bldReg(W3.bldS = W3.bldS || [], b, roofBits(g, x + w / 2, h + 3.6, 19.2, w - 0.3, 10, RNG(sd)));
    const sf = shopFace(NEIGH[Math.floor(rr() * NEIGH.length)], w - 0.3, Math.floor(rr() * 99)); sf.position.set(x + w / 2, 0, 14.2); sf.rotation.y = Math.PI; g.add(sf);
    x += w;
  }
  backRow(g, -BLD_D - 6.5, 12, 501); backRow(g, 30.4, 12, 777);
  (W3.bldN0 || []).forEach(b => (W3.bldS = W3.bldS || []).push(b));
  for (let lx = -90; lx <= 90; lx += 18) [2.7, 11.3].forEach((z, k) => streetLamp(g, lx + k * 9, z, k ? -1 : 1));
  box(g, 200, 0.24, 0.18, '#a9a7a2', 0, -0.02, 2.95); box(g, 200, 0.24, 0.18, '#a9a7a2', 0, -0.02, 11.05);
  { const rm = mat('#c3c7cc'), post = new THREE.InstancedMesh(geoBox(), rm, 400), q = new THREE.Object3D(); let n = 0;
    [[2.85, [[-96, -15], [-6, UX0 - 1], [UX0 + SLOT + 1, 96]]], [11.15, [[-96, -15], [-6, 96]]]].forEach(zz => { const z = zz[0]; zz[1].forEach(sg => { const L = sg[1] - sg[0], cx = (sg[0] + sg[1]) / 2; box(g, L, 0.06, 0.06, rm, cx, 1.02, z); box(g, L, 0.05, 0.05, rm, cx, 0.6, z); for (let xx = sg[0]; xx <= sg[1] && n < 400; xx += 1.5) { q.position.set(xx, 0.63, z); q.scale.set(0.07, 0.9, 0.07); q.updateMatrix(); post.setMatrixAt(n++, q.matrix); } }); });
    post.count = n; g.add(post); }
  buildSignals(g);
  const KIND = ['taxi', 'car', 'mini', 'car', 'taxi', 'car'], cols = ['#c0392b', '#f1e6d6', '#6f8fa8', '#e2b04a', '#c0392b', '#d98a6a'];
  for (let i = 0; i < 6; i++) {
    const dir = i % 2 ? -1 : 1, c = makeCar(KIND[i], cols[i]);
    c.rotation.y = dir > 0 ? 0 : Math.PI; c.position.set(-90 + i * 31, 0, dir > 0 ? 5 : 9); const vm = KIND[i] === 'mini' ? 10 : 11 + (i % 3) * 0.8; c.userData = { dir: dir, v: vm, vmax: vm, half: KIND[i] === 'mini' ? 2.7 : 2.15, kind: KIND[i] }; g.add(c); W3.cars.push(c);
  }
  for (let i = 0; i < 8; i++) { const f = makeFig(pick2(rr, CLOTH)); f.g.position.set(-60 + rr() * 120, 0.08, i % 2 ? 12.2 + rr() : 2.2 + rr() * 0.5); f.dir = rr() < 0.5 ? 1 : -1; f.v = 1.1 + rr() * 0.5; W3.scene.add(f.g); W3.peds.push(f); }
}

/* ---------- 我哋個倉 ---------- */
function shopKey() { return G.sc + '|' + G.s.staff.map(p => p.role[0]).join('') + '|' + G.s.veh.join(',') + '|' + (G.s.ai.wh ? G.s.ai.wh.lvl : 0) + '|' + (G.s.ai.ord ? G.s.ai.ord.lvl : 0); }
function buildShop() {
  if (W3.shop) { W3.scene.remove(W3.shop); }
  W3.lamps.length = W3.nStreetLamps; /* v0.17.2：舊車嘅「打燈佔位」一齊清走（以前由主選單開局、參觀隔籬返嚟會留低隱形佔位，條街永遠塞車） */ for (let i = W3.cars.length - 1; i >= 0; i--) if (W3.cars[i].userData.mk) W3.cars.splice(i, 1); (W3.vehs || []).forEach(v => { v.mk = null; const i = W3.cars.indexOf(v.m); if (i >= 0) W3.cars.splice(i, 1); if (v.m.parent) v.m.parent.remove(v.m); });
  const D = DIM[G.sc], W = D.w, Dd = D.d, g = new THREE.Group(); g.position.set(UX0 + W / 2, 0, 0); W3.scene.add(g); W3.shop = g; W3.key = shopKey();
  W3.shopPools = []; W3.figsW = []; W3.vehs = []; W3.bldN = [];
  /* 地、牆、前面閘口 */
  box(g, W, 0.12, Dd, new THREE.MeshLambertMaterial({ map: concreteTex(W, Dd), emissive: 0x404040, emissiveIntensity: 0.05 }), 0, -0.02, -Dd / 2);
  for (let x = -W / 2 + 2.9; x < W / 2 - 0.5 && G.s.veh.length > 1; x += 2.9) box(g, 0.1, 0.02, D.load - 0.6, '#e3c12b', x, 0.105, -D.load / 2 - 0.2);
  box(g, W, 0.02, 0.12, '#e3c12b', 0, 0.105, -D.load);
  const wm = new THREE.MeshLambertMaterial({ map: panelTex('#d8d6cf') }); wm.map.repeat.set(4, 1);
  box(g, W, 3.6, 0.2, wm, 0, 0, -Dd); box(g, 0.2, 3.6, Dd, wm, -W / 2 + 0.1, 0, -Dd / 2); box(g, 0.2, 3.6, Dd, wm, W / 2 - 0.1, 0, -Dd / 2);
  /* 門面（橫樑、招牌、捲閘箱）：由高角度望入去會擋住，預設收起，右下「門面」掣開返（bldFade 用 W3.cutObjs） */
  W3.cutObjs = [box(g, W, 0.5, 0.3, '#9a968e', 0, 3.1, -0.15), plane(g, Math.min(W - 1, 9), 0.42, signTex(shopName(), G.visit ? '#6b2f1d' : '#1d3f8f', '#fff'), 0, 3.36, 0.02, true), box(g, W, 0.12, 0.35, '#7d7a74', 0, 2.95, -0.25)]; W3.cutLow = []; W3.cutSt = null;
  /* 樓上：自己嗰幢工廈 */
  const h = 3 * 12, ob = new THREE.Mesh(geoBox(), bldMats('#bfc1c3', '#8a8f96', 333, SLOT - 0.3, h, BLD_D)); ob.scale.set(SLOT - 0.3, h, BLD_D); ob.position.set(SLOT / 2 - W / 2, h / 2 + 3.6, -BLD_D / 2); g.add(ob);
  bldReg(W3.bldN, ob, roofBits(g, SLOT / 2 - W / 2, h + 3.6, -BLD_D / 2, SLOT - 0.3, BLD_D, RNG(333))); W3.bldN[0].own = true;
  /* 單位唔夠 30 米闊：右邊補鄰舖 */
  /* 一人公司：600 呎單位泊唔落 van，泊喺大廈地下公用上落貨區（單位右邊） */
  const LB = G.sc === 'solo' ? 7.2 : 0;
  if (LB) { const x0 = W / 2 + 0.2; box(g, LB, 0.05, 7, '#8d8c86', x0 + LB / 2, 0, -3.5); box(g, 0.25, 4, 7, '#a9a7a0', x0 + LB - 0.12, 0, -3.5); box(g, LB, 4, 0.25, '#a9a7a0', x0 + LB / 2, 0, -7);
    [[x0 + 0.4, 0.1], [x0 + LB - 0.4, 0.1]].forEach(q => box(g, 0.12, 0.02, 6.4, '#e0b81c', q[0], 0.03, -3.6)); box(g, LB - 0.8, 0.02, 0.12, '#e0b81c', x0 + LB / 2, 0.03, -6.6);
    box(g, LB, 0.5, 0.3, '#9a968e', x0 + LB / 2, 3.6, -0.15); plane(g, 4, 0.4, signTex('上落貨區', '#2b2b2b', '#f2c21b'), x0 + LB / 2, 3.85, 0.02, true); }
  if (W < SLOT - 1) { let x = W / 2 + 0.2 + LB; const r = RNG(55); while (x < SLOT - W / 2 - 3) { const w = Math.min(SLOT - W / 2 - x, 7 + Math.floor(r() * 4)); const sf = shopFace(NEIGH[(2 + Math.floor(r() * 8)) % NEIGH.length], w - 0.3, Math.floor(r() * 99)); sf.position.set(x + w / 2, 0, 0); g.add(sf); x += w; } }
  /* 車位：車頭向街 */
  const nV = G.s.veh.length, bayX = i => LB ? W / 2 + 0.2 + 2.2 + i * 2.9 : -W / 2 + 1.5 + i * 2.9;
  /* v0.13.1：倉前泊得落幾多架（單位闊度、自己車位揀細）；多出嘅車泊附近停車場（每月租車位），3D 唔擺喺倉前，以前會塞入隔籬牆 */
  const fitN = LB ? 1 : Math.max(1, Math.floor((W - 1.5 - 1.4) / 2.9) + 1), showN = Math.min(fitN, typeof spaceOf === 'function' ? spaceOf(G.s).park : fitN); W3.bayFit = showN; W3.shopW = W;
  G.s.veh.forEach((k, i) => {
    const m = makeTruck(shopName(), k === 'van', k === 'dry'); m.rotation.y = -Math.PI / 2; const bx = bayX(i), bz = LB ? -3.2 : -D.load / 2 - 0.1;
    m.position.set(bx, 0, bz); g.add(m); m.userData = { dir: 1, v: 0, vmax: 8.5, half: k === 'van' ? 2.5 : 3.4, kind: 'truck', own: 1 };
    const remote = i >= showN; if (remote) m.visible = false;
    W3.vehs.push({ m: m, i: i, van: k === 'van', bay: [bx, bz], st: 'bay', t: 0, remote });
  });
  /* 後面：凍房、冷房（或者凍櫃）、貨架、執貨枱 */
  const zb = -D.load - 0.4, depth = Dd - D.load - 0.6;
  if (G.sc === 'solo') {
    [0, 1, 2, 3].forEach(i => chest(g, W / 2 - 1.0 - (i % 2) * 1.6, -0.9 - Math.floor(i / 2) * 1.0 - 0.2));
    rack(g, 1.0, -Dd + 0.6, 4.2, 3); W3.rk = null; W3.coldDoor = [W / 2 - 1.0, -0.9]; box(g, 1.6, 0.05, 0.8, '#c7ccd1', 0.2, 0.85, -3.4); box(g, 1.5, 0.85, 0.05, '#8a9299', 0.2, 0, -3.05);
    box(g, 0.4, 0.08, 0.35, '#e9e9e6', 0.6, 0.9, -3.4); crate(g, -0.1, 0.9, -3.4, '#2f6f8f');
    desk(g, W / 2 - 1.1, -Dd + 1.2, Math.PI);
    W3.spots = { desk: [[W / 2 - 1.1, -Dd + 1.75]], pick: [[0.2, -2.8], [1.0, -Dd + 1.4], [W / 2 - 1.0, -2.0], [W / 2 - 2.6, -2.0]], idle: [[-1, -1.5]] };
  } else {
    const cw = Math.min(6, W * 0.28), crw = Math.min(5, W * 0.22);
    coldRoom(g, -W / 2 + 0.3 + cw / 2, zb - depth / 2, cw, depth, '凍房 −18°C', '#eef2f4');
    coldRoom(g, -W / 2 + 0.6 + cw + crw / 2, zb - depth / 2, crw, depth * 0.75, '冷房 0–4°C', '#e6f0f2');
    const rx0 = -W / 2 + 1.2 + cw + crw, rx1 = W / 2 - (G.sc === 'family' ? 1 : 6.5), rl = rx1 - rx0;
    W3.rk = { x0: rx0, x1: rx1, zs: [], wx: W / 2 }; for (let z = zb - 2.6, k = 0; z > -Dd + 1; z -= 3.2, k++) { rack(g, rx0 + rl / 2, z, rl, 7 + k); W3.rk.zs.push(z); }   /* W3.rk：人物繞貨架用（v0.7） */
    W3.coldDoor = [-W / 2 + 0.3 + cw / 2, zb];
    const tz = -D.load - 0.2 - 1.0, tx0 = rx0 + 0.5;
    W3.spots = { pick: [], desk: [], idle: [] };
    for (let i = 0; i < Math.min(4, Math.ceil(G.s.staff.filter(p => p.role === 'picker').length / 2) + 1); i++) {
      const tx = tx0 + i * 2.4; box(g, 1.8, 0.05, 0.8, '#c7ccd1', tx, 0.85, tz); box(g, 1.7, 0.85, 0.05, '#8a9299', tx, 0, tz + 0.35);
      box(g, 0.45, 0.08, 0.38, '#e9e9e6', tx + 0.5, 0.9, tz); crate(g, tx - 0.3, 0.9, tz, ['#2f6f8f', '#c0392b', '#d9a441'][i % 3]); W3.spots.pick.push([tx, tz - 0.6]);
    }
    W3.spots.pick.push([-W / 2 + 0.3 + cw / 2, zb + 0.3], [-W / 2 + 0.6 + cw + crw / 2, zb - depth * 0.25 + 0.3 + depth * 0.375 - depth * 0.375]);
    for (let z = zb - 4.2; z > -Dd + 1; z -= 3.2) W3.spots.pick.push([rx0 + rl * 0.3, z], [rx0 + rl * 0.7, z]);
    pallet(g, rx0 + 0.8, zb - 0.1 + 0.2, 3, ['#c9a46a', '#d8c39a', '#b0845a'], 3); pallet(g, tx0 + 9.6 > rx1 ? rx0 + 2.4 : tx0 + 9.6, tz, 2, ['#e9e2cf', '#c9a46a'], 9);
    /* 寫字樓：右邊玻璃間隔 */
    const ow = G.sc === 'family' ? Math.min(5.5, W - (G.s.veh.length * 2.9) - 0.6) : 6.0, ox = W / 2 - ow / 2 - 0.2, oz = G.sc === 'family' ? -D.load / 2 - 0.4 : -Dd + 3.6, od = G.sc === 'family' ? D.load - 1.2 : 6.6;
    box(g, ow, 2.4, 0.04, glassM(), ox, 0.1, oz + od / 2); box(g, 0.04, 2.4, od, glassM(), ox - ow / 2, 0.1, oz);
    box(g, ow, 0.03, od, '#c9b48e', ox, 0.105, oz);
    const office = G.s.staff.filter(p => ROLES[p.role].pool === 'office').length + 1, nd = Math.min(office, Math.floor(ow / 1.4) * Math.max(1, Math.floor(od / 1.8)));
    for (let i = 0; i < nd; i++) { const cx = ox - ow / 2 + 0.85 + (i % Math.floor(ow / 1.4)) * 1.4, cz = oz + od / 2 - 0.9 - Math.floor(i / Math.floor(ow / 1.4)) * 1.8; desk(g, cx, cz, 0); W3.spots.desk.push([cx, cz + 0.55]); }
    plane(g, 1.5, 0.95, boardTex(), ox + ow / 2 - 0.32, 1.6, oz, false).rotation.y = -Math.PI / 2;
    box(g, 0.4, 0.3, 0.35, '#e6e6e2', ox + ow / 2 - 0.5, 0.74, oz - od / 2 + 0.4); box(g, 0.6, 0.74, 0.45, '#8a8f96', ox + ow / 2 - 0.5, 0, oz - od / 2 + 0.4);   /* 傳真機 */
    W3.spots.idle.push([ox - ow / 2 - 1, oz]);
  }
  /* 室內燈 */
  const nL = Math.max(1, Math.round(W / 8));
  W3.inLights = [];
  for (let i = 0; i < nL; i++) { const pl = new THREE.PointLight(0xf4f8ff, 0, 18, 1.6); pl.position.set(-W / 2 + (i + 0.5) * W / nL, 3.2, -Dd * 0.55); g.add(pl); W3.inLights.push(pl); }   /* 光管唔畫（冇天花會浮喺半空），只留燈光 */
  lightPool(g, 0, 0.14, 1.4, W, 3.2, 0xfff0d8, 0.35, W3.shopPools);
  /* v0.8.6 光管：用戶「晚上店内開燈不太明顯」。屋頂鋼樑（左右牆之間）掛住一排排光管（有吊線，唔會浮喺半空）；
     夜晚光管發光、地下每排光管下面有一條光帶、室內燈同地板跟住光（update3D 入面 W3.tubes／W3.floorM） */
  W3.tubes = []; const tubeM = new THREE.MeshLambertMaterial({ color: 0xe9ecee, emissive: 0xfff6e0, emissiveIntensity: 0 }), houseM = new THREE.MeshLambertMaterial({ color: 0xdfe3e6, emissive: 0xfff1d6, emissiveIntensity: 0 }); houseM.k = 0.55; W3.tubes.push(tubeM, houseM);
  const nB = Math.max(2, Math.round((Dd - 1.5) / 3.4)), nF = Math.max(2, Math.round(W / 3.2));
  for (let b = 0; b < nB; b++) { const zb2 = -1.2 - (b + 0.5) * (Dd - 1.8) / nB;
    box(g, W - 0.3, 0.06, 0.06, '#a3a9ae', 0, 3.5, zb2);
    for (let f = 0; f < nF; f++) { const xf = -W / 2 + (f + 0.5) * W / nF;
      box(g, 1.3, 0.05, 0.16, houseM, xf, 3.24, zb2); box(g, 1.2, 0.04, 0.07, tubeM, xf, 3.2, zb2);
      box(g, 0.012, 0.21, 0.012, '#5d6368', xf - 0.5, 3.29, zb2); box(g, 0.012, 0.21, 0.012, '#5d6368', xf + 0.5, 3.29, zb2);
      lightPool(g, xf, 0.13 + 0.002 * f, zb2, 3.0, 2.6, 0xfff0d2, 0.34, W3.shopPools); } }
  W3.floorM = g.children[0].material;
  /* 人 */
  G.s.staff.forEach((p, i) => { const f = staffFig(p, i); f.p = p; g.add(f.g); W3.figsW.push(f); f.g.position.set(staffHome(f)[0], 0.12, staffHome(f)[1]); });
  const of = ownerFig(); of.owner = 1; of.p = { name: '你（老闆）', role: 'owner' }; g.add(of.g); W3.figsW.push(of); of.g.position.set(0, 0.12, -1.5);
  shadowize(g);
}
const ROLECOL = { clerk: ['#d8c9a3', null], sales: ['#3f5f7d', null], buyer: ['#6f9c6a', null], acct: ['#8a6fae', null], picker: ['#2f6f8f', '#1e2a38'], driver: ['#c46a52', null], helper: ['#d9a441', null] };
function staffFig(p, i) { const c = ROLECOL[p.role] || ['#888', null]; const f = makeFig(c[0], c[1], p.role === 'picker' || p.role === 'driver' || p.role === 'helper' ? { male: i % 3 !== 0, style: i % 3 ? 'short' : 'pony' } : {}); f.idx = i; return f; }
function staffHome(f) { const s = W3.spots; if (!s) return [0, -1]; const r = f.p.role; if (ROLES[r] && ROLES[r].pool === 'office') return s.desk[f.idx % Math.max(1, s.desk.length)] || s.idle[0]; if (r === 'picker') return s.pick[f.idx % s.pick.length]; return s.idle[0] || [0, -1.5]; }

/* 邊個而家返緊工、做緊咩（純顯示，唔影響錢） */
function onShift(role, t) {
  if (role === 'clerk') return t >= 780 && t < 1380;
  if (role === 'acct' || role === 'buyer' || role === 'sales') return t >= 540 && t < 1080;
  if (role === 'picker') return t >= 1320 || t < 300;
  if (role === 'driver' || role === 'helper') { const a = typeof loadStart === 'function' ? loadStart() : 255; return t >= a && t < a + 495; }
  return true;
}
function ownerTask(t) {
  if (G.sc !== 'solo') return t >= 540 && t < 1260 ? 'office' : null;
  if (t >= 270 && t < 720) return 'drive'; if (t >= 1380 || t < 180) return 'pick'; if (t >= 840 && t < 1380) return 'office'; if (t >= 720 && t < 840) return 'office'; return null;
}

/* v0.5.1 車隊行為：
   出車：車頭向街泊 → 慢慢駛到行人路前停低睇車 → 條線前後清、而且冇其他自己車喺附近轉彎或者倒車，先轉彎入線（轉彎期間佔位，後面車會停）→ 跟交通燈行。
   返倉：按各自返倉時間喺倉門口西面出現 → 去到車位前面停低 → 打燈倒後入位（佔住條線）→ 倒直入車位。
   遊戲 1× 一日 120 秒，真實速度會趕唔切出車時間，所以落後排程就會加快（kfast，最多 7 倍）；
   時間一下跳好遠（跳到重點、示範快進）就直接擺返啱嘅位。 */
const VEH_SP = { pull: 2, look: 0.6, turn: 4, wait: 0.8, rev: 2.5, rev2: 1.5 };
function vehK(ref) { const late = (G.t - ref + 1440) % 1440; return late > 720 ? 1 : 1 + clamp((late - 3) / 5, 0, 6); }
function vehArc(v) { const wx = W3.shop.position.x, half = v.m.userData.half, R = 5 - (0.2 - half); return [wx + v.bay[0] - 4, wx + v.bay[0] + R + 4]; }
function vehConflict(v) { const a = vehArc(v); return W3.vehs.some(o => o !== v && (o.st === 'turn' || o.st === 'rev' || (o.st === 'back' && o.m.userData.stopX !== undefined)) && (() => { const b = vehArc(o); return b[0] < a[1] && a[0] < b[1]; })()); }
/* 條線有冇位：[x0, x1] 呢段冇車身，後面嚟緊嘅車夠距離剎停（停緊或者好慢嘅唔計） */
function vehLaneClear(x0, x1, self) { return !W3.cars.some(c => { if (c === self || c.userData.dir <= 0) return false; const h = c.userData.half || 2, d0 = lapX(x0, c.position.x), d1 = lapX(x1, c.position.x), v = c.userData.v || 0;
  if (d0 > -h && d1 < h) return true; if (d0 <= -h && d0 > -h - (v * v) / 8 - 4 && v > 1.5) return true; return false; }); }
function vehToStreet(m) { const wx = W3.shop.position.x; if (m.parent === W3.shop) { W3.shop.remove(m); W3.street.add(m); m.position.x += wx; } }
function vehToShop(m) { const wx = W3.shop.position.x; if (m.parent !== W3.shop) { if (m.parent) m.parent.remove(m); W3.shop.add(m); m.position.x -= wx; } }
/* 打燈示意：喺條線放一個睇唔到嘅「佔位」，後面嚟嘅車會停低讓車（香港司機多數會讓貨車出） */
function vehMark(v, on) { const wx = W3.shop.position.x;
  if (on && !v.mk) { v.mk = new THREE.Object3D(); v.mk.userData = { dir: 1, v: 0, half: 1, hold: 1, mk: 1, owner: v }; v.mk.position.x = wx + v.bay[0] - 6; W3.cars.push(v.mk); }
  if (!on && v.mk) { const i = W3.cars.indexOf(v.mk); if (i >= 0) W3.cars.splice(i, 1); v.mk = null; } }
function vehZoneEmpty(x0, x1, self) { return !W3.cars.some(c => { if (c === self || c.userData.mk || c.userData.dir <= 0) return false; const h = c.userData.half || 2; return lapX(x0, c.position.x) > -h && lapX(x1, c.position.x) < h; }); }
function vehOffRoad(m) { const i = W3.cars.indexOf(m); if (i >= 0) W3.cars.splice(i, 1); m.userData.hold = 0; m.userData.stopX = undefined; }
function vehReset(v, out) {
  const m = v.m; vehOffRoad(m); vehToShop(m); vehMark(v, false);
  if (out) { m.visible = false; v.st = 'out'; } else { m.visible = true; m.position.set(v.bay[0], 0, v.bay[1]); m.rotation.y = -Math.PI / 2; v.st = 'bay'; }
}
function vehStep(dt, sp) {
  if (!W3.vehs || !W3.shop) return; const wx = W3.shop.position.x, t = G.t, base = dt * Math.max(0.6, sp);
  W3.vehs.forEach(v => {
    if (v.remote) { v.m.visible = false; return; }   /* 泊喺停車場嘅車 */
    const m = v.m, u = m.userData, half = u.half; let pl = G.plan ? (G.plan.trucks.find(t => t.vi === v.i) || (G.plan.trucks[0] && G.plan.trucks[0].vi === undefined ? G.plan.trucks[v.i] : null)) : null; if (pl && pl.hire) pl = null;   /* 日租車唔係自己架車 */
    const dep = pl ? pl.dep : DEP0 + v.i * 4, ret = pl ? pl.ret : 690;
    const out = !!(pl && pl.stops.length && t >= dep && t < ret);
    u.ownV = 1;
    if (v.lastT !== undefined && Math.abs(((t - v.lastT + 720 + 1440) % 1440) - 720) > 20 + G.speed * 2) vehReset(v, out);
    v.lastT = t;
    const zc = 0.2 - half, R = 5 - zc, bxw = wx + v.bay[0];
    const going = v.st === 'pull' || v.st === 'look' || v.st === 'turn', dts = base * vehK(going ? dep : ret);
    if (v.st === 'bay') { if (out) v.st = 'pull'; }
    else if (v.st === 'pull') {   /* 向前駛到行人路邊 */
      m.position.z = Math.min(zc, m.position.z + VEH_SP.pull * dts); if (m.position.z >= zc - 0.01) { v.st = 'look'; v.wait = 0; }
    } else if (v.st === 'look') {   /* 停低睇車，條線清、冇自己車喺隔籬轉彎先出 */
      v.wait += dts; const go = !vehConflict(v); vehMark(v, go && v.wait > VEH_SP.look * 0.5);
      if (go && v.wait > VEH_SP.look && vehZoneEmpty(bxw - 3, bxw + R + half * 0.6, m)) { vehMark(v, false); vehToStreet(m); u.dir = 1; u.v = 0; u.hold = 1; W3.cars.push(m); v.st = 'turn'; v.th = 0; }
    } else if (v.st === 'turn') {   /* 四分一圓轉入東行線 */
      v.th = Math.min(Math.PI / 2, v.th + dts * VEH_SP.turn / R); const th = v.th;
      m.position.x = bxw + R * (1 - Math.cos(th)); m.position.z = zc + R * Math.sin(th); m.rotation.y = -Math.PI / 2 + th;
      if (th >= Math.PI / 2 - 1e-3) { m.position.z = 5; m.rotation.y = 0; u.hold = 0; u.v = 4; u.vmax = 13; v.st = 'road'; }
    } else if (v.st === 'road') { if (m.position.x > 84 || m.position.x < bxw - 20) { vehOffRoad(m); m.visible = false; v.st = 'out'; } }
    else if (v.st === 'out') {
      if (!out && (t >= ret || t < dep)) { const sx = bxw - 42; if (vehLaneClear(sx - half - 2, sx + half + 8, m)) { vehToStreet(m); m.visible = true; m.position.set(sx, 0, 5); m.rotation.y = 0; u.dir = 1; u.v = 9; u.vmax = 12; u.hold = 0; W3.cars.push(m); v.st = 'back'; } }
    } else if (v.st === 'back') {   /* 去到車位前面，冇人喺隔籬轉彎就停低準備倒車；唔得就兜多個圈 */
      const tx = bxw + R, d = lapX(m.position.x, tx);
      if (u.stopX === undefined && d > 0 && d < 45 && !vehConflict(v)) u.stopX = tx;
      if (u.stopX !== undefined && d < -3) u.stopX = undefined;
      if (u.stopX !== undefined && Math.abs(d) < 0.5 && u.v < 0.4) { u.hold = 1; u.v = 0; u.stopX = undefined; m.position.x = tx; v.st = 'rev'; v.th = Math.PI / 2; v.wait = 0; }
      if (m.position.x > 84) m.position.x = bxw - 42;   /* 兜圈：由西面再嚟 */
    } else if (v.st === 'rev') {   /* 打燈停一陣，再沿四分一圓倒後 */
      const k = base * vehK(ret); v.wait += k; if (v.wait < VEH_SP.wait) return;
      v.th = Math.max(0, v.th - k * VEH_SP.rev / R); const th = v.th;
      m.position.x = bxw + R * (1 - Math.cos(th)); m.position.z = zc + R * Math.sin(th); m.rotation.y = -Math.PI / 2 + th;
      if (th <= 1e-3) { vehOffRoad(m); vehToShop(m); m.position.set(v.bay[0], 0, zc); m.rotation.y = -Math.PI / 2; v.st = 'rev2'; }
    } else if (v.st === 'rev2') {   /* 倒直入位 */
      m.position.z = Math.max(v.bay[1], m.position.z - VEH_SP.rev2 * base * vehK(ret)); if (m.position.z <= v.bay[1] + 0.01) { m.position.z = v.bay[1]; v.st = 'bay'; }
    }
  });
}
/* 員工：返工就喺自己區域行嚟行去，倉務攞住箱；放工就收埋 */
function figsStep(dt, sp, run) {
  const t = G.t, s = W3.spots; if (!s || !W3.figsW) return;
  W3.figsW.forEach((f, k) => {
    let on, zone;
    if (f.owner) { const tk = ownerTask(t); on = !!tk; zone = tk === 'pick' ? 'pick' : tk === 'drive' ? 'drive' : 'office'; }
    else { on = onShift(f.p.role, t) && !(G.restToday && G.restToday[f.p.name]); zone = f.p.role === 'picker' ? 'pick' : f.p.role === 'driver' || f.p.role === 'helper' ? 'drive' : 'office'; }
    if (zone === 'drive') { const v = W3.vehs[(f.owner ? 0 : f.idx) % Math.max(1, W3.vehs.length)]; if (!v || v.st !== 'bay') on = false; else if (!f.path || !f.path.length) f.path = [[v.bay[0] + 1.4, v.bay[1] + 0.5]]; }
    f.g.visible = on; if (!on) { f.path = null; return; }
    if (!f.path || !f.path.length) {
      if (zone === 'office') { const h = f.owner ? (s.desk[s.desk.length - 1] || s.idle[0]) : staffHome(f); f.path = [h]; f.sit = 1; }
      else { const pts = s.pick, r = RNG(Math.floor(t / 7) * 31 + k * 7); f.path = rkRoute([f.g.position.x, f.g.position.z], pts[Math.floor(r() * pts.length)]); f.sit = 0; f.dwell = 2 + r() * 4; }
    }
    const P = f.g.position, tg = f.path[0], dx = tg[0] - P.x, dz = tg[1] - P.z, L = Math.hypot(dx, dz), step = 1.25 * dt * (run ? Math.min(2, 0.6 + Math.sqrt(sp) * 0.4) : 0);
    if (L > 0.05 && step > 0) { const st = Math.min(L, step); P.x += dx / L * st; P.z += dz / L * st; figWalk(f, st); figFace(f, dx, dz, dt); }
    else { figStand(f); if (f.sit) figFace(f, 0, -1, dt); else { f.dwell = (f.dwell || 0) - dt * (run ? 1 : 0); if (f.dwell <= 0) f.path.shift(); } }
    if (zone === 'pick') { if (!f.item) { f.item = new THREE.Group(); box(f.item, 0.45, 0.25, 0.32, '#2f6f8f', 0, 0, 0); f.item.position.set(0, 0.5, 0.25); f.g.add(f.item); } f.item.visible = L > 0.05; f.larm.rotation.x = L > 0.05 ? -1.1 : f.larm.rotation.x; f.rarm.rotation.x = L > 0.05 ? -1.1 : f.rarm.rotation.x; }
    if (zone === 'office' && L <= 0.05 && run) { f.ph += dt * 5; f.larm.rotation.x = -1.0 + Math.sin(f.ph) * 0.1; f.rarm.rotation.x = -1.0 + Math.cos(f.ph * 1.3) * 0.1; }
  });
}
function update3D(dt, run) {
  if (!W3.ok || !G) return;
  if (!W3.shop || W3.key !== shopKey()) buildShop();
  const sp = run ? Math.min(4, Math.sqrt(G.speed)) : 0, f = daylight(G.t), night = 1 - f;
  const sky = new THREE.Color(0x101624).lerp(new THREE.Color(0xdfe6ec), f); W3.scene.background = sky; W3.scene.fog.color = sky;
  W3.sun.intensity = 0.12 + 0.66 * f; W3.sun.color.setHex(f > 0.3 ? 0xfffaf2 : 0x9fb4d8); W3.hemi.intensity = 0.16 + 0.36 * f; W3.fill.intensity = 0.05 + 0.25 * f;
  if (G.show) W3.c.yaw += dt * 0.06;
  W3.lamps.forEach(m => m.emissiveIntensity = night > 0.5 ? (night - 0.5) * 2 : 0); (W3.plights || []).forEach(p => p.intensity = night > 0.5 ? (night - 0.5) * 1.6 : 0);
  /* 批發行通宵執貨（22:00–05:00），所以夜晚一定開燈；室內燈夜晚強啲，光管同地板跟住發光 */
  const lit = 0.35 + 0.65 * night; (W3.inLights || []).forEach(p => { p.intensity = 0.2 + 0.95 * night; p.color.setHex(0xfff2dd); p.distance = 22; });
  (W3.tubes || []).forEach(m => m.emissiveIntensity = lit * (m.k || 1)); if (W3.floorM) W3.floorM.emissiveIntensity = 0.05 + 0.14 * night;
  { const nl = night > 0.45 ? Math.min(1, (night - 0.45) * 2.2) : 0; (W3.pools || []).concat(W3.shopPools || []).forEach(p => { p.m.opacity = p.op * nl; p.mesh.visible = nl > 0.01; }); }
  W3.shF = (W3.shF || 0) + 1; W3.sun.castShadow = f > 0.2; if (W3.shF % 3 === 0) W3.r.shadowMap.needsUpdate = true;
  trafficStep(dt * sp, dt, sp); vehStep(dt, sp); figsStep(dt, sp, run);
  camKeys(dt); clampCam(); const c = camSmooth(dt), cp = Math.cos(c.pitch);
  W3.cam.position.set(c.tx + c.dist * Math.sin(c.yaw) * cp, c.dist * Math.sin(c.pitch), c.tz + c.dist * Math.cos(c.yaw) * cp); W3.cam.lookAt(c.tx, 0.8, c.tz);
  bldFade(); if (typeof v7Frame === 'function') v7Frame(dt, run);
  W3.r.render(W3.scene, W3.cam);
}
/* 撳員工：講佢做緊咩 */
const _rc = window.THREE ? new THREE.Raycaster() : null, _mv = window.THREE ? new THREE.Vector2() : null;
function pickFig(x, y) {
  if (!W3.figsW) return null; _mv.set(x / window.innerWidth * 2 - 1, -(y / window.innerHeight) * 2 + 1); _rc.setFromCamera(_mv, W3.cam);
  let best = null, bd = 1e9; W3.figsW.forEach(f => { if (!f.g.visible) return; const hit = _rc.intersectObject(f.g, true)[0]; if (hit && hit.distance < bd) { bd = hit.distance; best = f; } });
  return best;
}
function camFocus() { if (!W3.ok || !W3.c) return; const D = DIM[G.sc]; Object.assign(W3.c, { tx: UX0 + D.w / 2, tz: -D.d / 2 + 2, yaw: 0.35, pitch: 0.9, dist: Math.max(16, D.w * 1.05) }); W3.cv = null; CAMLIM.x0 = -40; CAMLIM.z0 = -D.d - 2; CAMLIM.d1 = Math.max(36, D.w * 1.6); }

/* 開 3D（由維修店 init3D 改：霧遠啲，因為中型分銷商地廠闊 30 米） */
function init3D() {
  if (!window.THREE) return false;
  const cv = document.getElementById('cv');
  let r; try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
  r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  W3.r = r; W3.scene = new THREE.Scene(); W3.cam = new THREE.PerspectiveCamera(42, 1, 0.3, 420);
  W3.scene.fog = new THREE.Fog(0xdfe6ec, 85, 170);
  W3.hemi = new THREE.HemisphereLight(0xffffff, 0x8a8f96, 0.75); W3.scene.add(W3.hemi);
  W3.sun = new THREE.DirectionalLight(0xfffaf2, 0.9); W3.sun.position.set(26, 34, 30); W3.scene.add(W3.sun);
  W3.fill = new THREE.DirectionalLight(0xe8eef5, 0.25); W3.fill.position.set(-20, 30, -40); W3.scene.add(W3.fill);
  W3.sun.castShadow = true; W3.sun.shadow.mapSize.set(2048, 2048); { const sc = W3.sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 170; sc.updateProjectionMatrix(); }
  W3.sun.shadow.bias = -0.0008; W3.sun.target.position.set(10, 0, -6); W3.scene.add(W3.sun.target); r.shadowMap.autoUpdate = false;
  W3.c = { tx: 8, tz: -4, yaw: 0.35, pitch: 0.9, dist: 22 };
  buildStreet(); streetMark(); shadowize(W3.street); W3.peds.forEach(p => shadowize(p.g)); bindCam(cv);
  resize3D(); W3.ok = true; return true;
}
function resize3D() { if (!W3.r) return; const w = window.innerWidth, h = window.innerHeight; W3.r.setSize(w, h, false); W3.cam.aspect = w / h; W3.cam.updateProjectionMatrix(); }
function gpuName() { try { const gl = W3.r.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '睇唔到'; } catch (e) { return '睇唔到'; } }

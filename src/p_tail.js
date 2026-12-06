/* p_tail: 啟動。冇 three.js（CDN 擋咗）都照開主選單同沙盒，只係冇 3D。 */
/* v0.27.0：街道數據壓縮咗（build.py），開遊戲前先解壓（DecompressionStream，2023 年後嘅 Chrome、Edge、Safari 16.4、Firefox 113 都有） */
async function osmUnzip(b64) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const st = new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip')); return JSON.parse(await new Response(st).text()); }
(async function boot() {
  if (typeof OSMD_Z === 'string' && !OSMD) { try { OSMD = await osmUnzip(OSMD_Z); } catch (e) { console.warn('地圖數據解唔到（瀏覽器太舊？）', e); } }
  try { if (window.THREE) init3D(); } catch (e) { console.warn('3D 開唔到', e); W3.ok = false; }
  showTitle();
  window.addEventListener('resize', () => { if (W3.ok) resize3D(); });
})();

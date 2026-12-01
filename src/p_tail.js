/* p_tail: 啟動。冇 three.js（CDN 擋咗）都照開主選單同沙盒，只係冇 3D。 */
(function boot() {
  try { if (window.THREE) init3D(); } catch (e) { console.warn('3D 開唔到', e); W3.ok = false; }
  showTitle();
  window.addEventListener('resize', () => { if (W3.ok) resize3D(); });
})();

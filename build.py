#!/usr/bin/env python3
"""合併 src/ 成單一 HTML。dist/index.html 畀 Artifact，dist/standalone.html 畀瀏覽器同 GitHub Pages（v0.1 兩個一樣）。"""
import os
ROOT = os.path.dirname(os.path.abspath(__file__))
JS = ['p_consts.js', 'p_depts.js', 'p_engine.js', 'p_3dbase.js', 'p_3d.js', 'p_game.js', 'p_ui.js', 'p_ai.js', 'p_events.js', 'p_hands.js', 'p_demo.js', 'p_v06.js', 'p_v07a.js', 'p_v07b.js', 'p_v07c.js', 'p_v07d.js', 'p_v07_3d.js', 'p_v08.js', 'p_osm.js', 'p_map.js', 'p_v09.js', 'p_v10.js', 'p_v11.js', 'p_v12.js', 'p_v13.js', 'p_v14.js', 'p_v15.js', 'p_v16.js', 'p_v17.js', 'p_v18.js', 'p_v19.js', 'p_v20.js', 'p_v21.js', 'p_v22.js', 'p_i18n.js', 'p_sound.js', 'p_sandbox.js', 'p_v23.js', 'p_hosimg.js', 'p_v24.js', 'p_v25.js', 'p_v26.js', 'p_tail.js']
CSS = ['base.css', 'p_new.css']
rd = lambda f: open(os.path.join(ROOT, 'src', f), encoding='utf-8').read()
html = rd('shell.html').replace('/*CSS*/', '\n'.join(rd(f) for f in CSS)).replace('/*JS*/', '\n'.join(rd(f) for f in JS))
os.makedirs(os.path.join(ROOT, 'dist'), exist_ok=True)
for name in ('index.html', 'standalone.html'):
    open(os.path.join(ROOT, 'dist', name), 'w', encoding='utf-8').write(html)
import shutil
sd = os.path.join(ROOT, 'src', 'sound'); dd = os.path.join(ROOT, 'dist', 'sound')
if os.path.isdir(sd):
    shutil.rmtree(dd, ignore_errors=True); shutil.copytree(sd, dd)
print('built', len(html), 'bytes')

"""由 OpenStreetMap 數據（mapdata/hk_map.json，用 Overpass 攞、喺瀏覽器整理過）生成 src/p_osm.js。
數據 © OpenStreetMap contributors，ODbL 授權；遊戲入面要顯示出處。"""
import json, os
here = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(here, 'hk_map.json')   # 全港數據（2026-12，Overpass）
D = json.load(open(src, encoding='utf-8'))
out = os.path.join(here, '..', 'src', 'p_osm.js')
with open(out, 'w', encoding='utf-8') as f:
    f.write('/* p_osm：全港真實街道、海岸線、公園、十八區界線（OpenStreetMap，ODbL）。由 tools/make_osm.py 生成，唔好手改。\n')
    f.write('   N：路口座標（1e-5 度，差分）；E：[起點, 終點, 等級*2+單程, 路名, 中間點差分...]；L 陸地、G 綠地、W 水塘河、D 十八區界（差分）。 */\n')
    f.write('const OSMD = ' + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('p_osm.js', os.path.getsize(out))

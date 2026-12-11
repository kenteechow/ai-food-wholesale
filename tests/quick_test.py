"""快測試：淨係跑 game_test.py 入面較新嘅版本段（預設 v0.17 起），大約 2–4 分鐘；全套要 15–20 分鐘。
用法：python3 tests/quick_test.py            # v0.17 起
      python3 tests/quick_test.py 0.21      # v0.21 起
每段喺 game_test.py 以「# ---------- v0.xx.x：」開頭；呢度抽出嚟喺同一個頁面逐段跑（家族老店，推 8 日）。"""
import sys, re, pathlib, textwrap, time
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tests')); from _env import launch   # v0.37.0
URL = (ROOT / 'dist' / 'standalone.html').as_uri()
MIN = tuple(int(x) for x in (sys.argv[1] if len(sys.argv) > 1 else '0.17').split('.'))
src = open(ROOT / 'tests' / 'game_test.py', encoding='utf-8').read().split('\n')
marks = [i for i, l in enumerate(src) if re.match(r'\s*# ---------- v\d', l)]
secs = []
for k, i in enumerate(marks):
    v = tuple(int(x) for x in re.search(r'v(\d+(?:\.\d+)+)', src[i]).group(1).split('.'))
    if v[:len(MIN)] < MIN: continue
    j = marks[k + 1] if k + 1 < len(marks) else len(src)
    body = src[i:j]
    while body and not body[-1].strip(): body.pop()
    # 段尾遇到唔係同一層縮排嘅（例如 for 迴圈、function 完）就停
    ind = len(src[i]) - len(src[i].lstrip()); out = [src[i]]
    for l in body[1:]:
        if l.strip() and len(l) - len(l.lstrip()) < ind: break
        out.append(l)
    secs.append(('.'.join(map(str, v)), textwrap.dedent('\n'.join(out))))
errs = []
def shot(pg, name): pass
def bad(pg, where):
    for sel in ['#panel', '#hud-tl', '#hud-tr', '#hud-bl', '#map']:
        t = pg.inner_text(sel) if pg.query_selector(sel) else ''
        for w in ['NaN', 'undefined', 'Infinity', '[object']:
            if w in t: errs.append('bad text %s in %s %s' % (w, sel, where))
with sync_playwright() as pw:
    br = launch(pw)
    pg = br.new_page(viewport={'width': 1440, 'height': 900}, color_scheme='dark'); pg.set_default_timeout(90000)
    pg.on('pageerror', lambda e: errs.append('pageerror ' + str(e)))
    pg.on('console', lambda m: errs.append('console ' + m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    pg.route('https://**', lambda r: r.abort()); pg.add_init_script('window.NOPOP = true')
    pg.goto(URL); pg.wait_for_selector('.trow')
    pg.click('[data-act="tsel"][data-v="family"]'); pg.click('[data-act="start"]'); pg.click('#modal [data-act="closeM"]')
    pg.evaluate('G.paused=false; advance(8); G.paused=true')
    for v, code in secs:
        t = time.time(); n0 = len(errs)
        try: exec(code, {'pg': pg, 'errs': errs, 'shot': shot, 'bad': bad, 'br': br})
        except Exception as e: errs.append('v%s 段出錯 %s' % (v, str(e)[:300]))
        print('v%s %.1fs%s' % (v, time.time() - t, ' 錯 %d' % (len(errs) - n0) if len(errs) > n0 else ''), flush=True)
    br.close()
print('errs', errs)

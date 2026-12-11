"""沙盒煙霧測試（擋住 three.js，順便測冇 3D 都開到）：四個開局 × 七個分頁、預設組合、商業模式、售價滑桿，收集 JS 錯誤；檢查橫向溢出。
用法：python3 tests/smoke_test.py [shots]   （加 shots 會截圖去 shots/）"""
import sys, os, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tests')); from _env import launch   # v0.37.0
URL = (ROOT / 'dist' / 'standalone.html').as_uri()
SHOTS = 'shots' in sys.argv
errs = []
os.makedirs(ROOT / 'shots', exist_ok=True)
with sync_playwright() as pw:
    br = launch(pw)
    for scheme in ['light', 'dark']:
        pg = br.new_page(viewport={'width': 1440, 'height': 900}, color_scheme=scheme)
        pg.on('pageerror', lambda e: errs.append('pageerror ' + str(e)))
        pg.on('console', lambda m: errs.append('console ' + m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        pg.route('https://cdnjs.cloudflare.com/**', lambda r: r.abort()); pg.goto(URL); pg.click('[data-act="sandbox"]'); pg.wait_for_selector('.tabs')
        scs = pg.eval_on_selector_all('[data-set="sc"]', 'e=>e.map(x=>x.dataset.v)')
        tabs = pg.eval_on_selector_all('[data-tab]', 'e=>e.map(x=>x.dataset.tab)')
        for sc in scs:
            pg.click('[data-set="sc"][data-v="%s"]' % sc)
            for tb in tabs:
                pg.click('[data-tab="%s"]' % tb)
                txt = pg.inner_text('main')
                if 'NaN' in txt or 'undefined' in txt or 'Infinity' in txt: errs.append('bad text %s %s %s' % (scheme, sc, tb))
                if SHOTS and scheme == 'dark' or (SHOTS and sc == 'family'):
                    pg.screenshot(path=str(ROOT / 'shots' / ('v0100_%s_%s_%s.png' % (scheme, sc, tb))), full_page=True)
            if scheme == 'light':
                for a in ['0', '1', '3']: pg.click('[data-all="%s"]' % a)
                if pg.query_selector('[data-smart]'): pg.click('[data-smart]')
                for m in ['cashcarry', 'platform', 'process', 'deliver']: pg.click('.side [data-set="model"][data-v="%s"]' % m)
                pg.click('[data-set="review"][data-v="false"]'); pg.click('[data-set="review"][data-v="true"]')
                pg.click('[data-reseed]')
                pg.fill('#pm', '104'); pg.dispatch_event('#pm', 'change')
                pg.click('[data-tab="roles"]')
                for r in pg.eval_on_selector_all('[data-role]', 'e=>e.map(x=>x.dataset.role)'): pg.click('[data-role="%s"]' % r)
        pg.close()
    for w, h in [(1100, 680), (820, 700), (420, 800)]:
        pg = br.new_page(viewport={'width': w, 'height': h}, color_scheme='dark')
        pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        pg.on('pageerror', lambda e: errs.append('pageerror ' + str(e)))
        pg.route('https://cdnjs.cloudflare.com/**', lambda r: r.abort()); pg.goto(URL); pg.click('[data-act="sandbox"]'); pg.wait_for_selector('.tabs')
        for tb in pg.eval_on_selector_all('[data-tab]', 'e=>e.map(x=>x.dataset.tab)'):
            pg.click('[data-tab="%s"]' % tb)
            over = pg.evaluate('document.documentElement.scrollWidth - window.innerWidth')
            if over > 2: errs.append('橫向溢出 %d px：%dx%d %s' % (over, w, h, tb))
            if SHOTS and tb in ('overview', 'staff', 'cash'): pg.screenshot(path=str(ROOT / 'shots' / ('v0100_w%d_%s.png' % (w, tb))), full_page=True)
        pg.close()
    br.close()
print('errs', errs)
sys.exit(1 if errs else 0)

"""v0.37.0：測試環境設定，Linux 同 Windows 都跑到（以前寫死 /usr/bin/google-chrome、/tmp、python3）。
可以用環境變數改：AIWS_CHROME（瀏覽器路徑）、AIWS_THREE（本地 three.min.js r128）、AIWS_NODE（node 路徑）。"""
import os, sys, shutil, tempfile, pathlib
TMP = pathlib.Path(tempfile.gettempdir())
PY = sys.executable or 'python3'
NODE = os.environ.get('AIWS_NODE') or shutil.which('node') or 'node'
THREE = os.environ.get('AIWS_THREE') or str(TMP / 'three' / 'node_modules' / 'three' / 'build' / 'three.min.js')
def chrome_path():
    p = os.environ.get('AIWS_CHROME')
    if p: return p
    for c in ['/usr/bin/google-chrome', r'C:\Program Files\Google\Chrome\Application\chrome.exe', r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe']:
        if os.path.exists(c): return c
    return None   # 用 Playwright 自己裝嘅 Chromium（playwright install chromium）
def launch(pw, args=None):
    a = ['--no-sandbox'] + (args or [])
    p = chrome_path()
    return pw.chromium.launch(executable_path=p, args=a) if p else pw.chromium.launch(args=a)

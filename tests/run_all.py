"""全套測試同時跑（v0.27.0）：平衡、煙霧、game_test 三部分（3D／開局同主選單／其餘）。
用法：python tests/run_all.py    每部分嘅輸出喺系統暫存資料夾 aiws_test_*.log（v0.37.0 起 Windows 都得）"""
import subprocess, time, pathlib, sys, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tests')); from _env import TMP, PY, NODE
JOBS = [('balance', [NODE, 'tests/balance_test.js']), ('smoke', [PY, 'tests/smoke_test.py']),
        ('game_a', [PY, 'tests/game_test.py', 'part=a']), ('game_b', [PY, 'tests/game_test.py', 'part=b']), ('game_c', [PY, 'tests/game_test.py', 'part=c'])]
t0 = time.time(); P = []
for n, cmd in JOBS:
    f = open(TMP / ('aiws_test_%s.log' % n), 'w', encoding='utf-8'); P.append((n, subprocess.Popen(cmd, cwd=ROOT, stdout=f, stderr=subprocess.STDOUT), f))
bad = 0
for n, p, f in P:
    p.wait(); f.close(); out = open(f.name, encoding='utf-8', errors='replace').read().strip().split('\n'); last = out[-1] if out else ''
    ok = ('balance ok' in last) or bool(re.match(r'^errs \[\]$', last))
    bad += 0 if ok else 1; print('%-8s %s  %s' % (n, 'ok' if ok else '有錯', last[:300]), flush=True)
print('總共 %.0f 秒' % (time.time() - t0)); sys.exit(1 if bad else 0)

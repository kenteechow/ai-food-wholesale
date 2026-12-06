"""全套測試同時跑（v0.27.0）：平衡、煙霧、game_test 三部分（3D／開局同主選單／其餘）。
用法：python3 tests/run_all.py    每部分嘅輸出喺 /tmp/aiws_test_*.log"""
import subprocess, time, pathlib, sys, re
ROOT = pathlib.Path(__file__).resolve().parent.parent
JOBS = [('balance', ['node', 'tests/balance_test.js']), ('smoke', ['python3', 'tests/smoke_test.py']),
        ('game_a', ['python3', 'tests/game_test.py', 'part=a']), ('game_b', ['python3', 'tests/game_test.py', 'part=b']), ('game_c', ['python3', 'tests/game_test.py', 'part=c'])]
t0 = time.time(); P = []
for n, cmd in JOBS:
    f = open('/tmp/aiws_test_%s.log' % n, 'w'); P.append((n, subprocess.Popen(cmd, cwd=ROOT, stdout=f, stderr=subprocess.STDOUT), f))
bad = 0
for n, p, f in P:
    p.wait(); f.close(); out = open(f.name).read().strip().split('\n'); last = out[-1] if out else ''
    ok = ('balance ok' in last) or bool(re.match(r'^errs \[\]$', last))
    bad += 0 if ok else 1; print('%-8s %s  %s' % (n, 'ok' if ok else '有錯', last[:300]), flush=True)
print('總共 %.0f 秒' % (time.time() - t0)); sys.exit(1 if bad else 0)

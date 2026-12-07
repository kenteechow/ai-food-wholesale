"""由 tools/en/frags.json（原始碼入面所有中文片段，按出現次序）同 tools/en/out_*.tsv（每行「編號<TAB>英文」）
生成 src/p_en.js：EN_FR（整段對照）同 EN_NM（逐段時用嘅單字名，粵拼）。
重新抽片段：python3 tools/make_en.py extract   → 更新 frags.json，舊譯文按原文保留，新片段寫入 tools/en/todo.txt
生成：      python3 tools/make_en.py"""
import json, re, glob, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
EN = ROOT / 'tools' / 'en'
CJK = re.compile(r'[\u3400-\u9fff]')

def load_tr():
    F = json.load(open(EN / 'frags.json', encoding='utf-8'))
    tr = {}
    for f in sorted(glob.glob(str(EN / 'out_*.tsv'))):
        for line in open(f, encoding='utf-8'):
            line = line.rstrip('\n')
            if not line.strip() or '\t' not in line: continue
            i, t = line.split('\t', 1)
            i = int(i)
            if 0 <= i < len(F): tr[F[i]] = t.strip()
    return F, tr

def extract():
    order = re.search(r"JS = \[(.*?)\]", open(ROOT / 'build.py', encoding='utf-8').read(), re.S).group(1)
    order = [o.strip().strip("'") for o in order.split(',') if o.strip()]
    skip = {'p_osm.js', 'p_hosimg.js', 'p_spimg.js', 'p_i18n.js', 'p_en.js'}
    lit = re.compile(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"|`((?:[^`\\]|\\.)*)`")
    seen, out = {}, []
    def add(p):
        p = p.strip()
        if not CJK.search(p) or p in seen: return
        if re.search(r'\\[dswb]|\(\?|\[\^|\.\*|\|\w', p): return
        seen[p] = 1; out.append(p)
    for f in order:
        if f in skip or not f.endswith('.js'): continue
        s = open(ROOT / 'src' / f, encoding='utf-8').read()
        s = re.sub(r'/\*.*?\*/', '', s, flags=re.S); s = re.sub(r'(?m)^\s*//.*$', '', s)
        for m in lit.finditer(s):
            t = next((g for g in m.groups() if g is not None), '')
            if not CJK.search(t): continue
            t = t.replace('\\n', '\n').replace("\\'", "'").replace('\\"', '"')
            for piece in re.split(r'<[^>]*>|\n|\$\{[^}]*\}', t): add(piece)
    return out

if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'extract':
        F0, tr = load_tr(); F = extract()
        old = set(F0); new = [x for x in F if x not in old]
        F2 = F0 + new   # 舊編號唔變，新片段加喺尾
        json.dump(F2, open(EN / 'frags.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
        open(EN / 'todo.txt', 'w', encoding='utf-8').write(''.join('%d\t%s\n' % (F2.index(x), x) for x in new))
        print('新片段', len(new), '→ tools/en/todo.txt（譯好寫入 out_new_*.tsv）')
        sys.exit()
    F, tr = load_tr()
    nm = {}
    if (EN / 'names.tsv').exists():
        for line in open(EN / 'names.tsv', encoding='utf-8'):
            if '\t' in line: a, b = line.rstrip('\n').split('\t', 1); nm[a] = b
    if (EN / 'extra.tsv').exists():   # 動態字（例如插咗人名）拆開之後嘅片段
        for line in open(EN / 'extra.tsv', encoding='utf-8'):
            if '\t' in line: a, b = line.rstrip('\n').split('\t', 1); tr.setdefault(a, b)
    # 名：單字只用嚟砌組合（例如「福錦」「陳生」「福酒樓」），唔直接入逐段字典，免得「新」「好」當咗人名
    import re as _re
    g = open(ROOT / 'src' / 'p_game.js', encoding='utf-8').read()
    arr = lambda nm_: _re.findall(r"'([^']*)'", _re.search(r'const ' + nm_ + r' = (\[[^\]]*\]|\{[^}]*\})', g).group(1))
    NM1, SURN = arr('NM1'), arr('SURN'); NMT = [x for x in arr('NMT') if x not in ('cha', 'jau', 'jp', 'west', 'fast', 'canteen', 'hotel')]
    GIV = ['明', '芬', '強', '詩', '豪', '欣', '輝', '光', '基', '雄', '偉']
    namech = set(NM1) | set(SURN) | set(GIV)
    W = {}
    for line in open(EN / 'words.tsv', encoding='utf-8'):
        if '\t' in line: a, b = line.rstrip('\n').split('\t', 1); W[a] = b
    for a, b in list(nm.items()):
        if a not in namech: W.setdefault(a, b)
    R = lambda c: nm.get(c) or tr.get(c) or c
    combo = {}
    for a in NM1:
        for b in NM1: combo[a + b] = R(a) + ' ' + R(b)
        for t in NMT:
            if t.startswith(' '): combo[a + t] = R(a) + t
            elif t in tr: combo[a + t] = R(a) + ' ' + tr[t]
    for a in SURN:
        for t, e in [('生', 'Mr {}'), ('太', 'Mrs {}'), ('小姐', 'Miss {}'), ('仔', '{} Jai'), ('姐', '{} Jeh'), ('哥', '{} Gor'), ('經理', 'Manager {}'), ('老闆', 'Boss {}'), ('師傅', 'Master {}')]: combo[a + t] = e.format(R(a))
    for a in GIV: combo['阿' + a] = 'Ah ' + R(a)
    N1 = {c: R(c) for c in namech}
    nm = combo
    miss = [x for x in F if x not in tr]
    js = '/* 自動生成（tools/make_en.py）：English 片段對照。改譯文去 tools/en/out_*.tsv，唔好直接改呢度。 */\n'
    js += 'const EN_FR = ' + json.dumps(tr, ensure_ascii=False, separators=(',', ':')) + ';\n'
    js += 'const EN_NM = ' + json.dumps(nm, ensure_ascii=False, separators=(',', ':')) + ';\n'
    js += 'const EN_N1 = ' + json.dumps(N1, ensure_ascii=False, separators=(',', ':')) + ';\n'
    js += 'const EN_W = ' + json.dumps(W, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(ROOT / 'src' / 'p_en.js', 'w', encoding='utf-8').write(js)
    print('片段', len(F), '已譯', len(tr), '未譯', len(miss), '名', len(nm))
    if miss: open(EN / 'missing.txt', 'w', encoding='utf-8').write(''.join('%d\t%s\n' % (F.index(x), x) for x in miss))

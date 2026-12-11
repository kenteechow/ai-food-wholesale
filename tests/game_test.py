"""遊戲煙霧測試：four 開局、所有 dock 面板同子目錄、推日子、部署 AI、拖站、請人、窄畫面。three.js 用本地 r128（swiftshader）。
用法：python3 tests/game_test.py [shots] [part=a|b|c]（a 3D、b 四個開局同主選單、c 其餘；唔寫就全部）"""
import sys, os, pathlib, json
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tests')); from _env import THREE, launch   # v0.37.0：Windows 都跑到
URL = (ROOT / 'dist' / 'standalone.html').as_uri()
SHOTS = 'shots' in sys.argv
V = 'v0800'
PART = next((a.split('=')[1] for a in sys.argv if a.startswith('part=')), 'all')   # v0.27.0：tests/run_all.py 分三部分同時跑
errs = []
os.makedirs(ROOT / 'shots', exist_ok=True)
def shot(pg, name):
    if SHOTS: pg.screenshot(path=str(ROOT / 'shots' / ('%s_%s.png' % (V, name))))
def page(br, w=1440, h=900, gl=False):
    pg = br.new_page(viewport={'width': w, 'height': h}, color_scheme='dark'); pg.set_default_timeout(15000)
    pg.on('pageerror', lambda e: errs.append('pageerror ' + str(e)))
    pg.on('console', lambda m: errs.append('console ' + m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    pg.on('console', lambda m: errs.append('three warning ' + m.text[:120]) if m.type == 'warning' and 'THREE.' in m.text and not any(e.startswith('three warning') for e in errs) else None)   # v0.32.2：用戶截圖 flatShading 警告
    pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    if gl: pg.route('https://cdnjs.cloudflare.com/**', lambda r: r.fulfill(path=THREE, content_type='application/javascript'))
    else: pg.route('https://cdnjs.cloudflare.com/**', lambda r: r.abort())
    pg.add_init_script('window.NOPOP = true')
    pg.goto(URL); pg.wait_for_selector('.trow')
    return pg
def bad(pg, where):
    for sel in ['#panel', '#hud-tl', '#hud-tr', '#hud-bl', '#map']:
        t = pg.inner_text(sel) if pg.query_selector(sel) else ''
        for w in ['NaN', 'undefined', 'Infinity', '[object']:
            if w in t: errs.append('bad text %s in %s %s' % (w, sel, where))
def allPanels(pg, tag):
    docks = pg.eval_on_selector_all('#dock [data-act="openP"]', 'e=>e.map(x=>x.dataset.v)')
    for d in docks:
        pg.click('#dock [data-act="openP"][data-v="%s"]' % d)
        subs = pg.eval_on_selector_all('#panel [data-act="sub"]', 'e=>e.map(x=>x.dataset.v)')
        subs = [s for s in dict.fromkeys(subs)]
        for s in subs:
            sel = '#panel .psubs [data-act="sub"][data-v="%s"]' % s
            if pg.query_selector(sel): pg.click(sel); pg.wait_for_timeout(30); bad(pg, '%s %s %s' % (tag, d, s))
            ov = pg.evaluate("(()=>{const b=document.querySelector('#panel .pbody');return b?b.scrollWidth-b.clientWidth:0})()")
            if ov > 4 and d not in ('orders',): errs.append('面板橫向溢出 %d %s %s %s' % (ov, tag, d, s))
    pg.click('#panel [data-act="closeP"]') if pg.query_selector('#panel.show') else None
# v0.6：頂層 function 名唔可以重複（同名後載入嗰個勝出）
import re, collections
_js = re.findall(r'<script>(.*?)</script>', open(ROOT / 'dist' / 'standalone.html', encoding='utf-8').read(), re.S)[-1]
_dup = [k for k, n in collections.Counter(re.findall(r'^function ([A-Za-z0-9_]+)', _js, re.M)).items() if n > 1]
if _dup: errs.append('頂層 function 重複 %s' % _dup)
with sync_playwright() as pw:
    br = launch(pw, ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    # 3D 截圖（swiftshader 好慢，只截重點；加 no3d 跳過）
    def threeD():
        pg = page(br, gl=True); pg.wait_for_timeout(2500); shot(pg, 'title')
        if not pg.evaluate('W3.ok'): errs.append('3D 冇開到')
        for sc in ['solo', 'family', 'mid']:
            pg.click('[data-act="tsel"][data-v="%s"]' % sc); pg.click('[data-act="start"]'); pg.click('#modal [data-act="closeM"]')
            for nm, a, b in [('day', 600, 610), ('night', 1320, 1330), ('dawn', 318, 328)]:
                pg.evaluate("(()=>{G.paused=true; G.autoEv=1; let n=0; while(!(G.t>=%d && G.t<%d) && n++<3000) tick(1); G.autoEv=0})()" % (a, b)); pg.wait_for_timeout(2500); shot(pg, '3d_%s_%s' % (nm, sc))
            # v0.8.6：夜晚光管要著
            if pg.evaluate("(()=>{G.autoEv=1;let n=0;while(!(G.t>=1320&&G.t<1330)&&n++<3000)tick(1);G.autoEv=0;update3D(0.1,false);return !(W3.tubes&&W3.tubes.length&&W3.tubes[0].emissiveIntensity>0.8)})()"): errs.append('v0.8.6 夜晚光管冇著')
            pg.evaluate("G.paused=false; G.speed=1"); pg.wait_for_timeout(3000); shot(pg, '3d_move_%s' % sc)
            pg.evaluate("G.paused=true; G.showFront=1; Object.assign(W3.c,{pitch:0.32,dist:13}); W3.cv=null"); pg.wait_for_timeout(2500); shot(pg, '3d_front_%s' % sc)
            if sc == 'mid':   # v0.13.1：買多兩架車唔可以塞入隔籬牆
                pg.evaluate("buyVeh('dual'); buyVeh('dry')"); pg.wait_for_timeout(3000)
                bad = pg.evaluate("(()=>{const W=W3.shopW,v=W3.vehs.filter(x=>!x.remote);return v.some(x=>!LB_SOLO&&x.bay[0]+1.3>W/2)||v.length>Math.min(W3.bayFit,spaceOf(G.s).park)})()".replace('!LB_SOLO&&', ''))
                if bad: errs.append('v0.13.1 買車之後有車泊出倉外')
                shot(pg, '3d_buy_mid')
                # v0.13.1：車轆唔可以插入車身（白色車頭、箱身、van 車身）
                hit = pg.evaluate("""(()=>{const out=[];[[0,0],[1,0],[0,1]].forEach(q=>{const t=makeTruck('測試',!!q[0],!!q[1]);t.updateMatrixWorld(true);const ty=[],bd=[];
                  t.traverse(m=>{if(!m.isMesh)return;const mm=Array.isArray(m.material)?m.material[0]:m.material,h=mm.color?mm.color.getHex():0;if(h===0x1e1e20)ty.push(new THREE.Box3().setFromObject(m));else if([0xf4f5f2,0xf1f2ef].includes(h))bd.push(new THREE.Box3().setFromObject(m).expandByScalar(-0.01));});
                  ty.forEach(a=>bd.forEach(b=>{if(a.intersectsBox(b))out.push(q.join(''));}));});return [...new Set(out)]})()""")
                if hit: errs.append('v0.13.1 車轆插入車身 %s' % hit)
                # v0.13.1：員工 → 請人同買車都要有齊五種車
                nb = pg.evaluate("(()=>{openP('staff','hire');return [...new Set([...document.querySelectorAll('#panel [data-act=buyVeh]')].map(b=>b.dataset.v))].length})()")
                if nb != 5: errs.append('v0.13.1 員工面板買車得 %s 種' % nb)
                pg.evaluate("G.panel=null;renderPanel()")
            pg.keyboard.press('Escape'); pg.click('#modal [data-act="toTitle"]'); pg.wait_for_selector('.trow')
        pg.close()
    if 'no3d' not in sys.argv and PART in ('all', 'a'): threeD()
    print('3d done', flush=True)
    if PART in ('all', 'b'):
        pg = page(br)
        for sc in ['solo', 'family', 'mid', 'allai']:
            pg.click('[data-act="tsel"][data-v="%s"]' % sc); pg.click('[data-act="tsoc"][data-v="north"]' if sc == 'family' else '[data-act="tsoc"][data-v="now"]')
            pg.click('[data-act="start"]'); pg.wait_for_selector('#modal.show')
            if sc == 'family': shot(pg, 'opening_modal')
            pg.click('#modal [data-act="closeM"]')
            pg.evaluate('G.paused=false; advance(1.3); G.paused=true'); pg.wait_for_timeout(400)
            shot(pg, 'game_%s' % sc)
            allPanels(pg, sc)
            # 部署 AI：總覽「升」
            pg.click('#dock [data-act="openP"][data-v="ai"]')
            if pg.query_selector('#panel [data-act="aiDo"]'): pg.click('#panel [data-act="aiDo"] >> nth=0')
            pg.click('#panel .psubs [data-act="sub"][data-v="adv"]'); pg.click('#panel [data-act="advGo"]'); pg.wait_for_timeout(100); bad(pg, sc + ' adv')
            if sc == 'family': shot(pg, 'ai_adv')
            pg.click('#panel .psubs [data-act="sub"][data-v="time"]'); pg.click('#panel .pbody [data-act="sub"][data-v="ord"] >> nth=0')
            if sc == 'family': shot(pg, 'ai_role_ord')
            pg.click('#panel .psubs [data-act="sub"][data-v="ov"]')
            if sc == 'family': shot(pg, 'ai_overview')
            # 推多幾週，部署上線，週結冇錯
            pg.evaluate('advance(15); G.paused=true'); pg.wait_for_timeout(200)
            lv = pg.evaluate("DEPTS.map(d=>G.s.ai[d.id].lvl).join('')")
            cash = pg.evaluate('G.s.cash'); wk = pg.evaluate('G.s.week')
            print(sc, 'week', wk, 'cash', round(cash), 'ai', lv, 'custs', pg.evaluate('liveCusts().length'), 'log', pg.evaluate('G.log.length'), flush=True)
            if wk < 3: errs.append('週數冇推到 %s' % sc)
            allPanels(pg, sc + '+15')
            # 排程：去到截單後，拖站
            pg.evaluate("(()=>{G.autoEv=1; while(!(G.t>=1385||G.t<290)) tick(1); G.autoEv=0})()")
            pg.click('#dock [data-act="openP"][data-v="sched"]'); pg.click('#panel .psubs [data-act="sub"][data-v="deliver"]')
            if sc in ('family', 'mid'):
                r = pg.evaluate("""(()=>{const li=document.querySelector('#panel [data-oid]'); const tk=[...document.querySelectorAll('#panel .truck[data-drop]')]; if(!li||tk.length<2) return 'skip';
                  const oid=+li.dataset.oid, o=oById(oid), from=G.plan.trucks.findIndex(t=>t.stops.includes(oid)); const ti=G.plan.trucks.map((t,i)=>i).reverse().find(i=>i!==from&&stopFits(o,G.plan.trucks[i])&&capFits(G.plan.trucks[i],o)); if(ti===undefined) return 'skip';   /* v0.11：要揀車種啱、裝得落嘅車 */
                  const dt=new DataTransfer(); li.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));
                  const tg=document.querySelector('#panel .truck[data-drop="'+ti+'"] li.add'); tg.dispatchEvent(new DragEvent('dragover',{bubbles:true,dataTransfer:dt,cancelable:true})); tg.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:dt,cancelable:true}));
                  return G.plan.trucks[ti].stops.includes(oid) && !G.plan.auto ? 'ok' : 'fail'})()""")
                if r == 'fail': errs.append('拖站失敗 ' + sc)
                print(' drag', r)
                shot(pg, 'sched_' + sc)
                pg.click('#panel .psubs [data-act="sub"][data-v="pick"]'); shot(pg, 'pick_' + sc) if sc == 'mid' else None
            # 員工：睇 CV、請人
            pg.click('#dock [data-act="openP"][data-v="staff"]'); pg.click('#panel .psubs [data-act="sub"][data-v="hire"]')
            pg.click('#panel [data-act="cv"][data-v="picker"]'); pg.click('#panel [data-act="hire"][data-v="0"]')
            if sc == 'family': shot(pg, 'staff_hire')
            pg.click('#panel .psubs [data-act="sub"][data-v="list"]')
            if pg.query_selector('#panel [data-act="dismissQ"]'): pg.evaluate('G.mq=[]; G.evQ=[]; closeModal()'); pg.wait_for_timeout(60); pg.click('#panel [data-act="dismissQ"] >> nth=-1'); pg.wait_for_selector('#modal [data-act="dismissDo"]'); pg.evaluate('document.querySelector(\'#modal [data-act="dismissDo"]\').click()')   # v0.20.2：先清走排隊嘅視窗（試過 30 毫秒後蓋咗請走確認）
            # 客戶故事
            pg.click('#dock [data-act="openP"][data-v="cust"]'); pg.click('#panel .psubs [data-act="sub"][data-v="story"]')
            if sc == 'family': shot(pg, 'cust_story')
            pg.click('#dock [data-act="openP"][data-v="exp"]')
            if sc == 'mid': shot(pg, 'exp')
            pg.click('#panel [data-act="closeP"]')
            # 夜晚畫面
            # 時鐘逐分鐘
            t0 = pg.evaluate('G.speed=1;G.paused=false;G.t'); pg.wait_for_timeout(600); t1 = pg.evaluate('G.t')
            if not (0 < (t1 - t0) % 1440 < 30): errs.append('時鐘唔郁或者跳太多 %s %s' % (t0, t1))
            pg.keyboard.press('Space'); p = pg.evaluate('G.paused'); pg.keyboard.press('Space'); pg.evaluate('G.paused=true')
            if not p: errs.append('空白鍵暫停冇效')
            pg.keyboard.press('Escape'); pg.wait_for_selector('#modal.show'); pg.click('#modal [data-act="toTitle"]'); pg.wait_for_selector('.trow')
        # 繼續存檔
        if not pg.query_selector('[data-act="contS"]'): errs.append('冇「繼續」')
        else:
            pg.click('[data-act="contS"]'); pg.wait_for_timeout(300); bad(pg, 'cont')
            pg.keyboard.press('Escape'); pg.click('#modal [data-act="toTitle"]')
        pg.click('[data-act="sandbox"]'); pg.wait_for_selector('.tabs'); pg.click('[data-act="toTitle"]'); pg.wait_for_selector('.trow')
        pg.close()
        # v0.24.0：用你間公司開局、三分鐘挑戰（新頁面，唔影響其他段）
        pg = page(br)
        pg.click('[data-act="myCo"]'); pg.wait_for_selector('#mc_name'); pg.fill('#mc_name', '陳記凍肉'); pg.fill('#mc_c_cha', '200'); pg.fill('#mc_r_driver', '5'); pg.fill('#mc_v_dual', '4'); pg.check('#mc_erp'); pg.click('[data-act="myCoGo"]'); pg.wait_for_timeout(300)
        r = pg.evaluate("[G.sc, shopName(), G.s.staff.filter(p=>p.role==='driver').length, G.s.veh.length, G.s.erp, SCEN.mid.shop, SCEN.mid.staff.length, G.s.aiMaint]")
        if r[0] != 'mid' or r[1] != '陳記凍肉' or r[2] != 5 or r[4] != 1 or r[5] != '利源泰食品供應' or r[7] != 'staff': errs.append('v0.24.0 自訂開局 %s' % r)
        pg.evaluate("closeModal(); ACT.toTitle()"); pg.wait_for_selector('.trow')
        if pg.query_selector('#tseries'): errs.append('v0.28.3 主選單仲有系列連結（用戶叫咗去掉）')
        pg.click('[data-act="chGo"]'); pg.click('#modal [data-act="chLv"][data-v="van"]'); pg.wait_for_timeout(300)
        r = pg.evaluate("[G.challenge&&G.challenge.phase, !!G.mapOn, G.plan&&G.plan.day===G.day, G.paused]")
        if r != ['on', True, True, True]: errs.append('v0.24.0 挑戰開唔到 %s' % r)
        pg.evaluate("closeModal()"); pg.keyboard.press('4'); pg.wait_for_timeout(200)
        if not pg.evaluate("G.paused"): errs.append('v0.24.0 挑戰期間時間郁咗')
        pg.evaluate("ACT.chDone()"); pg.wait_for_timeout(200)
        if '文員按區排' not in pg.inner_text('#modal'): errs.append('v0.24.0 挑戰冇結果')
        if pg.evaluate("(()=>{try{return localStorage.getItem(slotKey(1)).indexOf('\"challenge\":{')>=0}catch(e){return false}})()"): errs.append('v0.24.0 挑戰存咗檔')
        pg.close()
        # ---------- v0.4／v0.5 ----------
    if PART in ('all', 'c'):
        pg = page(br)
        pg.click('[data-act="tsel"][data-v="family"]'); pg.click('[data-act="start"]'); pg.click('#modal [data-act="closeM"]')
        pg.evaluate('G.paused=false; advance(8); G.paused=true')
        # 落手做選項規則：字數相近（相差 ≤ 4）、正確答案唔可以係唯一最長、每題得一個啱
        rule = pg.evaluate("""(()=>{const bad=[];for(let n=0;n<60;n++){for(const k of Object.keys(HSC)){const b=hBuild(k);b.steps.forEach(s=>{if(!s.o)return;const L=s.o.map(o=>o[0].length),mx=Math.max(...L),mn=Math.min(...L),ok=s.o.filter(o=>o[1]);
          if(mx-mn>4)bad.push('字數 '+s.q);if(ok.length!==1)bad.push('啱嘅唔係一個 '+s.q);const cl=ok[0]?ok[0][0].length:0;if(ok[0]&&cl===mx&&L.filter(x=>x===mx).length===1)bad.push('正確最長 '+s.q);});}}return [...new Set(bad)]})()""")
        if rule: errs.append('落手做選項規則 %s' % rule[:5])
        for k, tm in [('read', 1200), ('pick', 60), ('recv', 600), ('drop', 400)]:
            pg.evaluate("(()=>{closeModal(); G.paused=true; G.autoEv=1; let n=0; while(Math.abs(G.t-%d)>0.5 && n++<2900) tick(1); while(!delivDay(G.day)||!delivDay(G.day+1)){advance(1)} let m=0; while(Math.abs(G.t-%d)>0.5 && m++<2900) tick(1); G.autoEv=0; closeModal();})()" % (tm, tm))
            pg.click('#dock [data-act="openP"][data-v="hands"]')
            sel = '#panel [data-act="hStart"][data-v="%s"]' % k
            if pg.query_selector(sel + ':disabled'): errs.append('落手做開唔到 %s %s' % (k, pg.inner_text(sel))); continue
            pg.click(sel)
            t0 = pg.evaluate('G.paused=false; G.speed=30; G.t'); pg.keyboard.press('4'); pg.wait_for_timeout(500); t1 = pg.evaluate('G.t')
            if t0 != t1: errs.append('落手做期間時間郁咗 %s %s→%s' % (k, t0, t1))
            if not pg.evaluate("document.body.classList.contains('m-hands')"): errs.append('落手做冇收埋介面')
            if k == 'pick': shot(pg, 'hands_pick')
            for _ in range(12):
                if pg.query_selector('#hands [data-act="hEnd"]'): break
                if pg.query_selector('#hands [data-act="hTime"]'):
                    pg.evaluate("(()=>{const H=G.hands;H.ans={ok:true};hAnswer(true);hRender()})()")
                elif pg.query_selector('#hands [data-act="hPick"]:not([disabled])'): pg.click('#hands [data-act="hPick"] >> nth=0')
                if k == 'read' and _ == 0: shot(pg, 'hands_read_answer')
                pg.click('#hands [data-act="hNext"]')
            bad(pg, 'hands ' + k)
            if k == 'recv': shot(pg, 'hands_done')
            pg.click('#hands [data-act="hEnd"]')
            if pg.evaluate('G.lock'): errs.append('落手做完冇解鎖')
            pg.evaluate('G.paused=true')
        # 事件：逐個開彈窗揀第一個
        ids = pg.evaluate("EVENTS.filter(e=>e.id!=='coldFail'&&e.id!=='crash'?e.when():true).map(e=>e.id)")
        for i in ids:
            if i == 'coldFail': pg.evaluate('G.evCtx={x:52000}')
            pg.wait_for_timeout(120); pg.evaluate("G.mq=[]; closeModal(); G.modal=0")   # v0.16.0：落手做期間排隊嘅升級視窗可能啱啱彈出，先清走
            pg.evaluate("evFire('%s')" % i); pg.wait_for_selector('#modal.show')
            if i == 'closure': shot(pg, 'event_closure')
            pg.click('#modal [data-act="evPick"]:not([disabled]) >> nth=0'); bad(pg, 'event ' + i)
            if pg.evaluate("document.getElementById('modal').classList.contains('show')"): errs.append('事件揀完冇關 ' + i)
        print('events', ids, flush=True)
        # ---------- v0.6：跟新 skill 規條 ----------
        # 事件、示範、日誌唔寫具體 AI 名；每個事件最少三個版本
        brand = pg.evaluate("""(()=>{const RX=/Claude|ChatGPT|GPT-|OpenAI|Anthropic|Gemini|Copilot|DeepSeek|Qwen|Whisper|Testo|Llama/;const bad=[],vars={};const d0=G.day;
          for(let d=0;d<60;d++){G.day=d0+d;EVENTS.forEach(e=>{try{const m=e.make();const s=JSON.stringify([m.t,m.b,m.ai,(m.o||[]).map(o=>[o.l,o.pro,o.con])]);if(RX.test(s))bad.push(e.id);(vars[e.id]=vars[e.id]||new Set()).add(m.t+'|'+m.b);}catch(x){}});}
          G.day=d0;const few=Object.keys(vars).filter(k=>vars[k].size<3);
          DEMO.forEach(s=>{if(RX.test(s.t+s.d))bad.push('demo '+s.t)});G.log.forEach(l=>{if(RX.test(l.txt||''))bad.push('log')});return {bad:[...new Set(bad)],few:few}})()""")
        if brand['bad']: errs.append('事件／示範／日誌有 AI 品牌名 %s' % brand['bad'])
        if brand['few']: errs.append('事件少過三個版本 %s' % brand['few'])
        # AI 三組、帳單、降級
        pg.click('#dock [data-act="openP"][data-v="ai"]'); pg.click('#panel .psubs [data-act="sub"][data-v="ov"]')
        if pg.eval_on_selector_all('#panel .kcard', 'e=>e.length') != 3: errs.append('AI 總覽唔係三組卡')
        shot(pg, 'ai_overview')
        for s in ['time', 'earn', 'cut', 'bill']:
            if not pg.query_selector('#panel .psubs [data-act="sub"][data-v="%s"]' % s): errs.append('AI 冇子頁 ' + s)
        pg.click('#panel .psubs [data-act="sub"][data-v="bill"]'); shot(pg, 'ai_bill')
        dn = pg.evaluate("(()=>{G.s.cash+=5e5;G.s.ai.price.lvl=2;G.s.ai.price.p=null;const f0=aiFee(G.s,500);downAI(G.s,'price',0);const f1=aiFee(G.s,500);return [f0>f1, lvx(G.s,'price',[0,1,2,3])]})()")
        if not dn[0]: errs.append('取消部署之後月費冇減')
        # 經營策略：預先揀好，事件唔彈窗
        pg.evaluate("closeModal(); G.strat={supplier:1}; G.stStat=[]; delete G.evDone.supplier; evFire('supplier')")
        if pg.evaluate("document.getElementById('modal').classList.contains('show')") or pg.evaluate('G.stStat.length') != 1: errs.append('經營策略冇自動照做')
        pg.evaluate("G.strat={}")
        pg.click('#dock [data-act="openP"][data-v="biz"]'); shot(pg, 'biz_what'); pg.click('#panel .psubs [data-act="sub"][data-v="strat"]'); shot(pg, 'biz_strat')
        pg.click('#panel [data-act="strat"][data-k="wrong"][data-v="0"]')
        if pg.evaluate('G.strat.wrong') != 0: errs.append('策略掣冇用')
        pg.click('#panel .psubs [data-act="sub"][data-v="hours"]'); shot(pg, 'biz_hours')
        # 公眾假期同營業日
        hol = pg.evaluate("[holOf(33)&&holOf(33).n, delivDay(34), (G.holMode='close', delivDay(84)), (G.holMode='open', delivDay(84)), dateStr(33).indexOf('年初一')]")
        if hol[0] != '農曆年初一' or hol[1] or hol[2] or not hol[3] or hol[4] != -1: errs.append('假期唔對 %s' % hol)
        pg.evaluate("G.days7=1; advance(7); G.paused=true")
        if not pg.evaluate("delivDay(Math.floor(G.day/7)*7+6)"): errs.append('7 日送貨冇生效')
        pg.evaluate("G.days7=0; advance(7); G.paused=true")
        # 目標條：做完消失
        if not pg.query_selector('#hud-tl .goalbar'): errs.append('冇目標條')
        pg.evaluate("G.goalDone='ok'; for(const k in UIC) delete UIC[k]; renderGameUI()")
        if pg.query_selector('#hud-tl .goalbar'): errs.append('目標完成之後目標條冇消失')
        pg.evaluate("G.goalDone=null")
        # 轉崗、減鐘、員工睇法
        st = pg.evaluate("(()=>{const i=G.s.staff.findIndex(p=>p.role==='clerk');if(i<0)return 'none';const m0=G.s.morale;ACT.retrainDo('sales',{dataset:{k:i}});const p=G.s.staff[i];ACT.cutHrs(i);const h=p.h;ACT.cutHrs(i);return [p.role,h<p.h,!!staffAIView(p)]})()")
        if st != 'none' and (st[0] != 'sales' or not st[1] or not st[2]): errs.append('轉崗／減鐘唔對 %s' % st)
        pg.click('#dock [data-act="openP"][data-v="staff"]'); shot(pg, 'staff_retrain')
        # 年結圖表、設定拉條、主選單設定、語言
        pg.click('#dock [data-act="openP"][data-v="money"]'); pg.click('#panel .psubs [data-act="sub"][data-v="year"]')
        if not pg.query_selector('#panel .donut'): errs.append('年結冇環形圖')
        shot(pg, 'year_charts')
        pg.keyboard.press('Escape')
        if pg.eval_on_selector_all('#modal input[type=range]', 'e=>e.length') != 3: errs.append('設定冇三條音量拉條（音樂、音效、環境聲）')
        pg.fill('#modal input[data-snd="sv"]', '30'); pg.dispatch_event('#modal input[data-snd="sv"]', 'input')
        if abs(pg.evaluate('SND2.sv') - 0.3) > 0.01: errs.append('音量拉條冇即時生效')
        shot(pg, 'settings'); pg.click('#modal [data-act="closeM"]')
        tx = pg.evaluate("(()=>{langSet('zh');const a=document.getElementById('hud-tl').innerText+document.getElementById('dock').innerText;langSet('en');const b=document.getElementById('dock').innerText;langSet('yue');const c=document.getElementById('dock').innerText;return [/[嘅咗喺]/.test(a), b.indexOf('Staff')>=0, c.indexOf('員工')>=0]})()")
        if tx[0] or not tx[1] or not tx[2]: errs.append('語言轉換唔對 %s' % tx)
        # 彈數字只喺正常速度
        pg.evaluate("G.speed=30; popNum('+$1','cash',0,0,0)")
        if pg.query_selector('#pops .popn'): errs.append('快進時都彈數字')
        # 落手做安全聲明（暫時關 NOPOP）
        pg.evaluate("(()=>{closeModal();window.NOPOP=false;G.hSafe={};let n=0;while(!hWinOK('read')&&n++<3000)tick(1);G.autoEv=1;closeModal();hStart('read');})()")
        if '此為虛擬演示，非真實作業環境' not in pg.inner_text('#modal'): errs.append('落手做冇安全聲明')
        shot(pg, 'hands_safety'); pg.click('#modal [data-act="hGo"]')
        if not pg.evaluate('!!G.hands'): errs.append('安全聲明之後開唔到落手做')
        else:
            pg.click('#hands [data-act="hPick"] >> nth=0'); pg.click('#hands [data-act="hLog"]')
            if not pg.query_selector('#hands .hlog .hlrow') or not pg.query_selector('#hands .hwhy'): errs.append('冇做啱做錯紀錄或者點解咁做')
            shot(pg, 'hands_log'); pg.click('#hands [data-act="hQuit"]')
        pg.evaluate('window.NOPOP=true; G.autoEv=0')
        # ---------- v0.8.1：2D 送貨地圖、按距離計時間、拖站即刻見到、出咗車鎖住 ----------
        v81 = pg.evaluate("""(()=>{const e=[];if(!G.plan){const d=G.orders.length?G.orders[G.orders.length-1].day:G.day;buildPlan(d);}const P=G.plan;if(!P)return ['冇送貨排程'];
          const sv=JSON.stringify(P.trucks.map(t=>t.stops)), day0=P.day, t0=G.t;
          const tk=P.trucks.find(t=>t.stops.length>=3); if(!tk) return ['冇一架車有三站'];
          const a=oById(tk.stops[0]), b=oById(tk.stops[1]); const ca=G.custs.find(x=>x.id===a.cid), cb=G.custs.find(x=>x.id===b.cid);
          /* v0.33.1：揀中間冇等開門、等午市、停低嘅兩站先比（以前揀頭兩站，遇到等就偶然失敗） */
          const clean=(T,j)=>{const x=oById(T.stops[j]),y=oById(T.stops[j+1]); return x&&y&&!y.wOpen&&!(T.tl||[]).some(q=>q.k==='w'&&q.t0>=x.leave-0.01&&q.t1<=y.arr+0.01)&&!(T.tl||[]).some(q=>q.k==='d'&&q.stall&&q.t0>=x.leave-0.01&&q.t1<=y.arr+0.01);};
          let pr=null; P.trucks.forEach(T=>{ if(pr) return; for(let j=0;j+1<Math.min(T.stops.length,8);j++) if(clean(T,j)){ pr=[oById(T.stops[j]),oById(T.stops[j+1])]; break; } });
          if(pr){ const a2=pr[0], b2=pr[1], c2=G.custs.find(x=>x.id===a2.cid), d2=G.custs.find(x=>x.id===b2.cid); if(Math.abs((b2.arr-a2.leave)-legMin(custNode(c2),custNode(d2))-(b2.late&&!b2.out?b2.jam||0:0))>1.01) e.push('到達時間唔係按路程計'); }
          if(!(tk.km>0)) e.push('冇計公里');
          P.day=G.day; let oid=null, ti=-1, si=-1; P.trucks.some((t0,a)=>t0.stops.some(id=>{const k=P.trucks.findIndex((t,i)=>i!==a&&t.stops.length&&stopFits(oById(id),t)&&capFits(t,oById(id)));if(k>=0){oid=id;ti=k;si=a;return true;}return false;}));   /* v0.13.1：車種分咗五類，搵一對夾得埋嘅車試 */
          if(ti<0) console.log('v0.8.1 呢局冇兩架夾得埋嘅車，跳過改站'); else if(!moveStopTo(oid,ti,1)) e.push('未出車都改唔到站'); else if(P.trucks[ti].stops.indexOf(oid)!==1) e.push('插錯位 '+P.trucks[ti].stops.indexOf(oid));
          if(ti>=0){P.day=G.day-1; G.t=Math.max.apply(null,P.trucks.map(t=>t.dep))+5; const n1=P.trucks[ti].stops.length; if(!truckLocked(ti)) e.push('出咗車冇鎖'); if(moveStopTo(oid,si,0)||P.trucks[ti].stops.length!==n1) e.push('出咗車仲改到站');}
          G.t=t0; P.day=day0; JSON.parse(sv).forEach((s,i)=>P.trucks[i].stops=s); planEta();
          return e})()""")
        if v81: errs.append('v0.8.1 路線 %s' % v81)
        pg.evaluate("ACT.mapOpen(); mapFit(); mapRender(1)"); pg.wait_for_timeout(300)
        # v0.8.6：預設唔畫路線，只有區牌同車；撳「顯示路線」先畫
        d86 = pg.evaluate("[document.querySelectorAll('#map .mline:not(.past)').length, document.querySelectorAll('#mdist .mdb').length, document.querySelectorAll('#mtrucks .mtruck').length, G.plan.trucks.length, MAP.simple]")
        if d86[0] != 0 or d86[1] < 1 or d86[2] != d86[3] or d86[4] != 1: errs.append('v0.8.6 地圖預設應該冇路線、有區牌同車 %s' % d86)
        pg.evaluate("ACT.mapShow(0); mapRender(1)")
        if pg.evaluate("document.querySelectorAll('#map .mline:not(.past)').length") != 1: errs.append('v0.8.6 顯示一條路線唔得')
        pg.evaluate("ACT.mapShow('all'); mapRender(1)")
        if not pg.evaluate("document.getElementById('map').classList.contains('show')"): errs.append('地圖開唔到')
        else:
            nl = pg.evaluate("[document.querySelectorAll('#map .mline:not(.past)').length, document.querySelectorAll('#map .mtruck').length, G.plan.trucks.length]")
            if nl[0] != nl[2] or nl[1] != nl[2]: errs.append('地圖線數或者車數唔對 %s' % nl)
            shot(pg, 'map')
        pg.evaluate("ACT.mapClose&&ACT.mapClose()")
        pg.evaluate("G._pd=G.plan.day; G.plan.day=G.day; openP('sched','deliver')"); pg.wait_for_timeout(200)
        dr = pg.evaluate("""(()=>{const tk=G.plan.trucks;if(tk.length<2)return 'skip';const oid=tk[0].stops[0],ti=tk.findIndex((t,i)=>i>0&&stopFits(oById(oid),t)&&capFits(t,oById(oid)));if(ti<0)return 'skip';const src=document.querySelector('#panel li[data-oid="'+oid+'"]');const dst=document.querySelector('#panel [data-drop="'+ti+'"] li.add')||document.querySelector('#panel [data-drop="'+ti+'"]');if(!src||!dst)return 'nodom';
          const dt=new DataTransfer();src.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));dst.dispatchEvent(new DragEvent('dragover',{bubbles:true,dataTransfer:dt,cancelable:true}));dst.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:dt,cancelable:true}));src.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:dt}));
          return !!document.querySelector('#panel [data-drop="'+ti+'"] li[data-oid="'+oid+'"]')})()""")
        pg.evaluate("G.plan.day=G._pd; G.panel=null")
        if dr is not True and dr != 'skip': errs.append('排程拖站之後冇即刻顯示 %s' % dr)
        # ---------- v0.8.2：真實街道（OpenStreetMap）、沿街道路線、出處 ----------
        v82 = pg.evaluate("""(()=>{const e=[];const O=osmInit();if(!O)return ['冇街道數據'];if(O.nN<10000||O.nE<10000)e.push('街道太少 '+O.nN);
          const cs=liveCusts();if(cs.some(c=>!O.ok[custNode(c)]))e.push('有客唔喺連通街道上');if(!O.ok[depotNode()])e.push('倉唔喺連通街道上');
          for(let k=0;k<12;k++){const a=custNode(cs[k%cs.length]),b=custNode(cs[(k*7+3)%cs.length]);if(a===b)continue;const r=routeN(a,b),st=Math.hypot(O.nx[a]-O.nx[b],O.ny[a]-O.ny[b]);if(r.km<st*0.99)e.push('路線短過直線');if(r.pts.length<4)e.push('路線冇沿街');
            if(r.min<=0)e.push('時間唔啱');}
          /* 單程路：有向圖入面，單程路只可以順住行 */
          for(let i=0;i<O.nE;i++){if(!O.eow[i])continue;const a=O.ea[i],b=O.eb[i];let back=false;for(let j=O.F.off[b];j<O.F.off[b+1];j++)if(O.F.ed[j]===~i)back=true;if(back){e.push('單程路可以逆行');break}}
          if(!(G.plan&&G.plan.trucks.every(t=>t.km>0)))e.push('車冇公里數');
          return e})()""")
        if v82: errs.append('v0.8.2 街道 %s' % v82)
        pg.evaluate("ACT.mapOpen(); mapRender(1)"); pg.wait_for_timeout(300)
        a82 = pg.evaluate("[!!document.querySelector('#map .mattr')&&document.querySelector('#map .mattr').textContent.includes('OpenStreetMap'), !!document.getElementById('mbase'), MAP.drawMs||0]")
        if not a82[0] or not a82[1] or not a82[2]: errs.append('v0.8.2 地圖底圖或者出處唔見 %s' % a82)
        pg.evaluate("ACT.mapClose()")
        # ---------- v0.8.3：全港地圖、canvas 底圖、十八區 ----------
        v83 = pg.evaluate("""(()=>{const e=[];const O=osmInit();if(O.dist.length!==18)e.push('區數 '+O.dist.length);if(O.nN<30000)e.push('唔夠全港 '+O.nN);
          const cs=liveCusts();cs.forEach(c=>{const a=custDist(c),b=distAt(KM[c.dist]);if(a!==b)e.push(c.dist+' 嘅客擺咗喺 '+distName(a));});
          const s=distStats();if(s.reduce((a,x)=>a+x.cust,0)!==cs.length)e.push('分區客數唔對');
          return e.slice(0,5)})()""")
        if v83: errs.append('v0.8.3 分區 %s' % v83)
        pg.evaluate("ACT.mapOpen(); ACT.mapTab('dist'); mapRender(1)"); pg.wait_for_timeout(400)
        n83 = pg.evaluate("[document.querySelectorAll('#map .mdr').length, !!document.getElementById('mbase'), MAP.vb[2]]")
        if n83[0] != 18 or not n83[1]: errs.append('v0.8.3 分區列表或者底圖 %s' % n83)
        pg.evaluate("ACT.mapDist(osmInit().dist.findIndex(d=>d.nm==='%s')); mapRender(1)" % ('深水埗區'))
        pg.wait_for_timeout(400)
        d83 = pg.evaluate("[MAP.dist, MAP.vb[2], !!document.querySelector('#map .mkpi'), document.querySelectorAll('#map .mcl li').length]")
        if d83[0] is None or d83[1] > 12 or not d83[2]: errs.append('v0.8.3 撳區冇放大或者冇資料 %s' % d83)
        shot(pg, 'mapdist')
        # v0.8.8：揀區即刻顯示送呢區嘅全部路線，右邊可以逐條收埋；顯示咗嘅站有店名同要求時間
        d88 = pg.evaluate("[Object.keys(MAP.dline||{}).length, document.querySelectorAll('#mdyn .mline:not(.past)').length, document.querySelectorAll('#map [data-act=mapDLine]').length, [...document.querySelectorAll('#mdyn .meta.sub')].some(t=>/要 /.test(t.textContent))]")
        if d88[0] and (d88[1] != d88[0] or d88[2] < d88[0] or not d88[3]): errs.append('v0.8.8 揀區路線 %s' % d88)
        if d88[0]:
            pg.evaluate("ACT.mapDLine(Object.keys(MAP.dline)[0]); mapRender(1)")
            if pg.evaluate("document.querySelectorAll('#mdyn .mline:not(.past)').length") != d88[0] - 1: errs.append('v0.8.8 收埋一條路線唔得')
        pg.evaluate("ACT.mapDist(-1); ACT.mapTab('line'); ACT.mapClose()")
        # ---------- v0.8.5：送貨 AI L2 用真實路程同收貨時間排，唔會差過人手排 ----------
        v85 = pg.evaluate("""(()=>{const e=[];const a=G.s.ai.drv,keep=JSON.stringify(a),P0=G.plan;if(!P0)return ['冇排程'];const d=P0.day;
          a.lvl=0;a.prev=0;a.p=null;buildPlan(d);const m=G.plan;if(m.mode!=='man')e.push('冇 AI 唔係人手排');if(!/人手排/.test(planModeHTML()))e.push('人手排冇說明');
          a.lvl=2;a.prev=2;buildPlan(d);const P=G.plan,c=P.cmp;if(P.mode!=='ai')e.push('L2 冇用 AI 排');
          if(c.ai.late*60+c.ai.km*2>c.man.late*60+c.man.km*2+0.01)e.push('AI 排差過人手 '+JSON.stringify(c));
          const s=planScore(P.trucks);if(s.late!==c.ai.late)e.push('比較數唔對');
          const ids=[].concat(...P.trucks.map(t=>t.stops)).sort((x,y)=>x-y),ids0=[].concat(...m.trucks.map(t=>t.stops)).sort((x,y)=>x-y);if(ids.join()!==ids0.join())e.push('AI 排漏咗或者重複咗單');
          if(!/AI 路線優化排/.test(planModeHTML()))e.push('AI 排冇說明');
          Object.assign(a,JSON.parse(keep));buildPlan(d);return e})()""")
        if v85: errs.append('v0.8.5 AI 排車 %s' % v85)
        # ---------- v0.8.10：送完嘅車去支援快遲到嘅單 ----------
        v810 = pg.evaluate("""(()=>{const e=[];const P=G.plan;if(!P||P.trucks.length<2)return [];let A=-1,B=-1;P.trucks.some((t,a)=>{const b=P.trucks.findIndex((u,k)=>k!==a&&u.cls===t.cls&&!u.hire&&!t.hire);if(b>=0){A=a;B=b;return true;}return false;});if(A<0)return [];/* v0.13.1：揀兩架同車種嘅車 */if(P.trucks[A].dep>P.trucks[B].dep){const x=A;A=B;B=x;}/* v0.17.2：閒車要出得早過要支援嗰架（裝車時間唔同，晏出嘅車未出倉唔算閒） */const keep=JSON.stringify(P.trucks.map(t=>t.stops)),day0=P.day,t0=G.t,sup0=G.supN||0;
          P.trucks[B].stops=P.trucks[B].stops.concat(P.trucks[A].stops);P.trucks[A].stops=[];P.trucks.forEach(t=>t.ev=[]);planEta();
          const ids0=[].concat(...P.trucks.map(t=>t.stops)).sort((a,b)=>a-b).join();
          const tk=P.trucks[B],o2=oById(tk.stops[1]);P.day=G.day-1;G.t=o2.arr-3;P.supT=0;const late0=tk.stops.filter(id=>oById(id).lateW).length;
          supportCheck();const did=(G.supN||0)>sup0;
          if(late0>3&&!did)e.push('有車閒住、'+late0+' 站會遲都冇支援 '+JSON.stringify({T:G.t,Adep:P.trucks[A].dep,Bdep:tk.dep,cls:tk.cls,live:planLive(),sup:G.support,osm:!!osmInit(),drv:lvlOf(G.s,'drv'),ev:P.trucks.map(t=>(t.ev||[]).length).join('')}));
          if(did){const ids1=[].concat(...P.trucks.map(t=>t.stops)).sort((a,b)=>a-b).join();if(ids1!==ids0)e.push('支援之後單唔齊或者重複');
            if(!(P.trucks[A].ev||[]).some(x=>x.k==='meet'))e.push('閒車冇去會合');const late1=P.trucks.reduce((n,t)=>n+t.stops.filter(id=>oById(id).lateW&&oById(id).arr>G.t).length,0);if(late1>=late0)e.push('支援之後冇少遲 '+late0+'→'+late1);
            for(let tt=G.t;tt<G.t+120;tt+=7){const s=G.t;G.t=tt;P.trucks.forEach((t,i)=>{const r=truckPos(t,i);if(!r||!r.p||isNaN(r.p[0]))e.push('車位置錯');});G.t=s;}}
          G.t=t0;P.day=day0;JSON.parse(keep).forEach((s,i)=>{P.trucks[i].stops=s;P.trucks[i].ev=[]});G.orders.forEach(o=>delete o.from);planEta();return e})()""")
        if v810: errs.append('v0.8.10 支援 %s' % v810)
        # ---------- v0.8.11：車多過司機，冇司機嘅車唔出 ----------
        v811 = pg.evaluate("""(()=>{const e=[];const v0=G.s.veh.slice(),d=G.plan?G.plan.day:G.day;G.s.veh.push('truck','truck');buildPlan(d);const dv=driversFor(d);
          if(G.plan.trucks.length>Math.min(G.s.veh.length,dv.n))e.push('出車數多過司機 '+G.plan.trucks.length+'>'+dv.n);if(G.plan.trucks.length===G.s.veh.length&&dv.n<G.s.veh.length)e.push('買咗車冇司機都出車');
          if(dv.n<G.s.veh.length&&!/停喺倉/.test(planModeHTML()))e.push('冇講邊幾架車停喺倉');G.s.veh=v0;buildPlan(d);return e})()""")
        if v811: errs.append('v0.8.11 司機 %s' % v811)
        # ---------- v0.13.0：排程車卡收埋、篩選；提早裝車同凌晨交通 ----------
        v13 = pg.evaluate("""(()=>{const e=[],s=G.s,keep={lt:s.loadT,ride:s.ride,plan:G.plan,f:G.schF,o:G.schOpen}; const d=Math.max.apply(null,G.orders.map(o=>o.day)); if(!G.orders.some(o=>o.day===d&&!o.miss)) return ['冇單試'];
          let P=buildPlan(d); G.schOpen={}; G.schF=null; let h=PBODY.sched('send'); if(!/tk-closed/.test(h)) e.push('車卡預設冇收埋'); if(!/data-act="schF"/.test(h)) e.push('冇篩選');
          ACT.schTog('0'); h=PBODY.sched('send'); if(/data-drop="0"[^>]*>/.test(h)&&new RegExp('class="truck[^"]*tk-closed[^"]*" data-drop="0"').test(h)) e.push('撳睇站冇打開');
          ACT.schF('late',{dataset:{k:'st'}}); h=PBODY.sched('send'); const nl=P.trucks.filter(t=>!t.stops.some(id=>{const o=oById(id);return o&&o.lateW;})).length; if(nl&&(h.match(/tk-hide/g)||[]).length!==nl) e.push('只睇有遲到唔啱');
          const minDep=p=>Math.min.apply(null,p.trucks.filter(t=>t.stops.length).map(t=>t.dep));
          s.loadT=0; P=buildPlan(d); pickSched(d); const a=minDep(P); s.loadT=165; P=buildPlan(d); pickSched(d); const b=minDep(P); if(!(b<a)) e.push('提早裝車冇早啲出');
          if(P.trucks.some(t=>t.load&&t.dep<pickReady(t)+LOAD_FIX)) e.push('貨未執晒就出車');
          const w=JSON.parse(JSON.stringify(s)); w.loadT=165; w.ride='taxi'; shopStep(w,{d:1,r:RNG(6)}); if(!(w.hist[w.hist.length-1].cost.ride>0)) e.push('報銷的士冇計錢');
          const w2=JSON.parse(JSON.stringify(s)); w2.loadT=165; w2.ride='boss'; shopStep(w2,{d:1,r:RNG(6)}); const w3=JSON.parse(JSON.stringify(s)); w3.loadT=0; shopStep(w3,{d:1,r:RNG(6)}); if(!(w2.hist[w2.hist.length-1].ownerH>=w3.hist[w3.hist.length-1].ownerH)) e.push('老闆接人冇用老闆時間');
          s.loadT=keep.lt; s.ride=keep.ride; G.schF=keep.f; G.schOpen=keep.o; G.plan=keep.plan; if(G.plan) buildPlan(G.plan.day); return e})()""")
        if v13: errs.append('v0.13.0 %s' % v13)
        # ---------- v0.37.1：倉務 22:00 開始執、邊執邊裝、裝車人數、替更分病假同有車冇人開、隔日貨夜啲送（用戶「倉務晚上10：00上班，爲什麽12點才裝貨」→「照呢三點改，同時每輛車的裝車倉務數量也要控制……我爲什麽不能再17：30 后送明天要到的貨？」） ----------
        v371 = pg.evaluate("""(()=>{const e=[]; closeModal(); G.autoEv=1; let nn=0; while(!(G.t>=1390)&&nn++<1500) tick(1); G.autoEv=0; G.evQ=[]; closeModal();
          const P0=G.plan; if(!P0||P0.day!==G.day) return ['截單後冇聽朝排程']; const d=G.day, s=G.s, keep={nl:s.nightLoad,c:s.nlCrew,r:s.relief,i:s.relIdle,v:s.veh.slice(),pd:s.preDel,pl:s.preLate};
          /* 1：22:00 開始執已處理嘅單；截單前唔會執未處理嘅單 */
          buildPlan(d); pickSched(d); const os=G.orders.filter(o=>o.day===d&&o.st==='ok'); if(!(G.pkInfo.pre>0)) e.push('22:00–23:00 冇執貨'); if(os.some(o=>o.pickT0<PICK_SHIFT-1e-6)) e.push('22:00 前就執貨');
          if(os.some(o=>o.pickT0<CUTOFF&&procOf(o)>o.pickT0+1e-6)) e.push('執咗未處理好嘅單');
          /* 2：夜更裝車：每架有站嘅車都有裝車時間、六成先裝、執晒先裝完、人數跟設定 */
          s.nightLoad=1; for(const c of [1,3]){ s.nlCrew=c; buildPlan(d); pickSched(d); const T=G.plan.trucks.filter(t=>t.stops.length);
            if(T.some(t=>!t.nlA||!t.nlB||!t.load)) e.push('有車冇計裝車時間 '+c); T.forEach(t=>{ const last=Math.max.apply(null,t.stops.map(id=>{const o=oById(pickPid(id)); return o&&o.day===d&&o.pickAt!==undefined?o.pickAt:CUTOFF;}));
              if(t.nlB&&t.nlB[1]<last) e.push('貨未執晒已經裝完'); if(t.nlA&&t.nlA[0]<CUTOFF) e.push('截單前已經裝車'); if(t.nlCrew!==Math.min(c,G.pkInfo.n)) e.push('裝車人數唔跟設定'); if(t.dep<t.load.t1) e.push('未裝完就開'); });
            if(G.pkInfo.crew!==Math.min(c,G.pkInfo.n)) e.push('pkInfo 人數錯'); }
          /* 3：有車冇人開唔會自己叫替更；設咗上限唔會超 */
          s.relief=1; s.relIdle=0; s.veh.push('dry','dry'); let r=driversFor(d); if(r.relIdle) e.push('冇設上限都叫咗替更');
          s.relIdle=1; r=driversFor(d); if(r.relIdle>1) e.push('替更超過上限'); s.relief=0; s.relIdle=0; r=driversFor(d); if(r.relief) e.push('兩樣都關仲有替更');
          /* 4：隔日貨：有鎖匙嘅客最遲 21:30，冇鎖匙照 17:30；過咗 18:00 唔當收咗工 */
          s.preDel=1; s.preLate=1; const c0=liveCusts().find(c=>{recvOf(c); return c.key;}), c1=liveCusts().find(c=>{recvOf(c); return !c.key;});
          if(c0&&preWinOf({cid:c0.id})!==PRE_LATE.win) e.push('有鎖匙客唔可以夜啲送'); if(c1&&preWinOf({cid:c1.id})!==PRE.win) e.push('冇鎖匙客都夜送');
          if(c0){ const o={cid:c0.id,pre:1,winT:PRE_LATE.win}; if(recvShut(c0,20*60,o)) e.push('隔日貨夜送當咗收工'); if(ruleAt(o,20*60)[1]>=RULE_PEN.shut) e.push('隔日貨夜送有收工成本'); }
          s.preLate=0; if(preEnd()!==T2_END) e.push('關咗仲用夜晚返倉時間');
          openP('staff','hire'); const H=document.getElementById('panel').innerHTML; if(H.indexOf('有車冇人開')<0||H.indexOf('司機病假')<0) e.push('替更冇分兩種');
          openP('space','load'); s.nightLoad=1; renderPanel(); if(document.getElementById('panel').innerHTML.indexOf('每架車幾多個倉務裝')<0) e.push('冇裝車人數設定');
          openP('biz','strat'); s.preDel=1; renderPanel(); if(document.getElementById('panel').innerHTML.indexOf('隔日貨最遲送到幾點')<0) e.push('冇隔日貨時間設定');
          s.nightLoad=keep.nl; s.nlCrew=keep.c; s.relief=keep.r; s.relIdle=keep.i; s.veh=keep.v; s.preDel=keep.pd; s.preLate=keep.pl; buildPlan(d); pickSched(d); G.panel=null; renderPanel(); return e})()""")
        if v371: errs.append('v0.37.1 %s' % v371)
        # ---------- v0.37.0：現金逐日、揀貨上限同夜更裝車、排車固定次數、排車避禁區同收咗工（用戶「1，2，3，4可以開始做了，在相應面板加小字説明」） ----------
        v370 = pg.evaluate("""(()=>{const e=[]; closeModal(); G.autoEv=1; let nn=0; while(!(G.t>=1390)&&nn++<1500) tick(1); G.autoEv=0; G.evQ=[]; closeModal();   /* 推到截單後：今晚嘅單同聽朝排程 */
          const P0=G.plan; if(!P0||P0.day!==G.day) return ['截單後冇聽朝排程']; const d=G.day, H=s=>JSON.stringify(s.trucks.map(t=>t.stops));
          /* 3：同一批單排兩次要一樣（固定計算次數，唔睇路線快取） */
          buildPlan(d); pickSched(d); const a=H(G.plan); buildPlan(d); pickSched(d); if(H(G.plan)!==a) e.push('同一批單排兩次唔一樣'); if(PLAN_EV.safe<20) e.push('保險時限太細');
          /* 2：同一架車同一時間最多 PICK_TK 人揀；每張單有人揀 */
          const os=G.orders.filter(o=>o.day===d&&o.st==='ok'); if(os.some(o=>o.pickAt===undefined)) e.push('有單冇人揀');
          const R={}; G.plan.trucks.map((tk,i)=>[i,tk.dep]).sort((x,y)=>x[1]-y[1]).forEach((x,r)=>G.plan.trucks[x[0]].stops.forEach(id=>{const p=pickPid(id); if(R[p]===undefined||R[p]>r) R[p]=r;}));
          const po=os.filter(o=>o.pickT0>=CUTOFF);   /* v0.37.1：截單前按客執、放分貨區，未分車，唔計一架車幾多人 */
          po.forEach(o=>{ const g=R[o.id]; if(g===undefined) return; const n=po.filter(x=>R[x.id]===g&&x.pickT0<o.pickT0+1e-6&&x.pickAt>o.pickT0+1e-6).length; if(n>PICK_TK) e.push('一架車同時 '+n+' 人揀'); });
          if(pickCrowdK(spaceOf(G.s).pick)!==1||!(pickCrowdK(spaceOf(G.s).pick+2)>1)) e.push('執貨位唔夠冇慢');
          const keep=G.s.nightLoad; G.s.nightLoad=1; buildPlan(d); pickSched(d); if(!(G.pkInfo.loadMin>0)) e.push('夜更裝車冇用倉務時間'); if(G.plan.trucks.some(t=>t.stops.length&&t.load&&t.nlStart!==undefined&&t.load.t0<Math.round(t.nlStart-1440)-0.5)) e.push('倉務未得閒就開始裝車'); G.s.nightLoad=keep; buildPlan(d); pickSched(d);
          /* 4：排車計禁區、收咗工 */
          const o=os.find(x=>custOf(x)); if(o){ const c=custOf(o), dk=c.dist; c.dist='旺角'; if(!(ruleAt(o,500)[1]>0)) e.push('禁區冇成本'); c.dist=dk; if(!(ruleAt(o,1300)[1]>=RULE_PEN.shut)) e.push('收咗工冇成本'); }
          /* 1：現金逐日，一次性即日見，週尾等於引擎 */
          const c0=cashNow(); oneOff(G.s,-1000,'測試一次性'); if(Math.abs(c0-cashNow()-1000)>1) e.push('一次性冇即日見'); G.s.oneoff+=1000; G.s.log.pop();
          const C=cashSplit(); if(Math.abs(C.flow+C.fixed-(G.s.cash-G.cash0))>1) e.push('逐日加埋唔等於成星期'); if(C.ws&&C.w[6]&&!G.s.days7) e.push('星期日冇送貨都入收數');
          openP('sched','pick'); if(document.getElementById('panel').innerHTML.indexOf('揀貨規則')<0) e.push('夜更執貨冇小字'); openP('sched','deliver'); if(document.getElementById('panel').innerHTML.indexOf('禁區')<0) e.push('送貨排程冇小字'); openP('money','week'); if(document.getElementById('panel').innerHTML.indexOf('逐日入帳')<0) e.push('財務冇小字');
          G.panel=null; renderPanel(); return e})()""")
        if v370: errs.append('v0.37.0 %s' % v370)
        # ---------- v0.36.0：易用同跳轉（用戶「還有什麽可以改善的，包括可視度和容易使用度，跳轉的容易程度等等」→「全部做了吧」） ----------
        v360 = pg.evaluate("""(()=>{const e=[]; closeModal(); const P=()=>document.getElementById('panel'); NAVH.length=0;
          openP('orders','morning'); renderGameUI(); if(!P().querySelector('.relrow [data-act="go"]')) e.push('冇相關掣'); if((P().querySelector('.phead h2')||{}).textContent.indexOf('›')<0) e.push('冇寫喺邊度');
          if(!P().querySelectorAll('.pbody .ent').length) e.push('客名車號冇連結'); const rows=P().querySelectorAll('.pbody table.otab tr:not(:first-child)').length; if(rows>PG_N&&!P().querySelector('.pgmore')) e.push('長列表冇分頁');
          if(rows>PG_N&&P().querySelectorAll('.pbody table.otab tr.pghide').length!==rows-PG_N) e.push('分頁收埋數唔啱');
          openP('money','week'); renderGameUI(); if(!P().querySelector('.navback')) e.push('冇返回掣'); ACT.back(); if(!(G.panel.id==='orders'&&G.panel.sub==='morning')) e.push('返回唔啱 '+G.panel.id);
          const c=liveCusts()[0]; ACT.ent('c:'+c.id); if(!(G.panel.id==='cust'&&G.panel.sub==='file'&&G.cSel===c.id)) e.push('撳客名冇去檔案'); ACT.ent('s:'+G.s.staff[0].name); if(G.panel.id!=='staff') e.push('撳員工名冇去員工');
          renderGameUI(); const tr=document.getElementById('hud-tr'); if(tr.querySelectorAll('.kgo[data-act="go"]').length<6) e.push('右上數字撳唔到');
          const lg=G.log.find(x=>x.day); openP('log','all'); renderGameUI(); const ln=(P().querySelector('.lrow .num')||{}).textContent||''; if(/^年/.test(ln.trim())) e.push('日誌日子仲有「年」');
          openP('todo'); renderGameUI(); if(!P().querySelector('.pbody')) e.push('冇待處理頁'); if(!document.querySelector('.dockbar [data-v="todo"]')) e.push('dock 冇待處理');
          const L=todoItems(); if(!Array.isArray(L)) e.push('todoItems 錯'); if(L.some((x,i)=>i&&x.lv>L[i-1].lv)) e.push('待處理冇按緊急排');
          G.fq='阿'; const fh=finderHTML(); if(fh.indexOf('客、車、員工')<0) e.push('搵功能冇員工'); G.fq='';
          if(segCardHTML({t:'x',act:'relief',cur:0,opts:[{v:0,l:'a'}]}).indexOf('class="when"')<0) e.push('設定卡冇寫幾時生效');
          if(typeof keysHTML!=='function'||keysHTML().indexOf('Backspace')<0) e.push('冇快捷鍵表');
          MAP.sel=-1; const fake={trucks:[{stops:Array(40).fill(0)}]}; lblCrowd(fake,[0]); if(!MAP._crowd||lblOK({lateW:0},0,false)||!lblOK({lateW:1},0,false)) e.push('地圖標籤收細唔啱'); MAP._crowd=false;
          G.panel=null; renderGameUI(); return e})()""")
        if v360: errs.append('v0.36.0 %s' % v360)
        # ---------- v0.35.4：隔日貨下晝送唔切改聽朝送，唔當冇送到（用戶「這不第二天才要送到嗎，怎麽沒送到」） ----------
        v354 = pg.evaluate("""(()=>{const e=[]; closeModal(); const s=G.s, P0=G.plan; if(!P0) return e; const d=planLive()?G.day:P0.day, keep=s.preDel; s.preDel=1;
          buildPlan(d); pickSched(d); const P=G.plan; P.trucks.forEach(tk=>tk.stops.forEach((id,i)=>{ const o=oById(id); if(!o||!o.pre||!(tk.pmRun||(tk.t2!==undefined&&i>=tk.t2))) return; if(o.undel) e.push('下晝轉隔日貨仲有冇送到'); else if(o.arr>PRE.win+0.5) e.push('下晝轉隔日貨 17:30 後先到 '+hm(o.arr)); }));
          (P.cutIds||[]).forEach(id=>{const o=oById(id); if(o&&o.pre) e.push('隔日貨被剪走當冇送到');}); (P.preBack||[]).forEach(id=>{const o=oById(id); if(!o||o.undel||!o.preBack) e.push('改聽朝送嘅單標記唔啱'); if(P.trucks.some(t=>t.stops.includes(id))) e.push('改聽朝送嘅站仲喺車上');});
          if(winTxt({pre:1},null).indexOf('先用')<0) e.push('隔日貨字眼冇講幾時用');
          if((P.preBack||[]).length){ openP('sched','deliver'); if(document.getElementById('panel').innerHTML.indexOf('隔日貨改聽朝送')<0) e.push('排程冇講改聽朝送'); }
          s.preDel=keep; G.orders.forEach(o=>{delete o.pre; delete o.winT; if(!o.preNext) delete o.preBack;}); buildPlan(P0.day); pickSched(P0.day); G.panel=null; renderPanel(); return e})()""")
        if v354: errs.append('v0.35.4 %s' % v354)
        # ---------- v0.35.3：車廂加兩成（用戶「加2成車廂空間和可放的箱子」） ----------
        v353 = pg.evaluate("""(()=>{const e=[]; const W={truck:110,chill:110,dual:105,dry:130,van:45}; for(const k in W){ const r=VCAP[k].box/W[k]; if(Math.abs(r-1.2)>0.01) e.push(k+' 唔係加兩成 '+VCAP[k].box); }
          if(VCAP.dual.frz+VCAP.dual.chl!==VCAP.dual.box) e.push('雙溫車兩格加埋唔等於總箱數'); if(VCAP.dry.kg!==2500||VCAP.truck.kg!==2000) e.push('載重唔應該改'); return e})()""")
        if v353: errs.append('v0.35.3 %s' % v353)
        # ---------- v0.35.2：車廂用標準紙箱計、車廂裝唔落搬第二轉、更表人手估算（用戶「合理化貨車能搭載的箱子，你用標準箱來做正常一個箱子，而且小字説明」「同時看能不能加入寫字樓裏面員工的估算和把司機拆成上下午的估算需要多少」） ----------
        v352 = pg.evaluate("""(()=>{const e=[]; closeModal(); const P0=G.plan; if(!P0) return e; const d=planLive()?G.day:P0.day;   /* 已出車嘅日唔會再分車，用聽朝嗰批試 */
          if(!(VCAP.dry.box>=110&&VCAP.dry.box<=170)) e.push('常溫貨車箱數唔合理 '+VCAP.dry.box); if(VCAP.truck.box>VCAP.dry.box||VCAP.dual.frz+VCAP.dual.chl!==VCAP.dual.box) e.push('凍車／雙溫車箱數唔對'); if(BOX_STD.indexOf('50 × 40 × 35')<0) e.push('冇標準箱尺寸');
          buildPlan(d); pickSched(d); G.plan.trucks.forEach(tk=>{ if(tk.hire||!tk.stops.length) return; if(!loadOK(tk,truckLoad(tk))) e.push(tk.cls+' 超載 '+truckLoad(tk).box+'/'+capOf(tk).box); });
          (G.plan.cutIds||[]).forEach(id=>{const o=oById(id); if(!o||!o.undel||!o.rej) e.push('剪咗嘅站冇原因');});
          const z={amb:5,chl:3,frz:1}; coldMerge({cls:'dual'},z); if(z.amb||z.chl!==8) e.push('雙溫車常溫貨冇放冷格');
          openP('sched','deliver'); if(document.getElementById('panel').innerHTML.indexOf('boxnote')<0) e.push('排程冇小字說明');
          const n=rsNeed(d); ['clerks','office','pm'].forEach(k=>{ if(!(k in n)) e.push('rsNeed 冇 '+k); }); if(n.office!=null&&!(n.office>=1&&n.office<40)) e.push('寫字樓估算出界 '+n.office);
          openP('staff','roster'); const h=document.getElementById('panel').innerHTML; ['凌晨司機','下晝司機','文員','寫字樓'].forEach(w=>{ if(h.indexOf(w)<0) e.push('更表人手行冇 '+w); });
          if(d!==P0.day){ buildPlan(P0.day); pickSched(P0.day); } G.panel=null; renderPanel(); return e})()""")
        if v352: errs.append('v0.35.2 %s' % v352)
        # ---------- v0.35.1：自動排更（用戶「加入自動排更表的功能，可選擇打開或否，最大化滿足需求爲準」） ----------
        v351 = pg.evaluate("""(()=>{const e=[]; closeModal(); const s=G.s, k={d7:s.days7, g7:G.days7, w5:s.week5, ar:s.autoRoster, r:s.staff.map(p=>p.rest)};
          s.days7=0; G.days7=0; s.week5=0; if(autoRoster('t')!==null) e.push('六日工作周都排咗');
          s.days7=1; G.days7=1; s.staff.forEach(p=>p.rest=0); const R=autoRoster('t'); if(!R||!R.length) e.push('冇排到'); else {
            R.forEach(g=>{ const tot=g.on.reduce((a,b)=>a+b,0), nd=g.need.reduce((a,b)=>a+b,0); if(Math.abs(tot-nd)>0.6) e.push(g.nm+' 人日唔對'); const mx=Math.max(...g.on.map((v,w)=>Math.abs(v-g.need[w]))); if(mx>1.6) e.push(g.nm+' 某日差太遠 '+mx.toFixed(1)); });
            const dr=s.staff.filter(p=>p.role==='driver'); if(dr.length>=4&&new Set(dr.map(p=>p.rest)).size<2) e.push('司機全部同一日休'); }
          s.staff.forEach(p=>{ const c=[0,1,2,3,4,5,6].filter(w=>isRest(p,w)).length; if(c<1) e.push(p.name+' 冇休息日'); });
          ACT.autoRoster('1'); if(!s.autoRoster) e.push('開唔到'); openP('staff','roster'); if(document.getElementById('panel').innerHTML.indexOf('自動排更')<0) e.push('更表冇自動排更卡');
          s.days7=k.d7; G.days7=k.g7; s.week5=k.w5; s.autoRoster=k.ar; s.staff.forEach((p,i)=>p.rest=k.r[i]); G.panel=null; renderPanel(); return e})()""")
        if v351: errs.append('v0.35.1 %s' % v351)
        # ---------- v0.35.0：司機最多 12 個鐘、下晝更換更配貨、更表週曆（用戶「不需要讓一個司機做15小時。司機最多能做12小時吧…你把時間表改成類似圖片這種」） ----------
        v350 = pg.evaluate("""(()=>{const e=[]; closeModal(); const s=G.s, P0=G.plan; if(!P0) return e; const d=P0.day, dr=s.staff.filter(p=>p.role==='driver'), pm0=dr.map(p=>p.pm), dm=s.drvMax;
          if(DRV_OPT.some(x=>x>12)) e.push('上限仲有超過 12'); s.drvMax=14; if(drvMax()>12) e.push('drvMax 超過 12'); s.drvMax=dm;
          const chk=tag=>{ G.plan.trucks.forEach(tk=>{ if(tk.hire||!tk.stops.length) return; const x=drvShift(tk); if(!x) return; const am=tk.pmD&&tk.t2!==undefined?tkMornH(tk):x.h; if(am>drvMax()+0.25) e.push(tag+' 凌晨更做 '+am.toFixed(1)+' 個鐘'); if(tk.pmD&&tk.t2!==undefined&&!tk.pmRun){ if((tk.ret-PM_START)/60>drvMax()+0.25) e.push(tag+' 下晝更超時'); const st=tk.stops.slice(tk.t2).map(oById).filter(Boolean); if(st.some(o=>!o.undel&&o.arr<PM_START)) e.push(tag+' 下晝更未返工就送'); } }); };
          buildPlan(d); pickSched(d); chk('冇下晝更'); const ids0=G.plan.trucks.reduce((a,t)=>a.concat(t.stops),[]).concat(G.plan.cutIds||[]).sort((a,b)=>a-b).join(',');
          (G.plan.cutIds||[]).forEach(id=>{const o=oById(id); if(!o||!o.undel) e.push('剪咗嘅站唔係冇送到');});
          dr.slice(0,Math.max(1,Math.floor(dr.length/4))).forEach(p=>p.pm=1); buildPlan(d); pickSched(d); chk('有下晝更'); if(!G.plan.trucks.some(t=>t.pmD)) e.push('有下晝更但冇換更');
          const sp=G.plan.trucks.find(t=>t.split); if(sp&&!(sp.ev||[]).some(x=>x.split&&x.fromT>=0)) e.push('換更冇等 12:00');
          openP('staff','roster'); const h=document.getElementById('panel').innerHTML; if(h.indexOf('class="rgrid"')<0||h.indexOf('rcard')<0) e.push('更表唔係週曆');
          dr.forEach((p,i)=>p.pm=pm0[i]); buildPlan(d); pickSched(d); G.panel=null; renderPanel(); return e})()""")
        if v350: errs.append('v0.35.0 %s' % v350)
        # ---------- v0.34.1：撳掣唔會自動向下捲（用戶「爲什麽我在ui 上面調數字就會莫名其妙自動往下滑」「按什麽也是」） ----------
        v341 = pg.evaluate("""(async()=>{const e=[]; closeModal(); const W=ms=>new Promise(r=>setTimeout(r,ms));
          const T=[['stock','plan','[data-act="invD"][data-v="1"]','[data-act="invD"][data-v="-1"]'],['biz','strat','[data-act="kdPol"][data-v="photo"]','[data-act="kdPol"][data-v="basic"]'],['staff','hire','[data-act="hirePm"][data-v="1"]','[data-act="hirePm"][data-v="0"]']];
          for(const [p,s,a,b] of T){ openP(p,s); await W(80); const pb=document.querySelector('#panel .pbody'); if(!pb||pb.scrollHeight<pb.clientHeight+150) continue; pb.scrollTop=150; await W(80);
            for(const sel of [a,b]){ const bt=document.querySelector('#panel '+sel); if(!bt) { e.push(p+' 冇掣 '+sel); continue; } bt.click(); await W(150); const pb2=document.querySelector('#panel .pbody'); if(Math.abs(pb2.scrollTop-Math.min(150,pb2.scrollHeight-pb2.clientHeight))>2) e.push(p+'/'+s+' 撳完捲咗去 '+pb2.scrollTop); } }
          G.panel=null; renderPanel(); return e})()""")
        if v341: errs.append('v0.34.1 %s' % v341)
        # ---------- v0.34.0：員工更表、每日單量按星期幾變（用戶「員工這裏加一個更表…你可以在周末看情況加減訂單，我對應安排人手」） ----------
        v340 = pg.evaluate("""(()=>{const e=[]; closeModal(); const s=G.s, k={d7:s.days7, g7:G.days7, r:s.staff.map(p=>p.rest)};
          const ks=[...Array(7)].map((_,i)=>dowK(G.day+i)); if(Math.max(...ks)-Math.min(...ks)<0.08) e.push('每日單量冇變'); if(ks.some(x=>!(x>0.5&&x<1.6))) e.push('單量倍數出界');
          const d1=G.day+1, w0=d1-(d1%7); let sm=0,n=0; for(let i=0;i<7;i++){ const dd=w0+i; if(!delivDay(dd)) continue; sm+=dowK(dd-1); n++; } if(Math.abs(sm/n-1)>0.02) e.push('一星期總數變咗 '+(sm/n).toFixed(3));
          s.days7=1; G.days7=1; const p=s.staff[0]; p.rest=2; if(rsCell(p, G.day+((2-G.day%7+7)%7)).k!=='rest') e.push('休息日格唔係休');
          openP('staff','roster'); let h=document.getElementById('panel').innerHTML; if(h.indexOf('rgrid')<0) e.push('冇更表');
          ACT.rsRest('4',{dataset:{k:'0'}}); if(p.rest!==4) e.push('撳格改唔到休息日');
          s.days7=0; G.days7=0; s.week5=0; ACT.rsRest('3',{dataset:{k:'0'}}); if(p.rest!==4) e.push('六日工作周都改到');
          s.days7=k.d7; G.days7=k.g7; s.staff.forEach((q,i)=>q.rest=k.r[i]); G.panel=null; renderPanel(); return e})()""")
        if v340: errs.append('v0.34.0 %s' % v340)
        # ---------- v0.33.1：下晝轉貨溫規則、下晝更司機換更同更表、載貨按每轉計（用戶「雙溫車可以裝常溫和乾貨嗎？…會顯示司機名字和正在走的更表嗎」） ----------
        v331 = pg.evaluate("""(()=>{const e=[]; closeModal(); const s=G.s, P0=G.plan; if(!P0) return e; const d=P0.day, k={p:s.preDel}, dr=s.staff.filter(p=>p.role==='driver'), last=dr[dr.length-1], pm0=last?last.pm:0;
          const fo=G.orders.find(o=>o.day===d&&!o.miss&&ordCargo(o).box.frz>0); if(fo){ if(t2Fits(fo,{cls:'dry'})) e.push('凍貨上咗常溫車'); if(!t2Fits(fo,{cls:'dual'})) e.push('雙溫車唔接凍貨'); }
          const dy=G.orders.find(o=>o.day===d&&!o.miss&&ordCargo(o).box.dry>0&&!(ordCargo(o).box.frz>0)&&!(ordCargo(o).box.chl>0)); if(dy&&!t2Fits(dy,{cls:'dual'})) e.push('下晝轉雙溫車唔接乾貨');
          s.preDel=1; if(last) last.pm=1; buildPlan(d); pickSched(d); const P=G.plan;
          P.trucks.forEach(tk=>{ if(tk.t2===undefined) return; tk.stops.slice(tk.t2).forEach(id=>{const o=oById(id); if(o&&!t2Fits(o,tk)) e.push('下晝轉貨溫唔啱');}); if(!tk.split&&!t2CapOK(tk,tk.stops.slice(tk.t2).map(oById).filter(Boolean))&&tk.stops.slice(tk.t2).length>1) e.push('下晝轉超格');   /* 換更拆開嘅車：下晝段係原本一車貨嘅一部分 */ });
          const pmT=P.trucks.filter(t=>t.pmD); if(last&&P.trucks.some(t=>t.t2!==undefined)&&!pmT.length) e.push('有下晝轉但冇派下晝更');
          pmT.forEach(tk=>{ if(tk.pmRun) return; const st=tk.stops.slice(tk.t2).map(oById).filter(Boolean); if(st.some(o=>o.arr<PM_START)) e.push('下晝更未返工就送'); if(crewHTML(tk).indexOf('下晝更')<0) e.push('更表冇下晝更'); });
          P.trucks.forEach(tk=>{ if(tk.t2!==undefined&&tk.t2>0){ const z=truckLoad(tk); if(!z.trips) e.push('載貨冇分轉'); } });
          openP('sched','deliver'); const h=document.getElementById('panel').innerHTML; if(h.indexOf('class="crew"')<0) e.push('車卡冇更表'); if(h.indexOf('schhelp')<0) e.push('說明冇收埋');
          s.preDel=k.p; if(last) last.pm=pm0; G.orders.forEach(o=>{delete o.pre; delete o.winT;}); if(G.plan&&G.plan.parts) Object.values(G.plan.parts).forEach(o=>{ if(o){delete o.pre; delete o.winT;} }); buildPlan(d); pickSched(d); G.panel=null; renderPanel(); return e})()""")
        if v331: errs.append('v0.33.1 %s' % v331)
        # ---------- v0.33.0：第二日時間、司機凌晨更／下晝更、dock 全名、司機同車平衡（用戶「有些時間要改成"第二天"…司機要可以調整為凌晨更/下午更…提供一個司機和車輛的平衡建議」） ----------
        v330 = pg.evaluate("""(()=>{const e=[]; closeModal(); const s=G.s, P=G.plan; if(!P) return e;
          const o=G.orders.find(x=>x.day===P.day&&!x.miss), c=o&&custOf(o); if(o){ const d0=G.day; G.day=P.day; const a=winTxt(o,c); G.day=P.day+1; const b=winTxt(o,c); G.day=d0; if(a.indexOf('第二日')<0) e.push('截單後冇寫第二日 '+a); if(b.indexOf('第二日')>=0) e.push('當日都寫第二日'); }
          if(DOCK.find(d=>d[0]==='space')[1]!=='空間同車隊') e.push('dock 冇改全名');
          const i=s.staff.findIndex(p=>p.role==='driver'); if(i>=0){ const pm0=s.staff[i].pm, n0=driversFor(P.day).n; s.staff[i].pm=0; const a=driversFor(P.day).n; ACT.drvSh(String(i)); const after=s.staff[i].pm, b=driversFor(P.day).n;
            if(!SCEN[G.sc].owner.drive||s.staff.filter(p=>p.role==='driver'&&!p.pm).length>0){ if(after!==1) e.push('改唔到下晝更'); else if(!(b<=a)) e.push('改下晝更朝早司機冇少'); } s.staff[i].pm=pm0; }
          G.hirePm=1; const q0=G.hireQ.length; G.cvs=genCVs('driver'); hireCV(G.cvs[0]); const q=G.hireQ[G.hireQ.length-1]; if(G.hireQ.length===q0||!q.p.pm) e.push('請唔到下晝更'); G.hireQ.length=q0; G.hirePm=0;
          const B=balCalc(); if(!(B.V===s.veh.length&&B.dA+B.dP===s.staff.filter(p=>p.role==='driver').length)) e.push('平衡數唔對'); if(!balAdvice(B).length) e.push('冇平衡建議');
          openP('space','fleet'); let h=document.getElementById('panel').innerHTML; if(h.indexOf('司機同車嘅平衡')<0) e.push('車隊冇平衡卡');
          openP('staff','list'); h=document.getElementById('panel').innerHTML; if(h.indexOf('data-act="drvSh"')<0) e.push('名單冇改更掣');
          if(P) buildPlan(P.day); G.panel=null; renderPanel(); return e})()""")
        if v330: errs.append('v0.33.0 %s' % v330)
        # ---------- v0.32.1：隔日貨下晝送（用戶「有些可以安排送隔天的貨，這樣貨車遲到和利用率也比較好」） ----------
        v321 = pg.evaluate("""(()=>{const e=[]; closeModal(); const s=G.s, P0=G.plan; if(!P0) return e; const d=P0.day, k={p:s.preDel, t2:s.trip2, dl:G.dLog22, oo:s.oneoff, ob:JSON.stringify(s.ooBy||{}), sl:s.log.length};
          const bad=()=>{let n=0; G.plan.trucks.forEach(tk=>tk.stops.forEach(id=>{const o=oById(id); if(o&&(o.undel||o.lateW)) n++;})); return n;}, ids=()=>G.plan.trucks.reduce((a,t)=>a.concat(t.stops),[]).concat(G.plan.cutIds||[],G.plan.preBack||[]).sort((x,y)=>x-y).join(',');
          s.preDel=0; buildPlan(d); pickSched(d); const b0=bad(), i0=ids(); s.preDel=1; buildPlan(d); pickSched(d); const b1=bad(), i1=ids();
          if(i0!==i1) e.push('改下晝送漏咗或者重複咗站'); const P=G.plan; if(!P.pre) e.push('冇行 preAssign');
          if(P.pre&&P.pre.moved&&!(b1<=b0+2)) e.push('下晝送令遲到多咗 '+b0+'→'+b1);
          P.trucks.forEach(tk=>{ if(tk.t2===undefined) return; tk.stops.slice(tk.t2).forEach(id=>{const o=oById(id),c=o&&custOf(o); if(o&&o.pre&&c&&o.arr<recvOpen(c)-0.5) e.push('下晝轉未開門就到');}); });
          if(liveCusts().some(c=>c.t==='hotel'&&preCust(c))) e.push('酒店都轉隔日');
          const oo=s.oneoff; G.dLog22=null; dayLog22(d+1); if(!(G.preLog&&G.preLog.length)) e.push('冇記隔日貨');
          ACT.openP('biz'); ACT.sub('strat'); renderPanel(); if(document.getElementById('panel').innerHTML.indexOf('隔日貨下晝送')<0) e.push('經營策略冇隔日貨卡');
          s.preDel=k.p; s.oneoff=k.oo; s.ooBy=JSON.parse(k.ob); s.log.length=k.sl; G.dLog22=k.dl; G.orders.forEach(o=>{delete o.pre; delete o.winT;}); if(G.plan&&G.plan.parts) Object.values(G.plan.parts).forEach(o=>{ if(o){delete o.pre; delete o.winT;} }); buildPlan(d); pickSched(d); G.panel=null; renderPanel(); return e})()""")
        if v321: errs.append('v0.32.1 %s' % v321)
        # ---------- v0.32.0：替更司機、排車用聽朝休息名單、鎖匙收貨（用戶「可以單獨請個司機替更嗎」「你把送貨沒做好的補上」） ----------
        v320 = pg.evaluate("""(()=>{const e=[]; closeModal(); const s=G.s, P0=G.plan; if(!P0) return e; const d=P0.day, k={w5:s.week5, rel:s.relief, kd:s.kdPol, oo:s.oneoff, dl:G.dLog22, lg:(G.kdLog||[]).length, rl:(G.relLog||[]).length, ob:JSON.stringify(s.ooBy||{}), sl:s.log.length};
          s.week5=1; s.relief=0; const a=driversFor(d); buildPlan(d); if(G.plan.trucks.some(t=>a.rest.indexOf(t.drv)>=0)) e.push('聽朝放假嘅司機都派咗車');
          s.relief=1; const b=driversFor(d); buildPlan(d); const rel=G.plan.trucks.filter(t=>t.relief);
          if(a.rest.length&&s.veh.length>a.n&&!(b.n>a.n)&&!b.reliefMiss) e.push('開咗替更冇多車');   /* 叫唔到人（隨機）唔算錯 */ if(b.relief>a.rest.length) e.push('替更多過放假人數'); if(rel.length!==b.relief) e.push('替更車數唔對 '+rel.length+' '+b.relief);
          if(rel.some(t=>!(t.drvK>1))) e.push('替更唔慢'); const oo=s.oneoff; G.dLog22=null; dayLog22(d+1); const nr=G.plan.trucks.filter(t=>t.relief&&t.stops.length).length; if(nr&&Math.abs((oo-s.oneoff)-nr*RELIEF.pay)>1&&s.kdPol!=='x') { const kd=(G.kdLog||[]).slice(-1)[0]; if(!kd||Math.abs((oo-s.oneoff)-nr*RELIEF.pay-kd.cost-kd.lost*KD.lock)>1) e.push('替更日薪唔啱'); }
          s.relief=0; buildPlan(d); if(G.plan.trucks.some(t=>t.relief)) e.push('關咗仲有替更');
          const c=G.custs.find(x=>{recvOf(x); return x.key&&RECV[x.t].open>0;}); if(c){ if(!isKD(c,RECV[c.t].open-30)) e.push('鎖匙客開門前唔當鎖匙收貨'); if(isKD(c,RECV[c.t].open+5)) e.push('開咗門都當鎖匙收貨'); }
          const o={}; s.kdPol='basic'; const x0=stopXtra(o,c,c?RECV[c.t].open-30:0,null); s.kdPol='photo'; const x1=stopXtra({},c,c?RECV[c.t].open-30:0,null); if(c&&!(x1>x0&&x0>=KD.put)) e.push('鎖匙收貨冇加時');
          ACT.openP('biz'); ACT.sub('strat'); renderPanel(); let t=document.getElementById('panel').innerHTML; if(t.indexOf('鎖匙收貨')<0) e.push('經營策略冇鎖匙收貨');
          ACT.openP('staff'); ACT.sub('hire'); renderPanel(); t=document.getElementById('panel').innerHTML; if(t.indexOf('替更司機')<0) e.push('請人頁冇替更');
          s.week5=k.w5; s.relief=k.rel; s.kdPol=k.kd; s.oneoff=k.oo; s.ooBy=JSON.parse(k.ob); s.log.length=k.sl; G.dLog22=k.dl; if(G.kdLog) G.kdLog.length=k.lg; if(G.relLog) G.relLog.length=k.rl; buildPlan(d); G.panel=null; renderPanel(); return e})()""")
        if v320: errs.append('v0.32.0 %s' % v320)
        # ---------- v0.31.3：增長係數加預警指標（用戶「增長係數還可以加入什麽指標衡量平衡，你就加入吧，可上網找案例」） ----------
        v313 = pg.evaluate("""(()=>{const e=[]; closeModal(); const s=G.s; if(s.hist.length<8) return e; const keep=JSON.stringify(s.hist), c0=s.cash; let R=grCalc(); if(!R||!R.W) return ['冇預警指標'];
          const ks=['otr','od','opx','gm','arq','con','load']; if(R.W.length!==7||ks.some(k=>!R.W.some(x=>x.k===k))) e.push('預警指標唔齊'); if(R.W.some(x=>!isFinite(x.g)||x.g<0||x.g>0.03)) e.push('預警數值出界');
          if(Math.abs(R.hi-Math.min(...R.L.concat(R.W).map(x=>x.g)))>1e-9) e.push('上限冇計預警'); if(!isFinite(R.sgr)) e.push('SGR 唔係數');
          s.hist.slice(-8).forEach(x=>x.cash=-Math.max(1,s.od)*0.9-1000); R=grCalc(); if(R.W.find(x=>x.k==='od').g!==0) e.push('長期透支冇限'); if(R.hi!==0) e.push('透支冇拉低上限');
          s.hist=JSON.parse(keep); s.hist.slice(-4).forEach(x=>x.ar=(x.ar||0)*1.6+x.rev*2); R=grCalc(); if(!(R.W.find(x=>x.k==='otr').g<0.01)) e.push('應收暴升冇限');
          s.hist=JSON.parse(keep); s.hist.slice(-4).forEach(x=>x.cogs=x.cogs+x.rev*0.03); R=grCalc(); if(!(R.W.find(x=>x.k==='gm').g<=0.003)) e.push('毛利跌冇限');
          s.hist=JSON.parse(keep); s.cash=c0; fcRun(); ACT.openP('money'); ACT.sub('fcst'); renderPanel(); const t=document.getElementById('panel').innerHTML;
          ['預警指標','自籌增長率','過度擴張','透支依賴','客戶集中','AmeriServe'].forEach(w=>{ if(t.indexOf(w)<0) e.push('頁面冇 '+w); });
          G.panel=null; renderPanel(); return e})()""")
        if v313: errs.append('v0.31.3 %s' % v313)
        # ---------- v0.31.2：增長曲線同增長係數（用戶「加入增長曲綫…增長係數」「遲到率也可加入」） ----------
        v312 = pg.evaluate("""(()=>{const e=[]; closeModal(); if(G.s.hist.length<8) return e; const R=grCalc(); if(!R) return ['冇計到'];
          if(R.L.length!==5||!R.L.some(x=>x.k==='late')) e.push('因素唔齊（要有遲到率）'); if(Math.abs(R.hi-Math.min(...R.L.concat(R.W||[]).map(x=>x.g)))>1e-9) e.push('上限唔係最細因素');
          if(!(R.lo<=0.01+1e-9)) e.push('下限冇封頂'); const h=G.s.hist, L4=h.slice(-4), late=L4.reduce((a,x)=>a+x.lateRate,0)/4, gl=R.L.find(x=>x.k==='late').g;
          if(late>0.15&&gl!==0) e.push('遲到高都冇限'); if(late<=0.05&&gl<0.03) e.push('準時都限');
          fcRun(); ACT.openP('money'); ACT.sub('fcst'); renderPanel(); const t=document.getElementById('panel').innerHTML; if(t.indexOf('增長曲線')<0||t.indexOf('增長係數')<0||t.indexOf('準時（遲到率）')<0) e.push('預測頁冇增長曲線');
          G.panel=null; renderPanel(); return e})()""")
        if v312: errs.append('v0.31.2 %s' % v312)
        # ---------- v0.31.1：兼職 AI 顧問、財務預測同建議（用戶「請個兼職顧問看看還可以降低費用百分比和磨合時間…加入對未來收入和現金流的預測」） ----------
        v311 = pg.evaluate("""(()=>{const e=[]; closeModal(); const s=G.s, m0=s.aiMaint, o=(s.hist[s.hist.length-1]||{}).orders||500;
          const L0=s.ai.ord.lvl, P0=s.ai.ord.prev, S0=s.ai.ord.since; s.ai.ord.lvl=2; s.ai.ord.prev=1; s.ai.ord.since=s.week;
          s.aiMaint='pro'; const f0=aiFee(s,o), r0=aiRamp(s,'ord'); s.aiMaint='adv'; const f1=aiFee(s,o); s.ai.ord.since=s.week-2; const r2=aiRamp(s,'ord'); s.aiMaint='pro'; const r2p=aiRamp(s,'ord');
          if(!(f1<f0*0.85)) e.push('顧問冇壓月費'); if(!(r2>=1&&r2p<1)) e.push('顧問冇縮磨合 '+r2+' '+r2p); s.aiMaint='adv'; if(aiDrift(s,'ord')!==0) e.push('顧問仲會跌'); if(!(aimFee(s)>=3000)) e.push('顧問費唔啱');
          const a=JSON.parse(JSON.stringify(s)); a.aiMaint='adv'; a.ai.buy.lvl=0; a.ai.buy.p=null; const c0=a.buildTot||0; deployAI(a,'buy',2); const b=JSON.parse(JSON.stringify(s)); b.aiMaint='pro'; b.ai.buy.lvl=0; b.ai.buy.p=null; const c1=b.buildTot||0; deployAI(b,'buy',2);
          if(!((a.buildTot-c0)<(b.buildTot-c1))) e.push('顧問冇平建置費'); if(!(a.ai.buy.p.ready<b.ai.buy.p.ready)) e.push('顧問冇快部署');
          s.ai.ord.lvl=L0; s.ai.ord.prev=P0; s.ai.ord.since=S0; s.aiMaint=m0;
          const cash0=s.cash, wk0=s.week, h0=s.hist.length; fcRun(); if(s.cash!==cash0||s.week!==wk0||s.hist.length!==h0) e.push('預測改咗真數'); const F=G.fc.out; if(F.length!==26) e.push('預測週數唔啱');
          if(F.some(f=>!(f.lo<=f.mid&&f.mid<=f.hi))) e.push('預測上下限亂'); ACT.openP('money'); ACT.sub('fcst'); renderPanel(); const t=document.getElementById('panel').innerHTML; if(t.indexOf('務實建議')<0||t.indexOf('fcchart')<0) e.push('預測頁唔齊');
          if(!fcAdvice().length) e.push('冇建議'); G.panel=null; renderPanel(); return e})()""")
        if v311: errs.append('v0.31.1 %s' % v311)
        # ---------- v0.31.0：AI 模型種類、建置費六成、對手新客優惠（用戶「ai 月費和建制費沒那麽貴吧…外面的供應商降價，憑什麽」） ----------
        v310 = pg.evaluate("""(()=>{const e=[]; closeModal(); const s=G.s, k0=s.aiSrc, hw0=s.aiHW, c0=s.cash; if(DEPT.ord.levels[1].build!==11000) e.push('建置費冇調 '+DEPT.ord.levels[1].build);
          const L0=s.ai.ord.lvl, P0=s.ai.ord.prev; s.ai.ord.lvl=2; s.ai.ord.prev=2; const fp=aiSrcFee('pro'), fc=aiSrcFee('cheap'), fl=aiSrcFee('local'); if(!(fc<fp&&fl<fp)) e.push('平價或者自建冇平啲 '+[fp,fc,fl].map(Math.round));
          const er=k=>{ const a=JSON.parse(JSON.stringify(s)); a.aiSrc=k; a.ai.ord.lvl=2; a.ai.ord.prev=2; shopStep(a,{d:1,r:RNG(5)}); return a.hist[a.hist.length-1].errRate; }; if(!(er('cheap')>er('pro')&&er('local')>er('cheap'))) e.push('錯單冇跟模型變');
          s.aiHW=0; const n0=(s.oneoffs||[]).length; ACT.aiSrc('local'); if(s.aiSrc!=='local'||!s.aiHW) e.push('揀唔到自建'); ACT.aiSrc('pro'); ACT.aiSrc('local'); if(s.aiSrc!=='local') e.push('轉返自建失敗');
          ACT.openP('ai'); ACT.sub('ov'); renderPanel(); if(document.getElementById('panel').innerHTML.indexOf('AI 模型用邊種')<0) e.push('總覽冇模型揀');
          const m=EVN.rival.make(); for(let d=0; d<30; d++){ G.day+=1; const x=EVN.rival.make(); if(x&&/一成/.test(x.b||'')) e.push('對手仲係減一成'); } G.day-=30;
          s.ai.ord.lvl=L0; s.ai.ord.prev=P0; s.aiSrc=k0; s.aiHW=hw0; G.panel=null; renderPanel(); return e})()""")
        if v310: errs.append('v0.31.0 %s' % v310)
        # ---------- v0.30.9：隧道費對返運輸署、青沙管制區一次 $8、每架車顯示去返隧道費 ----------
        v309 = pg.evaluate("""(()=>{const e=[]; const P=G.plan; if(!P) return e;
          if(TOLL_GV['城門隧道']!==5||TOLL_GV['香港仔隧道']!==5||TOLL_GV['海底隧道']!==50||TOLL_GV['大欖隧道']!==43) e.push('收費唔啱');
          let n=0; P.trucks.forEach(tk=>{ if(!tk.tl) return; tk.tl.filter(x=>x.k==='d').forEach(x=>{ const r=routeN(x.a,x.b); if(new Set(r.tun).size!==r.tun.length) e.push('同一段路重複收 '+r.tun.join(','));
            const exp=r.tun.reduce((a,nm)=>a+(nm==='青沙管制區'?8:TOLL_GV[nm]),0); if(Math.abs(exp-r.toll)>0.01) e.push('隧道費加唔埋 '+r.tun.join(',')+' '+r.toll); n+=r.tun.length; });
            const T=truckToll(tk), sm=tk.tl.filter(x=>x.k==='d').reduce((a,x)=>a+routeN(x.a,x.b).toll,0); if(Math.abs(T.sum-sm)>0.01) e.push('車卡隧道費唔啱'); });
          const h=loadBarHTML(P.trucks[0],0); if(h.indexOf('ttoll')<0) e.push('排程車卡冇隧道費');
          return e.slice(0,6)})()""")
        if v309: errs.append('v0.30.9 %s' % v309)
        # ---------- v0.30.6：送完嘅站（包括分單）變淡、行過嘅路即刻變淡 ----------
        v306 = pg.evaluate("""(()=>{const e=[]; const P=G.plan; if(!P||!planLive()) return e; const t0=G.t;
          const i=P.trucks.findIndex(tk=>tk.tl&&tk.tl.filter(x=>x.k==='d').length>2); if(i<0) return e; const tk=P.trucks[i], ds=tk.tl.filter(x=>x.k==='d'), legs=truckLegs(tk), x=ds[1];
          G.t=(x.t0+x.t1)/2; const c=legCut(tk,legs); if(c[0].concat(c[1]).some(l=>Array.from(l).some(v=>typeof v!=='number'||!isFinite(v)))) e.push('切開嘅點唔係數字'); try{ legsD(c[0],0,0.01); legsD(c[1],0,0.01); }catch(z){ e.push('畫唔到切開嘅路 '+z.message); } if(c[0].length!==2) e.push('行緊第二段，行過嘅應該有兩截 '+c[0].length); if(c[1].length!==legs.length-1) e.push('未行嘅段數唔啱');
          const a=c[0][1], b=c[1][0], L=legs[1]; if(Math.hypot(a[a.length-2]-b[0],a[a.length-1]-b[1])>1e-9) e.push('切開位唔接');
          if(Math.abs(a[0]-L[0])>1e-9||Math.abs(b[b.length-1]-L[L.length-1])>1e-9) e.push('頭尾唔啱');
          const s=tk.tl.find(x=>x.k==='s'); G.t=s.t1+0.1; if(!stopDone(tk,s.id)) e.push('落完貨唔當送咗'); G.t=s.t0-0.1; if(stopDone(tk,s.id)) e.push('未落貨當咗送咗');
          G.t=tk.ret+1; if(legCut(tk,legs)[1].length) e.push('返咗倉仲有未行嘅路');
          const pt=P.trucks.findIndex(t=>t.stops.some(id=>id<0)); if(pt>=0){ const T=P.trucks[pt], id=T.stops.find(id=>id<0), ev=T.tl&&T.tl.find(x=>x.k==='s'&&x.id===id); if(ev){ G.t=ev.t1+0.1; if(!stopDone(T,id)) e.push('分單送完唔變淡'); } }
          G.t=t0; return e})()""")
        if v306: errs.append('v0.30.6 %s' % v306)
        # ---------- v0.30.5：地圖撳車號顯示成條路線同全部站（跨區），其他路線收埋 ----------
        v305 = pg.evaluate("""(()=>{const e=[]; closeModal(); const P=G.plan; if(!P||!osmInit().dist) return [e,-1]; ACT.mapOpen();
          const i=P.trucks.findIndex(k=>k.stops.length&&new Set(k.stops.map(id=>custDist(custOf(oById(id))))).size>1); if(i<0) return [e,-1];
          MAP.show={}; P.trucks.forEach((t,k)=>MAP.show[k]=1); window._n305=Object.keys(MAP.show).length; ACT.mapSel(i);
          if(MAP.dist!==null) e.push('撳車號唔應該揀區'); if(MAP.sel!==i) e.push('冇揀車'); P.trucks.forEach((t,k)=>{ if(k!==i&&lineOn(k)) e.push('其他路線冇收埋 '+(k+1)); });
          if(!lineOn(i)) e.push('自己條線冇顯示'); const b=truckBox(i), vb=MAP.vb; if(!(vb[0]<=b[0]+0.05&&vb[1]<=b[1]+0.05&&vb[0]+vb[2]>=b[2]-0.05&&vb[1]+vb[3]>=b[3]-0.05)) e.push('地圖冇包晒成條路線');
          return [e,i]})()""")
        if v305[1] >= 0:
            pg.wait_for_timeout(600)
            v305[0] += pg.evaluate("""i=>{const e=[]; const P=G.plan, k=P.trucks[i].stops.length, ns=document.querySelectorAll('#map .mstop').length, nl=document.querySelectorAll('#map .mline:not(.past)').length;
              if(ns<k*0.9) e.push('送貨點唔齊 '+ns+'/'+k); if(nl>1) e.push('其他路線仲喺度 '+nl);
              ACT.mapSel(i); if(MAP.sel!==-1||Object.keys(MAP.show).length!==window._n305) e.push('再撳冇還原'); MAP.show={}; ACT.mapClose(); G.panel=null; renderPanel(); return e}""", v305[1])
        v305 = v305[0]
        if v305: errs.append('v0.30.5 %s' % v305)
        # ---------- v0.30.4：改職責下星期一先計入，「邊個做唔切」寫預計（用戶「怎麽我轉了3個采購還是不夠做」） ----------
        v304 = pg.evaluate("""(()=>{const e=[]; closeModal(); const st=G.s.staff, keep=st.map(p=>[p.role,p.train,p.h]); const cap0=capNext('buy');
          const k=st.findIndex(p=>p.role==='clerk'); if(k<0) return e; ACT.retrainDo('buyer',{dataset:{k:k}}); closeModal();
          const exp=cap0+effH(st[k]); if(Math.abs(capNext('buy')-exp)>0.5) e.push('預計唔啱 '+capNext('buy')+' vs '+exp); if(!(st[k].train>0)) e.push('冇學嘢期');
          if(Math.abs(effH(st[k])-st[k].h*(st[k].spd||1)*0.5*(st[k].ramp>0?0.7:1)+(st[k].absH||0)*0.5*(st[k].spd||1))>1) e.push('學嘢期唔係一半');
          ACT.openP('staff'); ACT.sub('hours'); renderPanel(); const t=document.getElementById('panel').innerHTML; if(t.indexOf('下星期一先計入')<0) e.push('冇講下星期一先計入'); if(t.indexOf('nxcap')<0) e.push('冇寫下星期預計');
          st.forEach((p,i)=>{ p.role=keep[i][0]; p.train=keep[i][1]; p.h=keep[i][2]; }); G.panel=null; renderPanel(); return e})()""")
        if v304: errs.append('v0.30.4 %s' % v304)
        # ---------- v0.30.3：夜更裝車只有過咗 05:00 收工先補水（用戶「倉務要裝車不是他本身應該做的嗎？爲什麽要補水」） ----------
        v303 = pg.evaluate("""(()=>{const e=[]; closeModal(); const P0=G.plan; if(!P0) return e; const keep=G.s.nightLoad, D0=P0.day; G.s.nightLoad=1; buildPlan(D0); const P=G.plan;
          let ot=0; P.trucks.forEach(t=>{ if(t.load) ot+=Math.max(0,t.load.t1-Math.max(t.load.t0,300)); });
          if(P.nl.ot!==Math.round(ot)) e.push('補水分鐘唔啱 '+P.nl.ot+' vs '+ot); if(P.nl.ot>P.nl.min) e.push('補水多過裝車時間');
          if(nlOTcost({otm:0})!==0) e.push('全部喺更入面都收補水'); const d=nlOTcost({otm:60}); if(Math.abs(d-Math.round(nlPickWage()*1.5))>1) e.push('過咗收工 60 分鐘補水唔啱 '+d);
          const h=nlCardHTML(); if(h.indexOf('本份工作')<0||h.indexOf('05:00')<0) e.push('卡冇講更入面唔使補水');
          G.s.nightLoad=keep; buildPlan(D0); return e})()""")
        if v303: errs.append('v0.30.3 %s' % v303)
        # ---------- v0.30.2：English 版全部轉英文（片段字典＋逐段譯、名、日期單位） ----------
        v302 = pg.evaluate("""(()=>{const e=[], L0=LANG; closeModal(); langSet('en'); const cjk=t=>(t.match(/[\u3400-\u9fff]/g)||[]).length;
          const T={'八號風球':'Typhoon Signal No. 8','熟客執笠':'Regular customer closed','人手審核':'Human review','成果報告':'Results report','油麻地':'Yau Ma Tei'}; for(const k in T) if(enOf(k)!==T[k]) e.push('譯錯 '+k+' → '+enOf(k));
          [['2027 年 1 月 14 日 06:58','14 Jan 2027'],['按上星期同 1 月 13 日（星期三） 嗰批','Wed 13 Jan'],['長沙灣、旺角、油麻地','Yau Ma Tei'],['發小學飯堂','Fat '],['頭 10 日唔使買貴貨','first 10 days']].forEach(x=>{ const r=enOf(x[0]); if(r.indexOf(x[1])<0||cjk(r)) e.push('句子 '+x[0]+' → '+r); });
          let n=0, z=0; const left=[]; DOCK.forEach(d=>{ ACT.openP(d[0]); renderPanel(); i18nNode(document.getElementById('panel')); const t=document.getElementById('panel').innerText;   /* MutationObserver 喺下一個 microtask 先轉，測試同步讀就自己轉 */ n+=t.length; z+=cjk(t); (t.match(/.{0,12}[\u3400-\u9fff]+.{0,8}/g)||[]).forEach(x=>left.push(d[0]+':'+x)); });
          ['hud-tl','hud-tr','hud-bl'].forEach(id=>{ const el=document.getElementById(id); if(el){ i18nNode(el); n+=el.innerText.length; z+=cjk(el.innerText); (el.innerText.match(/.{0,12}[\u3400-\u9fff]+.{0,8}/g)||[]).forEach(x=>left.push(id+':'+x)); } });
          if(z>3) e.push('面板仲有中文字 '+z+'/'+n+' '+left.slice(0,6).join(' | '));
          const d0=G.day, sG=Object.assign({},G), sS=Object.assign({},G.s); EVENTS.forEach(ev=>{ for(let d=0; d<6; d++){ G.day=d0+d*5; try{ const m=ev.make(); if(!m) continue; [m.t,m.b].concat((m.o||[]).map(o=>o.l)).forEach(p=>{ if(typeof p==='string'&&cjk(enOf(p.replace(/<[^>]+>/g,'')))) e.push('事件 '+ev.id+' '+p.slice(0,20)); }); }catch(x){} } }); G.day=d0; Object.keys(G).forEach(k=>{ if(!(k in sG)) delete G[k]; }); Object.assign(G,sG); Object.keys(G.s).forEach(k=>{ if(!(k in sS)) delete G.s[k]; }); Object.assign(G.s,sS);   /* make() 可能改狀態（例如落雨），測完還原 */
          G.panel=null; renderPanel(); langSet(L0); return e.slice(0,12)})()""")
        if v302: errs.append('v0.30.2 %s' % v302)
        # ---------- v0.30.1：存貨夠就可以用倉存頂斷貨，唔夠就灰咗 ----------
        v301 = pg.evaluate("""(()=>{const e=[], D=G.inv.days, f0=D.frozen, d0=D.dry, day0=G.day; const ev=evById('supShort'), seen={};
          for(let d=0; d<80 && Object.keys(seen).length<3; d++){ G.day=day0+d; D.frozen=20; D.dry=25; const m=ev.make(); if(!STOCK_HOLD[m.t]||seen[m.t]) continue; seen[m.t]=1;
            if(!/倉存/.test(m.o[0].l)) e.push('冇用倉存選項 '+m.t); if(m.o[0].dis) e.push('存貨夠都灰咗 '+m.t);
            D.frozen=3; D.dry=3; const m2=ev.make(); if(!m2.o[0].dis) e.push('存貨唔夠都揀得 '+m.t); if(m2.o.length!==4) e.push('選項數唔啱 '+m.t); }
          if(Object.keys(seen).length<3) e.push('三個版本未試晒 '+Object.keys(seen));
          D.frozen=20; if(CNY_ST[2].o[0].dis) e.push('新年凍肉夠都唔畀用倉存'); D.frozen=5; if(!CNY_ST[2].o[0].dis) e.push('新年凍肉唔夠都揀得'); if(CNY_ST[2].o.length!==4) e.push('新年選項數唔啱');
          const keepC=G.s.mod; const t0=JSON.stringify(G.s.tmp||[]); D.dry=25; G.day=day0; for(let d=0; d<80; d++){ G.day=day0+d; const m=ev.make(); if(m.t==='泰銖升值米價加'){ m.o[0].f(); break; } } if(JSON.stringify(G.s.tmp||[])!==t0) e.push('米價：倉存夠都加咗成本');
          D.frozen=f0; D.dry=d0; G.day=day0; G.s.tmp=JSON.parse(t0); return e})()""")
        if v301: errs.append('v0.30.1 %s' % v301)
        # ---------- v0.30.0：經營提示卡、事件字眼跟返公司實況、安全存量、買車當資產 ----------
        v300 = pg.evaluate("""(()=>{const e=[], s=G.s; closeModal();
          const L=hintItems(); if(!Array.isArray(L)) e.push('hintItems 唔係陣列'); L.forEach(x=>{ if(!x.now||!x.fut) e.push('提示冇而家或者之後 '+x.t); if(/NaN|undefined|Infinity/.test(x.now+x.fut)) e.push('提示有怪字 '+x.t); });
          const P=hintPref(), k0=P.min, o0=P.off; P.off=0; P.min=0; G.hintC=null; if(hintHTML().indexOf('hintbar')<0) e.push('冇提示卡'); ACT.hintMin('1'); if(hintHTML().indexOf('hintpill')<0) e.push('收埋之後冇細掣');
          ACT.hintSet('0'); if(hintHTML()!=='') e.push('設定關咗仲顯示'); ACT.hintSet('1'); if(hintHTML().indexOf('hintbar')<0) e.push('設定開返冇顯示'); if(settingsHTML().indexOf('hintSet')<0) e.push('設定冇提示開關'); P.min=k0; P.off=o0;
          const fz=CAT.find(c=>c.id==='frozen'), ch=CAT.find(c=>c.id==='chill'); if(Math.abs(needOf(SUPS.agent,1,fz)-4)>1e-9) e.push('凍肉本地代理安全存量唔係 4 日'); if(Math.abs(needOf(SUPS.agent,1,ch)-1)>1e-9) e.push('冰鮮唔應該要安全量'); if(needOf(SUPS.import,1,fz)!==16) e.push('入口要 16 日');
          const ai0=JSON.stringify(s.ai), d0=G.day; s.ai.ord.lvl=0; s.ai.ar.lvl=3; s.ai.ar.since=s.week-2; const ev=evById('aiUpdate');
          for(let d=0; d<30; d++){ G.day=d0+d; const m=ev.make(); if(/收單高峰|手寫單/.test(m.b)) { e.push('冇收單 AI 都講收單 '+m.t); break; } }
          s.ai.ord.lvl=2; let seen=0; for(let d=0; d<30; d++){ G.day=d0+d; const m=ev.make(); if(/收單高峰|手寫單/.test(m.b)) seen=1; } if(!seen) e.push('有收單 AI 反而唔講收單');
          G.evCtx={cid:(liveCusts()[0]||{}).id, x:9000}; const ce=evById('closure').make(); if(/兩個月前/.test(ce.ai)) e.push('收數 L3 啱啱上線都寫兩個月前');
          s.ai.ar.since=s.week-12; const ce2=evById('closure').make(); if(!/兩個月前/.test(ce2.ai)) e.push('收數 L3 用咗耐冇寫早察覺');
          s.ai=JSON.parse(ai0);
          const dn=CNY_ST[1].b, drv=s.staff.filter(p=>p.role==='driver').map(p=>p.name); if(drv.length && !drv.some(n=>dn.indexOf(n)>=0)) e.push('新年劇情司機唔係自己公司 '+dn.slice(0,12)); if(drv.length && /阿輝/.test(CNY_ST[1].o[0].f()) && !drv.includes('阿輝')) e.push('新年劇情結果仲寫阿輝');
          for(let d=0; d<60; d++){ G.day=d0+d; const m=evById('psySq').make(); if(/表單收單/.test(m.t)) { if(/阿雯/.test(m.t) && !s.staff.some(p=>p.name==='阿雯'&&p.role==='clerk')) e.push('表單事件仲寫阿雯'); break; } }
          for(let d=0; d<60; d++){ G.day=d0+d; const m=evById('tenderInv').make(); if(/醫院/.test(m.t) && /院舍/.test(m.o[0].pro)) { e.push('醫院招標寫院舍'); break; } if(/學校/.test(m.t) && /院舍/.test(m.o[0].pro)) { e.push('學校招標寫院舍'); break; } }
          for(let d=0; d<60; d++){ G.day=d0+d; const m=evById('typhoon').make(); if(/鯉魚門|大澳/.test(m.b)) { e.push('颱風仲寫鯉魚門大澳'); break; } }
          G.day=d0; const a0=s.coldAlarm, c0=s.coldCt; s.coldAlarm=1; s.coldCt=1; G.evCtx={x:20000}; const cf=evById('coldFail').make(); if(!cf.o[0].dis||!cf.o[1].dis) e.push('凍房已經有警報同保養仲叫你揀'); s.coldAlarm=a0; s.coldCt=c0;
          const fake={hist:[{w:1},{w:2},{w:3}], log:[{w:2,t:'買車：二手凍車',amt:-280000},{w:3,t:'賣車：二手 van',amt:60000},{w:2,t:'部署 L2',amt:-5000}]}; if(capexOf(fake,3)!==-220000) e.push('買車資本開支計錯 '+capexOf(fake,3));
          G.hintC=null; return e})()""")
        if v300: errs.append('v0.30.0 %s' % v300)
        # ---------- v0.29.1：左下工時按職位分色、頂替用被頂職位顏色 ----------
        v291 = pg.evaluate("""(()=>{const e=[]; const S=hourSegs(); if(!S.owner) e.push('冇老闆分段');
          G.s.staff.forEach((p,i)=>{ const x=S['s'+i]; if(!x||!x.length) { e.push('冇分段 '+p.name); return; } if(x[0][0]!==p.role) e.push('第一段唔係自己職位 '+p.name); const t=x.reduce((a,y)=>a+y[1],0); if(t>p.h*1.13+0.5) e.push('分段加埋超過工時 '+p.name+' '+Math.round(t)); });
          const h=G.wk, cv=h&&h.cov?Object.values(h.cov).reduce((a,b)=>a+b,0):0; if(cv>3 && !Object.values(S).some(x=>x.some(y=>/^頂/.test(y[2])))) e.push('有頂替但冇顯示');
          const H=hudBL(); if(H.indexOf('hseg')<0||H.indexOf('hleg')<0) e.push('左下冇分色或者冇圖例'); return e})()""")
        if v291: errs.append('v0.29.1 %s' % v291)
        # ---------- v0.29.0：夜更倉務直接裝車（用戶「倉務不是晚上直接把貨裝上車的嗎，4點多司機就可以直接開走送了」） ----------
        v290 = pg.evaluate("""(()=>{const e=[]; closeModal(); const P0=G.plan; if(!P0) return e; const keep=G.s.nightLoad, D0=P0.day;
          G.s.nightLoad=0; buildPlan(D0); const a=G.plan.trucks.filter(t=>t.stops.length).map(t=>t.dep);
          G.s.nightLoad=1; buildPlan(D0); const P=G.plan, T=P.trucks.filter(t=>t.stops.length), D=nlDrvT();
          if(!P.nl) e.push('冇記低夜更裝車'); if(drvStart()!==D) e.push('司機返工時間唔跟設定');
          T.forEach(t=>{ if(t.dep<D+5) e.push('司機未到車已經開'); if(t.load&&t.load.t1>t.dep) e.push('未裝完就開'); });
          if(Math.max(...T.map(t=>t.dep))>Math.max(...a)+1) e.push('夜更裝車反而遲過舊做法');
          if(loadHTML().indexOf('夜更倉務直接裝車')<0) e.push('上落貨位頁冇夜更裝車卡');
          G.s.nightLoad=keep; buildPlan(D0); return e})()""")
        if v290: errs.append('v0.29.0 %s' % v290)
        # ---------- v0.28.4：街道環境聲拎走 ----------
        v284 = pg.evaluate("""(()=>{const e=[]; if(!AMB_OFF.street) e.push('街道聲冇關'); const o=window.W3&&W3.ok; if(o){ const T=ambTarget(); if(T.street) e.push('街道聲仲有音量 '+T.street); } return e})()""")
        if v284: errs.append('v0.28.4 %s' % v284)
        # ---------- v0.28.2：現金升但利潤負要講清楚（現金 = 利潤 + 應收少咗 + 欠供應商多咗 + 存貨少咗） ----------
        v282 = pg.evaluate("""(()=>{const e=[], H=G.s.hist; if(H.length<2) return e; const h=H[H.length-1], p=H[H.length-2];
          const br=h.profit+(p.ar-h.ar)+(h.ap-p.ap)+(p.inv-h.inv), dc=h.cash-p.cash-(h.oneoff||0); if(Math.abs(br-dc)>Math.max(500,Math.abs(dc)*0.02)) e.push('現金同利潤對唔上 '+Math.round(br)+' vs '+Math.round(dc));
          if(cashWkTip().indexOf('點解同利潤唔同')<0) e.push('提示冇講點解同利潤唔同'); return e})()""")
        if v282: errs.append('v0.28.2 %s' % v282)
        # ---------- v0.28.1：右上現金「本週每日」有拆分 ----------
        v281 = pg.evaluate("""(()=>{const e=[]; const h=hudTR(); if(h.indexOf('本週每日')<0) e.push('冇寫本週每日'); const tip=cashWkTip(); if(tip.indexOf('收客數')<0||tip.indexOf('唔係利潤')<0) e.push('冇拆分'); return e})()""")
        if v281: errs.append('v0.28.1 %s' % v281)
        # ---------- v0.28.0：就快過期貨預設處理步驟（熟客七折 → 清貨商三折 → 最後一日員工福利或捐出 → 過期報廢） ----------
        v280 = pg.evaluate("""(()=>{const e=[]; closeModal(); skuInit(); const S=G.sku, keepB=JSON.stringify(S.b), keepP=JSON.stringify(S.pol||null), keepH=S.hx, oo=G.s.oneoff, rep=G.s.rep;
          const P=expPol(); P.disc=1; P.job=1; P.last='staff'; S.hx=null;
          SKU.forEach(x=>S.b[x.id]=[]); S.b.wing=[{q:300,in:G.day-170,exp:G.day+2}]; S.b.veg=[{q:500,in:G.day,exp:G.day+1}]; S.b.rice=[{q:5,in:G.day,exp:G.day+300}];
          expRun(); const H=S.hx||{};
          if(!H.disc||!H.disc[0]) e.push('冇熟客七折'); if(!H.job||!H.job[0]) e.push('凍貨冇俾清貨商');
          if(H.job&&S.b.veg&&S.b.veg.length&&S.b.veg[0].q>0&&!H.staff[0]) e.push('菜最後一日冇處理');
          if(S.b.rice[0].q!==5) e.push('長期貨唔使清都郁咗');
          if(G.s.oneoff<=oo) e.push('清貨冇入帳');
          S.hx=null; SKU.forEach(x=>S.b[x.id]=[]); S.b.veg=[{q:500,in:G.day,exp:G.day+1}]; P.disc=0; P.job=1; expRun(); if(S.hx&&S.hx.job[0]) e.push('清貨商收咗冰鮮菜');
          S.hx=null; SKU.forEach(x=>S.b[x.id]=[]); S.b.wing=[{q:50,in:G.day-200,exp:G.day}]; P.last='donate'; expRun(); if(S.hx&&(S.hx.donate[0]||S.hx.staff[0])) e.push('過期貨都送咗出去');
          P.disc=1; const h=skuHTML(); if(h.indexOf('就快過期點處理')<0||h.indexOf('清貨商三折')<0) e.push('逐件存貨冇處理步驟卡');
          S.b=JSON.parse(keepB); S.pol=JSON.parse(keepP)||undefined; S.hx=keepH; G.s.oneoff=oo; G.s.rep=rep; return e})()""")
        if v280: errs.append('v0.28.0 %s' % v280)
        # ---------- v0.27.2：文員改職責（唔使牌先轉得）、酒店試單按酒店自己張單計 ----------
        v272 = pg.evaluate("""(()=>{const e=[], s=G.s; closeModal(); const i=s.staff.findIndex(p=>p.role==='clerk'); if(i<0) return ['冇文員'];
          const p=s.staff[i], keep=JSON.stringify(p), h=retrainHTML(i);
          if(h.indexOf('data-v="driver"')>=0) e.push('文員可以揀做司機'); if(h.indexOf('貨車駕駛執照')<0) e.push('冇講司機要牌'); if(h.indexOf('data-v="helper"')<0||h.indexOf('data-v="picker"')<0||h.indexOf('data-v="sales"')<0) e.push('冇跟車倉務營業');
          ACT.retrainDo('driver',{dataset:{k:i}}); if(p.role!=='clerk') e.push('冇牌都轉咗做司機');
          ACT.retrainDo('helper',{dataset:{k:i}}); if(p.role!=='helper'||p.h!==48) e.push('轉跟車唔啱 '+p.role+' '+p.h);
          ACT.retrainDo('sales',{dataset:{k:i}}); if(p.role!=='sales'||p.h!==44) e.push('轉返寫字樓工時唔啱 '+p.h); closeModal();
          if(PBODY.staff('list').indexOf('改職責')<0) e.push('員工卡冇改職責掣');
          s.staff[i]=JSON.parse(keep);
          const nT=(G.tasks||[]).length; taskAdd({type:'trial',title:'酒店試單',due:G.day+28,btn:['openP2','睇送貨排程']}); const t=G.tasks[G.tasks.length-1], c=trialOf(t);
          if(!c||c.win!==CT.hotel.win) e.push('試單冇酒店客'); syncCusts(G.wk); if(c&&c.closed) e.push('試單客俾 syncCusts 清走');
          const os=genOrders(G.day); if(delivDay(G.day+1)&&!os.some(o=>o.cid===t.cid)) e.push('試單酒店冇落單');
          t.cur={n:6,ok:6,late:0,err:0,und:0}; const lr=s.hist[s.hist.length-1].lateRate; s.hist[s.hist.length-1].lateRate=0.3; tasksWeek(); s.hist[s.hist.length-1].lateRate=lr;
          if(!t.weeks||!t.weeks[0]||!t.weeks[0].ok) e.push('酒店準時但全公司遲到就判唔達標');
          t.cur={n:6,ok:5,late:1,err:0,und:0}; tasksWeek(); if(t.weeks[1].ok) e.push('酒店遲咗都當達標');
          if(taskProg(t)[1].indexOf('只計呢間酒店')<0) e.push('進度冇講點計');
          if(c){ G.custs.splice(G.custs.indexOf(c),1); } G.tasks.length=nT; return e})()""")
        if v272: errs.append('v0.27.2 %s' % v272)
        # ---------- v0.27.1：關咗每日自動調車唔再照租車（用戶「爲什麽系統會自動替我日租雙溫車，我在哪裏關掉」） ----------
        v271 = pg.evaluate("""(()=>{const e=[], s=G.s, keep={a:s.dayAuto,h:s.hireV,m:s.hireMan,n9:G.n9?G.n9.hireV:null}; closeModal();
          s.dayAuto=0; s.hireV=0; if(G.n9) G.n9.hireV=0; ACT.set('1',{dataset:{k:'dayAuto'}}); s.hireV=4.5; if(G.n9) G.n9.hireV=4.5;
          if(PBODY.space('fleet').indexOf('即刻關')<0) e.push('車隊冇講自動調車');
          ACT.hireOff(); if(s.dayAuto||s.hireV!==0||(G.n9&&G.n9.hireV!==0)) e.push('關咗仲留租車數 '+s.hireV);
          s.hireV=2.7; hireFix(); if(s.hireV!==0) e.push('舊存檔小數冇清');
          s.hireV=2; hireFix(); if(s.hireV!==2) e.push('自己定嘅租車數俾清走');
          if(G.plan){ const P=G.plan, k=P.trucks.length; P.trucks.push({hire:1,stops:[],cls:'dual'}); if(hireBanner().indexOf('日租')<0) e.push('排程冇講點解租車'); P.trucks.length=k; }
          s.dayAuto=keep.a; s.hireV=keep.h; s.hireMan=keep.m; if(G.n9&&keep.n9!==null) G.n9.hireV=keep.n9; return e})()""")
        if v271: errs.append('v0.27.1 %s' % v271)
        # ---------- v0.27.0：拍片字幕、錄影、挑戰多關、排行榜、新年劇情、背景預計路線、壓縮地圖 ----------
        v270 = pg.evaluate("""(()=>{const e=[], s=G.s; closeModal();
          if(!OSMD||!osmInit()) e.push('地圖數據冇解壓'); if(typeof OSMD_Z!=='string') e.push('冇壓縮地圖');
          const t0=G.t; [100,280,500,700,1000].forEach(t=>{ G.t=t; if(!filmSubText()) e.push('字幕空 '+t); }); G.t=t0;
          if(filmBarHTML().indexOf('recGo')<0) e.push('拍片冇錄影掣'); if(!W3.ok){ ACT.recGo('30'); if(REC.mr) e.push('冇 3D 都錄'); }
          if(CH_LV.length<4) e.push('挑戰關卡唔夠'); const ph=chPickHTML(); if((ph.match(/data-act=\"chLv\"/g)||[]).length!==CH_LV.length) e.push('揀關冇齊');
          const L=lbAdd('test',{gain:3,late:1,und:0,km:100,date:'x'}); lbAdd('test',{gain:5,late:0,und:0,km:90,date:'y'}); const L2=lbRead().test; if(!L2||L2[0].gain!==5) e.push('排行榜冇排'); const lb=lbRead(); delete lb.test; localStorage.setItem(LB_KEY,JSON.stringify(lb));
          const w0=s.week, d0=G.day, t1=G.t, c0=G.cny; s.week=cnyWeek(0)-2; G.cny={}; G.t=700; G.mq=[]; closeModal(); const np0=window.NOPOP; window.NOPOP=false; cnyTick(); window.NOPOP=np0; if(!G.cnyCur) e.push('新年劇情冇開始'); else { { const H=((G.mq||[]).map(x=>typeof x==='string'?x:(x.h||x.html||JSON.stringify(x))).join('')+document.getElementById('modal').innerHTML); if(H.indexOf('evopt')<0||H.indexOf('如果有 AI')<0) e.push('新年劇情彈窗唔係事件樣式'); } ACT.cnyPick('2'); if(G.cnyCur) e.push('揀咗冇收'); } if(!G.cny[0]||G.cny[0].step!==1) e.push('劇情步數唔啱'); s.week=w0; G.cny=c0; G.t=t1; closeModal();
          const n0=RW.done; RW.q=null; rwStep(null); if(!(RW.done>n0)) e.push('背景冇預計路線');
          return e})()""")
        if v270: errs.append('v0.27.0 %s' % v270)
        # ---------- v0.26.0：禁區時段、食飯、下晝更、錯單補送、出事客、合約價、斷貨事件、天氣、逐件存貨 ----------
        v260 = pg.evaluate("""(()=>{const e=[], s=G.s; closeModal();
          const c={dist:'旺角'}; if(!inRestr(c,480)||inRestr(c,700)) e.push('禁區時段唔啱'); const o0={}; if(stopXtra(o0,c,480,{})!==RESTR_MIN||!o0.restr) e.push('禁區冇加時間');
          if(mealGap({dep:300,stops:[1,2]},680,0)!==MEAL_MIN||mealGap({dep:300,stops:[1,2]},500,0)) e.push('食飯時間唔啱');
          const P=G.plan; if(P&&P.trucks.length){ planEta(); const long=P.trucks.find(t=>(t.tl||[]).some(x=>x.lab==='司機食飯休息')); const any=P.trucks.find(t=>t.stops.length&&!t.hire&&(t.tl||[]).some(x=>x.k==='s'&&x.t0-t.dep>=MEAL_AFTER+40)); if(any&&!(any.tl.some(x=>x.lab==='司機食飯休息'))) e.push('長線車冇食飯'); }
          const n0=s.staff.length; ACT.pmHire(); if(s.staff.length!==n0+1||!pmDrivers().length) e.push('請唔到下晝更'); const dF=driversFor(G.day); if(dF.pm!==1) e.push('下晝更算咗做朝早司機');
          if(P){ resequence(P); const pm=P.trucks.find(t=>t.pmD); if(pm){ const x=drvShift(pm); if(!x.pm||x.end>(pm.ret||0)) e.push('下晝更冇幫朝早司機收工'); } } ACT.pmFire(); if(pmDrivers().length) e.push('減唔到下晝更');
          const cu=G.custs.find(x=>!x.dis); if(cu){ const w0=churnW(cu,false); cu.pd=0.04; if(!(churnW(cu,false)<w0)) e.push('合約價冇減流失'); if(!(custDiscCalc()>0)) e.push('冇平均折扣'); const a=JSON.parse(JSON.stringify(s)); a.custDisc=0.02; shopStep(a,{d:1,r:RNG(5)}); const b=JSON.parse(JSON.stringify(s)); b.custDisc=0; shopStep(b,{d:1,r:RNG(5)}); if(!(a.hist[a.hist.length-1].rev<b.hist[b.hist.length-1].rev)) e.push('合約價冇減營業額'); cu.pd=0; }
          if(!EVN.supShort) e.push('冇斷貨事件'); else { const m=EVN.supShort.make(); if(!m.o||m.o.length!==(STOCK_HOLD[m.t]?4:3)) e.push('斷貨事件選項唔啱');   /* v0.30.1：加咗用倉存頂 */ }
          let rd=0; for(let d=0;d<364;d++) if(wxRain(d)) rd++; if(!(rd>35&&rd<110)) e.push('落雨日數唔合理 '+rd);
          skuInit(); if(Object.keys(G.sku.b).length!==SKU.length) e.push('逐件存貨唔齊'); skuUse(); if(PBODY.stock('sku').indexOf('先入先出')<0) e.push('冇逐件存貨頁');
          const er=G.orders.find(o=>o.st==='done'&&!o.err); if(er&&delivDay(G.day)){ er.err=true; const keep=G.dLog22, Pd=G.plan.day; G.plan.day=er.day; G.dLog22=-1; dayLog22(er.day+1); G.plan.day=Pd; G.dLog22=keep; if(!er.fix2) e.push('錯單冇補送'); er.err=false; }
          return e})()""")
        if v260: errs.append('v0.26.0 %s' % v260)
        # ---------- v0.25.0：HOS LAB 聯絡卡、跟車派車同告票、AI 覆核、轉型路線、AI 成本測試 ----------
        v250 = pg.evaluate("""(()=>{const e=[], s=G.s; closeModal();
          const c=ctaHTML(); if(c.indexOf('hoslabworkshop_ken')<0||c.indexOf('HK$1,200')<0||c.indexOf('<img')<0) e.push('聯絡卡唔齊');
          const P=G.plan; if(P&&P.trucks.length){ resequence(P); const n=s.staff.filter(p=>p.role==='helper').length, h=P.trucks.filter(t=>t.help).length; if(h!==Math.min(n,P.trucks.filter(t=>t.stops.length&&!t.hire).length)) e.push('跟車數唔啱 '+h+'/'+n);
            if(n){ const sc=P.trucks.map(t=>t.stops.length&&!t.hire?helpScore(t):-1), top=sc.indexOf(Math.max(...sc)); if(!P.trucks[top].help) e.push('最需要嗰架冇跟車'); }
            if(drvHTML().indexOf('跟車派去邊架車')<0) e.push('司機工時頁冇跟車'); }
          const a=JSON.parse(JSON.stringify(s)); shopStep(a,{d:1,r:RNG(3)}); const b=JSON.parse(JSON.stringify(s)); b.tickK=2; shopStep(b,{d:1,r:RNG(3)}); if(!(b.hist[b.hist.length-1].cost.tick>a.hist[a.hist.length-1].cost.tick*1.5)) e.push('告票倍數冇效');
          const r=JSON.parse(JSON.stringify(s)); r.ai.ord.lvl=2; r.ai.ord.prev=2; shopStep(r,{d:1,r:RNG(3)}); const r2=JSON.parse(JSON.stringify(s)); r2.ai.ord.lvl=2; r2.ai.ord.prev=2; r2.staff[0].aiRev=1; shopStep(r2,{d:1,r:RNG(3)}); if(!(r2.hist[r2.hist.length-1].errRate<r.hist[r.hist.length-1].errRate)) e.push('覆核員冇減錯單');
          const f=JSON.parse(JSON.stringify(s)); f.ai.ord.lvl=2; shopStep(f,{d:1,r:RNG(3)}); const f2=JSON.parse(JSON.stringify(s)); f2.ai.ord.lvl=2; f2.aiFeeK=2; shopStep(f2,{d:1,r:RNG(3)}); if(!(f2.hist[f2.hist.length-1].cost.ai>f.hist[f.hist.length-1].cost.ai*1.8)) e.push('月費倍數冇效');
          Object.keys(REVX).forEach(k=>{ const Q=revBuild(k,123); if(Q.rows.length!==5) e.push(k+' 覆核行數'); if(Q.bad>=0&&Q.rows[Q.bad][0]===Q.rows[Q.bad][1]) e.push(k+' 錯行冇分別'); });
          revOpen('ord',null); if(document.querySelectorAll('#modal [data-act="revPick"]').length!==6) e.push('覆核掣唔夠'); const bad=G.rev.bad; ACT.revPick(bad); if(!G.rev.done||G.rev.pick!==bad) e.push('揀咗冇結果'); if(document.querySelector('#modal').innerText.indexOf('人要把關')<0) e.push('冇講人把關'); ACT.revClose();
          const o=G.orders.find(x=>!x.err&&!x.miss); if(o){ revOpen('ord',o.id); G.rev.bad=0; ACT.revPick(-1); if(!o.err) e.push('實戰走漏冇變錯單'); o.err=false; ACT.revClose(); }
          if(PBODY.ai('ord').indexOf('試吓做 AI 覆核員')<0) e.push('崗位頁冇覆核練習');
          const p=s.staff.find(x=>x.role==='clerk'); if(p){ const c0=s.cash; ACT.pathGo(String(s.staff.indexOf(p)),{dataset:{k:'care'}}); if(!(p.path&&p.path.k==='care')) e.push('轉型冇開始'); const w=s.week; s.week=p.path.until; pathWeek(); s.week=w; if(p.role!=='sales') e.push('轉型完冇轉職'); p.role='clerk'; delete p.path; }
          if(PBODY.staff('path').indexOf('轉型路線')<0) e.push('冇轉型頁');
          if(s.ai&&!ALLD.some(d=>lvlOf(s,d.id)>=1)){ s.ai.ord=s.ai.ord||{}; } stressRun('fee2'); const R=G.stress; if(!(R&&isFinite(R.cur)&&isFinite(R.st)&&isFinite(R.none))) e.push('成本測試冇數'); if(R&&!(R.st<=R.cur+1)) e.push('月費加倍反而多錢');
          return e})()""")
        if v250: errs.append('v0.25.0 %s' % v250)
        # ---------- v0.24.0：ERP、AI 維護、崗位診斷、同行、單據流、試作案例、換店名 ----------
        v240 = pg.evaluate("""(()=>{const e=[], s=G.s; closeModal();
          const a=JSON.parse(JSON.stringify(s)); a.erp=0; shopStep(a,{d:1,r:RNG(7)}); const b=JSON.parse(JSON.stringify(s)); b.erp=1; shopStep(b,{d:1,r:RNG(7)}); const ha=a.hist[a.hist.length-1], hb=b.hist[b.hist.length-1];
          if(!SCEN[s.sc].erpBase){ if(!(hb.office<ha.office)) e.push('ERP 冇減寫字樓工時'); if(!(hb.cost.erp>0)) e.push('ERP 冇月費'); }
          const c=JSON.parse(JSON.stringify(s)); c.ai.ord.lvl=2; c.ai.ord.prev=2; c.ai.ord.since=c.week-30; c.aiMaint='none'; const d1=aiDrift(c,'ord'); c.aiMaint='staff'; const d2=aiDrift(c,'ord'); c.aiMaint='pro'; const d3=aiDrift(c,'ord');
          if(!(d1>d2&&d2>0&&d3===0)) e.push('維護效果唔啱 '+[d1,d2,d3]); shopStep(c,{d:1,r:RNG(7)}); if(!(c.hist[c.hist.length-1].cost.aim>0)) e.push('外判維護冇計錢');
          const n0=JSON.parse(JSON.stringify(s)); delete n0.aiMaint; n0.ai.ord.lvl=2; n0.ai.ord.since=-200; if(aiDrift(n0,'ord')!==0) e.push('冇設定都會跌（沙盒唔應該）');
          if(PBODY.ai('ov').indexOf('AI 持續維護')<0) e.push('總覽冇維護卡'); if(PBODY.ai('ord').indexOf('試作案例')<0) e.push('冇試作案例');
          if(opsHTML().indexOf('ERP 系統')<0) e.push('營運流程冇 ERP 卡');
          ACT.diagGo(); const dh=diagHTML(); if(dh.indexOf('建議 1')<0&&dh.indexOf('冇一個崗位')<0) e.push('診斷冇結果'); if(dh.indexOf('一定要人做')<0) e.push('診斷冇講人做'); if(diagDoc().indexOf('<!DOCTYPE html>')!==0) e.push('診斷報告唔係 HTML');
          if(dh.indexOf('NaN')>=0||dh.indexOf('undefined')>=0) e.push('診斷有 NaN');
          const o=G.orders.find(x=>x.st==='done'||x.st==='late')||G.orders[0]; if(o&&orderDetailHTML(o.id).indexOf('單據流')<0) e.push('冇單據流'); if(o&&/undefined|NaN/.test(docsHTML(o))) e.push('單據流有 NaN');
          const P=peerStats(); if(P&&P.some(x=>!(x.pct>=2&&x.pct<=98))) e.push('同行百分位出界');
          const bk=G.brand; G.brand={name:'測試行'}; if(shopName()!=='測試行') e.push('換店名冇效'); G.brand=bk; brandApply();
          if(myCoHTML().indexOf('mc_c_cha')<0) e.push('自訂開局冇客數格'); if(!SCEN.family.shop||SCEN.family.staff.length!==12) e.push('自訂開局改壞咗基本設定');
          return e})()""")
        if v240: errs.append('v0.24.0 %s' % v240)
        # ---------- v0.23.0：拍片模式、新手任務、存檔位同匯出匯入、快進效能、英文 ----------
        v230 = pg.evaluate("""(()=>{const e=[]; closeModal(); filmOn(); if(!document.body.classList.contains('m-film')) e.push('拍片模式冇開'); if(getComputedStyle(document.getElementById('dock')).display!=='none') e.push('拍片模式冇收 dock');
          if(!document.getElementById('filmbar')) e.push('冇拍片控制'); ACT.filmAI(); if(!G.visit) e.push('冇切去隔籬'); ACT.filmAI(); if(G.visit) e.push('冇切返'); if(!document.body.classList.contains('m-film')) e.push('切完冇保持拍片');
          document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'})); if(G.film||document.body.classList.contains('m-film')) e.push('Esc 冇退出'); if(document.getElementById('modal').classList.contains('show')) e.push('Esc 退拍片又開咗設定'); closeModal();
          if(!G.tut) tutInit(); G.tut.hide=0; if(tutHTML().indexOf('新手任務')<0) e.push('冇新手任務'); ACT.tutGo('sched'); if(!(G.panel&&G.panel.id==='sched')) e.push('帶我去冇開排程'); if(!G.tut.m['p:sched']) e.push('冇記低睇咗排程'); G.panel=null; renderPanel();
          save(); const k=G.slot||1; if(!slotRead(k)) e.push('存唔到'); if(saveBoxHTML().indexOf('匯出')<0) e.push('設定冇匯出');
          const sp=G.speed; G.speed=30; if(rrMs()!==50) e.push('快進冇縮短排車時間'); G.speed=1; if(rrMs()!==120) e.push('正常速度排車時間唔啱'); G.speed=sp;
          if(!EN_D['營運流程']||!EN_D['司機工時']) e.push('英文冇新頁'); if(impText('{"a":1}')!==false) e.push('亂檔都匯入');
          const w=G.s.week, txt=JSON.stringify(G); if(!impText(txt)) e.push('匯入失敗'); if(G.s.week!==w) e.push('匯入之後週數唔對'); closeModal(); G.paused=true; return e})()""")
        if v230: errs.append('v0.23.0 %s' % v230)
        # ---------- v0.22.0：隧道費、繁忙排隊、司機工時、畫面同錢、改聽日、提貨入存貨、對照店 ----------
        v220 = pg.evaluate("""(()=>{const e=[]; if(!osmInit()) return e; const a=nearNode(ll2km(114.172,22.279)), b=nearNode(ll2km(114.170,22.318)), r=routeN(a,b);
          if(!(r.toll>=50)) e.push('過海冇收隧道費 '+r.toll); if(!(r.tun||[]).some(n=>/海底隧道/.test(n))) e.push('冇記低過咗邊條隧道');
          if(!(tunQ(a,b,480)>0)) e.push('繁忙時段過海冇排隊'); if(_tunQ26(a,b,700)!==0) e.push('非繁忙都排隊');   /* v0.30.9：用未加天氣嘅排隊（落雨日會加車程，以前偶然失敗） */ if(!(Math.abs(r.min-routeN(a,b).min)<1e-9)) e.push('快取唔一致');
          const s=G.s; const w=JSON.parse(JSON.stringify(s)); w.obsLate=0.4; w.obsUnd=0.1; shopStep(w,{d:1,r:RNG(6)}); const w2=JSON.parse(JSON.stringify(s)); shopStep(w2,{d:1,r:RNG(6)});
          const h1=w.hist[w.hist.length-1], h2=w2.hist[w2.hist.length-1]; if(!(h1.lateRate>h2.lateRate)) e.push('引擎冇撈地圖遲到'); if(!(h1.delivered<h2.delivered)) e.push('引擎冇撈冇送到'); if(w.obsLate!==null) e.push('用完冇清');
          const w3=JSON.parse(JSON.stringify(s)); w3.tollPer=2; w3.xOT=1000; w3.xVeh=500; shopStep(w3,{d:1,r:RNG(6)}); const c3=w3.hist[w3.hist.length-1].cost; if(!(c3.toll>0&&c3.vx===500&&c3.ot>=1000)) e.push('隧道費／油錢／補水冇入帳'); if(!COSTN.toll||!COSTN.vx) e.push('帳目冇名');
          const P=G.plan; if(P&&P.trucks.length){ const keep=s.drvMax; s.drvMax=10; resequence(P); P.trucks.forEach((tk,i)=>{ if(tk.t2!==undefined||(tk.ev||[]).some(x=>x.bh)){ if(tk.ret>drvEnd(tk)+40) e.push((i+1)+' 號車加咗第二轉／提貨但超過上限 '+hm(tk.ret)); } });
            s.drvMax=keep; resequence(P); if(drvHTML().indexOf('號車')<0) e.push('司機工時頁冇車'); }
          if(PBODY.space('drvh').indexOf('貨車隧道費')<0) e.push('冇隧道費說明');
          if(obsCard().indexOf('畫面同錢')<0) e.push('冇畫面同錢卡');
          const n0=G.orders.length, o={id:G.oid++,day:G.day-1,cid:G.custs[0].id,at:900,ch:0,lines:3,val:800,st:'undel',undel:1,rej:'收咗工'}; G.orders.push(o); const P2=G.plan, keepD=P2&&P2.day; const dd=P2&&delivDay(G.day); if(dd){ P2.day=G.day-1; G.dLog22=-1; dayLog22(G.day); P2.day=keepD; }
          if(dd&&!o.redo2) e.push('冇收到貨冇處理'); if(dd&&!G.orders.some(x=>x.redo===o.id||x.redoM)&&!(G.obs&&G.obs.cx)) e.push('冇改聽日');
          G.orders=G.orders.filter(x=>x!==o&&x.redo!==o.id);
          G.bhIn={frozen:5000}; const L=invByCat(), f=L.find(x=>x.c.id==='frozen'); if(f&&!(f.bh===5000)) e.push('提貨冇入存貨'); G.bhIn={};
          if(yearHTML().indexOf('<table')>=0&&yearHTML().indexOf('對照店跟你')<0) e.push('年結冇講對照店計咩');
          return e})()""")
        if v220: errs.append('v0.22.0 %s' % v220)
        # ---------- v0.21.1：地圖顯示提貨點、時間同路線 ----------
        v211 = pg.evaluate("""(()=>{const e=[]; const P=G.plan; if(!P||!osmInit()) return e; const keep=G.s.bh; G.s.bh=1; bhAssign(P); const T=(P.bh||{}).trips||[];
          if(T.length){ const i=T[0].i, x=tkExtras(P.trucks[i],i).find(y=>y.k==='bh'); if(!x) e.push('搵唔到提貨時間'); else { if(!(x.arr<=x.t0&&x.t0<x.t1&&x.t1<=x.back)) e.push('提貨時間次序唔啱'); }
            G.mapOn=1; MAP.tab='line'; MAP.sel=i; MAP.show[i]=1; const svg=mapDyn(0.02); if(svg.indexOf('class="mbh')<0) e.push('地圖冇提貨點'); if(svg.indexOf(T[0].n)<0) e.push('地圖冇供應商名');
            if(mapSide().indexOf('mbhli')<0) e.push('站表冇提貨嗰行'); if(!truckLegs(P.trucks[i]).length) e.push('冇路線'); MAP.sel=-1; G.mapOn=0; }
          G.s.bh=keep; bhAssign(P); return e})()""")
        if v211: errs.append('v0.21.1 %s' % v211)
        # ---------- v0.21.0：回程提貨、員工職位介紹 ----------
        v210 = pg.evaluate("""(()=>{const e=[]; const P=G.plan; if(P&&P.trucks.length&&osmInit()){ const keep=G.s.bh; G.s.bh=1; bhAssign(P); const T=(P.bh||{}).trips||[];
            T.forEach(x=>{ const tk=P.trucks[x.i], site=BH_SITES.find(s=>s.id===x.site); if(!(tk.ev||[]).some(v=>v.bh)) e.push('提貨冇入時間線'); if(!(tk.tl||[]).some(v=>/提貨/.test(v.lab||''))) e.push('時間線冇提貨段'); if(tk.ret>BH_END+1) e.push('提貨之後 18:00 後先返倉'); if(!bhFits(tk,site)) e.push('凍肉上咗唔啱嘅車'); if(x.net<=0) e.push('唔抵都去提貨'); });
            if(lvlOf(G.s,'buy')<2&&T.length>2) e.push('冇採購 AI 一日多過兩轉');
            G.s.bh=0; bhAssign(P); if(P.trucks.some(t=>(t.ev||[]).some(v=>v.bh))) e.push('關咗都仲有提貨'); G.s.bh=keep; bhAssign(P);
            openP('space','bh'); if(!/回程提貨/.test(document.querySelector('#panel').innerText)) e.push('冇回程提貨頁'); }
          const s=G.s, A=JSON.parse(JSON.stringify(s)), B=JSON.parse(JSON.stringify(s)); A.bhCogs=0; B.bhCogs=0.02; shopStep(A,{d:1,r:grng(19)}); shopStep(B,{d:1,r:grng(19)}); const ca=A.hist[A.hist.length-1].cogs, cb=B.hist[B.hist.length-1].cogs; if(!(cb<ca*0.99&&cb>ca*0.97)) e.push('引擎自提價冇減入貨成本 '+Math.round(ca)+'→'+Math.round(cb));
          openP('staff','roles'); const n=document.querySelectorAll('#panel .rlc').length; if(n!==Object.keys(ROLEDESC).length) e.push('職位介紹張數唔啱 '+n); const b=document.querySelector('#panel .rlc [data-p="ai"]'); if(b){ b.click(); if(!G.panel||G.panel.id!=='ai') e.push('撳 AI 崗位冇去 AI 頁'); } else e.push('職位介紹冇 AI 崗位掣');
          G.panel=null; renderPanel(); return e})()""")
        if v210: errs.append('v0.21.0 %s' % v210)
        # ---------- v0.20.2：路上突發入經營策略、所有事件加「按上次做」 ----------
        v202 = pg.evaluate("""(()=>{const e=[]; const P=G.plan; openP('biz','strat'); const tx=document.querySelector('#panel').innerText; if(!/路上突發/.test(tx)||!/按上次做/.test(tx)) e.push('經營策略冇突發或者按上次做');
          if(!document.querySelector('#panel [data-act="strat"][data-v="-2"]')) e.push('事件策略冇按上次做掣');
          const kS=JSON.stringify(G.strat||{}), kL=JSON.stringify(G.stLast||{}); G.strat={supplier:-2}; G.stLast={supplier:1}; const n=G.log.length; G.autoEv=0; const np=window.NOPOP; window.NOPOP=false; evFire('supplier');
          if(G.modal) e.push('按上次做都彈窗'); if(!G.log.slice(0,6).some(x=>/按經營策略/.test(x.txt||''))) e.push('按上次做冇自動照做');   /* 日誌係新嘅喺頭，而且有上限 */ if(G.strat.supplier!==-2) e.push('按上次做之後設定變咗'); closeModal(); G.strat=JSON.parse(kS); G.stLast=JSON.parse(kL);
          if(P&&planLive()&&incTrucks(G.t).length){ const kI=JSON.stringify(G.incSt||{}); G.incSt={jam:'man'}; const n2=(G.incLog||[]).length; G.incToday={t:G.t,k:'jam',seed:9,day:G.day}; incFire(); if(G.modal) e.push('突發有預設都彈窗'); const L=(G.incLog||[])[n2]; if(!L||!/兜路/.test(L.pick)) e.push('突發冇按預設做');
            G.incSt={add:'ai'}; if(lvlOf(G.s,'drv')<3){ G.incToday={t:G.t,k:'add',seed:4,day:G.day}; incFire(); const L2=G.incLog[G.incLog.length-1]; if(G.modal||!L2||/AI/.test(L2.pick)) e.push('冇 L3 揀 AI 做法應該改用人手'); }
            G.incSt=JSON.parse(kI); } closeModal(); window.NOPOP=np; G.panel=null; renderPanel(); return e})()""")
        if v202: errs.append('v0.20.2 %s' % v202)
        # ---------- v0.20.1：租咗未生效嘅上落貨位顯示同試排；比較圖唔再撞上落貨位時間表 ----------
        v201 = pg.evaluate("""(()=>{const e=[]; const P=G.plan; if(!P||!P.loads||!P.loads.length) return e; const q=n9(), keep=q.baysAdd, sp=spaceOf(G.s);
          if(sp.bays+(keep||0)>=sp.bayMax) return e; const sig=JSON.stringify([P.trucks.map(t=>t.dep),P.bays,P.loads.length]);
          ACT.bayAdd('1'); openP('space','load'); renderPanel(); const tx=document.querySelector('#panel').innerText;
          if(!/下星期一/.test(tx)||!/試排/.test(tx)) e.push('租咗上落貨位冇講幾時生效同效果'); if(!document.querySelector('#panel .gr.bayfut')) e.push('時間表冇未生效嘅位');
          if(JSON.stringify([P.trucks.map(t=>t.dep),P.bays,P.loads.length])!==sig) e.push('試排之後排程變咗');
          const gb=document.querySelector('#panel .gantt .gb:not(.fut):not(.pk)'); if(gb&&getComputedStyle(gb).position!=='absolute') e.push('時間表格仔唔係絕對定位（樣式撞名）');
          ACT.bayAdd('-1'); G.panel=null; renderPanel(); return e})()""")
        if v201: errs.append('v0.20.1 %s' % v201)
        # ---------- v0.20.0：營運流程、逐間客分級、AI 營業回覆、同一日比較、面板說明 ----------
        v200 = pg.evaluate("""(()=>{const e=[];
          openP('biz','ops'); const tx=document.querySelector('#panel').innerText; if(document.querySelectorAll('#panel .opsc').length!==OPS.length) e.push('營運流程步數唔啱'); if(!/跟一張真單/.test(tx)) e.push('冇跟一張真單');
          const b=document.querySelector('#panel .opsc [data-p="ai"]'); if(b){ b.click(); if(!G.panel||G.panel.id!=='ai') e.push('撳崗位冇去 AI 頁'); }
          /* 逐間客：有跟進嘅機會細啲 */
          const cs=liveCusts().slice(0,40); if(cs.length>5){ const c0=cs[0], keep=c0.segA; c0.segA=''; const w0=churnW(c0,false); c0.segA='visit'; const w1=churnW(c0,false); if(!(w1<w0)) e.push('上門跟進冇令轉走機會細啲'); if(churnW(c0,true)!==churnW(Object.assign({},c0,{segA:''}),true)) e.push('跟進唔應該影響執笠'); c0.segA=keep;
            const sg=segPol(), k2=sg.rHi; sg.rHi='call'; segMark(); if(!liveCusts().some(c=>c.segA&&c.segA.indexOf('call')>=0) && liveCusts().some(c=>segOf(c).r==='高')) e.push('segMark 冇記跟進'); sg.rHi=k2; segMark(); }
          openP('cust','seg'); if(!/跟進結果/.test(document.querySelector('#panel').innerText)) e.push('分級頁冇跟進結果');
          /* AI 營業回覆 */
          if(capPlan()){ const keepG=G.s.capGuard; G.s.capGuard=0; const L=inqList(); if(L.length<3) e.push('查詢例子太少'); if(lvlOf(G.s,'cs')<2 && L.some(x=>!x.ok && !x.bad)) e.push('冇 AI 冇承諾應該答應咗爆咗嘅時段');
            openP('biz','promise'); if(!/今日客嘅查詢/.test(document.querySelector('#panel').innerText)) e.push('營業承諾冇查詢例子'); G.s.capGuard=keepG; }
          /* 同一日比較：唔可以改到排程 */
          if(G.plan&&G.plan.trucks.length){ const sig=JSON.stringify(G.plan.trucks.map(t=>t.stops)), lvl=lvlOf(G.s,'drv'), lg=G.log.length; const C=cmpRun(); if(!C) e.push('比較冇結果'); else { if(C.A.n!==C.B.n) e.push('兩邊站數唔同'); if(!(C.B.late+2*C.B.und<=C.A.late+2*C.A.und+3)) e.push('AI 排車明顯差過人手 '+JSON.stringify([C.A.late,C.A.und,C.B.late,C.B.und])); }
            if(JSON.stringify(G.plan.trucks.map(t=>t.stops))!==sig) e.push('比較之後排程變咗'); if(lvlOf(G.s,'drv')!==lvl) e.push('比較之後 AI 等級變咗'); if(G.log.length>lg+1) e.push('比較寫咗日誌');
            openP('ai','cmp'); if(!document.querySelector('#panel .cgnt')) e.push('比較頁冇車時間圖'); }
          /* 面板說明 */
          G.helpSeen={}; openP('stock'); renderPanel(); if(!document.querySelector('#panel .phelp')) e.push('第一次開冇說明'); const ok=document.querySelector('#panel .phelp [data-act="helpOk"]'); if(ok){ ok.click(); renderPanel(); if(document.querySelector('#panel .phelp')) e.push('撳知道之後仲有說明'); }
          const q=document.querySelector('#panel .phq'); if(!q) e.push('冇問號掣'); else { q.click(); if(!document.querySelector('#panel .phelp')) e.push('撳問號冇再出說明'); }
          G.panel=null; renderPanel(); return e})()""")
        if v200: errs.append('v0.20.0 %s' % v200)
        # ---------- v0.19.0：第二轉、收貨開門時間、分貨類運力、即日病假、路上突發 ----------
        v190 = pg.evaluate("""(()=>{const e=[]; G.paused=false; G.autoEv=1; let g=0; while(g++<4 && !(planLive() && G.t>=400 && G.t<=480)) { advance(Math.max(1,(1440-G.t+420)%1440)/1440); G.evQ=[]; G.mq=[]; closeModal(); }
          G.paused=true; G.evQ=[]; G.mq=[]; closeModal(); const P=G.plan; if(!P||!planLive()){ e.push('推唔到送貨時間'); return e; }
          let early=0, after=0; P.trucks.forEach(tk=>tk.stops.forEach(id=>{const o=oById(id),c=o&&custOf(o); if(!c)return; if(o.arr<recvOpen(c)-0.5) early++; if(!o.undel&&o.arr>((RECV[c.t]||{}).close||1080)) after++;   /* o.arr 四捨五入：17:59.6 到嘅照收，會顯示 18:00 */ }));
          if(early) e.push(early+' 站未開門就落貨'); if(after) e.push(after+' 站收咗工都當送到');
          const jp=liveCusts().find(c=>c.t==='jp'||c.t==='west'); if(jp){ const k=jp.key; jp.key=0; if(!(recvOpen(jp)>=540)) e.push('西餐日本餐廳冇開門時間'); jp.key=1; if(recvOpen(jp)!==0) e.push('有鎖匙都要等開門'); jp.key=k; }
          const t2=P.trucks.filter(t=>t.t2!==undefined); t2.forEach(tk=>{ if(!(tk.tl||[]).some(x=>x.lab==='返倉裝第二轉')) e.push('第二轉冇返倉裝貨'); tk.stops.slice(tk.t2).forEach(id=>{const o=oById(id); if(o&&!o.ovf&&winOf(o)<T2_WIN) e.push('第二轉送咗朝早要嘅站');}); });
          const L=(G.t2Log||{})[P.day]; if(L&&L.n&&L.gain<0) e.push('第二轉反而差咗');
          const cg=capGroups(); if(!cg||!cg.cold||!cg.dry) e.push('冇分貨類運力'); else ['cold','dry'].forEach(k=>cg[k].rows.forEach(r=>{ if(r.g>r.max) e.push('分類保障大過上限'); }));
          const drv=P.trucks.find(t=>t.drv&&t.drv!=='–'&&!t.hire); if(drv){ const n0=driversFor(P.day).n, keep=G.absToday; G.absToday=Object.assign({},keep||{}); G.absToday[drv.drv]='病假'; const n1=driversFor(P.day).n; if(!(n1===n0-1)) e.push('即日病假冇減出車司機 '+n0+'→'+n1); G.absToday=keep; }
          /* 突發：試計唔可以改到排程 */
          const sig=()=>JSON.stringify(P.trucks.map(t=>[t.stops,(t.ev||[]).length,(t.hold||[]).length]));
          const s0=sig(); incTry(()=>{ const i=P.trucks.findIndex(t=>t.stops.length>3); incHold(i,40,'塞車'); }); if(sig()!==s0) e.push('試計之後排程冇還原');
          const TR=incTrucks(G.t); if(TR.length){ const n0=(G.incLog||[]).length;
            ['jam','brk','add'].forEach(k=>{ G.incToday={t:G.t,k,seed:G.day*31+k.length,day:G.day}; incFire(); if((G.incLog||[]).length===n0) e.push('突發 '+k+' 冇記錄'); });
            if(!P.trucks.some(t=>(t.hold||[]).length||(t.ev||[]).some(x=>x.k==='load'||x.k==='hold'))) e.push('突發之後時間線冇變');
            const lk=P.trucks.find(t=>(t.tl||[]).some(x=>x.stall)); if(lk){ const x=lk.tl.find(x=>x.stall), keepT=G.t; G.t=x.stall.at+1; const p=truckPos(lk,P.trucks.indexOf(lk)); if(!p.inc) e.push('停低嗰陣地圖冇顯示'); G.t=keepT; }
            window.NOPOP=false; G.autoEv=0; G.incToday={t:G.t,k:'jam',seed:3,day:G.day}; incFire(); const ops=document.querySelectorAll('#modal .evopt'); if(ops.length<3) e.push('突發彈窗做法唔齊'); if(!/預計後面遲/.test(document.querySelector('#modal').innerText)) e.push('突發冇預計數');
            const b=document.querySelector('#modal .evopt:not([disabled])'); if(b){ const n1=G.incLog.length; b.click(); if(G.incLog.length!==n1+1||G.modal) e.push('揀突發做法冇生效'); } window.NOPOP=true; closeModal(); }
          else console.log('v0.19.0：而家冇車喺路上，跳過突發');
          G.panel=null; renderPanel(); return e})()""")
        if v190: errs.append('v0.19.0 %s' % v190)
        # ---------- v0.18.0：地圖揀車去區、WASD、做唔做到、上限同保障運力、客戶分級策略 ----------
        v180 = pg.evaluate("""(()=>{const e=[];const P=G.plan;
          if(P&&P.trucks.length&&osmInit().dist){ G.mapOn=1; const i=P.trucks.findIndex(k=>k.stops.length); MAP.tab='line'; ACT.mapSel(i);
            if(MAP.sel!==i)e.push('撳車號冇揀車'); if(MAP.tab!=='line')e.push('撳車號唔應該轉分頁'); /* v0.30.5 起撳車號睇成條路線（跨區），唔再轉區 */
            ACT.mapSel(i); ACT.mapDist(-1); MAP.tab='line'; const d2=osmInit().dist.findIndex((d,k)=>distStats()[k].cust>0); ACT.mapDist(d2); if(MAP.tab!=='line'||mapSide().indexOf('呢區嘅客')<0)e.push('路線分頁撳區唔同分區一樣');
            const x0=MAP.vb[0]; MAP.keys={d:1}; mapKeyStep(0.2); MAP.keys={}; if(!(MAP.vb[0]>x0))e.push('WASD 冇郁地圖');
            ACT.mapDist(-1); G.mapOn=0; }
          const C=capPlan(); if(P&&P.trucks.length){ if(!C)e.push('冇運力計算'); else { C.rows.forEach((r,k)=>{ if(r.g>r.max)e.push('保障大過上限 '+hm(r.w)); if(k&&r.D<C.rows[k-1].D)e.push('累計要送跌咗'); if(k&&r.max<C.rows[k-1].max)e.push('上限運力跌咗'); });
              const tot=P.trucks.reduce((a,k)=>a+k.stops.length,0); if(C.total!==tot)e.push('要送總數唔等於排程站數');
              openP('space','slot'); const tx=document.querySelector('#panel').innerText; if(!/做唔做到/.test(tx)||!/保障運力/.test(tx)||!/上限運力/.test(tx))e.push('時段運力冇做唔做到');
              if(!document.querySelector('#panel svg.capc'))e.push('冇運力圖');
              openP('biz','promise'); const tp=document.querySelector('#panel').innerText; if(!/營業只承諾保障運力/.test(tp)||!/仲可以接/.test(tp))e.push('營業承諾頁唔齊');
              G.s.capGuard=1; capWeek(); if(!(G.s.capLeadK<=1&&G.s.capLeadK>0))e.push('capLeadK 唔合理');
              const full=C.rows.find(r=>r.head<=0&&CAP_W.includes(r.w)), alt=full&&C.rows.find(x=>x.w>full.w&&x.head>0&&CAP_W.includes(x.w));
              if(full&&alt){ const nc=makeCust(Object.keys(CT).find(k=>winOfC({win:CT[k].win})<=full.w)||'jau',0,grng(3)); if(winOfC(nc)<=full.w&&winOfC({win:CT[nc.t].win})<=full.w)e.push('爆咗嘅時段冇改新客收貨時間'); G.cid--; }
              G.s.capGuard=0; capWeek(); if(G.s.capLeadK!==1)e.push('關咗都減新客'); } }
          const sg=segPol(), keep=JSON.stringify(sg); Object.keys(SEGO).forEach(k=>delete sg[k]); const x0=segCalc(); if(Math.abs(x0.churnK-1)>1e-9||x0.h!==0)e.push('全部照常都有效果');
          sg.rHi='visit'; sg.rMid='call'; const x1=segCalc(); if(!(x1.churnK<1&&x1.h>0))e.push('上門致電冇效果');
          sg.rHi=sg.rMid=undefined; sg.rLo='less'; const x2=segCalc(); if(!(x2.churnK>1&&x2.h<=0))e.push('少啲跟應該走多啲慳時間');
          const s=G.s, A=JSON.parse(JSON.stringify(s)), B=JSON.parse(JSON.stringify(s)); A.segChurnK=1; B.segChurnK=0.5; shopStep(A,{d:1,r:grng(9)}); shopStep(B,{d:1,r:grng(9)});
          if(!(B.hist[B.hist.length-1].lostC<A.hist[A.hist.length-1].lostC))e.push('引擎冇按分級策略減流失');
          Object.keys(SEGO).forEach(k=>delete sg[k]); Object.assign(sg,JSON.parse(keep));
          openP('cust','seg'); const ts=document.querySelector('#panel').innerText; if(!/流失風險高/.test(ts)||!/信用黃燈/.test(ts)||!/評分高/.test(ts))e.push('分級策略頁唔齊');
          const b=document.querySelector('#panel [data-k="seg_rHi"][data-v="call"]'); if(!b)e.push('冇分級掣'); else { b.click(); if(segPol().rHi!=='call')e.push('撳分級掣冇改'); segPol().rHi=undefined; }
          G.panel=null; renderPanel(); return e})()""")
        if v180: errs.append('v0.18.0 %s' % v180)
        # ---------- v0.17.2：交通唔再卡死、工廈封頂、時段運力改善建議 ----------
        v172 = pg.evaluate("""(()=>{const e=[];
          if(W3.ok&&W3.vehs&&W3.vehs.length){ const v=W3.vehs[0]; vehMark(v,true); buildShop(); if(W3.cars.some(c=>c.userData.mk))e.push('重砌個倉之後留低打燈佔位（會塞車）');
            const v2=W3.vehs[0]; vehMark(v2,true); v2.st='out'; trafficStep(0.1,0.1,1); if(W3.cars.some(c=>c.userData.mk))e.push('車走咗佔位冇清'); v2.st='bay';
            const c=W3.cars.find(x=>!x.userData.ownV&&!x.userData.mk); if(c){ const blk=new THREE.Object3D(); blk.userData={dir:c.userData.dir,v:0,half:2,hold:1}; blk.position.x=c.position.x+c.userData.dir*6; W3.cars.push(blk);
              for(let i=0;i<800;i++) trafficStep(0.1,0.1,1); const i=W3.cars.indexOf(blk); W3.cars.splice(i,1); if(Math.abs(lapX(c.position.x,blk.position.x))<10&&c.userData.v<0.05)e.push('街車俾擋住超過 60 秒都冇兜路走'); }
            if(!W3.podium||!W3.podium.children.length)e.push('冇平台頂');
            else{ const D=DIM[G.sc]; const bb=new THREE.Box3().setFromObject(W3.podium); if(bb.max.y<3.7)e.push('平台頂太矮'); }
          }
          openP('space','slot'); const h=document.querySelector('#panel').innerText; if(G.plan&&G.plan.trucks.length&&h.indexOf('改善建議')<0)e.push('時段運力冇改善建議');
          const L=slotAdvice(); if(G.plan&&G.plan.trucks.length&&!L.length)e.push('冇建議卡');
          document.querySelectorAll('#panel .sgc button').forEach(b=>{const a=b.dataset.act; if(!ACT[a])e.push('建議掣冇動作 '+a);});
          G.panel=null;renderPanel();return e})()""")
        if v172: errs.append('v0.17.2 %s' % v172)
        # ---------- v0.17.1：AI 總覽直接揀級、撳名睇工作流 ----------
        pg.evaluate("openP('ai','ov')"); pg.wait_for_timeout(200)
        v171 = pg.evaluate("""(()=>{const e=[],id=ALLD.find(d=>curLv(d.id)===0&&G.s.cash+G.s.od>buildCost(d.id,0,2)).id;const b=document.querySelector('#panel .krow button[data-act=aiDo][data-k='+id+'][data-v="2"]');if(!b)e.push('冇揀級掣');
          const k=document.querySelector('#panel .krow .kname[data-v='+id+']');if(!k)e.push('名唔撳得');return [e,id]})()""")
        if not v171[0]:
            pg.click('#panel .krow button[data-act=aiDo][data-k=%s][data-v="2"]' % v171[1]); pg.wait_for_timeout(150)
            if pg.evaluate("curLv('%s')" % v171[1]) != 2: v171[0].append('撳 2 冇跳級部署 L2')
            pg.evaluate("ACT.aiDown('0',{dataset:{k:'%s'}})" % v171[1])
            pg.click('#panel .krow .kname[data-v=%s]' % v171[1]); pg.wait_for_timeout(150)
            if pg.evaluate("G.panel.sub") != v171[1]: v171[0].append('撳名冇去工作流')
            if not pg.evaluate("/L1/.test(document.querySelector('#panel').innerText)&&/L3/.test(document.querySelector('#panel').innerText)"): v171[0].append('工作流頁冇 L1–L3')
        pg.evaluate("G.panel=null;renderPanel()")
        if v171[0]: errs.append('v0.17.1 %s' % v171[0])
        # ---------- v0.17.0：客人心理、管理心理、老闆偏差事件 ----------
        v170 = pg.evaluate("""(()=>{const e=[],s=G.s;
          const A=JSON.parse(JSON.stringify(s)),B=JSON.parse(JSON.stringify(s));A.pmRef=A.pm;B.pmRef=B.pm;B.pm=B.pm*1.03;A.pm=A.pm*1.03;A.pmRef=A.pm;shopStep(A,{d:1,r:grng(5)});shopStep(B,{d:1,r:grng(5)});
          if(!(B.hist[B.hist.length-1].lostC>A.hist[A.hist.length-1].lostC))e.push('突然加價冇令客走多啲（損失厭惡）');
          const C=JSON.parse(JSON.stringify(s)),D=JSON.parse(JSON.stringify(s));C.bond=0.2;D.bond=0.85;shopStep(C,{d:1,r:grng(6)});shopStep(D,{d:1,r:grng(6)});if(!(C.hist[C.hist.length-1].lostC>D.hist[D.hist.length-1].lostC))e.push('關係淺嘅客冇走多啲');
          const E2=JSON.parse(JSON.stringify(s));E2.recover=1;shopStep(E2,{d:1,r:grng(7)});if(!(E2.hist[E2.hist.length-1].cost.rec>0))e.push('補救冇計錢');
          openP('cust','psy');let h=document.querySelector('#panel').innerText;['損失厭惡','峰終定律','服務補救','互惠','框架效應'].forEach(k=>{if(h.indexOf(k)<0)e.push('客人心理冇 '+k);});
          const c0=G.s.cash,w0=G.s.giftW;G.s.giftW=0;const oo=G.s.oneoff;ACT.psyGift();if(!(G.s.oneoff<oo))e.push('送禮冇扣錢');if(!(G.s.giftW>G.s.week))e.push('送禮冇冷卻');
          openP('staff','mgmt');h=document.querySelector('#panel').innerText;if(!/員工點諗/.test(h)||!/老闆自己嘅偏差/.test(h))e.push('管理心理頁唔齊');
          ['psySunk','psySq','psyOc'].forEach(id=>{if(!EVN[id])e.push('冇事件 '+id);else{const m=EVN[id].make();if(!m.o||m.o.length!==3||!m.ai)e.push('事件唔齊 '+id);}});
          G.panel=null;renderPanel();return e})()""")
        if v170: errs.append('v0.17.0 %s' % v170)
        # ---------- v0.16.0：每日自動調車、時段運力、分段收費 ----------
        v160 = pg.evaluate("""(()=>{const e=[],s=G.s,k0=[s.tier,s.dayAuto,s.useV];
          s.tier='three';const ts=tierStats(s);if(!(ts.shift>0.05&&ts.disc>0&&ts.disc<0.05))e.push('三段收費數唔合理 '+JSON.stringify(ts));
          const a=JSON.parse(JSON.stringify(s)),b=JSON.parse(JSON.stringify(s));a.tier='flat';b.tier='three';shopStep(a,{d:1,r:grng(91)});shopStep(b,{d:1,r:grng(91)});const ha=a.hist[a.hist.length-1],hb=b.hist[b.hist.length-1];
          if(!(hb.lateRate<ha.lateRate||ha.lateRate===0))e.push('分段收費冇減遲到');if(!(hb.rev<ha.rev))e.push('分段收費冇少收錢');
          const os=genOrders(G.day);const sl=os.filter(o=>o.slot);if(!sl.length)e.push('冇單揀慢送');if(sl.some(o=>!(o.winT>=840)||!(o.disc>0)))e.push('慢送單冇改時限或者折');
          if(sl.length&&!/折/.test(winTxt(sl[0],custOf(sl[0]))))e.push('慢送冇寫折');G.oid-=0;os.forEach(o=>{});
          if(G.plan){const d=G.plan.day;s.dayAuto=1;s.useV=2;const P=buildPlan(d);if(!(G.dayHire&&G.dayHire.day===d&&G.dayHire.n>0))e.push('自己車唔夠都冇自動租車 '+JSON.stringify(G.dayHire));else if(P.trucks.filter(t=>t.hire).length!==G.dayHire.n)e.push('租車數同排車唔夾');
            openP('space','slot');const h=document.querySelector('#panel').innerText;if(!/要幾多架車/.test(h)||!/分段送貨收費/.test(h))e.push('時段運力頁唔齊');const pb=document.querySelector('#panel .pbody');if(pb.scrollWidth>pb.clientWidth+2)e.push('時段運力超出面板');}
          s.tier=k0[0];s.dayAuto=k0[1];s.useV=k0[2];G.dayHire=null;if(G.plan)buildPlan(G.plan.day);G.panel=null;renderPanel();return e})()""")
        if v160: errs.append('v0.16.0 %s' % v160)
        # ---------- v0.15.0：dock 分組、分頁分組、篩選列、搵功能 ----------
        v150 = pg.evaluate("""(()=>{const e=[];renderGameUI();if(document.querySelectorAll('#dock .dsep').length<4)e.push('dock 冇分組');
          const so=PDEF.ai.subs().map(x=>x[0]);if(so.indexOf('cut')!==so.indexOf('earn')+1)e.push('AI 分頁次序唔啱 '+so.join(','));
          openP('ai','ov');if(!document.querySelector('#panel .psubs .psep'))e.push('AI 分頁冇分組');
          openP('staff','list');const all=document.querySelectorAll('#panel .scard2').length,r0=G.s.staff[0].role;ACT.ufc('staff.list|r|'+r0);UIC.panel='';renderPanel();
          const vis=[...document.querySelectorAll('#panel .scard2')].filter(x=>!x.classList.contains('fhide')).length,want=G.s.staff.filter(p=>p.role===r0).length;if(vis!==want)e.push('職位篩選 '+vis+'≠'+want);
          if(!/顯示 /.test(document.querySelector('#panel .fbar .fn').textContent))e.push('冇顯示幾多');ACT.ufClr('staff.list');UIC.panel='';renderPanel();if([...document.querySelectorAll('#panel .scard2')].some(x=>x.classList.contains('fhide')))e.push('清除篩選冇用');
          const q=document.querySelector('#panel .fq');q.focus();q.value=G.s.staff[1].name;q.dispatchEvent(new Event('input',{bubbles:true}));const n1=[...document.querySelectorAll('#panel .scard2')].filter(x=>!x.classList.contains('fhide')).length;if(n1<1||n1>=all)e.push('搜尋冇篩 '+n1);
          UIC.panel='';renderPanel();if(!document.activeElement||!document.activeElement.classList.contains('fq'))e.push('重畫之後搜尋格甩咗焦點');ACT.ufClr('staff.list');
          if(!finderList('保本').some(x=>x[0]==='money'&&x[1]==='week'))e.push('搵功能搵唔到保本');if(!finderList('外判').some(x=>x[0]==='space'))e.push('搵功能搵唔到外判');
          G.panel=null;renderPanel();const db=document.querySelector('#dock .dockbar').getBoundingClientRect(),vs=document.getElementById('hud-vis').getBoundingClientRect();if(innerWidth>1200&&db.right>vs.left+1&&db.top<vs.bottom&&vs.top<db.bottom)e.push('dock 壓住門面掣');return e})()""")
        if v150: errs.append('v0.15.0 %s' % v150)
        # ---------- v0.15.2：時間掣撳落嗰陣 HUD 更新都唔會甩（掣一直係同一粒） ----------
        pg.evaluate("closeModal();G.modal=0;G.mq=[];G.autoEv=1;G.speed=30;G.paused=false"); okc = 0
        for i in range(8):
            want = [3, 10][i % 2]; bb = None
            while not bb:
                bt = pg.query_selector('#hud-tl .spd button[data-v="%d"]' % want); bb = bt and bt.bounding_box()
            pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.mouse.down(); pg.wait_for_timeout(160); pg.mouse.up(); pg.wait_for_timeout(60)
            if pg.evaluate('G.speed') == want: okc += 1
        pg.evaluate("G.paused=true;G.autoEv=0")
        if okc < 8: errs.append('v0.15.2 時間掣撳唔到 %d/8' % okc)
        # ---------- v0.14.2：財務總成本、保本達成、預計淨利潤 ----------
        v142 = pg.evaluate("""(()=>{const e=[],H=G.s.hist;if(!H.length)return [];const r=H[H.length-1];if(Math.abs(r.rev-totCost(r)-r.profit)>1)e.push('總成本對唔上利潤');
          const b=beOf(H.slice(-4));if(isFinite(b.be)&&Math.abs(b.rev-b.vc-b.fc-b.profit)>1)e.push('固定加變動唔等於總成本');if(isFinite(b.be)&&Math.abs(b.be*b.cm-b.fc)>1)e.push('保本營業額計錯');
          const t=document.getElementById('hud-tr').innerText;if(!/保本達成/.test(t)||!/預計淨利潤/.test(t))e.push('右上冇保本同淨利潤');if(netMonth(100000)>=100000||netMonth(-5)!==-5)e.push('利得稅計錯');
          openP('money','week');let h=document.querySelector('#panel').innerText;if(!/總成本/.test(h)||!/保本營業額/.test(h))e.push('今週冇總成本或者保本');openP('money','month');h=document.querySelector('#panel').innerText;if(!/總成本/.test(h))e.push('每月表冇總成本');
          const pr=document.querySelector('#panel').getBoundingClientRect(),hr=document.getElementById('hud-tr').getBoundingClientRect();if(innerWidth>860&&pr.top<hr.bottom-1)e.push('面板遮住右上數字');G.panel=null;renderPanel();return e})()""")
        if v142: errs.append('v0.14.2 %s' % v142)
        # ---------- v0.14.1：真實出車時間再排、早要嘅站唔會俾遲要嘅站拖遲、有新車新人重新排、客唔喺高速、線貼路 ----------
        v141 = pg.evaluate("""(()=>{const e=[];const O=osmInit();if(G.custs.some(c=>!custOK(custNode(c))))e.push('有客擺喺高速旁邊或者單程路');
          const P=G.plan;if(P&&P.trucks.length){P.trucks.forEach((tk,ti)=>{const L=tk.stops.map(oById);if(L.length<3||L.some(o=>!o||!custOf(o)))return;const T=seqTools(ti,tk.dep),cost=Lx=>{let t=T.t0,q=T.s0,c=0,d=0;Lx.forEach(o=>{const n=T.nd(o),r=routeN(q,n);t=Math.max(t+(3+r.min)*T.drv,T.opn?T.opn(o):0);d+=r.km;if(t>T.dl(o))c+=30+t-T.dl(o);t+=T.u*stopUnK(o)+(o.late?20:0);q=n;});return c+(d+routeN(q,T.d0).km)*2;};const sh=L.slice().reverse(),R=realRepair(sh,T);if(cost(R)>cost(sh)+0.6)e.push('realRepair 差咗');if(R.length!==L.length)e.push('realRepair 漏站');});
            const sw=1;if(Math.abs(laneOff(0,sw))>sw*3.01)e.push('線偏離條路太遠 '+laneOff(0,sw));const pt=Object.values(P.parts||{})[0];if(pt&&winTxt(pt,custOf(pt)).indexOf('乾貨')<0)e.push('乾貨部分冇寫 17:00');}
          let n=0;G.autoEv=1;while(!(G.t>=CUTOFF+5&&G.t<CUTOFF+20)&&n++<3000)tick(1);G.autoEv=0;buyVeh('dual');if(!G.log.slice(0,6).some(l=>/重新排過|冇重新排/.test(l.txt||'')))e.push('截單後買車冇重新排');
          ACT.sellVeh(String(G.s.veh.length-1));return e})()""")
        if v141: errs.append('v0.14.1 %s' % v141)
        # ---------- v0.14.0：生意 › 客點解揀我哋、營業做乜、售價水平 ----------
        v140 = pg.evaluate("""(()=>{const e=[],pm0=G.s.pm;openP('biz','why');const h=document.querySelector('#panel').innerHTML;
          ['餐廳揀批發行睇咩','價錢','準時','齊貨','數期','有人跟','營業做乜','跟熟客','處理投訴'].forEach(k=>{if(h.indexOf(k)<0)e.push('冇 '+k);});
          const pb=document.querySelector('#panel .pbody');if(pb&&pb.scrollWidth>pb.clientWidth+2)e.push('超出面板闊度');
          for(let i=0;i<10;i++)ACT.pmSet('1');if(Math.abs(G.s.pm-1.06)>1e-9)e.push('售價上限唔係 106% '+G.s.pm);for(let i=0;i<20;i++)ACT.pmSet('-1');if(Math.abs(G.s.pm-0.94)>1e-9)e.push('售價下限唔係 94% '+G.s.pm);
          const a=JSON.parse(JSON.stringify(G.s)),b=JSON.parse(JSON.stringify(G.s));a.pm=1;b.pm=1.05;shopStep(a,{d:1,r:grng(77)});shopStep(b,{d:1,r:grng(77)});const ha=a.hist[a.hist.length-1],hb=b.hist[b.hist.length-1];if(!(hb.lostC>ha.lostC&&hb.newC<ha.newC))e.push('貴咗客冇走多');
          G.s.pm=pm0;G.panel=null;renderPanel();return e})()""")
        if v140: errs.append('v0.14.0 %s' % v140)
        # ---------- v0.13.3：星期日晚夜更照返工（做星期一嘅貨）；冷車有自己一片區；Or-opt 唔會令路線差過 2-opt ----------
        v133 = pg.evaluate("""(()=>{const e=[],P=G.plan;if(!P)return [];const day=P.day,keepT=JSON.stringify(P.trucks.map(t=>t.stops));
          const sun=day-((day%7)-6);const pk=G.s.staff.filter(p=>p.role==='picker'&&!isRest(p,(sun+1)%7)).length;if(G.s.staff.some(p=>p.role==='picker')&&!pk)e.push('星期日晚冇倉務做星期一嘅貨');
          if(G.s.staff.some(p=>p.role==='picker')&&offNow(G.s.staff.find(p=>p.role==='picker'),1330)==='放假'&&delivDay(G.day+1)&&!isRest(G.s.staff.find(p=>p.role==='picker'),(G.day+1)%7))e.push('聽日要送貨，夜更倉務當咗放假');
          P.trucks.forEach((tk,i)=>{if(tk.dep>600)e.push((i+1)+' 號車 '+hm(tk.dep)+' 先出車');});
          const ch=P.trucks.filter(t=>t.cls==='chl'),nd=new Set(G.orders.filter(o=>o.day===day&&!o.miss&&!o.out).map(o=>custOf(o)&&custOf(o).dist)).size;
          if(ch.length===1&&P.trucks.some(t=>t.cls==='dual')&&nd>=6){const k=new Set(ch[0].stops.map(id=>custOf(oById(id)).dist)).size;if(k>=nd)e.push('冷車要走晒 '+k+' 區');}
          const tk=P.trucks.find(t=>t.stops.length>=8);if(tk){const ti=P.trucks.indexOf(tk),L=tk.stops.map(oById),T=seqTools(ti,tk.dep),A=twoOpt(L.slice(),T),B=orOpt(A,T);if(T.lateCost(B,T.t0,T.s0)>T.lateCost(A,T.t0,T.s0)+0.01)e.push('Or-opt 令遲到多咗');if(T.lateCost(B,T.t0,T.s0)===T.lateCost(A,T.t0,T.s0)&&T.kmOf(B)>T.kmOf(A)+0.01)e.push('Or-opt 令路程長咗');}
          return e})()""")
        if v133: errs.append('v0.13.3 %s' % v133)
        # ---------- v0.13.2：上落貨位空住係因為等執貨，要畫斜紋同講原因 ----------
        v132 = pg.evaluate("""(()=>{const e=[],P=G.plan;if(!P||!P.trucks.length)return [];const tk=P.trucks.find(t=>t.stops.length&&!t.hire);if(!tk)return [];const LT=loadStart(),keep=[];
          tk.stops.forEach(id=>{const o=oById(id),src=o&&o.part?G.orders.find(x=>x.id===o.of):o;if(src){keep.push([src,src.pickAt]);src.pickAt=1440+LT+90;}});loadSched(P);
          if(!(tk.load.t0>=LT+95))e.push('貨未執晒都裝咗車 '+tk.load.t0);if(!P.loads.every(j=>j.ready!==undefined))e.push('loads 冇 ready');
          openP('space','load');const h=document.querySelector('#panel').innerHTML;if(!document.querySelector('#panel .gb.pk'))e.push('冇畫等執貨');if(!/要等啲貨執晒先裝得/.test(h))e.push('冇講等執貨原因');
          keep.forEach(x=>x[0].pickAt=x[1]);loadSched(P);planEta();G.panel=null;renderPanel();return e})()""")
        if v132: errs.append('v0.13.2 %s' % v132)
        # ---------- v0.12.0：生意 › 我哋賣乜 ----------
        pg.evaluate("openP('biz','what')"); pg.wait_for_timeout(250)
        gd = pg.evaluate("(()=>{const t=document.querySelector('#panel .pbody').innerText;return ['凍肉','蔬菜','雞蛋','易碎','調味粉','−18°C','0–4°C'].filter(k=>!t.includes(k))})()")
        if gd: errs.append('v0.12.0 我哋賣乜缺 %s' % gd)
        # ---------- v0.11.0：貨類、重量、箱數、車嘅空間、司機年資、排程顯示 ----------
        v11 = pg.evaluate("""(()=>{const e=[],s=G.s,keep=G.plan; const d=Math.max.apply(null,G.orders.map(o=>o.day)); const os=G.orders.filter(o=>o.day===d&&!o.miss); if(!os.length) return ['冇單試'];
          if(os.some(o=>{const c=ordCargo(o),t=ordTmp(o),cold=c.kg.frz+c.kg.chl,amb=c.kg.dry+c.kg.amb;return c.box.frz+c.box.chl+c.box.dry+c.box.amb<1||(t==='C'&&amb>0)||(t==='D'&&cold>0);})) e.push('單嘅貨類同冷乾分類唔夾');
          const P=buildPlan(d); const over=P.trucks.filter(t=>!loadOK(t,truckLoad(t))); const movable=over.some(t=>t.stops.some(id=>{const o=oById(id);return P.trucks.some(x=>x!==t&&stopFits(o,x)&&capFits(x,o));})); if(movable) e.push('有車超載，但有其他車裝得落 '+over.length);   /* v0.14.1：分溫度格之後，凍格全隊都滿就真係冇位，唔算錯 */
          if(P.trucks.some(t=>!t.hire&&!t.drv)) e.push('有車冇司機名');
          const t0=P.trucks.find(t=>t.cls==='cold'); if(t0){ const big={id:999999,cid:os[0].cid,val:5e6,day:d,lines:30,tmp:'C'}; G.orders.push(big); if(capFits(t0,big)) e.push('超大單都裝得落'); G.orders.pop(); }
          const html=PBODY.sched('send'); if(!/class="tload/.test(html)||!/class="sinfo/.test(html)||!/凍貨/.test(html)) e.push('排程冇空間或者貨類');
          if(!/(現金|月結|週結)/.test(html)) e.push('排程冇付款方式');
          const nw={role:'driver',ramp:4,yrs:0},vt={role:'driver',yrs:8}; const a=JSON.parse(JSON.stringify(s)); a.staff=a.staff.filter(p=>p.role!=='driver').concat([nw,nw,nw]); const b=JSON.parse(JSON.stringify(s)); b.staff=b.staff.filter(p=>p.role!=='driver').concat([vt,vt,vt]); shopStep(a,{d:1,r:RNG(5)}); shopStep(b,{d:1,r:RNG(5)}); if(!(a.hist[a.hist.length-1].need.drv>b.hist[b.hist.length-1].need.drv)) e.push('新人司機冇慢啲');
          G.plan=keep; if(G.plan) buildPlan(G.plan.day); return e})()""")
        if v11: errs.append('v0.11.0 %s' % v11)
        # ---------- v0.10.1：養車成本（牌費、保險、保養、輪胎、凍櫃機、壞車）同保養策略 ----------
        v101 = pg.evaluate("""(()=>{const e=[],s=G.s,keep={pol:s.vPol,age:(s.vAge||[]).slice(),veh:s.veh.slice()};
          if(!s.vAge||s.vAge.length!==s.veh.length) e.push('車齡同車數唔夾');
          const a=vehCostW(s,3000,s.veh.length); s.vAge=s.vAge.map(x=>x+6); const b=vehCostW(s,3000,s.veh.length); s.vAge=keep.age.slice(); if(!(b.svc>a.svc&&b.rep>a.rep)) e.push('車齡大冇貴啲');
          s.vPol='cheap'; const c=vehCostW(s,3000,s.veh.length); s.vPol='plan'; if(!(c.svc<a.svc&&c.rep>a.rep)) e.push('壞先整冇慳保養或者冇多壞車');
          if(!(vehFixY('truck',6)>vehFixY('dry',6))) e.push('凍車固定成本冇凍櫃機');
          const n0=s.veh.length; buyVeh('dry'); if(s.vAge.length!==n0+1||s.vAge[n0]!==VAGE_BUY) e.push('買車冇記車齡'); G.plan=null; ACT.sellVeh(String(n0)); if(s.vAge.length!==n0) e.push('賣車冇減車齡');
          const y=vehYear('truck',Math.max(0,s.veh.indexOf('truck'))); if(s.veh.includes('truck')&&!y.L.some(x=>/凍櫃機/.test(x[0]))) e.push('養車表冇凍櫃機');
          s.vPol=keep.pol; s.vAge=keep.age; s.veh=keep.veh; return e})()""")
        if v101: errs.append('v0.10.1 %s' % v101)
        # ---------- v0.10.0／v0.12.0：車種同裝貨規則（凍、冷、乾每個溫度一格唔混裝；雙溫車兩格；細單上 van） ----------
        v10 = pg.evaluate("""(()=>{const e=[],s=G.s,keep={veh:s.veh.slice(),age:(s.vAge||[]).slice(),plan:G.plan};
          const d=Math.max.apply(null,G.orders.map(o=>o.day)); if(!G.orders.some(o=>o.day===d&&!o.miss)) return ['冇單試'];
          const tempOK=P=>P.trucks.every(t=>{const z=truckLoad(t),a=ALLOW[t.cls];return (z.frz===0||a.includes('frz'))&&(z.chl===0||a.includes('chl'))&&(z.amb===0||a.includes('dry'))||t.stops.some(id=>{const o=oById(id);return o&&o.viol;});});
          s.veh=['dual','truck','chill','dry','van']; s.vAge=[5,5,5,5,5]; let P=buildPlan(d);
          if(P.trucks.some(t=>t.stops.some(id=>!stopFits(oById(id),t)))) e.push('有站唔啱車種');
          if(!tempOK(P)) e.push('有車載咗唔啱溫度嘅貨（凍冷混埋或者乾貨入凍車）');
          const ps=Object.values(P.parts||{}); if(!ps.length) e.push('冇分單');
          if(ps.some(o=>o.id>=0)) e.push('分單 id 唔係負數');
          if(P.trucks.filter(t=>t.cls==='van').some(t=>!loadOK(t,truckLoad(t)))) e.push('van 超載');
          s.veh=['truck','chill']; s.vAge=[5,5]; P=buildPlan(d); if(!G.orders.some(o=>o.day===d&&o.viol)&&!Object.values(P.parts||{}).some(o=>o.viol)) e.push('冇常溫車冇記低違規');
          s.veh=['dual','dual','dry','van']; s.vAge=[5,5,5,5]; P=buildPlan(d); const dp=Object.values(P.parts).find(o=>o.part==='dry'); if(dp){ const dual=P.trucks.findIndex(t=>t.cls==='dual'); if(moveStopTo(dp.id,dual)!==false) e.push('乾貨可以拖上雙溫車'); }
          const w=JSON.parse(JSON.stringify(s)); w.splitF=0.6; shopStep(w,{d:1,r:RNG(4)}); const w2=JSON.parse(JSON.stringify(s)); w2.splitF=0; shopStep(w2,{d:1,r:RNG(4)}); if(!(w.hist[w.hist.length-1].need.drv>w2.hist[w2.hist.length-1].need.drv)) e.push('分兩程冇多咗送貨工時');
          s.veh=keep.veh; s.vAge=keep.age; G.plan=keep.plan; if(G.plan) buildPlan(G.plan.day); return e})()""")
        if v10: errs.append('v0.10.0 %s' % v10)
        # ---------- v0.9.1：顧問部署後自動重計同推下一步；保費跟規模；AI 崗位行唔超出框 ----------
        v91 = pg.evaluate("""(()=>{const e=[],s=G.s,keep=JSON.stringify(s.ai),c0=s.cash; G.advAuto=0; G.adv=null; ACT.advGo(); if(!G.adv) e.push('顧問冇結果');
          const nx=G.adv.res.slice().sort((a,b)=>b.d52-a.d52).find(x=>x.d52>0);
          if(nx){ ACT.aiDo(String(nx.l),{dataset:{k:nx.id}}); if(!G.adv||G.adv.w!==s.week) e.push('部署後顧問冇自動重計'); if(G.adv&&G.adv.res.some(x=>x.id===nx.id&&x.l<=nx.l)) e.push('重計冇計埋啱啱部署'); if(!G.advLast||G.advLast.id!==nx.id) e.push('冇記低啱啱部署'); }
          s.ai=JSON.parse(keep); s.cash=c0; G.adv=null; G.advAuto=0; G.evQ=[]; G.mq=[]; closeModal();
          const b0=insBase(s).tot; s.staff.push(P('測試','driver',22000)); const b1=insBase(s).tot; s.staff.pop(); if(!(b1>b0)) e.push('多個司機僱員補償冇升');
          const p0=insOf('pl').m; s.veh.push('truck'); const p1=insOf('pl').m; s.veh.pop(); if(!(p1>p0)) e.push('多架車公眾責任冇升');
          const i0=s.inv; s.inv=i0*2+100000; const q1=insOf('stock').m; s.inv=i0; if(!(q1>insOf('stock').m)) e.push('存貨多咗保費冇升');
          return e})()""")
        if v91: errs.append('v0.9.1 %s' % v91)
        pg.set_viewport_size({'width': 1100, 'height': 680})
        for sb in ['time', 'earn', 'cut', 'adv']:
            pg.evaluate("openP('ai','%s')" % sb); pg.wait_for_timeout(250)
            if pg.evaluate("(()=>{const b=document.querySelector('#panel .pbody');return !b||b.scrollWidth>b.clientWidth+2})()"): errs.append('v0.9.1 AI %s 喺 1100 闊超出面板' % sb)
        pg.set_viewport_size({'width': 1440, 'height': 900})
        pg.evaluate("G.cFilt='all';G.cSort=null;openP('cust','list')"); pg.wait_for_timeout(300)
        ct = pg.evaluate("(()=>{const n=document.querySelectorAll('#panel .xls tbody tr').length;ACT.cSort('ar');PFORCE=1;renderPanel();const v=[...document.querySelectorAll('#panel .xls tbody tr')].slice(0,5).map(r=>custAR(G.custs.find(c=>c.id===+r.dataset.v)));return [n,liveCusts().length,v.every((x,i)=>!i||v[i-1]<=x+1e-6)]})()")
        if ct[0] != ct[1] or not ct[2]: errs.append('v0.9.1 客戶列表行數或者排序唔啱 %s' % ct)
        # ---------- v0.9.0：上落貨位限制裝車、外判送貨、日租車、出車上限、賣車、估算車數、空間頁 ----------
        v90 = pg.evaluate("""(()=>{const e=[],s=G.s,keep={outD:s.outD,outKeep:s.outKeep,hireV:s.hireV,useV:s.useV,veh:s.veh.slice(),cash:s.cash,plan:G.plan,n9:G.n9};
          const d=Math.max.apply(null,G.orders.map(o=>o.day)); if(!G.orders.some(o=>o.day===d&&!o.miss)) return ['冇單試'];
          let P=buildPlan(d); const B=bayN(s); if(!P.loads||P.loads.length!==P.trucks.filter(t=>t.stops.length).length) e.push('裝車數同車數唔一致');
          P.loads.forEach(j=>{const k=P.loads.filter(x=>x.t0<=j.t0&&x.t1>j.t0).length; if(k>B) e.push('同時裝車多過上落貨位');});
          if(P.trucks.some(t=>t.stops.length&&t.load&&t.dep!==t.load.t1)) e.push('出車時間唔係裝完嗰陣');
          const ds=DIST[G.sc]; s.outD=[ds[ds.length-1]]; s.outKeep=1; P=buildPlan(d); const ids=P.outIds||[];
          if(!ids.length) e.push('外判冇單'); if(P.trucks.some(t=>t.stops.some(id=>ids.includes(id)))) e.push('外判單仲喺自己車');
          if(ids.some(id=>{const o=oById(id),c=custOf(o);return !o.out||!o.eta||!o.outPick||keepCust(c)||c.dist!==s.outD[0];})) e.push('外判單資料唔啱');
          if(!P.loads.some(j=>j.out!==undefined)) e.push('外判收貨冇佔上落貨位');
          s.hireV=1; P=buildPlan(d); if(P.trucks.filter(t=>t.hire).length!==1) e.push('日租車數唔啱');
          s.hireV=0; s.useV=2; P=buildPlan(d); if(P.trucks.filter(t=>!t.hire).length>2) e.push('出車上限冇用');
          s.useV=0; s.outD=[]; P=buildPlan(d); const eta=G.orders.filter(o=>o.day===d).map(o=>o.eta).join(), pl=G.plan;
          const r=fleetEval(d,3); if(!r||typeof r.late!=='number') e.push('估算冇結果'); if(G.plan!==pl||G.orders.filter(o=>o.day===d).map(o=>o.eta).join()!==eta) e.push('估算改咗排程');
          const n0=s.veh.length,c0=s.cash,k=s.veh[n0-1]; G.plan=null; ACT.sellVeh(String(n0-1)); if(s.veh.length!==n0-1) e.push('賣車冇減車');
          const w=JSON.parse(JSON.stringify(s)); w.outF=0.3; w.outLate=0.05; shopStep(w,{d:1,r:RNG(3)}); const h=w.hist[w.hist.length-1]; if(!(h.cost.out>0)) e.push('外判冇計錢');
          const w2=JSON.parse(JSON.stringify(s)); w2.outF=0; shopStep(w2,{d:1,r:RNG(3)}); if(w2.hist[w2.hist.length-1].cost.out!==0) e.push('冇外判都計錢');
          Object.assign(s,{outD:keep.outD,outKeep:keep.outKeep,hireV:keep.hireV,useV:keep.useV,veh:keep.veh}); G.plan=keep.plan; G.n9=keep.n9; if(G.plan) buildPlan(G.plan.day);
          return e})()""")
        if v90: errs.append('v0.9.0 %s' % v90)
        for sb in ['ov', 'load', 'fleet', 'out']:
            pg.evaluate("openP('space','%s')" % sb); pg.wait_for_timeout(250)
            if pg.evaluate("(()=>{const b=document.querySelector('#panel .pbody');return !b||b.scrollWidth>b.clientWidth+2||!b.innerText.trim()})()"): errs.append('v0.9.0 空間 %s 闊過面板或者空' % sb)
        # ---------- v0.8.12：休息日：六日工作周星期日全部放；五日工作周先輪休；7 日送要輪休 ----------
        v812 = pg.evaluate("""(()=>{const e=[],s=G.s,k5=s.week5,k7=s.days7,p=s.staff[0];if(!p)return [];
          s.week5=0;s.days7=0;for(let d=0;d<6;d++)if(s.staff.some(q=>isRest(q,d)))e.push('六日工作周平日都有人放假');if(!s.staff.every(q=>isRest(q,6)))e.push('星期日唔係全部人放');
          s.week5=1;if(!s.staff.every(q=>[0,1,2,3,4,5].filter(d=>isRest(q,d)).length===1))e.push('五日工作周唔係多一日輪休');
          s.week5=0;s.days7=1;if(!s.staff.every(q=>[0,1,2,3,4,5,6].filter(d=>isRest(q,d)).length===1))e.push('7 日送唔係每人 1 日休息');
          s.week5=k5;s.days7=k7;return e})()""")
        if v812: errs.append('v0.8.12 休息日 %s' % v812)
        # ---------- v0.8：客戶信用風險、平價凍肉事件、讀單樣本 ----------
        v8 = pg.evaluate("""(()=>{const e=[];const c=liveCusts()[0];if(!c)return ['冇客'];
          c.dis={w:G.s.week-6,close:G.s.week+1,ok:false};c.sig=[];for(let i=6;i>=0;i--)c.sig.push({w:G.s.week-i,late:10+(6-i)*8,vol:0.05*(6-i),ask:i<2?1:0});
          const r0=credRisk(c);G.s.ai.ar.lvl=3;G.s.ai.ar.prev=3;const r3=credRisk(c);G.s.ai.ar.lvl=0;G.s.ai.ar.prev=0;
          if(!(r3>r0)) e.push('收數 AI 冇令訊號早啲見到 '+r0+' '+r3);
          const ar0=custAR(c);credDo(c,'tight');c.cred.w=G.s.week-5;credTick();const ar1=custAR(c);if(!c.closed&&!(ar1<ar0)) e.push('收緊數期冇減欠款');
          if(!c.closed&&c.term>7) e.push('數期冇縮');
          c.dis.close=G.s.week; const s0=G.credSaved||0; syncCusts(G.wk); if(!c.closed) e.push('出事到期冇執笠'); if(!((G.credSaved||0)>s0)) e.push('早察覺冇少咗壞帳');
          const red=[0,40,80].map(x=>credLight(x)[0]).join(''); if(red!=='綠黃紅') e.push('燈號唔對 '+red);
          return e})()""")
        if v8: errs.append('v0.8 信用 %s' % v8)
        pg.evaluate("openP('cust','cred')")
        if not pg.query_selector('#panel .crrow'): errs.append('冇信用風險列表')
        b = pg.query_selector('#panel .crrow [data-act="credDo"][data-k="limit"]')
        if b:
            x0 = b.bounding_box()['x']; b.click(); b2 = pg.query_selector('#panel .crrow [data-act="credDo"][data-k="limit"]')
            if b2 and abs(b2.bounding_box()['x'] - x0) > 0.5: errs.append('信用掣撳完郁位')
        shot(pg, 'cred')
        # ---------- v0.7：存貨、員工特質士氣、限期任務、對手、商業模式、工時拆解、收入線、假期跟年份 ----------
        v7 = pg.evaluate("""(()=>{const e=[];invInit();
          const r0=invCalc(G.s,G.inv,G.s.week+1); if(Math.abs(r0.fillK-1)>0.03) e.push('預設存貨會缺貨 '+r0.fillK);
          const sv=JSON.parse(JSON.stringify(G.inv)); CAT.forEach(c=>G.inv.days[c.id]=1); G.inv.sup.frozen='import'; const r1=invCalc(G.s,G.inv,G.s.week+1); if(r1.fillK>=r0.fillK) e.push('存貨唔夠冇影響齊貨');
          CAT.forEach(c=>G.inv.days[c.id]=40); const r2=invCalc(G.s,G.inv,G.s.week+1); if(!(r2.over>0&&r2.extCold>0)) e.push('爆倉冇外判費'); if(!(r2.invSpK>r0.invSpK)) e.push('存多咗冇多損耗'); G.inv=sv;
          if(!holOf(387)||holOf(387).n!=='農曆年初一') e.push('2028 農曆新年唔對');
          if(cnyDayOf(400)!==387) e.push('cnyDayOf 唔對');
          if(Math.abs(seasonOf(55,'cha')-seasonOf(4,'cha'))>1e-9||Math.abs(seasonOf(56,'cha')-seasonOf(5,'cha'))>1e-9) e.push('第二年新年旺季冇移');
          staffInit(); if(!G.s.staff.every(p=>p.tr&&p.tr.length===2&&p.mo>0)) e.push('員工冇兩個特質或者士氣');
          const p=G.s.staff[0], m0=moTarget(p); if(typeof m0!=='number') e.push('士氣目標唔係數');
          const before=G.s.staff.map(p=>p.absAcc); const d0=G.day, rt=G.restToday; G.restToday={}; for(let i=0;i<40;i++){G.day++;staffDay();} G.day=d0; G.restToday=rt; staffDay(); if(!G.s.staff.some(p=>p.absAcc>0)) e.push('四十日冇人病或者遲');
          if(MEAL.clerk&&offNow({name:'x',role:'clerk'},1120)!=='食飯') e.push('文員冇食飯');
          return e})()""")
        if v7: errs.append('v0.7 邏輯 %s' % v7)
        pg.evaluate("closeModal(); openP('stock','plan')")
        if not pg.query_selector('#panel .invr'): errs.append('存貨面板冇每類貨')
        d0 = pg.evaluate("G.inv.days.frozen"); pg.click('#panel [data-act="invD"][data-k="frozen"][data-v="1"]')
        if pg.evaluate("G.inv.days.frozen") != d0 + 1: errs.append('存貨＋掣冇用')
        pos = pg.eval_on_selector('#panel [data-act="invD"][data-k="frozen"][data-v="1"]', 'e=>e.getBoundingClientRect().x'); pg.click('#panel [data-act="invD"][data-k="frozen"][data-v="1"]')
        if abs(pg.eval_on_selector('#panel [data-act="invD"][data-k="frozen"][data-v="1"]', 'e=>e.getBoundingClientRect().x') - pos) > 0.5: errs.append('存貨＋掣連撳會郁位')
        shot(pg, 'stock')
        pg.evaluate("openP('staff','people')")
        if not pg.query_selector('#panel .pcard'): errs.append('冇人際同士氣卡')
        pg.evaluate("G.autoEv=1; G.evQ=[]; closeModal(); evFire('tenderInv'); G.autoEv=0; closeModal(); renderGameUI()")
        tk = pg.evaluate("[(G.tasks||[]).some(t=>t.type==='tender'), !!document.querySelector('#hud-tl .tasks')]")
        if not all(tk): errs.append('標書限期任務冇出 %s' % tk)
        if pg.query_selector('#hud-tl [data-act="tPrep"]'):
            h0 = pg.evaluate("(G.tasks.find(t=>t.type==='tender')||{}).done"); pg.click('#hud-tl [data-act="tPrep"] >> nth=0')
            if pg.evaluate("(G.tasks.find(t=>t.type==='tender')||{}).done") <= h0: errs.append('準備標書冇進度')
        pg.evaluate("openP('biz','model')")
        if not pg.query_selector('#panel [data-act="set"][data-k="modelQ"][data-v="cashcarry"][disabled]'): errs.append('自取模式冇灰咗寫原因')
        pg.evaluate("openP('biz','flow')")
        if pg.eval_on_selector_all('#panel .lflow', 'e=>e.length') < 2: errs.append('收入線流程少過兩條')
        pg.evaluate("openP('biz','rival')"); shot(pg, 'rival')
        rv = pg.evaluate("(()=>{G.rv=null;rivalInit();const b=G.rv.br;for(let i=0;i<80;i++){G.s.week++;rivalWeek();}G.s.week-=80;return [G.rv.br>=b, G.rv.news.length>1]})()")
        if not all(rv): errs.append('對手冇變化 %s' % rv)
        pg.evaluate("G.autoEv=1; ffTo(1230); if(!G.orders.some(o=>o.day===G.day&&!o.miss)){G.paused=false;advance(1);G.paused=true;ffTo(1230);} G.paused=true; openP('orders','tonight')")   # v0.19.0：之前推咗日數，可能啱啱係星期六冇單
        if pg.query_selector('#panel [data-act="ordSel"]'):
            pg.click('#panel [data-act="ordSel"] >> nth=0')
            if pg.eval_on_selector_all('#panel .ostep', 'e=>e.length') < 5: errs.append('一張單工時拆解唔夠段')
            shot(pg, 'order_one')
        else: errs.append('訂單冇拆解掣')
        pg.evaluate("G.autoEv=0")
        # ---------- v0.6.2：AI 顧問用卡片，panel 入面冇細捲動區 ----------
        pg.click('#dock [data-act="openP"][data-v="ai"]'); pg.click('#panel .psubs [data-act="sub"][data-v="adv"]')
        if pg.query_selector('#panel [data-act="advGo"]'): pg.click('#panel [data-act="advGo"] >> nth=0')
        ad = pg.evaluate("[document.querySelectorAll('#panel .advc').length, [...document.querySelectorAll('#panel .pbody *')].filter(e=>{const s=getComputedStyle(e);return (s.overflowY=='auto'||s.overflowY=='scroll')&&e.scrollHeight>e.clientHeight+2}).length, Math.min(...[...document.querySelectorAll('#panel .advc')].map(e=>e.getBoundingClientRect().height))]")
        if ad[0] < 3 or ad[1] or ad[2] < 60: errs.append('AI 顧問版面唔對 %s' % ad)
        shot(pg, 'ai_adv')
        # ---------- v0.6.1：環境聲同貨車聲 ----------
        import os
        miss = [n for n in pg.evaluate("Object.values(SFILE).concat(Object.values(AMBF), Object.values(VSFX), BGMF)") if not os.path.exists(ROOT / 'dist' / 'sound' / (n + '.mp3'))]
        if miss: errs.append('音檔唔齊 %s' % miss)
        am = pg.evaluate("(()=>{const T=ambTarget();return Object.values(T).every(x=>typeof x==='number'&&x>=0&&x<=1)})()")
        if not am: errs.append('環境聲音量唔喺 0–1')
        pg.evaluate("G.evQ=[]; G.mq=[]; closeModal(); G.autoEv=1; evFire('typhoon'); G.autoEv=0; closeModal()")
        if not pg.evaluate("G.stormDay===G.day+1"): errs.append('颱風冇雨聲')
        # 追數
        pg.click('#dock [data-act="openP"][data-v="money"]'); pg.click('#panel .psubs [data-act="sub"][data-v="ar"]'); shot(pg, 'money_ar_dun')
        pg.click('#panel [data-act="dun"][data-k="call"] >> nth=0'); pg.click('#panel [data-act="dun"][data-k="stop"] >> nth=0')
        pg.evaluate('G.autoEv=1; advance(7); G.autoEv=0; G.paused=true; G.evQ=[]; G.mq=[]; closeModal()'); bad(pg, 'dun')
        if not pg.query_selector('#panel .psubs [data-act="sub"][data-v="year"]'): pg.evaluate("openP('money')")  # 推一週可能有事件或者升級彈窗轉咗面板（v0.17.1 改穩）
        pg.click('#panel .psubs [data-act="sub"][data-v="year"]'); shot(pg, 'money_year')
        pg.click('#dock [data-act="openP"][data-v="grow"]'); pg.click('#panel .psubs [data-act="sub"][data-v="unl"]'); shot(pg, 'grow_unl')
        pg.click('#dock [data-act="openP"][data-v="law"]'); pg.click('#panel [data-act="ins"][data-v="stock"]'); shot(pg, 'law_ins')
        pg.click('#panel .psubs [data-act="sub"][data-v="law"]'); shot(pg, 'law_rules')
        pg.click('#dock [data-act="openP"][data-v="ai"]'); pg.click('#panel .psubs [data-act="sub"][data-v="rep"]'); bad(pg, 'ai rep')
        # 參觀隔籬
        mo = pg.evaluate("(()=>{const m=document.getElementById('modal');return m.className.includes('show')?m.innerText.slice(0,80):''})()")
        if mo: print(' 參觀隔籬前有彈窗：', mo.replace('\n', ' '))
        pg.evaluate("G.evQ=[]; G.mq=[]; G.evCur=null; closeModal()")   # 事件視窗未揀就清走，要連 G.evCur 一齊清，否則 Esc 唔開設定
        pg.keyboard.press('Escape'); pg.click('#modal [data-act="visit"]'); pg.wait_for_timeout(200)
        if '你 vs 隔籬' not in pg.inner_text('#hud-bl'): errs.append('參觀隔籬冇比較表')
        shot(pg, 'visit'); bad(pg, 'visit')
        wk = pg.evaluate('G.s===G.sh'); pg.click('[data-act="visitEnd"]')
        if not wk or pg.evaluate('G.s===G.sh'): errs.append('參觀隔籬切換有問題')
        # 存檔讀返（有 tmp／fx／ins）
        pg.evaluate('save()'); ok = pg.evaluate('!!loadGame() && loadGame().s.week===G.s.week')
        if not ok: errs.append('存檔讀返唔對')
        pg.keyboard.press('Escape'); pg.click('#modal [data-act="toTitle"]'); pg.wait_for_selector('.trow')
        # 示範模式
        if not pg.query_selector('#title .tset'): errs.append('主選單冇設定掣')
        pg.click('#title .tset')
        if not pg.query_selector('#modal input[type=range]'): errs.append('主選單設定冇音量')
        shot(pg, 'title_settings'); pg.click('#modal [data-act="closeM"]')
        pg.click('[data-act="demo"]'); pg.wait_for_selector('#demo .dcard')
        for i in range(pg.evaluate('DEMO.length')):
            if i in (1, 4, 6, 7, 10, 11, 13): shot(pg, 'demo_%02d' % (i + 1))
            bad(pg, 'demo %d' % i); pg.click('#demo [data-act="demoGo"][data-v="1"]', timeout=90000)   # 快進五週嗰步要十幾秒（realRepair 每晚有時間上限）
        if pg.query_selector('#demo .dcard'): errs.append('示範冇完')
        print('demo week', pg.evaluate('G.s.week'), 'ai', pg.evaluate("DEPTS.map(d=>G.s.ai[d.id].lvl).join('')"), flush=True)
        pg.close()
        for w, h in [(1100, 680), (820, 700), (420, 800)]:
            pg = page(br, w, h); shot(pg, 'title_w%d' % w)
            pg.click('[data-act="tsel"][data-v="mid"]'); pg.click('[data-act="start"]'); pg.click('#modal [data-act="closeM"]')
            pg.evaluate('G.paused=false; advance(2); G.paused=true'); pg.wait_for_timeout(300); shot(pg, 'game_w%d' % w)
            for d in ['ai', 'orders', 'staff', 'money', 'grow', 'law', 'hands']:
                pg.click('#dock [data-act="openP"][data-v="%s"]' % d); pg.wait_for_timeout(60); shot(pg, 'p_%s_w%d' % (d, w))
            over = pg.evaluate('document.documentElement.scrollWidth - window.innerWidth')
            if over > 2: errs.append('橫向溢出 %d px %d' % (over, w))
            pg.close()
    br.close()
print('errs', errs)
sys.exit(1 if errs else 0)

import pathlib, json, sys
from playwright.sync_api import sync_playwright
URL=pathlib.Path('/home/claude/aiws/wholesale/dist/standalone.html').as_uri()
JS="""(()=>{const out=[];const pb=document.querySelector('#panel .pbody');if(!pb)return['nobody'];const R=pb.getBoundingClientRect();
 if(pb.scrollWidth>pb.clientWidth+2) out.push('SCROLLX '+pb.scrollWidth+'>'+pb.clientWidth);
 const all=[...pb.querySelectorAll('*')];
 for(const e of all){const r=e.getBoundingClientRect(); if(!r.width||!r.height) continue; const cs=getComputedStyle(e); if(cs.position==='absolute'||cs.position==='fixed') continue; if(e.closest('svg')&&e.tagName.toLowerCase()!=='svg') continue;
   let p=e.parentElement; while(p&&p!==pb){const ps=getComputedStyle(p); if((parseFloat(ps.borderRightWidth)>0||parseFloat(ps.borderLeftWidth)>0)&&ps.overflowX==='visible'&&ps.display!=='inline') break; p=p.parentElement;}
   const box=p&&p!==pb?p.getBoundingClientRect():R;
   if(r.right>box.right+2||r.left<box.left-2){ if(p && p.closest && e.closest('.tw')) continue; out.push((e.className||e.tagName)+' in '+((p&&p!==pb)?(p.className||p.tagName):'pbody')+' '+Math.round(r.right-box.right)+' :'+(e.innerText||'').slice(0,24).replace(/\\n/g,' '));}}
 return out.slice(0,6).concat(out.length>6?['…'+out.length]:[])})()"""
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for sc in sys.argv[1:] or ['mid']:
     for W,H in [(1440,900),(1100,680),(820,700)]:
        pg=br.new_page(viewport={'width':W,'height':H},color_scheme='dark')
        pg.route('https://cdnjs.cloudflare.com/**',lambda r:r.abort())
        pg.goto(URL); pg.wait_for_timeout(1200)
        pg.evaluate("window.NOPOP=true;startGame('%s')"%sc); pg.wait_for_timeout(300)
        pg.evaluate("const m=document.getElementById('modal');m.innerHTML='';m.className='';G.paused=true;G.autoEv=1;let n=0;while(!(G.day===8&&G.t>=1385)&&n++<30000)tick(1);G.autoEv=0;m.className='';m.innerHTML='';advRun()")
        ids=pg.evaluate("Object.keys(PDEF)")
        for pid in ids:
            try: subs=pg.evaluate("(PDEF['%s'].subs?PDEF['%s'].subs():[]).map(x=>x[0])"%(pid,pid))
            except Exception as ex: subs=[]
            for sb in (subs or [None]):
                try:
                    pg.evaluate("openP('%s',%s)"%(pid, json.dumps(sb)))
                    pg.wait_for_timeout(120)
                    r=pg.evaluate(JS)
                    if r: print(sc,W,pid,sb,r)
                except Exception as ex: print(sc,W,pid,sb,'ERR',str(ex)[:80])
        pg.close()
    br.close()
print("audit done")

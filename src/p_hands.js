/* p_hands (v0.4)：落手做。四個場景（讀單、夜更執貨、收貨驗溫、送貨落貨），老闆親身做一次。
   規則：時間鎖死（G.lock，唔准快進）；其他介面收埋；鏡頭近鏡望住工作位；每步三揀一，揀完講點解；
   選項字數相近、正確答案唔可以係最長（tests 有檢查）；題目按客、渠道、溫度、AI 等級變。 */
const HSC = {
  read: { n: '收單：讀手寫單同語音', who: '文員', win: [840, 1380], wtxt: '14:00–23:00', spot: 'desk' },
  pick: { n: '夜更執貨', who: '倉務', win: [1380, 300], wtxt: '23:00–05:00', spot: 'pick' },
  recv: { n: '收貨驗溫', who: '倉務', win: [540, 840], wtxt: '09:00–14:00（供應商送貨）', spot: 'recv' },
  drop: { n: '送貨落貨', who: '司機同跟車', win: [300, 690], wtxt: '05:00–11:30', spot: 'drop' }
};
function hWinOK(k) { const w = HSC[k].win, t = G.t; return w[0] < w[1] ? t >= w[0] && t < w[1] : t >= w[0] || t < w[1]; }
function hWhy(k) { if (G.modal) return '有視窗未關'; if (k !== 'read' && !delivDay(G.day) && !delivDay(G.day + 1)) return '今日唔送貨'; if (!hWinOK(k)) return '只可以喺 ' + HSC[k].wtxt + ' 做'; if (k === 'drop' && G.sc === 'mid') return ''; return ''; }

/* 每步：{q, card, o:[[文字, 啱唔啱, 點解]], anim, tm:{w, s}} */
function hBuild(k) {
  const r = grng(G.day * 313 + (G.hN = (G.hN || 0) + 1) * 7 + k.length), A = () => r() < 0.5;
  const c = pickCust(c => k !== 'drop' || c.t !== 'canteen', G.hN * 3 + 1) || liveCusts()[0], ct = CT[c.t], st = [];
  const ai = id => lvlOf(G.s, id);
  if (k === 'read') {
    const ch = pick2(r, ['photo', 'voice', 'text']), chN = { photo: '手寫單相', voice: 'WhatsApp 語音', text: 'WhatsApp 文字' }[ch];
    const v1 = A();
    st.push({ q: '張單寫「雞中翼 10」，冇寫單位。點入單？', card: c.name + '（' + ct.name + '）· ' + chN + (v1 ? '\n客戶檔案：上次落「雞中翼 10」係 10 公斤' : '\n客戶檔案：第一次落雞中翼'), anim: 'paper',
      o: [['跟上次當十公斤', v1, v1 ? '檔案有紀錄，同一個寫法上次係公斤，可以照跟，再喺送貨單寫清楚。' : '冇紀錄就唔好估，十包同十公斤差好遠。'],
          ['當十包入單算數', false, '包裝大細唔同，估錯就成單錯，第二朝要補送。'],
          ['打去問返主廚先', !v1, v1 ? '有紀錄可以照跟，問多一次主廚會嫌煩，但唔算錯。' : '冇紀錄一定要問清楚。收單 L3 嘅 AI 會自動 WhatsApp 問主廚，等佢覆。']] });
    const v2 = A();
    st.push({ q: '張相入面「牛𦟌」嗰行數字化咗，好似 6 又好似 8。', card: '手寫：牛𦟌 ？箱\n' + (v2 ? '過去八週：每週都係 8 箱' : '過去八週：4 至 9 箱唔定'), anim: 'paper',
      o: [['照估六箱先送', false, '估細咗廚房唔夠用，估大咗佢會退貨。'], ['跟返每週八箱', v2, v2 ? '八週都一樣，跟返規律合理，送貨單標明「按慣常數量」。' : '佢每週唔同，跟規律都係估。'], ['影相問返主廚', !v2, v2 ? '問都得，但佢每週都係八箱，可以照跟。' : '數量唔定一定要問。收單 L2 嘅 AI 會將讀唔清嘅字標低信心分交你睇。']] });
    if (ch === 'voice') { const v3 = A();
      st.push({ q: '語音講：「聽日要多支糖水，凍檸茶用嘅」。', card: '語音轉文字：「多支糖水」\n' + (v3 ? '客戶檔案：佢講「糖水」一向係指 1 公升糖漿' : '客戶檔案：冇相關紀錄'), anim: 'paper',
        o: [['入一樽糖漿先', v3, v3 ? '檔案有記低佢嘅講法，照入。' : '冇紀錄，估錯就送錯。'], ['入一箱糖水去', false, '凍檸茶用嘅「糖水」通常係糖漿，唔係甜品糖水。'], ['問清楚要咩先', !v3, v3 ? '有紀錄可以唔使問。' : '廣東話口語 AI 都會聽錯，冇紀錄就問。']] }); }
    const v4 = A();
    st.push({ q: '「加拿大豬扒 2 箱」，但倉存只得 1 箱。', card: '倉存：加拿大豬扒 1 箱\n同價位：巴西豬扒 6 箱', anim: 'paper',
      o: [['問主廚用巴西貨', true, '缺貨要即刻講，畀主廚揀代替品，佢可以早啲改餐牌。'], ['照入兩箱聽朝算', false, '聽朝先發現少一箱，主廚冇時間應變。'], ['淨係送一箱算數', false, '唔出聲少送，主廚會覺得你唔老實。']] });
    const v5 = A(), busy = G.orders.filter(o => o.day === G.day).length > (G.sc === 'mid' ? 260 : G.sc === 'family' ? 80 : 18);
    st.push({ q: '23:20 先收到一張單，已經過咗截單。', card: c.name + '：「唔好意思，啱啱收舖先記得落單」\n夜更執貨量：' + (busy ? '已經好滿' : '仲有位'), anim: 'paper',
      o: [['收落再講可能遲', !busy, !busy ? '仲有位就收，講清楚可能遲，客會記得你幫過佢。' : '夜更已經好滿，硬收會拖遲其他客。'], ['照收當冇事發生', false, '唔講清楚，遲咗到客會怪你。'], ['叫佢聽日先再落', busy, busy ? '執貨已經滿，禮貌咁推，避免其他客遲到。' : '仲有位都推走，客會覺得你死板。']] });
  }
  if (k === 'pick') {
    const ho = liveCusts().some(x => x.t === 'hotel');
    st.push({ q: '兩張單：' + (ho ? '酒店要 06:30 前到' : '酒樓要 07:00 前到') + '，茶餐廳要 10:00 前到。先執邊張？', card: '1 號車 05:00 出，先送早嗰個', anim: 'box',
      o: [['先執早送嗰張', true, '時間窗早嘅先執好，出車先唔會等。'], ['先執大張單先', false, '大單唔一定早送，執完都要等。'], ['跟收單次序執', false, '收單次序同送貨次序無關。']] });
    st.push({ q: '張單有凍肉、冰鮮雞同乾貨。點執？', card: '凍房 −18°C · 冷房 0–4°C · 乾貨區常溫', anim: 'box',
      o: [['乾貨先凍貨尾', true, '凍貨最後先拎，喺室溫嘅時間最短，冷鏈唔斷。'], ['凍貨先拎出嚟', false, '凍貨放喺外面等你執乾貨，會回溫。'], ['邊樣近先拎邊', false, '慳腳步但冷鏈斷，食物安全要緊過快。']] });
    const v3 = A();
    st.push({ q: '貨架有兩批冰鮮雞翼，' + (v3 ? '前面嗰批後日到期' : '兩批到期日一樣，後面嗰批包裝爛咗') + '。', card: v3 ? '前排：後日到期 · 後排：下星期到期' : '前排：包裝完好 · 後排：真空袋漏氣', anim: 'box',
      o: [['拎到期早嗰批', v3, v3 ? '先入先出，舊貨唔會過期報廢。' : '兩批到期日一樣，要睇包裝。'], ['拎啱啱到嗰批', false, '新貨先出，舊貨會積到過期。'], ['拎包裝好嗰批', !v3, !v3 ? '漏氣嗰袋要抽出嚟報損，唔可以送畀客。' : '包裝都好，應該先入先出。']] });
    if (ai('wh') >= 2) st.push({ q: '掃碼槍響：「貨號唔對」。你拎咗粗腸，張單係幼腸。', card: '倉務 L2：掃碼 + 電子磅', anim: 'box',
      o: [['放返去拎啱款', true, '掃碼就係用嚟捉呢啲錯，跟住改返。'], ['照放手動過咗', false, '手動跳過，掃碼就冇用，第二朝錯單。'], ['問主管點算好', false, '答案好清楚，唔使等主管。']] });
    st.push({ q: '磅重：等個數穩定先撳記錄。', card: '要 5.00 公斤 ± 0.1', anim: 'scale', tm: { w: c.t === 'hotel' ? 0.14 : c.t === 'jau' ? 0.18 : 0.24, s: c.t === 'hotel' ? 1.1 : 1.5 } });
    st.push({ q: '上手推車。點擺？', card: '三箱凍肉（重）· 兩箱菜（輕）· 一箱蛋', anim: 'box',
      o: [['重嘢放最底層', true, '重嘢喺底，蛋同菜喺面，唔會壓爛。'], ['凍貨放最頂層', false, '凍肉最重，放頂會壓爛下面。'], ['隨手放落車度', false, '跌爛或者壓爛要賠。']] });
  }
  if (k === 'recv') {
    st.push({ q: '探針插入箱中間，等讀數穩定先記錄。', card: '供應商貨車：巴西凍雞翼 40 箱', anim: 'probe', tm: { w: 0.2, s: 1.3 } });
    const cold = A() ? -19 - Math.floor(r() * 3) : -10 - Math.floor(r() * 3);
    st.push({ q: '凍雞翼中心溫度 ' + cold + '°C。', card: '凍肉收貨標準：−18°C 或以下', anim: 'probe', read: cold,
      o: [['收貨即刻入凍房', cold <= -18, cold <= -18 ? '達標，即刻入凍房，記低溫度。' : cold + '°C 已經回溫，收咗出事要你負責。'], ['拒收叫佢換過貨', cold > -18, cold > -18 ? '回溫嘅凍肉唔收，影相記錄，叫供應商換。' : '溫度達標，冇理由拒收。'], ['收咗先再同佢傾', false, '收咗就係你嘅責任，傾都冇用。']] });
    const chill = A() ? 2 + Math.floor(r() * 2) : 7 + Math.floor(r() * 3);
    st.push({ q: '冰鮮雞 ' + chill + '°C。', card: '冰鮮收貨標準：0–4°C', anim: 'probe', read: chill,
      o: [['收貨即刻入冷房', chill <= 4, chill <= 4 ? '達標，入冷房。' : '超過 4°C，細菌生得快，唔收。'], ['拒收叫佢換過貨', chill > 4, chill > 4 ? '超過 4°C，影相記錄拒收。' : '溫度達標，冇理由拒收。'], ['收咗放凍房補救', false, '冰鮮雞唔可以自己雪返做凍雞賣。']] });
    const frost = A();
    st.push({ q: frost ? '幾箱箱面有厚雪霜，入面冰粒結晒一舊。' : '箱面乾淨，包裝完好。', card: frost ? '可能解凍過再雪（雪痕）' : '供應商送貨單：40 箱', anim: 'box',
      o: [['開箱檢查再決定', frost, frost ? '雪霜同冰粒結塊可能係解凍再雪，開箱睇清楚。' : '包裝完好，逐箱開浪費時間。'], ['核對數量照收貨', !frost, !frost ? '冇異樣就點數照收。' : '有雪痕都照收，出事要你負責。'], ['即刻全部拒收佢', false, '未睇清楚就全部拒收，同供應商關係會差。']] });
    const lab = A();
    st.push({ q: lab ? '有兩箱冇到期日，標籤得外文。' : '標籤有中英文名、到期日、產地。', card: '預先包裝食物要有標籤（《食物及藥物（成分組合及標籤）規例》）', anim: 'box',
      o: [['拒收要求補標籤', lab, lab ? '冇到期日嘅預先包裝食物唔應該收。' : '標籤齊，冇理由拒收。'], ['核對到期日入倉', !lab, !lab ? '對好到期日先入倉，方便先入先出。' : '冇到期日點對？'], ['照收自己貼返過', false, '自己貼標籤係冒險，出事要你負責。']] });
  }
  if (k === 'drop') {
    st.push({ q: c.name + ' 門口係雙黃線，07:00–10:00 係上落貨限制區。', card: c.dist + ' · ' + (c.t === 'hotel' ? '酒店後門收貨區' : '街舖'), anim: 'truck',
      o: [['泊街口上落貨位', true, '近少少都好，唔會食告票或者阻巴士。'], ['雙黃線停一陣先', false, '雙黃線停車會食牛肉乾，阻住其他車。'], ['泊喺巴士站度先', false, '巴士站唔准停，罰款仲重。']] });
    if (c.t === 'hotel') st.push({ q: '酒店收貨部要你排隊等佢驗溫。', card: '前面仲有兩架供應商車', anim: 'truck',
      o: [['排隊等佢驗溫', true, '酒店驗溫係規矩，唔排佢會拒收。'], ['放低貨就走先', false, '冇簽收，之後少咗就講唔清。'], ['叫主廚出嚟簽', false, '主廚唔管收貨，酒店有收貨部。']] });
    st.push({ q: '落貨：凍肉、冰鮮、乾貨各兩箱。', card: '客嘅凍櫃喺廚房最入面', anim: 'box',
      o: [['凍貨先入佢凍櫃', true, '凍貨先搬入凍櫃，乾貨可以遲啲。'], ['乾貨先搬晒入去', false, '凍貨喺門口曬，會回溫。'], ['全部放門口算數', false, '放門口冇人收，回溫或者唔見都係你責任。']] });
    const v = A();
    st.push({ q: '主廚話少咗一箱洋蔥。', card: v ? '送貨單：洋蔥 3 箱 · 車上已經冇洋蔥' : '送貨單：洋蔥 3 箱 · 車上仲有一箱洋蔥', anim: 'sign',
      o: [['對單點貨再簽收', true, '一齊點清楚，' + (v ? '真係少就喺單上註明，聽朝補。' : '車上仲有一箱，即刻補落。')], ['即刻補返一箱佢', false, v ? '車上冇洋蔥，補唔到。' : '要先點清楚，可能係佢數錯。'], ['話佢自己數錯咗', false, '唔點貨就話人錯，關係會差。']] });
    st.push({ q: '主廚話上次嘅冰鮮雞唔新鮮，要退。', card: '仲有 3 隻喺雪櫃', anim: 'sign',
      o: [['影相記錄帶返去', true, '影相、記低批次，帶返去查清楚，再決定點賠。'], ['叫佢照用唔緊要', false, '食物安全唔可以叫客照用。'], ['即場退錢畀佢先', false, '未查清楚就退錢，之後個個都咁講。']] });
    if (c.term === 0 || c.t === 'fast') st.push({ q: '呢間係現金客，主廚畀你一疊現金。', card: '送貨單 ' + fmt$(Math.round(ct.spend / ct.freq)), anim: 'sign',
      o: [['點清寫收據影相', true, '當面點清，寫收據影相，返去交會計。'], ['唔使點信得過佢', false, '少咗返去講唔清，司機要賠。'], ['叫佢轉數就算數', false, '佢畀現金你唔收，佢未必會轉。']] });
  }
  return { c: c, steps: st };
}

/* ---------- 開始、答題、完成 ---------- */
function hStart(k) {
  if (hWhy(k)) { toast(hWhy(k)); return; }
  const b = hBuild(k); G.hands = { k: k, cid: b.c.id, steps: b.steps, i: 0, ok: 0, n: 0, ans: null, sh: b.steps.map((s, j) => s.o ? hShuffle(s.o.length, j) : null) };
  G.lock = 1; G.panel = null; document.body.classList.add('m-hands'); hCam(k); hRender(); glog('你落手做：' + HSC[k].n + '（' + (G.custs.find(x => x.id === b.c.id) || {}).name + '）', 'staff');
}
function hShuffle(n, j) { const r = grng(G.day * 7 + j * 31 + (G.hN || 0)), a = []; for (let i = 0; i < n; i++) a.push(i); for (let i = n - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); const x = a[i]; a[i] = a[k]; a[k] = x; } return a; }
function hRender() {
  const H = G.hands; if (!H) { setHTML('hands', ''); return; } const s = H.steps[H.i], c = G.custs.find(x => x.id === H.cid) || {};
  let h = '<div class="hbox glass"><div class="hhd"><b>' + HSC[H.k].n + '</b><span>' + esc(c.name || '') + ' · 第 ' + (H.i + 1) + '／' + H.steps.length + ' 步 · 時間停住</span><button class="mini" data-act="hQuit">唔做喇</button></div>';
  if (H.done) { h += '<div class="hres"><p class="hq">' + H.done.t + '</p><p>' + H.done.d + '</p><p class="hint">' + HSC[H.k].who + '平時每日都做呢啲判斷。AI 可以幫手讀單、記溫度、出提示，但搬貨、驗貨、同主廚傾，仲係要人。</p><div class="mbtns"><button class="pill pri" data-act="hEnd">返去做老闆</button></div></div></div>'; setHTML('hands', h); return; }
  h += '<pre class="hcard">' + esc(s.card) + '</pre><p class="hq">' + esc(s.q) + '</p>';
  if (s.tm) {
    if (H.ans) h += '<p class="' + (H.ans.ok ? 'up' : 'down') + '">' + (H.ans.ok ? '啱時候，記錄準確。' : '撳得太早或者太遲，數唔準，要重做一次先過到。') + '</p><div class="mbtns"><button class="pill pri" data-act="hNext">下一步</button></div>';
    else h += '<div class="tmbar"><i class="zone" style="left:' + ((0.5 - s.tm.w / 2) * 100) + '%;width:' + (s.tm.w * 100) + '%"></i><i class="needle" style="animation-duration:' + s.tm.s + 's"></i></div><div class="mbtns"><button class="pill pri" data-act="hTime">撳</button></div>';
  } else {
    h += '<div class="hopts">' + H.sh[H.i].map(j => { const o = s.o[j], picked = H.ans && H.ans.j === j; return '<button class="hopt' + (H.ans ? (o[1] ? ' good' : picked ? ' bad' : ' dim') : '') + '" data-act="hPick" data-v="' + j + '"' + (H.ans ? ' disabled' : '') + '>' + o[0] + (H.ans && (picked || o[1]) ? '<small>' + o[2] + '</small>' : '') + '</button>'; }).join('') + '</div>';
    if (H.ans) h += '<div class="mbtns"><button class="pill pri" data-act="hNext">' + (H.i + 1 < H.steps.length ? '下一步' : '完成') + '</button></div>';
  }
  setHTML('hands', h + '</div>');
}
function hAnswer(ok) { const H = G.hands; H.n++; if (ok) H.ok++; if (typeof sfx === 'function') sfx(ok ? 'good' : 'bad'); hAnim(H.steps[H.i], ok); }
Object.assign(ACT, {
  hStart: v => hStart(v),
  hPick: v => { const H = G.hands; if (!H || H.ans) return; const o = H.steps[H.i].o[+v]; H.ans = { j: +v, ok: o[1] }; hAnswer(o[1]); hRender(); },
  hTime: () => { const H = G.hands, s = H.steps[H.i], nd = document.querySelector('#hands .needle'), bar = document.querySelector('#hands .tmbar'); let p = 0.5; if (nd && bar) { const a = nd.getBoundingClientRect(), b = bar.getBoundingClientRect(); p = (a.left + a.width / 2 - b.left) / b.width; } const ok = Math.abs(p - 0.5) <= s.tm.w / 2; H.ans = { ok: ok, p: p }; hAnswer(ok); hRender(); },
  hNext: () => { const H = G.hands; if (H.steps[H.i].tm && !H.ans.ok) { H.ans = null; hRender(); return; } H.ans = null; H.i++; if (H.i >= H.steps.length) hFinish(); hRender(); },
  hQuit: () => { glog('落手做中途停咗', 'staff'); hClose(); },
  hEnd: () => hClose()
});
function hFinish() {
  const H = G.hands, sc = H.ok / Math.max(1, H.n), c = G.custs.find(x => x.id === H.cid), stars = Math.max(1, Math.min(5, Math.round(1 + sc * 4)));
  if (c) { c.stars.push(stars); if (c.stars.length > 20) c.stars.shift(); custStory(c, '老闆親自' + HSC[H.k].n.replace(/：.*/, '') + '，' + (sc >= 0.8 ? '做得好仔細' : sc >= 0.5 ? '大致冇問題' : '出咗幾次錯')); }
  G.s.rep = clamp(G.s.rep + (sc - 0.6) * 1.5, 5, 98); xpAdd(Math.round(30 + sc * 50), '落手做：' + HSC[H.k].n);
  if (sc >= 0.8 && H.k === 'drop') { tmpAdd('dem', 1.002, 4); }
  G.hHist = (G.hHist || []).concat([{ day: G.day, k: H.k, sc: sc, stars: stars }]).slice(-20);
  H.done = { t: '答啱 ' + H.ok + '／' + H.n + '，' + (c ? c.name : '客') + ' 畀 ' + stars + ' 粒星', d: sc >= 0.8 ? (H.k === 'drop' ? '主廚話你哋好過以前嗰間，下星期加啲單。' : '做得好仔細，員工都學到嘢。') : sc >= 0.5 ? '大致冇問題，有一兩步要留意。' : '錯咗幾步，如果日日咁做，錯單同退貨會多好多。' };
}
function hClose() { G.hands = null; G.lock = 0; document.body.classList.remove('m-hands'); setHTML('hands', ''); hClearProps(); if (W3.ok) camFocus(); UIC.panel = ''; }

/* ---------- 鏡頭同 3D 道具 ---------- */
function hSpot(k) {
  const D = DIM[G.sc], ox = UX0 + D.w / 2, sp = W3.spots || {};
  if (k === 'read' && sp.desk && sp.desk[0]) return [ox + sp.desk[0][0], sp.desk[0][1]];
  if (k === 'pick' && sp.pick && sp.pick[0]) return [ox + sp.pick[0][0], sp.pick[0][1]];
  if (k === 'recv') return [ox + (G.sc === 'solo' ? D.w / 2 + 3.8 : -D.w / 4), G.sc === 'solo' ? -2.5 : -D.load / 2];
  return [ox - 8, 2.2];
}
function hCam(k) { if (!W3.ok) return; const p = hSpot(k); Object.assign(W3.c, { tx: p[0], tz: p[1], yaw: 0.25, pitch: 0.5, dist: 5.2 }); W3.cv = null; G.hSpotXY = p; }
function hClearProps() { (W3.hp || []).forEach(x => { if (x.m.parent) x.m.parent.remove(x.m); }); W3.hp = []; }
function hAnim(s, ok) {
  if (!W3.ok || !G.hSpotXY) return; W3.hp = W3.hp || []; const [x, z] = G.hSpotXY, g = W3.scene;
  const add = (m, from, to, dur) => { m.position.set(from[0], from[1], from[2]); g.add(m); W3.hp.push({ m: m, a: from, b: to, t: 0, d: dur }); };
  const kind = s.anim || 'box';
  if (kind === 'paper') { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56), new THREE.MeshBasicMaterial({ map: signTex(ok ? '已入單' : '要改', ok ? '#ffffff' : '#fff3f0', ok ? '#1d3f8f' : '#c0392b'), side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; add(m, [x, 1.4, z + 0.3], [x, 0.8, z + 0.3], 0.8); }
  else if (kind === 'probe' || kind === 'scale') { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), new THREE.MeshLambertMaterial({ color: 0xd8d8d8 })); add(m, [x + 0.3, 1.6, z + 0.4], [x + 0.3, 1.05, z + 0.4], 0.7);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex(s.read !== undefined ? s.read + '°C' : ok ? '5.00 kg' : '5.3 kg', '#111', ok ? '#7CFC8A' : '#ff8a80'), depthTest: false })); sp.scale.set(0.9, 0.3, 1); add(sp, [x + 0.3, 1.9, z + 0.4], [x + 0.3, 2.0, z + 0.4], 0.7); }
  else { const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.4), new THREE.MeshLambertMaterial({ color: ok ? 0xc9a36a : 0xb0503f })); add(m, [x - 0.8, 1.2, z], [x + 0.6, 0.55, z + 0.5], 1.1); }
}
const _u3h = update3D;
update3D = function (dt, run) { _u3h(dt, run); (W3.hp || []).forEach(p => { if (p.t >= p.d) return; p.t = Math.min(p.d, p.t + dt); const e = p.t / p.d, k = e * e * (3 - 2 * e); p.m.position.set(lerp(p.a[0], p.b[0], k), lerp(p.a[1], p.b[1], k) + Math.sin(k * Math.PI) * 0.25, lerp(p.a[2], p.b[2], k)); }); };

/* ---------- 面板 ---------- */
PDEF.hands = { t: '落手做', subs: () => [['list', '場景', ''], ['hist', '紀錄', (G.hHist || []).length || '']] };
PBODY.hands = sub => {
  if (sub === 'hist') { const l = (G.hHist || []).slice().reverse(); return l.length ? '<div class="tw"><table><tr><th>日子</th><th>場景</th><th>答啱</th><th>星</th></tr>' + l.map(x => '<tr><td>' + dateStr(x.day).slice(5, -5) + '</td><td class="lft">' + HSC[x.k].n + '</td><td>' + Math.round(x.sc * 100) + '%</td><td>' + x.stars + '</td></tr>').join('') + '</table></div>' : '<p class="empty">未做過。</p>'; }
  return '<p class="sub">老闆親身做一次員工每日做嘅判斷。做緊時時間停住，唔可以快進。做得好客會畀高啲星，口碑升。</p><div class="hlist2">' + Object.keys(HSC).map(k => { const why = hWhy(k); return '<div class="hsc' + (why ? ' dim' : '') + '"><b>' + HSC[k].n + '</b><span>平時由' + HSC[k].who + '做 · ' + HSC[k].wtxt + '</span><button class="pill' + (why ? '' : ' pri') + '" data-act="hStart" data-v="' + k + '"' + (why ? ' disabled' : '') + '>' + (why || '開始') + '</button></div>'; }).join('') + '</div>';
};

/* v0.17.0：客人心理同管理心理。
   用戶 12-04：「可以加入客戶和管理公司的心理學等等」
   客人：損失厭惡（加價）、參考價、習慣同轉換成本（關係深度）、峰終定律、服務補救、互惠（送禮）、社會認同（口碑）、框架效應（分段收費）。
   管理：員工嘅公平感、被認同、安全感（驚 AI）、工作量；老闆自己嘅偏差：維持現狀、沉沒成本、過度自信。遊戲數值全部係估算，原理出處見 GAME_DATA。 */
if (typeof VAR_COST !== 'undefined') VAR_COST.push('rec');
if (typeof COSTN === 'object') COSTN.rec = '出錯補救（道歉、補送、細禮）';
const GIFT_EACH = 300, GIFT_CD = 8;   /* 節日禮物每間熟客大約幾錢、隔幾多週先可以再送（估） */
/* 峰終定律：客記得最差嗰次同最近一次（星數） */
function peakEnd(c) { const s = (c.stars || []).slice(-6); if (!s.length) return null; return (Math.min(...s) + s[s.length - 1]) / 2; }
function psyCard(t, now, rule, act) { return '<div class="spc why"><div class="sh"><b>' + t + '</b></div><div class="wnow">' + now + '</div><p class="hint">' + rule + '</p>' + (act ? '<div class="who">' + act + '</div>' : '') + '</div>'; }
function custPsyHTML() {
  const s = G.s, H = s.hist, h = H[H.length - 1], cs = liveCusts(), bond = s.bond === undefined ? 0.5 : s.bond, gap = (s.pm || 1) - (s.pmRef === undefined ? s.pm || 1 : s.pmRef), lossK = h && h.lossK ? h.lossK : 1;
  const pe = cs.map(c => [c, peakEnd(c)]).filter(x => x[1] !== null), bad = pe.filter(x => x[1] < 3.5).sort((a, b) => a[1] - b[1]), giftOK = !(s.giftW && s.week < s.giftW), nGift = Math.max(1, Math.round(cs.length * 0.3));
  const intro = '<div class="stcard"><b>餐廳老闆點揀批發行：唔係只計數</b><p>行為經濟學同服務管理研究講咗好多次：人對「失去」比「得到」敏感、記得最差同最後嗰次、慣咗就懶得轉、人哋對你好你會想還。下面每張卡寫你而家嘅情況同遊戲點計。</p><p class="hint">原理係研究結果；遊戲入面每樣影響幾多係估算。</p></div>';
  const cards = [
    psyCard('損失厭惡（加價）', (gap > 0.004 ? '你比客嘅參考價貴 ' : gap < -0.004 ? '你比客嘅參考價平 ' : '同客嘅參考價差唔多') + (Math.abs(gap) > 0.004 ? (Math.abs(gap) * 100).toFixed(1) + '%' : '') + (lossK > 1.01 ? '<small>流失多咗 ' + Math.round((lossK - 1) * 100) + '%</small>' : ''),
      '客會記住之前嘅價（參考價，每週慢慢跟返你嘅新價）。加價 1% 嘅痛，大過減價 1% 嘅好：遊戲入面加 1%，走嘅客暫時多 12%；減 1% 只少 3%。所以加價要細步、要講原因。', '售價喺「生意 › 客點解揀我哋」調'),
    psyCard('習慣同轉換成本（關係深度）', Math.round(bond * 100) + ' / 100<small>' + (bond > 0.6 ? '客慣咗你，唔易走' : bond < 0.4 ? '關係淺，一有事就走' : '一般') + '</small>',
      '用開一間批發行，換第二間要重新傾價、試貨、開戶，所以客好少轉。準時、齊貨、少錯，關係就慢慢加深；成日出事就變淺。遊戲：關係 100 走嘅客少兩成半，0 就多兩成半。', ''),
    psyCard('峰終定律', bad.length ? bad.length + ' 間客印象差<small>最差嗰次加最近一次平均唔夠 3.5 星</small>' : '冇客印象特別差',
      '人記一段經歷，主要記住最差嗰下同最後嗰下，唔係平均。錯一次大單，之後九次準時都蓋唔走；但最近一次做得好，印象會拉返上嚟。', bad.length ? '印象最差：' + bad.slice(0, 5).map(x => esc(x[0].name) + ' ' + x[1].toFixed(1) + '★').join('、') : ''),
    psyCard('服務補救', s.recover ? '開咗：出錯即刻補救' : '冇開', '出錯之後即刻道歉、補送、送少少嘢，客對你嘅評價有時仲好過冇出錯（研究叫「服務補救悖論」，唔係次次成立）。遊戲：錯單對體驗分嘅傷害少四成，關係少少加深；每宗投訴大約 ' + fmt$(REC_COST) + '（估）。',
      seg2('recover', s.recover ? 1 : 0, [[1, '開'], [0, '關']])),
    psyCard('互惠（節日送禮）', giftOK ? '可以送' : '第 ' + s.giftW + ' 週先可以再送', '人收咗禮會想還人情。過節俾大客送份禮（例如月餅、果籃），之後六週走嘅客少一成，關係加深。太密送就冇效，所以隔 ' + GIFT_CD + ' 週先可以再送。',
      '<button class="pill" data-act="psyGift"' + (giftOK ? '' : ' disabled title="啱啱送過"') + '>送俾最大嘅 ' + nGift + ' 間客（約 ' + fmt$(nGift * GIFT_EACH) + '）</button>'),
    psyCard('社會認同（口碑）', '口碑 ' + Math.round(s.rep), '餐廳老闆會問同行用邊間；口碑好，新客多（遊戲：新客數跟口碑升跌）。同一區、同一類客之間傳得最快。', ''),
    psyCard('框架效應（點講個價）', TIERS[s.tier || 'flat'].n, '同一個價，講「10:30 後送慳 5%」比「10:30 前送加 5%」易接受好多。分段收費一定用「慢送有折」嘅講法，唔好講「趕住送要加錢」。', '分段收費喺「空間 › 時段運力」')
  ].join('');
  return intro + '<div class="spcards whyc">' + cards + '</div>'; }

/* 管理心理：員工點諗、老闆自己有咩偏差 */
function biasList() { const s = G.s, out = [], H = s.hist || [];
  const aiOn = ALLD.some(d => lvlOf(s, d.id) > 0 || (s.ai[d.id] && s.ai[d.id].p));
  if (s.week >= 6 && !aiOn) out.push(['維持現狀偏差', '做咗 ' + s.week + ' 週都未試過任何 AI 崗位。', '人傾向維持現狀，就算改變有著數都唔想郁。AI 顧問會用數字比較每個崗位試 12 週會點，先試最平嗰個。']);
  const va = s.vAge || [], old = va.filter(a => a >= 12).length;
  if (old) out.push(['沉沒成本', old + ' 架車 12 年或以上，壞車維修同保養每年比新車貴好多。', '「買咗咁耐、整咗咁多次，唔捨得換」就係沉沒成本：以前使咗嘅錢唔應該影響今日嘅決定，只應該比較之後幾年邊樣平。空間 › 車隊有每架車一年要幾錢。']);
  const P = G.plan; if (P && typeof truckNeed === 'function') { const N = truckNeed(P.day), have = P.trucks.filter(t => t.stops.length).length; if (N.need > have) out.push(['過度自信／計劃謬誤', '聽朝要大約 ' + N.need + ' 架車，你得 ' + have + ' 架出。', '人成日估少做一件事要幾耐（計劃謬誤），覺得「頂硬上做得切」。用數據計：空間 › 時段運力。']); }
  const L = H.slice(-4); if (L.length >= 4 && L.every(r => r.profit < 0)) out.push(['確認偏誤', '連續 4 週蝕錢。', '人會揀睇支持自己想法嘅數（例如「呢個月淡季啫」）。睇財務 › 保本：差幾多先保本、係營業額唔夠定成本太高。']);
  return out; }
function mgmtPsyHTML() {
  const S = G.s.staff, agg = {};
  if (typeof moParts === 'function') S.forEach(p => moParts(p).forEach(([k, v]) => { if (k === '基本') return; const key = k.replace(/\s*\d+%?$/, '').replace(/工作量.*/, '工作量'); agg[key] = (agg[key] || 0) + v; }));
  const top = Object.entries(agg).sort((a, b) => a[1] - b[1]), neg = top.filter(x => x[1] < 0).slice(0, 4), pos = top.filter(x => x[1] > 0).slice(-3).reverse();
  const bias = biasList();
  const staff = '<div class="stcard"><b>員工點諗</b><p>士氣唔係淨係人工：做得太辛苦、覺得唔公平、冇人認同、驚俾 AI 取代、同事唔夾，都會令人做慢、請病假、辭工。</p>' +
    (S.length ? '<p>全公司士氣扣分最多：' + (neg.length ? neg.map(x => '<b>' + x[0] + '</b>（' + Math.round(x[1]) + '）').join('、') : '冇') + '；加分最多：' + (pos.length ? pos.map(x => x[0] + '（+' + Math.round(x[1]) + '）').join('、') : '冇') + '。逐個人睇「人際同士氣」。</p>' : '<p>冇員工，全部你自己做。</p>') +
    '<p class="hint">管理心理常見做法：講清楚點解要用 AI、邊個崗位會轉做乜（安全感）；用數字講表現、同職位人工差唔太遠（公平感）；做得好即刻講（認同）；轉崗比減鐘、請走少啲士氣損失。</p></div>';
  const ob = '<div class="stcard"><b>老闆自己嘅偏差</b><p>老闆都係人。下面係遊戲按你而家嘅數字搵到、可能影響你決定嘅偏差：</p>' +
    (bias.length ? bias.map(b => '<div class="bias"><b>' + b[0] + '</b><span>' + b[1] + '</span><p class="hint">' + b[2] + '</p></div>').join('') : '<p class="hint">暫時冇明顯嘅偏差。</p>') +
    '<p class="hint">AI 喺呢度嘅角色：唔係幫你拍板，係將數字擺出嚟，等你唔好淨係靠感覺。</p></div>';
  return staff + ob; }

/* 分頁 */
const _custSubs17 = PDEF.cust.subs; PDEF.cust.subs = () => { const L = _custSubs17(), i = L.findIndex(x => x[0] === 'cred'); L.splice(i + 1, 0, ['psy', '客人心理', '']); return L; };
const _custBody17 = PBODY.cust; PBODY.cust = sub => sub === 'psy' ? custPsyHTML() : _custBody17(sub);
const _staffSubs17 = PDEF.staff.subs; PDEF.staff.subs = () => { const L = _staffSubs17(), i = L.findIndex(x => x[0] === 'people'); L.splice(i + 1, 0, ['mgmt', '管理心理', biasList().length ? biasList().length + ' 個偏差' : '']); return L; };
const _staffBody17 = PBODY.staff; PBODY.staff = sub => sub === 'mgmt' ? mgmtPsyHTML() : _staffBody17(sub);
if (typeof SUB_GROUP === 'object') SUB_GROUP.cust = { list: '客', cred: '風險同心理' };
if (typeof FKW === 'object') { FKW['cust.psy'] = '心理 損失厭惡 參考價 加價 峰終 印象 補救 送禮 互惠 口碑 框架'; FKW['staff.mgmt'] = '心理 管理 偏差 沉沒成本 維持現狀 過度自信 公平 認同 安全感'; }
ACT.psyGift = () => { const s = G.s; if (s.giftW && s.week < s.giftW) return; const n = Math.max(1, Math.round(liveCusts().length * 0.3)); oneOff(s, -n * GIFT_EACH, '節日送禮俾熟客'); s.giftB = 0.06; tmpAdd('churn', 0.9, 6); s.giftW = s.week + GIFT_CD; glog('送咗禮俾最大嘅 ' + n + ' 間客（' + fmt$(n * GIFT_EACH) + '）：之後六週走嘅客少啲', 'cust', { toast: 1 }); };
const _set17 = ACT.set; ACT.set = (v, b) => { if (b && b.dataset.k === 'recover') { G.s.recover = +v ? 1 : 0; glog(+v ? '開咗出錯即刻補救：道歉、補送、送少少嘢' : '關咗出錯補救', 'cust', { toast: 1 }); return; } return _set17(v, b); };
const _shadowSync17 = shadowSync; shadowSync = function () { _shadowSync17(); if (G.sh) G.sh.recover = G.s.recover || 0; };

/* 老闆心理事件（每個三個版本） */
const PSYV = {
  sunk: [['舊凍車又壞', '用咗 14 年嗰架凍車波箱又壞，師傅報價 $38,000；二手同款凍車 $280,000。你上年已經整過兩次。'],
    ['凍房壓縮機又出事', '凍房壓縮機三年內第四次壞，維修報價 $26,000；換新一套約 $120,000。'],
    ['舊電腦系統又死機', '用咗十年嘅入單系統又死機，IT 佬話補丁 $15,000；轉雲端系統開戶加月費一年約 $36,000。']],
  sq: [['阿雯想改用表單收單', '文員阿雯話：「WhatsApp 一句句入好易錯，不如叫客用表單落單？」其他同事話「一直都係咁做，客唔會用」。'],
    ['會計想試自動對數', '會計話：「月尾對數要成個星期，有工具可以自動對銀行同發票。」你覺得「而家都對到」。'],
    ['司機提議改出車次序', '老司機話：「沙田嗰幾間客要 07:00 前，不如佢哋先送。」你覺得排咗咁多年冇問題。']],
  oc: [['大客要一次過加三成貨', '酒店集團問你下個月可唔可以每日多送三成貨，佢會簽一年。你覺得「頂硬上」得。'],
    ['新開商場一次過十間舖', '新商場十間餐廳想一齊用你，下星期開始。'],
    ['同行執笠想你接晒佢啲客', '隔籬區同行退休，想將三十間客交畀你，下個月開始。']]
};
EVENTS.push({ id: 'psySunk', w: 1, when: () => G.s.week > 8, make: () => { const v = PSYV.sunk[Math.floor(grng(G.day * 41 + 7)() * 3)];
  return { t: v[0], b: v[1] + ' 你心入面諗：「整咗咁多次，唔整就嘥咗之前啲錢。」', ai: 'AI 顧問會將「整」同「換」之後三年嘅成本擺埋一齊比較；以前使咗嘅錢（沉沒成本）唔計。',
    o: [{ l: '照整，之前使咗咁多', pro: '今次平', con: '好快又壞，沉沒成本陷阱', f: () => { oneOff(G.s, -30000, v[0] + '：再整（估）'); tmpAdd('late', 0.01, 6); return '整好咗，但師傅話「睇住會再壞」。'; } },
      { l: '計清楚之後三年先決定', pro: '唔俾以前嘅錢影響', con: '要花時間計', f: () => { G.s.ownXH = (G.s.ownXH || 0) + 3; return '你花咗三個鐘計：換係平過三年內再整三次。決定下個月換。'; } },
      { l: '即刻換新', pro: '一勞永逸', con: '一筆過現金壓力大', f: () => { oneOff(G.s, -90000, v[0] + '：換新（估）'); return '換咗新嘅，之後少咗壞機。'; } }] }; } });
EVN.psySunk = EVENTS[EVENTS.length - 1];
EVENTS.push({ id: 'psySq', w: 1, when: () => G.s.week > 4, make: () => { const v = PSYV.sq[Math.floor(grng(G.day * 43 + 9)() * 3)];
  return { t: v[0], b: v[1], ai: '用數據試一小段時間（例如兩星期），比較改之前同改之後，好過靠「一直都係咁做」。',
    o: [{ l: '照舊，唔好搞咁多嘢', pro: '唔使學新嘢', con: '維持現狀偏差，同事覺得意見冇人聽', f: () => { moraleAdd(-3, '提議冇人理'); return '同事冇再出聲，但有啲失望。'; } },
      { l: '試兩星期，用數字比較', pro: '同事覺得被重視', con: '頭兩星期慢少少', f: () => { moraleAdd(3, '老闆肯試同事嘅提議'); tmpAdd('err', 0.95, 4); return '試咗兩星期，錯單少咗少少，同事好開心。'; } },
      { l: '全面即刻改', pro: '快', con: '冇試過就全改，風險大', f: () => { tmpAdd('err', 1.05, 2); tmpAdd('err', 0.93, 6); return '頭兩星期亂咗少少，之後順咗。'; } }] }; } });
EVN.psySq = EVENTS[EVENTS.length - 1];
EVENTS.push({ id: 'psyOc', w: 1, when: () => G.s.week > 6, make: () => { const v = PSYV.oc[Math.floor(grng(G.day * 47 + 11)() * 3)];
  return { t: v[0], b: v[1] + ' 你第一個反應係「冇問題，接晒」。', ai: '空間 › 時段運力會計要幾多架車同幾多人；AI 顧問可以試推 12 週，睇吓會唔會遲到同蝕錢。',
    o: [{ l: '接晒，頂硬上', pro: '營業額即刻升', con: '過度自信：車同人唔夠，遲到同錯單多', f: () => { tmpAdd('dem', 1.12, 8); tmpAdd('late', 0.05, 8); tmpAdd('churn', 1.06, 8); return '接晒，頭幾星期成日遲，舊客有怨言。'; } },
      { l: '先計夠車同人，分階段接', pro: '唔會拖累舊客', con: '慢啲先賺到', f: () => { tmpAdd('dem', 1.06, 8); G.s.ownXH = (G.s.ownXH || 0) + 2; return '你先接一半，計好車同人先接晒。'; } },
      { l: '唔接', pro: '安全', con: '錯過生意', f: () => '你婉拒咗，對方去咗搵第二間。' }] }; } });
EVN.psyOc = EVENTS[EVENTS.length - 1];

/* v0.17.1：AI 總覽可以直接揀升到邊級、撳名或者圖示睇工作流。
   用戶 12-05：「讓我可以直接在這個面板選擇升級的級別，而且讓名字和圖標變得可以點選，讓我直接看到工作流」 */
function lvPick(id) { const a = G.s.ai[id], d = DEPT[id], cur = curLv(id);
  return '<span class="lvb lvpick">' + [1, 2, 3].map(l => { const L = d.levels[l - 1], cls = a.lvl >= l ? 'on' : a.p && a.p.lvl >= l ? 'dep' : '', tip = L.title + '｜月費約 ' + fmt$(L.fee || 0);
    if (l > cur) return '<button class="' + cls + '" data-act="aiDo" data-k="' + id + '" data-v="' + l + '" title="升到 L' + l + '：' + tip + '｜建置費 ' + fmt$(buildCost(id, cur, l)) + '｜約 ' + (L.wk + (l - cur - 1)) + ' 週上線">' + l + '</button>';
    if (l < cur) return '<button class="' + cls + '" data-act="aiDown" data-k="' + id + '" data-v="' + l + '" title="降到 L' + l + '：' + tip + '｜月費即刻減，建置費唔退">' + l + '</button>';
    return '<button class="' + cls + ' cur" disabled title="而家' + (a.p ? '部署緊' : '用緊') + ' L' + l + '：' + tip + '">' + l + '</button>'; }).join('') + '</span>'; }
function kRow(d) { const cur = curLv(d.id), nl = cur < 3 ? cur + 1 : 0;
  return '<div class="krow"><button class="kname" data-act="sub" data-v="' + d.id + '" title="睇 ' + d.name + ' 嘅工作流（L1 至 L3：流程、工具、人手把關）"><span class="seal sm">' + d.seal + '</span><span class="kn">' + d.name + '<small>' + deployProg(d.id) + '</small><span class="knext">' + (nl ? (buildCost(d.id, cur, nl) ? '下一級 ' + fmtK(buildCost(d.id, cur, nl)) : '下一級免建置費') : '已到最高') + '</span></span></button>' + lvPick(d.id) + '</div>'; }
const _aiBody171 = PBODY.ai; PBODY.ai = sub => { const html = _aiBody171(sub); if (sub && sub !== 'ov') return html;
  const i = html.indexOf('<div class="kcards">'), j = html.indexOf('<div class="netl">'); if (i < 0 || j < 0) return html;
  const cards = '<div class="kcards">' + KINDS.map(k => '<div class="kcard k-' + k[0] + '"><div class="kch"><b>' + k[1] + '</b><button class="mini" data-act="sub" data-v="' + k[0] + '">詳細</button></div><p class="ksum">' + kSummary(k[0]) + '</p>' + ALLD.filter(d => d.kind === k[0]).map(kRow).join('') + '</div>').join('') + '</div>';
  return html.slice(0, i) + cards + '<p class="hint kpickh">撳 1、2、3 直接揀升到邊級（可以跳級，滑鼠移過見建置費同月費）；撳細過而家嘅級就係降級。撳名或者圖示睇工作流。</p>' + html.slice(j); };

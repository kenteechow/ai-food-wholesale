/* p_i18n：三種語言（粵語原文／書面語／English）。原始碼照寫粵語；喺 DOM 層用 MutationObserver 轉文字節點同
   title、data-tip、placeholder、aria-label，原文記喺節點，切返粵語就還原。canvas 貼圖字唔轉（KNOWN_ISSUES）。 */
let LANG = 'yue'; try { LANG = localStorage.getItem('aiws_lang') || 'yue'; } catch (e) { }
/* 先保護呢啲詞，唔好被逐字轉壞 */
const I18N_KEEP = ['關係', '聯係', '電話', '重點', '一點', '地點', '鐘點', '百分點', '點擊', '點數', '執貨', '走數', '數期', '茶餐廳', '酒樓', '找數', '月結', '凍房', '跟車', '雞髀', '牛腩', '唐樓', '食環署', '冇牌', '撇帳', '透支', '點心', '甜點', '幾點', '知識', '意識', '旁邊', '左邊', '右邊', '兩邊', '路邊', '身邊', '邊位', '邊界', '手邊'];
/* 長詞先（排序喺下面做） */
const ZH_W = [['點解', '為甚麼'], ['點樣', '怎樣'], ['點計', '怎樣計算'], ['點做', '怎樣做'], ['點玩', '玩法'], ['點應', '怎樣回應'], ['點補', '怎樣補救'], ['點賠', '怎樣賠償'], ['點追', '怎樣追討'], ['點算', '怎麼辦'], ['做唔切', '做不完'], ['做唔晒', '做不完'], ['做唔到', '做不到'], ['唔使', '不用'], ['唔係', '不是'], ['唔好', '不要'], ['唔該', '請'], ['唔得', '不行'], ['唔會', '不會'], ['唔肯', '不肯'], ['唔夠', '不夠'], ['唔到', '不到'], ['唔', '不'],
  ['冇咗', '沒有了'], ['冇', '沒有'], ['嘅', '的'], ['咗', '了'], ['喺', '在'], ['係', '是'], ['佢哋', '他們'], ['我哋', '我們'], ['你哋', '你們'], ['佢', '他'], ['哋', '們'], ['嘢', '東西'], ['咁樣', '這樣'], ['咁', '這樣'], ['一啲', '一些'], ['有啲', '有些'], ['啲', '些'],
  ['嗰邊', '那邊'], ['呢邊', '這邊'], ['嗰度', '那裏'], ['嗰陣', '那時'], ['嗰個', '那個'], ['入邊', '裏面'], ['出邊', '外面'], ['邊個', '哪個'], ['邊度', '哪裏'], ['邊啲', '哪些'], ['邊間', '哪間'], ['邊樣', '哪樣'], ['邊', '哪'], ['嚟', '來'], ['睇', '看'], ['畀', '給'], ['俾', '給'], ['撳', '按'], ['揀', '選'], ['搵', '找'], ['攞', '拿'], ['拎', '拿'], ['而家', '現在'], ['依家', '現在'], ['今朝', '今早'], ['聽朝', '明早'], ['聽日', '明天'], ['尋日', '昨天'], ['琴日', '昨天'], ['朝早', '早上'], ['夜晚', '晚上'], ['識', '會'], ['嗰', '那'],
  ['呢個', '這個'], ['呢度', '這裏'], ['呢啲', '這些'], ['呢幾', '這幾'], ['呢間', '這間'], ['呢份', '這份'], ['呢條', '這條'], ['呢樣', '這樣'], ['呢次', '這次'], ['呢週', '這週'], ['呢一', '這一'], ['乜嘢', '甚麼'], ['咩', '甚麼'], ['乜', '甚麼'], ['啱', '對'], ['仲有', '還有'], ['仲係', '還是'], ['仲', '還'], ['幾多', '多少'], ['點', '怎樣'], ['冚', '蓋'], ['郁', '動'], ['睇住', '看着'],
  ['㗎', ''], ['喎', ''], ['囉', ''], ['嘞', '了'], ['啦', '吧'], ['呀', ''], ['吖', '']];
/* English：介面詞彙同常見句式；未譯嘅顯示書面語 */
const EN_D = { '設定': 'Settings', '繼續': 'Continue', '關閉': 'Close', '開始': 'Start', '開': 'On', '關': 'Off', '音效': 'Sound effects', '背景音樂': 'Music', '語言': 'Language', '存檔': 'Save', '點玩': 'How to play', '重設視角': 'Reset view', '返主選單（會自動存檔）': 'Main menu (auto-save)',
  '員工': 'Staff', '財務': 'Finance', '客': 'Customers', '客戶': 'Customers', '訂單': 'Orders', '倉': 'Warehouse', '車隊': 'Fleet', '日誌': 'Log', '生意': 'Business', '成長': 'Growth', '法規': 'Law', '落手做': 'Hands-on', '總覽': 'Overview', '顧問': 'Advisor', '節省時間': 'Save time', '增加收入': 'Earn more', '慳成本': 'Cut costs', 'AI 嘅一日': "AI's day", '帳單': 'Bill', '工作流': 'Workflow',
  '現金': 'Cash', '口碑': 'Reputation', '人手': 'Staff', '每月盈虧（估）': 'Monthly P&L (est.)', '新開一局': 'New game', '社會背景': 'Social setting', '沙盒模擬器': 'Sandbox', '示範模式': 'Demo', '繼續上次': 'Continue', '目標': 'Goal', '透支額': 'Overdraft', '車': 'Trucks',
  '經營策略': 'Strategies', '營業日同假期': 'Days & holidays', '對手': 'Rivals', '每次問我': 'Ask me each time', '轉崗': 'Retrain', '減鐘兩成': 'Cut hours 20%', '回復全職': 'Back to full-time', '唔轉': 'Cancel', '確定請走': 'Confirm dismissal', '唔好': 'No',
  '收單': 'Order intake', '營業': 'Sales', '採購': 'Purchasing', '收數': 'Collections', '倉務': 'Warehouse', '送貨': 'Delivery', '管理': 'Management', '拓客': 'Lead generation', '定價': 'Pricing', '投標': 'Tenders', '凍房電費': 'Cold-room power', '退貨對數': 'Returns check', '新人培訓': 'Training',
  '文員': 'Clerk', '會計': 'Accountant', '司機': 'Driver', '跟車': 'Driver helper', '暫停': 'Pause', '跳到下一個重點': 'Skip to next event', '存貨': 'Stock', '存貨同入貨': 'Stock & purchasing', '存貨計劃': 'Stock plan', '倉位': 'Cold storage', '入貨渠道': 'Suppliers', '人際同士氣': 'People & morale', '商業模式': 'Business model', '收入線流程': 'Revenue lines', '一張單': 'One order', '點計': 'How it is calculated', '信用風險': 'Credit risk', '數期縮到 7 日': 'Shorten terms to 7 days', '改現金交收': 'Cash on delivery', '信貸上限': 'Credit limit', '還原': 'Undo' };
const EN_R = [[/^第 (\d+) 週$/, 'Week $1'], [/^第 (\d+)／(\d+) 週$/, 'Week $1 / $2'], [/^(\d+) 間客$/, '$1 customers'], [/^(\d+) 人$/, '$1 staff'], [/^(\d+) 架$/, '$1 trucks'], [/^(\d+) 小時$/, '$1 h'], [/^每週 ([\d.]+) 小時$/, '$1 h/week'], [/^用 L(\d) · (\$[\d,.k萬]+)$/, 'Use L$1 · $2'], [/^降 L(\d)$/, 'Down to L$1'], [/^停用$/, 'Disable'], [/^取消部署$/, 'Cancel deployment'], [/^(\d{4}) 年 (\d+) 月 (\d+) 日（星期(.)）(.*)$/, (m, y, mo, d, w, r) => d + '/' + mo + '/' + y + ' (' + { '一': 'Mon', '二': 'Tue', '三': 'Wed', '四': 'Thu', '五': 'Fri', '六': 'Sat', '日': 'Sun' }[w] + ')' + (r ? ' ' + zhOf(r) : '')], [/^仲有 (\d+) 週$/, '$1 weeks left'], [/^目標 · 仲有 (\d+) 週$/, 'Goal · $1 weeks left']];
const ZH_S = ZH_W.slice().sort((a, b) => b[0].length - a[0].length);
function zhOf(t) {
  if (!/[唔嘅咗喺係佢哋嘢咁啲邊嚟睇畀俾撳揀搵攞拎冇嗰呢乜咩啱仲點冚郁㗎喎囉嘞啦呀吖而聽尋琴朝識幾]/.test(t)) return t;
  const keep = []; let s = t; I18N_KEEP.forEach(w => { if (s.indexOf(w) >= 0) s = s.split(w).join('\u0001' + (keep.push(w) - 1) + '\u0002'); });
  ZH_S.forEach(p => { if (s.indexOf(p[0]) >= 0) s = s.split(p[0]).join(p[1]); });
  return s.replace(/\u0001(\d+)\u0002/g, (m, i) => keep[+i]);
}
function enOf(t) { const k = t.trim(); if (!k) return t; if (EN_D[k]) return t.replace(k, EN_D[k]); for (const r of EN_R) if (r[0].test(k)) return t.replace(k, k.replace(r[0], r[1])); return zhOf(t); }
function trOf(t) { return LANG === 'zh' ? zhOf(t) : LANG === 'en' ? enOf(t) : t; }
const I18N_O = new WeakMap(), I18N_A = ['title', 'data-tip', 'placeholder', 'aria-label'];
function i18nNode(n) {
  if (n.nodeType === 3) { const p = n.parentNode; if (!p || p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE') return; let o = I18N_O.get(n); if (!o || (n.nodeValue !== o.t)) o = { o: n.nodeValue }; const t = LANG === 'yue' ? o.o : trOf(o.o); o.t = t; I18N_O.set(n, o); if (n.nodeValue !== t) n.nodeValue = t; return; }
  if (n.nodeType !== 1 || n.nodeName === 'SCRIPT' || n.nodeName === 'STYLE' || n.nodeName === 'CANVAS') return;
  I18N_A.forEach(a => { if (!n.hasAttribute(a)) return; const k = 'i18n' + a.replace('-', ''), v = n.getAttribute(a); if (n.dataset[k + 't'] !== v) n.dataset[k] = v; const t = LANG === 'yue' ? n.dataset[k] : trOf(n.dataset[k]); n.dataset[k + 't'] = t; if (v !== t) n.setAttribute(a, t); });
  for (let c = n.firstChild; c; c = c.nextSibling) i18nNode(c);
}
let I18N_BUSY = 0;
const I18N_OBS = new MutationObserver(ms => { if (I18N_BUSY) return; I18N_BUSY = 1; try { ms.forEach(m => { if (m.type === 'characterData') i18nNode(m.target); else if (m.type === 'attributes') { if (!/^data-i18n/.test(m.attributeName)) i18nNode(m.target); } else m.addedNodes.forEach(i18nNode); }); } finally { I18N_BUSY = 0; } });
function i18nStart() { if (LANG !== 'yue') { I18N_BUSY = 1; i18nNode(document.body); I18N_BUSY = 0; } I18N_OBS.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: I18N_A }); document.documentElement.lang = LANG === 'en' ? 'en' : 'zh-HK'; }
function langSet(l) { LANG = l; try { localStorage.setItem('aiws_lang', l); } catch (e) { } I18N_BUSY = 1; i18nNode(document.body); I18N_BUSY = 0; document.documentElement.lang = l === 'en' ? 'en' : 'zh-HK'; }
function langHTML() { return '<div class="sndrow"><span>語言</span><span class="seg">' + [['yue', '粵語'], ['zh', '書面語'], ['en', 'English']].map(x => '<button data-act="lang" data-v="' + x[0] + '" aria-pressed="' + (LANG === x[0]) + '">' + x[1] + '</button>').join('') + '</span></div>' + (LANG === 'en' ? '<p class="hint">English covers the main interface; other text shows in written Chinese.</p>' : ''); }
Object.assign(ACT, { lang: v => { langSet(v); const m = document.getElementById('modal'); if (m.classList.contains('show')) modal(settingsHTML()); } });
i18nStart();

/* v0.31.0：AI 模型用邊種（商用大模型／平價模型 API／自建開源模型）、建置費調低、對手減價改合理、隧道費顯示
   用戶：「ai 月費和建制費沒那麽貴吧，簡單的工作交給deepseek 等就好，還有開源的可以建制（付個初始費用和電費就好）。此外，外面的供應商降價，憑什麽。有通貨膨脹的」
   數值喺 p_depts.js（`AI_SRC`、`LLM_SHARE`、建置費 ×0.6），引擎 `aiFeeOf`、`aiFee`、`errE`、`needX.ord` */
function aiSrcFee(k) { const s = G.s, k0 = s.aiSrc, o = (s.hist[s.hist.length - 1] || {}).orders || 0; s.aiSrc = k; const f = aiFee(s, o); s.aiSrc = k0; return f; }
function aiSrcHTML() { const s = G.s, cur = s.aiSrc || 'pro', on = aiOnN(s);
  const D = { pro: { pro: ['最準：手寫單、相片、廣東話語音、夾雜英文貨名都讀得最好', '有供應商保養同更新'], con: ['模型按用量收費，單多就貴', '資料要傳去海外伺服器（要客同意，《私隱條例》）'] },
    cheap: { pro: ['模型部分大約一成價錢（估）', '中文文字、簡單對單、擬訊息夠用'], con: ['手寫相片同廣東話語音差少少：收單錯單多約一成（估）', '資料傳去供應商伺服器（例如 DeepSeek 伺服器喺內地），酒店、機構客可能唔接受，要睇合約'] },
    local: { pro: ['冇用量費；連埋自己裝 n8n、Odoo 社群版，軟件訂閱少約四分一（估）', '資料唔出公司，私隱最穩陣'], con: ['一次過買機約 ' + fmt$(AI_SRC.local.hw) + '（一部有大顯示卡嘅電腦，估），每月電費約 ' + fmt$(AI_SRC.local.elec), '要人睇住：每星期約 ' + AI_SRC.local.maint + ' 個鐘（計入文員）；壞機要自己搞', '開源模型細啲：讀手寫同語音最弱，收單錯單多約兩成半（估）'] } };
  return '<div class="stcard aisrc"><b>AI 模型用邊種</b><p class="hint">月費入面有兩部分：模型用量（讀單、擬訊息、分析）同軟件訂閱（WhatsApp 平台、CRM、庫存、路線軟件）。換模型只改到模型嗰部分；收單錯單會跟模型準唔準變。' + (on ? '' : '而家未有 L2 或以上嘅 AI 崗位，揀咗之後部署先生效。') + '</p><div class="evopts">' +
    ['pro', 'cheap', 'local'].map(k => { const A = AI_SRC[k], d = D[k], f = aiSrcFee(k);
      return '<button class="evopt' + (cur === k ? ' now' : '') + '" data-act="aiSrc" data-v="' + k + '"><b>' + A.n + (cur === k ? '（而家）' : '') + '</b><small>' + A.eg + '</small><span class="num">AI 月費約 ' + fmt$(Math.round(f)) + (k === 'local' && !s.aiHW ? ' ＋ 買機 ' + fmt$(A.hw) : '') + '</span><ul class="pc2">' + d.pro.map(x => '<li class="pro">＋ ' + x + '</li>').join('') + d.con.map(x => '<li class="con">－ ' + x + '</li>').join('') + '</ul></button>'; }).join('') + '</div></div>'; }
const _aiBody31 = PBODY.ai; PBODY.ai = sub => { const h = _aiBody31(sub); return !sub || sub === 'ov' ? aiSrcHTML() + h : h; };
ACT.aiSrc = v => { const s = G.s; if (!AI_SRC[v] || (s.aiSrc || 'pro') === v) return;
  if (v === 'local' && !s.aiHW) { oneOff(s, -AI_SRC.local.hw, '自建 AI 模型電腦（一次過，估）'); s.aiHW = 1; }
  s.aiSrc = v; glog('AI 模型改用' + AI_SRC[v].n + '（' + AI_SRC[v].eg + '）：月費約 ' + fmt$(Math.round(aiSrcFee(v))) + '，下星期一起計', 'ai', { toast: 1 }); renderPanel(); };

/* 對手減價：一成太誇張（批發毛利得一成幾，減一成即係蝕本），改做新客優惠：指定幾類貨平 3–5%，有原因、有期限（估） */
{ const ev = EVN.rival, mk = ev.make; ev.make = function () { const m = mk.apply(this, arguments); if (!m || m.t !== '連鎖批發商減價') return m;
  const r = grng(G.day * 31)(), why = [['凍肉同米油', '佢有自己嘅直接入口貨櫃，量大入貨平，加上總公司貼錢搶市場'], ['凍肉', '佢今季簽咗大批巴西凍雞翼同凍豬，攤落每箱平啲，想快啲出貨騰倉'], ['乾貨同醬料', '佢同大品牌簽咗年度合約有回贈，用回贈做新客優惠']][Math.floor(r * 3)];
  m.t = '連鎖批發商新客優惠'; m.b = '鴻昌連鎖食材喺你嗰區搞新客優惠：' + why[0] + '頭三個月平 3 至 5%（' + why[1] + '）。通脹之下佢唔會長期咁平，但有熟客問你跟唔跟。';
  m.ai = '定價崗位（增加收入）可以按每間客嘅歷史同毛利，建議邊啲客、邊幾類貨值得跟價，唔使全部減。';
  if (m.o && m.o[0]) { m.o[0].l = '嗰幾類貨跟減兩個百分點'; m.o[0].pro = '大部分客留低，三個月後還原'; m.o[0].con = '毛利跌'; const f0 = m.o[0].f; m.o[0].f = () => { G.s.pmBack = { v: G.s.pm, w: G.s.week + 13 }; G.s.pm *= 0.99; tmpAdd('churn', 0.96, 13); return '嗰幾類貨跟減兩個百分點（成間公司平均約一個百分點），三個月後還原。'; }; }
  if (m.o && m.o[1]) m.o[1].l = '唔減，講服務、準時同數期';
  return m; }; }

/* 考試範圍與節次：老師填報與總表。
   API 為空字串時，資料只存在這個瀏覽器（管理員代填）；填入 Apps Script 網址後，改為全校共用。 */
(function(){
'use strict';
var API='https://script.google.com/macros/s/AKfycbyQtNEvn-eFhSFXf7rv41bShYgeYTGcoviJuTnv5UXEwF8ynDO6iRwVi2l81C423tOkiw/exec';   // 共用儲存（Google Apps Script 網頁應用程式）
var CN=['','一','二','三','四','五','六'];
var SUBJ=[{k:'ch',n:'國語'},{k:'en',n:'英語'},{k:'ma',n:'數學'},{k:'sc',n:'自然與生活科技'},{k:'so',n:'社會'}];
var EXAMS={'final-115-1':{name:'115學年度第一學期 期末評量',days:['2027-01-11','2027-01-12','2027-01-13','2027-01-14','2027-01-15'],periods:7}};
var PAPERS=[],PBY={};
for(var g=1;g<=6;g++)SUBJ.forEach(function(sj){if(g<=2&&sj.k!=='ch'&&sj.k!=='ma')return;var p={id:'g'+g+sj.k,g:g,k:sj.k,sn:sj.n,name:CN[g]+'年級 '+sj.n};PAPERS.push(p);PBY[p.id]=p});

function wd(d){var p=d.split('-');return '日一二三四五六'.charAt(new Date(Date.UTC(+p[0],+p[1]-1,+p[2])).getUTCDay())}
var MON={Jan:1,Feb:2,Mar:3,Apr:4,May:5,Jun:6,Jul:7,Aug:8,Sep:9,Oct:10,Nov:11,Dec:12};
function normDate(v){ // 試算表可能把日期存成日期格式，統一轉回 yyyy-MM-dd
 v=String(v||'');if(/^\d{4}-\d{2}-\d{2}$/.test(v))return v;
 var m=/^\w{3} (\w{3}) (\d{1,2}) (\d{4})/.exec(v);if(m&&MON[m[1]])return m[3]+'-'+('0'+MON[m[1]]).slice(-2)+'-'+('0'+m[2]).slice(-2);
 var d=new Date(v);if(!isNaN(d.getTime())){var p={};new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d).forEach(function(x){p[x.type]=x.value});return p.year+'-'+p.month+'-'+p.day}
 return v}
function md(d){var p=d.split('-');return (+p[1])+'/'+(+p[2])+'(週'+wd(d)+')'}
function el(tag,p){var e=document.createElement(tag);p=p||{};for(var k in p){var v=p[k];if(k==='class')e.className=v;else if(k==='text')e.textContent=v;else if(k.slice(0,2)==='on')e.addEventListener(k.slice(2),v);else if(v===true)e.setAttribute(k,'');else if(v!==false&&v!=null)e.setAttribute(k,v)}
 for(var i=2;i<arguments.length;i++){var c=arguments[i];if(c==null||c===false)continue;if(Array.isArray(c)){c.forEach(function(x){e.appendChild(x)});continue}e.appendChild(typeof c==='string'?document.createTextNode(c):c)}return e}
function tstr(iso){try{var p={};new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso)).forEach(function(x){p[x.type]=x.value});return p.month+'-'+p.day+' '+p.hour+':'+p.minute}catch(e){return ''}}

/* ---------- 共用檢查（伺服器端 Code.gs 有同一組規則） ---------- */
function check(cfg,plans,pid,date,period,span,range){
 var p=PBY[pid];if(!p)return '找不到這張考卷。';
 if(!range||!String(range).trim())return '請填考試範圍。';
 if(String(range).length>200)return '考試範圍請在 200 字以內。';
 if(cfg.days.indexOf(date)<0)return '請選評量週內的日期。';
 period=+period;span=+span;
 if(!(period>=1&&period<=cfg.periods))return '節次請選 1 到 '+cfg.periods+'。';
 if(!(span>=1&&span<=2))return '連續節數請選 1 或 2。';
 if(period+span-1>cfg.periods)return '連續節數超過當天最後一節。';
 for(var id in plans){var o=plans[id];if(id===pid||!o||!o.date)continue;var q=PBY[id];if(!q||q.g!==p.g||o.date!==date)continue;
  var a1=period,a2=period+span-1,b1=+o.period,b2=+o.period+(+o.span||1)-1;
  if(a1<=b2&&b1<=a2)return CN[p.g]+'年級 '+md(date)+' 第 '+b1+(b2>b1?'~'+b2:'')+' 節已排「'+q.sn+'」，同一年級同時間只能考一科。'}
 return ''}

/* ---------- 儲存層 ---------- */
function localKey(ex){return 'jiaojuan-plans-'+ex}
async function loadPlans(ex){
 if(API){var r=await fetch(API+(API.indexOf('?')<0?'?':'&')+'exam='+encodeURIComponent(ex));var j=await r.json();if(!j.ok)throw new Error(j.error||'讀取失敗');var m={};(j.plans||[]).forEach(function(x){x.date=normDate(x.date);m[x.pid]=x});return {plans:m,now:j.now}}
 try{var d=JSON.parse(localStorage.getItem(localKey(ex))||'{}');return {plans:d.plans||{},now:null}}catch(e){return {plans:{},now:null}}}
async function post(body){var r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body)});var j=await r.json();if(!j.ok)throw new Error(j.error||'儲存失敗');return j}
function saveLocal(ex,plans){localStorage.setItem(localKey(ex),JSON.stringify({plans:plans}))}

/* ---------- 樣式 ---------- */
var css=''+
'.pl{display:flex;flex-direction:column;gap:18px}'+
'.pl .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}'+
'.pl .sel,.pl .txt{background:var(--panel,#131D18);border:1px solid var(--line,#25352C);border-radius:6px;padding:8px 12px;min-height:44px;color:inherit;font:inherit}'+
'.pl textarea.txt{width:100%;min-height:84px;resize:vertical}'+
'.pl label{font-size:13px;color:var(--mute,#93A89B)}'+
'.pl .fld{display:flex;flex-direction:column;gap:4px}'+
'.pl .panel{border:1px solid var(--line,#25352C);border-radius:6px;background:var(--panel,#131D18);padding:16px;display:flex;flex-direction:column;gap:12px}'+
'.pl .panel h2{margin:0;font-size:18px}'+
'.pl .b{background:var(--panel2,#18251E);border:1px solid var(--line,#25352C);border-radius:6px;padding:8px 14px;min-height:44px;color:inherit;font:inherit;cursor:pointer}'+
'.pl .b:hover{border-color:var(--mute,#93A89B)}.pl .b:disabled{opacity:.5;cursor:default}'+
'.pl .b.pri{background:var(--accent,#6EE7B7);color:#06281C;border-color:var(--accent,#6EE7B7);font-weight:700}'+
'.pl .b.sm{min-height:36px;padding:4px 10px;font-size:13px}.pl .b.dng{border-color:var(--bad,#FF8F80);color:var(--bad,#FF8F80)}'+
'.pl .m{padding:10px 14px;border-radius:6px;border:1px solid var(--warn,#F2B54A);color:var(--warn,#F2B54A);font-size:14px}'+
'.pl .m.err{border-color:var(--bad,#FF8F80);color:var(--bad,#FF8F80)}.pl .m.ok{border-color:var(--accent,#6EE7B7);color:var(--accent,#6EE7B7)}'+
'.pl .mute{color:var(--mute,#93A89B)}.pl .note{font-size:13px;color:var(--mute,#93A89B)}'+
'.pl .day{border:1px solid var(--line,#25352C);border-radius:6px;background:var(--panel,#131D18);overflow-x:auto}'+
'.pl .day h3{margin:0;padding:12px 14px;font-size:16px;border-bottom:1px solid var(--line,#25352C)}'+
'.pl table{border-collapse:collapse;width:100%;min-width:900px}'+
'.pl th{font-size:13px;font-weight:500;color:var(--mute,#93A89B);text-align:left;padding:8px 10px;border-bottom:1px solid var(--line,#25352C);white-space:nowrap}'+
'.pl td{padding:6px 8px;border-bottom:1px solid #1B2720;vertical-align:top;font-size:13px;width:14%}'+
'.pl td.p{width:56px;font-family:var(--mono,monospace);color:var(--mute,#93A89B);vertical-align:middle}'+
'.pl .slot{border-radius:4px;background:#1F5C47;color:#E8FFF5;padding:4px 8px;min-height:40px;display:flex;flex-direction:column;gap:2px}'+
'.pl .slot b{font-size:13px}.pl .slot span{font-size:12px;opacity:.9;overflow-wrap:anywhere}'+
'.pl .slot.lock{background:#2B3F68;color:#E6EEFF}'+
'.pl .slot.cont{background:#17493A;opacity:.85}'+
'.pl .empty{color:#3C5246;text-align:center}'+
'.pl .bar{height:10px;border-radius:5px;background:#0F1814;overflow:hidden}.pl .bar i{display:block;height:100%;background:var(--accent,#6EE7B7)}'+
'.pl .chips{display:flex;flex-wrap:wrap;gap:6px}'+
'.pl .chip{border:1px solid var(--warn,#F2B54A);color:var(--warn,#F2B54A);border-radius:4px;padding:2px 8px;font-size:13px}'+
'.pl .tbl{overflow-x:auto}.pl .tbl table{min-width:640px}.pl .tbl td{width:auto;font-size:14px}'+
'@media (prefers-reduced-motion:reduce){.pl *{transition:none!important}}';
(function(){var s=document.createElement('style');s.textContent=css;document.head.appendChild(s)})();

/* ---------- 掛載 ---------- */
var STATE={};
function mount(root,opt){
 var ex=opt.exam,cfg=EXAMS[ex];
 root.textContent='';
 if(!cfg){root.appendChild(el('div',{class:'pl'},el('div',{class:'m',text:'這場考試還沒有設定考試週的日期與節次，請聯絡管理員。'})));return}
 var S=STATE[ex]||(STATE[ex]={plans:{},loaded:false,err:'',msg:'',busy:false,form:{g:0,k:'',date:'',period:'',span:'1',range:'',u1:'',u2:'',note:''},arm:null,code:'',ts:0,now:null});
 try{S.code=S.code||sessionStorage.getItem('jiaojuan-admincode')||''}catch(e){}
 var admin=opt.mode==='admin';
 var wrap=el('div',{class:'pl'});root.appendChild(wrap);
 function redraw(){if(root.isConnected!==false)mount(root,opt)}
 function refresh(force){
  if(S.busy&&!force)return;
  S.busy=true;
  loadPlans(ex).then(function(r){S.plans=r.plans;S.now=r.now;S.loaded=true;S.rerr='';S.ts=Date.now()}).catch(function(e){S.rerr='讀取失敗：'+(e&&e.message?e.message:e)+'。'}).then(function(){S.busy=false;redraw()})}
 if(!S.loaded&&!S.busy)refresh(true);
 else if(Date.now()-S.ts>30000&&!S.busy)refresh(true);

 /* 說明列 */
 var shared=!!API;
 if(!shared&&!admin){wrap.appendChild(el('div',{class:'m',text:'管理員還沒有開通共用填報，現在無法填寫。'}));return}
 wrap.appendChild(el('div',{class:'note',text:shared?'資料存放在學校共用的 Google 試算表，每筆都有伺服器記錄的時間。':'目前是本機模式：資料只存在這個瀏覽器，由管理員代填。要讓老師自己填，請先接上共用儲存。'}));
 if(S.rerr)wrap.appendChild(el('div',{class:'m err',role:'alert',text:S.rerr}));
 if(S.err)wrap.appendChild(el('div',{class:'m err',role:'alert',text:S.err}));
 if(S.msg)wrap.appendChild(el('div',{class:'m ok',role:'status',text:S.msg}));
 if(!S.loaded){wrap.appendChild(el('div',{class:'note',text:'載入中…'}));return}

 /* 進度 */
 var filled=PAPERS.filter(function(p){return S.plans[p.id]&&S.plans[p.id].date}).length;
 wrap.appendChild(el('div',{class:'panel'},el('h2',{text:'填報進度　'+filled+' / '+PAPERS.length+' 張'}),
  el('div',{class:'bar','aria-hidden':'true'},el('i',{style:'width:'+Math.round(filled/PAPERS.length*100)+'%'}))));

 /* 填寫表單 */
 var f=S.form;
 var gsel=el('select',{class:'sel',id:'pl-g','aria-label':'年級'},el('option',{value:'0',text:'請選年級'}),[1,2,3,4,5,6].map(function(g){return el('option',{value:String(g),text:CN[g]+'年級'})}));gsel.value=String(f.g);
 var ksel=el('select',{class:'sel',id:'pl-k','aria-label':'科目'},el('option',{value:'',text:'請選科目'}),PAPERS.filter(function(p){return p.g===f.g}).map(function(p){return el('option',{value:p.k,text:p.sn})}));ksel.value=f.k;
 gsel.addEventListener('change',function(){f.g=+gsel.value;f.k='';loadForm(S);redraw()});
 ksel.addEventListener('change',function(){f.k=ksel.value;loadForm(S);redraw()});
 var panel=el('section',{class:'panel','aria-label':'填寫考試範圍與節次'},el('h2',{text:'填寫我的考試範圍與節次'}),
  el('div',{class:'row'},el('div',{class:'fld'},el('label',{for:'pl-g',text:'年級'}),gsel),el('div',{class:'fld'},el('label',{for:'pl-k',text:'科目'}),ksel)));
 var pid=f.g&&f.k?'g'+f.g+f.k:'';
 if(pid){
  var cur=S.plans[pid],locked=cur&&cur.locked&&!admin;
  var dsel=el('select',{class:'sel',id:'pl-d','aria-label':'考試日期'},el('option',{value:'',text:'請選日期'}),cfg.days.map(function(d){return el('option',{value:d,text:md(d)})}));dsel.value=f.date;dsel.addEventListener('change',function(){f.date=dsel.value});
  var psel=el('select',{class:'sel',id:'pl-p','aria-label':'節次'},el('option',{value:'',text:'請選節次'}),Array.apply(null,Array(cfg.periods)).map(function(_,i){return el('option',{value:String(i+1),text:'第 '+(i+1)+' 節'})}));psel.value=f.period;psel.addEventListener('change',function(){f.period=psel.value});
  var ssel=el('select',{class:'sel',id:'pl-s','aria-label':'連續節數'},el('option',{value:'1',text:'1 節'}),el('option',{value:'2',text:'連續 2 節'}));ssel.value=f.span;ssel.addEventListener('change',function(){f.span=ssel.value});
  function usel(id,lab,val,ph,on){var opts=[el('option',{value:'',text:ph})];for(var u=1;u<=UNITS;u++)opts.push(el('option',{value:String(u),text:'第 '+u+' 單元'}));var sl=el('select',{class:'sel',id:id,'aria-label':lab},opts);sl.value=val;sl.addEventListener('change',function(){on(sl.value)});return sl}
  var u1s=usel('pl-u1','從第幾單元',f.u1,'請選單元',function(v){f.u1=v;if(!f.u2||+f.u2<+v)f.u2=v;redraw()});
  var u2s=usel('pl-u2','到第幾單元',f.u2,'請選單元',function(v){f.u2=v});
  var rng=el('input',{class:'sel',id:'pl-r',type:'text','aria-label':'補充說明（選填）',placeholder:'選填，例如：習作 25～40 頁、含複習',maxlength:'120'});rng.value=f.note;rng.addEventListener('input',function(){f.note=rng.value});
  panel.appendChild(el('div',{class:'row'},el('div',{class:'fld'},el('label',{for:'pl-d',text:'考試日期'}),dsel),el('div',{class:'fld'},el('label',{for:'pl-p',text:'節次'}),psel),el('div',{class:'fld'},el('label',{for:'pl-s',text:'連續節數'}),ssel)));
  panel.appendChild(el('div',{class:'row'},el('div',{class:'fld'},el('label',{for:'pl-u1',text:'考試範圍：從'}),u1s),el('div',{class:'fld'},el('label',{for:'pl-u2',text:'到'}),u2s)));
  panel.appendChild(el('div',{class:'fld'},el('label',{for:'pl-r',text:'補充說明（選填）'}),rng));
  if(cur&&cur.date)panel.appendChild(el('div',{class:'note',text:'目前已填：'+md(cur.date)+' 第 '+cur.period+(+cur.span>1?'~'+(+cur.period+ +cur.span-1):'')+' 節，最後更新 '+tstr(cur.updatedAt)+(cur.locked?'（已鎖定）':'')}));
  if(locked)panel.appendChild(el('div',{class:'m',text:'這張考卷已經由教務鎖定，不能再修改。需要更動請聯絡教務處。'}));
  panel.appendChild(el('div',{class:'row'},el('button',{class:'b pri',disabled:S.busy||locked,text:S.busy?'儲存中…':'儲存',onclick:function(){savePlan(S,ex,cfg,pid,admin,redraw)}})));
 }
 wrap.appendChild(panel);

 /* 尚未填寫 */
 var missing=PAPERS.filter(function(p){return !(S.plans[p.id]&&S.plans[p.id].date)});
 if(missing.length){var chips=el('div',{class:'chips'});missing.forEach(function(p){chips.appendChild(el('span',{class:'chip',text:p.name}))});
  wrap.appendChild(el('div',{class:'panel'},el('h2',{text:'還沒填的考卷（'+missing.length+'）'}),chips))}

 /* 每日總表 */
 cfg.days.forEach(function(d){
  var slots={};
  PAPERS.forEach(function(p){var o=S.plans[p.id];if(!o||o.date!==d)return;for(var i=0;i<(+o.span||1);i++)slots[(+o.period+i)+'_'+p.g]={p:p,o:o,first:i===0}});
  var tbl=el('table',{},el('thead',{},el('tr',{},[el('th',{text:'節次',scope:'col'})].concat([1,2,3,4,5,6].map(function(g){return el('th',{text:CN[g]+'年級',scope:'col'})})))));
  var tb=el('tbody');
  for(var per=1;per<=cfg.periods;per++){var tr=el('tr',{},el('td',{class:'p',text:'第 '+per+' 節'}));
   for(var g=1;g<=6;g++){var sl=slots[per+'_'+g];
    tr.appendChild(el('td',{},sl?el('div',{class:'slot'+(sl.o.locked?' lock':'')+(sl.first?'':' cont'),title:sl.p.sn+'：'+sl.o.range},el('b',{text:sl.p.sn+(sl.first?'':'（續）')}),sl.first?el('span',{text:sl.o.range}):null):el('div',{class:'empty',text:'·'})))}
   tb.appendChild(tr)}
  tbl.appendChild(tb);
  wrap.appendChild(el('section',{class:'day','aria-label':md(d)+' 考試安排'},el('h3',{text:md(d)}),tbl))});

 /* 管理員工具 */
 if(admin){
  var code=el('input',{class:'txt',type:'password',id:'pl-code','aria-label':'管理碼',placeholder:'管理碼（只存在這次瀏覽）',value:S.code,autocomplete:'off'});
  code.addEventListener('input',function(){S.code=code.value;try{sessionStorage.setItem('jiaojuan-admincode',S.code)}catch(e){}});
  var ap=el('section',{class:'panel','aria-label':'管理員工具'},el('h2',{text:'管理員工具'}));
  if(shared)ap.appendChild(el('div',{class:'row'},el('div',{class:'fld'},el('label',{for:'pl-code',text:'管理碼（鎖定、解鎖、清除時使用）'}),code)));
  var t=el('table',{},el('thead',{},el('tr',{},['考卷','日期與節次','範圍','更新時間','狀態','操作'].map(function(h){return el('th',{text:h,scope:'col'})}))));
  var tb2=el('tbody');
  PAPERS.forEach(function(p){var o=S.plans[p.id];
   var ops=el('div',{class:'row'});
   if(o&&o.date){
    ops.appendChild(el('button',{class:'b sm',disabled:S.busy,text:o.locked?'解除鎖定':'鎖定',onclick:function(){adminAct(S,ex,p.id,'setLock',{locked:!o.locked},redraw)}}));
    var armed=S.arm===p.id;ops.appendChild(el('button',{class:'b sm dng',disabled:S.busy,text:armed?'再按一次確認清除':'清除排定',onclick:function(){if(armed){S.arm=null;adminAct(S,ex,p.id,'clearPlan',{},redraw)}else{S.arm=p.id;redraw()}}}))}
   tb2.appendChild(el('tr',{},el('td',{text:p.name}),el('td',{text:o&&o.date?md(o.date)+' 第 '+o.period+(+o.span>1?'~'+(+o.period+ +o.span-1):'')+' 節':'—'}),el('td',{class:'mute',text:o&&o.range?o.range:'—'}),el('td',{class:'mute',text:o&&o.updatedAt?tstr(o.updatedAt):'—'}),el('td',{text:!o||!o.date?'未填':(o.locked?'已鎖定':'已填')}),el('td',{},ops)))});
  t.appendChild(tb2);ap.appendChild(el('div',{class:'tbl'},t));
  ap.appendChild(el('button',{class:'b',style:'align-self:flex-start',text:'重新整理資料',onclick:function(){refresh(true)}}));
  wrap.appendChild(ap)}
}
var UNITS=12;
function parseRange(r){var m=/^第 (\d+) 單元(?: 到 第 (\d+) 單元)?(?:｜([\s\S]*))?$/.exec(String(r||''));if(m)return{u1:m[1],u2:m[2]||m[1],note:m[3]||''};return{u1:'',u2:'',note:String(r||'')}}
function buildRange(f){if(!f.u1)return'';var u1=+f.u1,u2=+(f.u2||f.u1);var t='第 '+u1+' 單元'+(u2>u1?' 到 第 '+u2+' 單元':'');var n=String(f.note||'').trim();return n?t+'｜'+n:t}
function loadForm(S){var f=S.form;f.date='';f.period='';f.span='1';f.range='';f.u1='';f.u2='';f.note='';if(!f.g||!f.k)return;var o=S.plans['g'+f.g+f.k];if(o&&o.date){f.date=o.date;f.period=String(o.period);f.span=String(o.span||1);f.range=o.range||'';var pr=parseRange(f.range);f.u1=pr.u1;f.u2=pr.u2;f.note=pr.note}}

async function savePlan(S,ex,cfg,pid,admin,redraw){
 var f=S.form;S.err='';S.msg='';
 if(!f.u1){S.err='請選考試範圍（從第幾單元）。';redraw();return}
 if(f.u2&&+f.u2<+f.u1){S.err='「到」的單元不能比「從」的單元小。';redraw();return}
 f.range=buildRange(f);
 var e=check(cfg,S.plans,pid,f.date,f.period,f.span,f.range);
 if(e){S.err=e;redraw();return}
 S.busy=true;redraw();
 try{
  var cur=S.plans[pid],now=new Date().toISOString();
  if(API){var j=await post({action:'savePlan',exam:ex,pid:pid,date:f.date,period:+f.period,span:+f.span,range:f.range.trim(),baseVer:cur?cur.ver:0,code:admin?S.code:''});j.plan.date=normDate(j.plan.date);S.plans[pid]=j.plan;S.msg='已儲存 '+PBY[pid].name+'。伺服器記錄時間 '+tstr(j.plan.updatedAt)+'。'}
  else{S.plans[pid]={pid:pid,date:f.date,period:+f.period,span:+f.span,range:f.range.trim(),locked:cur?!!cur.locked:false,updatedAt:now,ver:(cur?cur.ver:0)+1};saveLocal(ex,S.plans);S.msg='已儲存 '+PBY[pid].name+'。'}
 S.ts=Date.now();
 }catch(x){S.err=(x&&x.message?x.message:String(x));S.ts=0}
 S.busy=false;redraw()}
async function adminAct(S,ex,pid,action,extra,redraw){
 S.err='';S.msg='';S.busy=true;redraw();
 try{
  if(API){var body=Object.assign({action:action,exam:ex,pid:pid,code:S.code},extra);var j=await post(body);if(action==='clearPlan')delete S.plans[pid];else{j.plan.date=normDate(j.plan.date);S.plans[pid]=j.plan}S.msg='已完成。'}
  else{if(action==='clearPlan')delete S.plans[pid];else if(S.plans[pid])S.plans[pid].locked=!!extra.locked;saveLocal(ex,S.plans);S.msg='已完成。'}
 }catch(x){S.err=(x&&x.message?x.message:String(x))}
 S.busy=false;redraw()}

window.Plans={mount:mount,PAPERS:PAPERS,EXAMS:EXAMS,hasApi:function(){return !!API}};
})();

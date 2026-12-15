const $=id=>document.getElementById(id);
const blank=()=>({version:1,title:'未命名活動',schedule:[],budget:[],people:[],shifts:[],notes:[]});
let state=blank(),revision=0;
const storage='eventpilotWorkspaceV1';
const minutes=t=>{const [h,m]=t.split(':').map(Number);return h*60+m};
const tags=s=>String(s||'').split(/[,，、]/).map(x=>x.trim()).filter(Boolean);
const money=n=>Number(n).toLocaleString('zh-TW');
const notice=s=>$('notice').textContent=s;
const key=()=>crypto.randomUUID();
function validTime(r){return /^\d{4}-\d{2}-\d{2}$/.test(r.date)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(r.from)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(r.to)&&r.from<r.to}
function validate(s){
 if(!s||s.version!==1||typeof s.title!=='string'||!s.title.trim())throw Error('活動名稱或格式不符');
 for(const k of ['schedule','budget','people','shifts','notes'])if(!Array.isArray(s[k]))throw Error('缺少 '+k);
 for(const k of ['schedule','people','shifts'])for(const r of s[k]){
  if(typeof r.name!=='string'||!r.name.trim()||!validTime(r))throw Error('請檢查名稱、日期與時間');
  if(k==='schedule'&&typeof r.venue!=='string')throw Error('缺少場地');
  if(k!=='schedule'&&!Array.isArray(r.skills))throw Error('技能格式錯誤');
  if(k==='shifts'&&(!Number.isSafeInteger(r.needed)||r.needed<1||r.needed>100))throw Error('需求人數錯誤');
 }
 for(const r of s.budget)if(typeof r.name!=='string'||!Number.isSafeInteger(r.planned)||r.planned<0||(r.actual!==null&&(!Number.isSafeInteger(r.actual)||r.actual<0)))throw Error('預算格式錯誤');
 if(!s.notes.every(n=>typeof n==='string'))throw Error('備註格式錯誤');
 return s;
}
function save(){
 revision++;$('answer').textContent='';$('ai-status').textContent='';
 try{localStorage.setItem(storage,JSON.stringify(state))}catch{notice('無法儲存至瀏覽器，請匯出備份。')}
 render();
}
function calculate(s){
 const issues=[],assigned=[],missing=[];
 for(let i=0;i<s.schedule.length;i++)for(let j=i+1;j<s.schedule.length;j++){
  const a=s.schedule[i],b=s.schedule[j];
  if(a.date===b.date&&a.venue.trim().toLowerCase()===b.venue.trim().toLowerCase()&&a.from<b.to&&b.from<a.to)
   issues.push(a.name+'與'+b.name+'共用 '+a.venue+'，時段重疊。');
 }
 const candidates=r=>[...new Set(s.people.filter(p=>p.date===r.date&&p.from<=r.from&&p.to>=r.to&&(!r.skills.length||r.skills.some(t=>p.skills.includes(t)))).map(p=>p.name))];
 const ordered=[...s.shifts].sort((a,b)=>candidates(a).length-a.needed-(candidates(b).length-b.needed)||a.date.localeCompare(b.date)||a.from.localeCompare(b.from));
 for(const r of ordered){
  let count=0;
  for(const name of candidates(r)){
   if(count>=r.needed)break;
   if(assigned.some(a=>a.name===name&&a.date===r.date&&a.from<r.to&&r.from<a.to))continue;
   assigned.push({name,station:r.name,date:r.date,from:r.from,to:r.to});count++;
  }
  if(count<r.needed)missing.push(r.name+' '+r.date+' '+r.from+' 缺 '+(r.needed-count)+' 人');
 }
 const planned=s.budget.reduce((n,r)=>n+r.planned,0);
 const complete=s.budget.length>0&&s.budget.every(r=>r.actual!==null);
 const actual=complete?s.budget.reduce((n,r)=>n+r.actual,0):null;
 return {issues,assigned,missing,planned,actual};
}
function summary(){
 const r=calculate(state);
 return ['活動：'+state.title,
 '時段重疊：'+(r.issues.join('；')||(state.schedule.length?'未發現同場地重疊':'待輸入時段')),
 '已指派 '+r.assigned.length+' 班位。'+(r.missing.length?'缺額：'+r.missing.join('；'):(state.shifts.length?'目前需求均已指派。':'待輸入工作站需求。')),
 '預算 '+money(r.planned)+' 元。'+(r.actual===null?'實支待補。':'實支 '+money(r.actual)+' 元，'+(r.actual>r.planned?'超支 '+money(r.actual-r.planned):'餘額 '+money(r.planned-r.actual))+' 元。'),
 ...state.notes.map(n=>'備註：'+n)].join('\n');
}
function row(parent,label,remove,edit){
 const div=document.createElement('div');div.className='row';
 const span=document.createElement('span');span.textContent=label;div.append(span);
 const actions=document.createElement('div');const e=document.createElement('button');e.textContent='修改';e.onclick=edit;const b=document.createElement('button');b.textContent='刪除';b.onclick=remove;actions.append(e,b);div.append(actions);parent.append(div);
}
let editing=null;
const forms={schedule:'schedule-form',budget:'budget-form',people:'person-form',shifts:'shift-form'};
function editRow(k,i){
 const form=$(forms[k]),r=state[k][i];
 for(const [name,value] of Object.entries(r)){const field=form.elements.namedItem(name);if(field)field.value=Array.isArray(value)?value.join(', '):(value??'')}
 editing={k,i};tab(k==='people'||k==='shifts'?'staff':'project');form.scrollIntoView({block:'center'});notice('修改欄位後按原本的新增按鈕儲存。');
}
function render(){
 $('title').value=state.title;
 for(const [k,id] of [['schedule','schedule-list'],['budget','budget-list'],['people','person-list'],['shifts','shift-list']]){
  const el=$(id);el.replaceChildren();
  state[k].forEach((r,i)=>{
   const label=k==='budget'?r.name+'　預算 '+money(r.planned)+' / 實支 '+(r.actual===null?'待確認':money(r.actual)):
    r.name+'　'+r.date+' '+r.from+'–'+r.to+'　'+(k==='schedule'?r.venue:(r.skills.join('、')||'不限技能')+(k==='shifts'?'　需求 '+r.needed+' 人':''));
   row(el,label,()=>{if(editing){editing=null;Object.values(forms).forEach(f=>$(f).reset())}state[k].splice(i,1);save()},()=>editRow(k,i));
  });
 }
 const out=$('results');out.replaceChildren();
 const r=calculate(state);
 for(const [title,lines,warn] of [
  ['時程',r.issues.length?r.issues:[state.schedule.length?'未發現同場地重疊':'待輸入活動時段'],!!r.issues.length],
  ['人力', [...r.assigned.map(a=>a.date+' '+a.from+'–'+a.to+' '+a.station+'　'+a.name),...r.missing,...(!state.shifts.length?['待輸入工作站需求']:[])],!!r.missing.length],
  ['預算',['預算 '+money(r.planned)+' 元',r.actual===null?'實支尚未填齊':'實支 '+money(r.actual)+' 元，差額 '+money(r.actual-r.planned)+' 元'],r.actual!==null&&r.actual>r.planned]
 ]){
  const box=document.createElement('div');box.className='result'+(warn?' warn':'');
  const h=document.createElement('strong');h.textContent=title;box.append(h);
  for(const l of lines){const p=document.createElement('p');p.textContent=l;box.append(p)}out.append(box);
 }
 $('prompt').textContent=promptText();
}
function promptText(){return '請用繁體中文為活動總召整理交接建議。審查重點：'+$('focus').value+'。只寫現況、風險、下一步三行。依據下列試算，未知事項請寫待確認，勿虛構人名。\n'+summary()}
function tab(id){
 for(const p of ['project','staff','handoff'])$(p).hidden=p!==id;
 document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-current',b.dataset.tab===id?'step':'false'));
 if(id==='handoff')render();
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
document.querySelectorAll('[data-next]').forEach(b=>b.onclick=()=>tab(b.dataset.next));
$('identity').onsubmit=e=>{e.preventDefault();state.title=$('title').value.trim()||'未命名活動';save();notice('名稱已儲存。')};
for(const [form,k] of [['schedule-form','schedule'],['budget-form','budget'],['person-form','people'],['shift-form','shifts']]){
 $(form).onsubmit=e=>{
  e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));
  d.name=d.name.trim();if(!d.name){notice('請填寫名稱。');return}
  if(k==='budget'){d.planned=Number(d.planned);d.actual=d.actual===''?null:Number(d.actual)}
  if(k==='people'||k==='shifts')d.skills=tags(d.skills);
  if(k==='shifts')d.needed=Number(d.needed);
  if(k!=='budget'&&!validTime(d)){notice('結束時間須晚於開始時間，跨日請拆開輸入。');return}
  const next=structuredClone(state);if(editing&&editing.k===k)next[k][editing.i]=d;else next[k].push(d);
  try{validate(next);state=next;editing=null;save();e.currentTarget.reset();notice('已儲存。')}catch(err){notice(err.message)}
 };
}
function sample(kind){
 const s=blank(),date='2026-04-01';
 s.title=kind==='mouse'?'鼠米．拾光季':'冬日歌謠大賞';
 const events=kind==='mouse'?[['市集','12:00','20:30'],['音樂會','18:30','20:30']]:[['入場','17:30','18:05'],['歌唱比賽','19:00','21:00']];
 s.schedule=events.map(([name,from,to])=>({name,from,to,date,venue:kind==='mouse'?'文物館外廣場':'比賽場地'}));
 s.budget=kind==='mouse'?[{name:'成果報告總額',planned:230500,actual:231193}]:[{name:'模擬音響',planned:15000,actual:16200}];
 const station=kind==='mouse'?'舞台':'評審支援';
 s.people=[{name:'示範 A',skills:[station],date,from:'17:00',to:'21:30'},{name:'示範 B',skills:['入口'],date,from:'17:00',to:'21:30'}];
 s.shifts=[{name:station,skills:[station],date,from:'18:30',to:kind==='mouse'?'20:30':'21:00',needed:1},{name:'入口',skills:['入口'],date,from:'18:00',to:'19:00',needed:2}];
 s.notes=[kind==='mouse'?'時段取自企畫書，預算取自成果報告。班表為模擬。':'流程參考歌唱比賽工作細流，日期、預算及班表為模擬。'];
 return s;
}
function replace(s){if((state.schedule.length||state.budget.length||state.people.length||state.shifts.length)&&!confirm('要取代目前活動嗎？請先匯出需要保留的資料。'))return;editing=null;Object.values(forms).forEach(f=>$(f).reset());state=validate(s);save();tab('project');notice('活動已載入。'+state.notes.join(' '))}
$('new').onclick=()=>replace(blank());
$('mouse').onclick=()=>replace(sample('mouse'));
$('sing').onclick=()=>replace(sample('sing'));
$('export').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='eventpilot.json';a.click();URL.revokeObjectURL(u)};
$('import').onchange=async e=>{try{const s=validate(JSON.parse(await e.target.files[0].text()));replace(s)}catch(err){notice('匯入失敗：'+err.message)}finally{e.target.value=''}};
$('calculate').onclick=render;
$('focus').onchange=()=>{$('prompt').textContent=promptText()};
$('ask').onclick=async()=>{
 const token=$('key').value.trim();$('key').value='';
 if(!token){$('ai-status').textContent='請輸入 MercuryAPI 金鑰。';return}
 const v=revision;$('ask').disabled=true;$('ai-status').textContent='正在整理建議…';$('answer').textContent='';
 try{
  const records=[...state.schedule.map(r=>'時段 '+r.name+' '+r.date+' '+r.from+'–'+r.to+' '+r.venue),...state.notes,...state.budget.map(r=>'預算 '+r.name+' '+r.planned)];
  const prompt=promptText().replace(/已指派[^\n]*/g,'人力結果請見下方摘要').replace(/\n[^\n]*示範[^\n]*/g,'');
  const brief=summary().split('\n').map(l=>l.startsWith('已指派')?l.replace(/示範 [^；\n]+/g,'[代號]'):l).join('\n');
  const result=await mercury(token,'請依以下摘要提供交接建議。重點 '+$('focus').value+'。只寫現況、風險、下一步三行。未知寫待確認。\n'+brief,records.length?records:['尚無活動資料']);
  if(v===revision){$('answer').textContent=result.text;$('ai-status').textContent='Gemma 建議，請核對試算。';$('prompt').textContent=result.prompt}
 }catch(err){$('ai-status').textContent=err instanceof MercuryError?err.message:'連線失敗，請確認校方服務與網路。'}
 finally{$('ask').disabled=false}
};
try{const saved=localStorage.getItem(storage);if(saved)state=validate(JSON.parse(saved))}catch{notice('本機資料無法讀取，可匯入備份。')}
render();tab('project');

class MercuryError extends Error {}
async function mercury(token,prompt,records){
  const model='gemma-4-26b-a4b-it';
  async function call(path,payload){
    const r=await fetch('https://air.cgu.edu.tw/mercuryapi/v1/'+path,{
      method:'POST',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify(payload),signal:AbortSignal.timeout(90000)
    });
    if(!r.ok)throw new MercuryError('MercuryAPI '+r.status+'　'+([401,403].includes(r.status)?'請檢查金鑰與使用權限。':r.status===429?'請稍後再試。':'請確認校方服務狀態。'));
    return r.json();
  }
  const rows=(await call('embeddings',{model:'bge-m3',input:[prompt.split('。')[0],...records]})).data;
  if(!Array.isArray(rows)||rows.length!==records.length+1)throw new MercuryError('檢索資料不完整。');
  const [q,...vectors]=rows.sort((a,b)=>a.index-b.index).map(({embedding:v,index},i)=>{
    if(index!==i||!Array.isArray(v)||v.length!==1024||!v.every(Number.isFinite)||!Math.hypot(...v))throw new MercuryError('向量格式不符。');
    const norm=Math.hypot(...v);
    return v.map(x=>x/norm);
  });
  const matches=vectors.map((v,i)=>({score:v.reduce((s,x,j)=>s+x*q[j],0),text:records[i]})).sort((a,b)=>b.score-a.score).slice(0,2);
  const content=prompt+'\n以下為歷史資料，請與表單假設分開敘述，並標明來源。\n'+matches.map(m=>m.text).join('\n');
  const data=await call('chat/completions',{model,messages:[{role:'user',content}],stream:false});
  const reply=data.choices?.[0]?.message?.content;
  if(typeof reply!=='string'||!reply.trim())throw new MercuryError('未取得模型文字，請稍後再試。');
  return {model,prompt:content,text:reply.replaceAll(token,'[已遮蔽]')};
}

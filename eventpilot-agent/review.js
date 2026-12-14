const el=id=>document.getElementById(id);
let lastRun=null, revision=0;
function normalize(input){
  function clean(row,key){
    const validTime=t=>typeof t==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
    if(typeof row[key]!=='string'||!row[key].trim()||!Array.isArray(row.skills)||!row.skills.every(s=>typeof s==='string')||
      !/^\d{4}-\d\d-\d\d$/.test(row.date)||new Date(row.date).toISOString().slice(0,10)!==row.date||
      !validTime(row.from)||!validTime(row.to)||row.to<=row.from||
      (key==='station'&&(!Number.isSafeInteger(row.needed)||row.needed<1||row.needed>10000)))throw Error("請檢查名稱、技能陣列、日期、時間及人數");
    return {id:makeId(),[key]:row[key].trim(),skills:row.skills.map(s=>s.trim()).filter(Boolean),date:row.date,from:row.from,to:row.to,...key==='station'?{needed:row.needed}:{}};
  }
  return {demo:input.demo===true||input.availability.some(r=>String(r.name).startsWith('示範人員')),availability:input.availability.map(r=>clean(r,'name')),shifts:input.shifts.map(r=>clean(r,'station'))};
}
function clearReview(){
  revision++;el('progress').textContent='';el('evidence').hidden=true;el('trace').textContent='';
  el('brief').textContent=el('prompt').value=el('answer').textContent='';
}
function prepare(){
  clearReview();
  if(renderConsistencyCheck()===false){el('brief').textContent='試算欄位有誤，請先修正。';return}
  runStaffingAllocator();
  const lines=[...el('validation-results').children].map(c=>c.firstChild.textContent+'　'+c.lastChild.textContent);
  let status='班表資料不足，請補齊人員與站點需求。';
  if(lastRun){
    const {assignments,shortages}=lastRun;
    const missing=shortages.reduce((a,r)=>a+r.missing,0);
    const end=Math.max(...['market-end','concert-end'].map(k=>parseMinutes(el('check-'+k).value)));
    const start=parseMinutes(el('check-teardown-start').value);
    const shifts=staffingState.shifts.filter(s=>s.date==='2026-04-01');
    const cover=shifts.filter(s=>parseMinutes(s.from)<=start&&parseMinutes(s.to)>start);
    const staffed=assignments.filter(a=>cover.some(s=>s.id===a.demand.id)).length;
    status=el('origin').textContent+'，全表已排 '+assignments.length+' 班位，缺 '+missing+' 班位。\n'+
      '4/1 '+el('check-teardown-start').value+' 場復開始時仍值班 '+staffed+' 人，場復任務與交接人選待確認。'+
      (shifts.length&&!shifts.some(s=>parseMinutes(s.to)>=end)?'現有班次均早於活動結束。':'')+
      (missing?' 請先依缺額表補人，再重排。':'');
  }
  const brief=lines.join('\n')+'\n'+status;
  el('brief').textContent=brief;
  el('prompt').value='請以繁體中文替鼠米．拾光季總召審查「'+el('topic').value+'」。只寫三行，每行不超過45字，依序以「現況」「風險」「下一步」開頭，不用 Markdown。優先回答所選主題，撤場請指出緩衝分鐘與當班人數。表單為模擬，未知寫待確認，勿虛構人名或把版本差當超支。\n'+brief;
}
function bindReview(){
  document.querySelectorAll('.validation-panel input').forEach(x=>x.oninput=()=>{clearReview();renderConsistencyCheck()});
  el('reviewBtn').onclick=prepare;
  el('ai').ontoggle=()=>{if(el('ai').open&&!el('prompt').value)prepare()};
  el('topic').onchange=prepare;
  el('copy').onclick=async()=>{
    if(!el('prompt').value)prepare();
    if(!el('prompt').value)return;
    el('prompt').select();
    try{await navigator.clipboard.writeText(el('prompt').value);el('copy').textContent='已複製'}catch{el('copy').textContent='請按 Ctrl+C'}
  };
  const btn=el('ask');
  function route(){
    const pages=['overview','staffing-manager','review'];
    const current=pages.includes(location.hash.slice(1))?location.hash.slice(1):'overview';
    pages.forEach(id=>el(id).hidden=id!==current);
    document.querySelector('.hero').hidden=current!=='overview';
    document.querySelectorAll('#steps a').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+current?'step':'false'));
    if(current==='review'){if(!el('prompt').value)prepare();el('ai').open=true}
    requestAnimationFrame(()=>scrollTo({top:0,behavior:'instant'}));
  }
  route();window.addEventListener('hashchange',route);
  el('delay').onclick=()=>{el('check-teardown-start').value='20:45';prepare()};
  function showAI(d){
    const count=el('brief').textContent.match(/4[/]1 .*?仍值班 [0-9]+ 人/);
    el('progress').textContent='Gemma 建議（待核對）'+(count?'　試算結果：'+count[0]+'。在班人數與最低需求請分開看。':'');

    el('answer').textContent=d.text;
    el('trace').textContent=d.model+'\n'+d.prompt;
    el('evidence').hidden=false;
    el('answer').scrollIntoView({block:'center'});
  }
  const direct=location.origin==='https://ting-liu0103.github.io';
  if(!direct && location.origin!=='http://127.0.0.1:8765')return;
  const key=el('mercuryKey');
  el('online').hidden=!direct;
  window.addEventListener('pagehide',()=>{key.value=''});
  btn.hidden=false;
  el('mode').textContent='gemma-4-26b-a4b-it　校方匿名保存請求。BGE-M3 會比對下方摘要主題與五段摘錄，Gemma 收到試算與前兩段相關摘錄。';
  const records=direct?Promise.resolve(["企畫書／市集與影展：3/30、3/31 市集 12:00–20:30，影展 18:00–21:00，共用文物館外廣場。", "企畫書／收尾：4/1 市集和音樂會 20:30 結束，20:30 起封箱、場復。分區及人力待確認。", "成果報告／人力：工作人員 20 人，未提供逐人時段與各站需求，應落實報班與簽到。", "成果報告／決算：預算 230,500 元，實支 231,193 元，超支 693 元由學生會自籌。企畫書預算 262,500 元，版本差待核對。", "成果報告／動線：音樂會手環機制有 17% 不滿意，建議分開有票及無票動線。"]):fetch('/sources').then(r=>r.json());
  records.then(list=>{
    const info=document.createElement('details');
    info.innerHTML='<summary>檢視送往校方的五段案例摘錄</summary>';
    list.forEach(s=>{const p=document.createElement('p');p.textContent=s;info.append(p)});
    el('mode').after(info);
  }).catch(()=>{el('mode').textContent='無法取得摘錄，請重啟本機服務。';btn.disabled=true});
  btn.onclick=async()=>{
    if(!el('prompt').value){prepare();return}
    el('progress').textContent='';
    const token=key.value.trim();
    key.value='';
    if(direct&&!token){el('evidence').hidden=true;el('answer').textContent='請輸入自己的 MercuryAPI 金鑰。';key.focus();return}
    const v=revision;el('evidence').hidden=true;
    btn.disabled=true;
    el('answer').textContent='Gemma 審查中…';
    try{
      if(direct){
        const output=await mercury(token,el('prompt').value,await records);
        if(v===revision)showAI(output);
        return;
      }
      const r=await fetch('/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt:el('prompt').value})});
      const d=await r.json();
      if(v===revision){if(r.ok)showAI(d);else el('answer').textContent=d.error}
    }catch(e){if(v===revision)el('answer').textContent=direct?(e instanceof MercuryError?e.message:'無法連線或回應逾時，可能是網路或校方跨來源限制。可複製提示詞改用 Colab。'):'無法連線，請確認本機服務。'}
    finally{btn.disabled=false}
  };
}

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

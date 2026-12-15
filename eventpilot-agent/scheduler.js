/* Deterministic interval assignment with bounded search. Works in browser and Node. */
(function(root){
 'use strict';
 function calculate(s,options={}){
  const issues=[],missing=[],assigned=[];
  for(let i=0;i<s.schedule.length;i++)for(let j=i+1;j<s.schedule.length;j++){
   const a=s.schedule[i],b=s.schedule[j];
   if(a.date===b.date&&a.venue.trim().toLowerCase()===b.venue.trim().toLowerCase()&&a.from<b.to&&b.from<a.to)
    issues.push(a.name+'與'+b.name+'共用 '+a.venue+'，時段重疊。');
  }
  const candidates=r=>[...new Set(s.people.filter(p=>p.date===r.date&&p.from<=r.from&&p.to>=r.to&&(!r.skills.length||r.skills.some(t=>p.skills.includes(t)))).map(p=>p.name))];
  const shifts=s.shifts.map((r,i)=>({r,i,names:candidates(r)})).sort((a,b)=>a.names.length-a.r.needed-(b.names.length-b.r.needed)||a.r.date.localeCompare(b.r.date)||a.r.from.localeCompare(b.r.from)||a.i-b.i);
  const slots=shifts.flatMap(({r,i,names})=>Array.from({length:r.needed},()=>({r,i,names})));
  const busy=(list,name,r)=>list.some(a=>a.name===name&&a.date===r.date&&a.from<r.to&&r.from<a.to);
  const entry=(name,r,i)=>({name,station:r.name,date:r.date,from:r.from,to:r.to,shiftIndex:i});
  let best=[];
  for(const {r,i,names} of slots){
   const name=names.find(n=>!busy(best,n,r));
   if(name!==undefined)best.push(entry(name,r,i));
  }
  const limit=options.nodeLimit??30000,maxSlots=options.maxSlots??350;
  let nodes=0,limited=false;
  if(best.length<slots.length&&slots.length<=maxSlots){
   const current=[];
   function visit(i){
    if(best.length===slots.length)return;
    if(current.length>best.length)best=current.slice();
    if(i===slots.length||current.length+slots.length-i<=best.length)return;
    if(++nodes>limit){limited=true;return}
    const {r,i:idx,names}=slots[i];
    for(const name of names){
     if(busy(current,name,r))continue;
     current.push(entry(name,r,idx));visit(i+1);current.pop();
     if(best.length===slots.length||limited)return;
    }
    visit(i+1);
   }
   visit(0);
  }else if(best.length<slots.length)limited=true;
  const counts=new Map();
  for(const a of best){const {shiftIndex,...value}=a;assigned.push(value);counts.set(shiftIndex,(counts.get(shiftIndex)||0)+1)}
  s.shifts.forEach((r,i)=>{const n=r.needed-(counts.get(i)||0);if(n>0)missing.push(r.name+' '+r.date+' '+r.from+' 缺 '+n+' 人')});
  const planned=s.budget.reduce((n,r)=>n+r.planned,0);
  const complete=s.budget.length>0&&s.budget.every(r=>r.actual!==null);
  const actual=complete?s.budget.reduce((n,r)=>n+r.actual,0):null;
  return {issues,assigned,missing,planned,actual,searchLimited:limited&&best.length<slots.length};
 }
 const api={calculate};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.EventPilotScheduler=api;
})(globalThis);

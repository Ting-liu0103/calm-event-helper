const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const path=require('node:path');
const {calculate}=require('../scheduler.js');
const source=fs.readFileSync(path.join(__dirname,'../workspace.js'),'utf8');
function workspace(){
 const elements=new Map();
 const make=()=>({value:'',textContent:'',children:[],append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},setAttribute(){}});
 const get=id=>{if(!elements.has(id))elements.set(id,make());return elements.get(id)};
 const document={getElementById:get,createElement:make,querySelectorAll:()=>[]};
 const ctx=vm.createContext({document,EventPilotScheduler:{calculate},localStorage:{getItem:()=>null,setItem(){}},console,AbortSignal});
 vm.runInContext(source,ctx);
 return {run:s=>vm.runInContext(s,ctx),get};
}
test('拒絕不存在的日期並接受閏日',()=>{
 const w=workspace();
 assert.equal(w.run("validDate('2026-02-30')"),false);
 assert.equal(w.run("validDate('2028-02-29')"),true);
 assert.equal(w.run("validDate('2026-13-01')"),false);
});
test('匯入拒絕不合法技能與空場地',()=>{
 const w=workspace();
 assert.throws(()=>w.run("validate({...blank(),people:[{name:'A',date:'2026-04-01',from:'18:00',to:'19:00',skills:[null]}]})"),/技能/);
 assert.throws(()=>w.run("validate({...blank(),schedule:[{name:'A',date:'2026-04-01',from:'18:00',to:'19:00',venue:' '}]})"),/場地/);
});
test('提示預覽與送出前的基礎摘要一致且不列人員姓名',()=>{
 const w=workspace();
 w.run("state=sample('mouse');state.people[0].name='私人姓名';$('focus').value='時程衝突';");
 const prompt=w.run('promptText()');
 assert.match(prompt,/時程衝突/);assert.doesNotMatch(prompt,/私人姓名/);
 w.run('render()');assert.equal(w.get('prompt').textContent,prompt);
});

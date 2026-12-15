const test=require('node:test'),assert=require('node:assert/strict');
const {calculate}=require('../scheduler.js');
const date='2026-04-01',from='18:00',to='19:00';
const person=(name,skills,extra={})=>({name,skills,date,from,to,...extra});
const shift=(name,skills=[name],needed=1,extra={})=>({name,skills,needed,date,from,to,...extra});
const state=(people,shifts,extra={})=>({schedule:[],budget:[],people,shifts,...extra});
const trap=()=>state([person('A',['X','Y','Z']),person('B',['X']),person('C',['Y','Z'])],[shift('X'),shift('Y'),shift('Z')]);
test('回溯修正貪婪法誤判',()=>{
 const r=calculate(trap());assert.equal(r.assigned.length,3);assert.deepEqual(r.missing,[]);
 assert.equal(r.assigned.find(a=>a.station==='X').name,'B');assert.equal(r.searchLimited,false);
});
test('同一人不可同時跨站',()=>{
 const r=calculate(state([person('A',['X','Y'])],[shift('X'),shift('Y')]));
 assert.equal(r.assigned.length,1);assert.equal(r.missing.length,1);
});
test('相接班次可交接',()=>{
 const r=calculate(state([person('A',['X'],{to:'20:00'})],[shift('X'),shift('Y',['X'],1,{from:'19:00',to:'20:00'})]));
 assert.equal(r.assigned.length,2);
});
test('完整可用時段與技能皆須符合',()=>{
 const r=calculate(state([person('A',['X'],{from:'18:30'}),person('B',['Y'])],[shift('X')]));
 assert.equal(r.assigned.length,0);assert.equal(r.missing.length,1);
});
test('同名多筆可用時段不重複佔位',()=>{
 const r=calculate(state([person('A',['X']),person('A',['X'])],[shift('X',['X'],2)]));
 assert.equal(r.assigned.length,1);assert.match(r.missing[0],/缺 1 人/);
});
test('同場地重疊與相接邊界',()=>{
 const a={name:'市集',date,from,to,venue:'廣場'};
 const r=calculate(state([],[],{schedule:[a,{...a,name:'演出',from:'18:30'},{...a,name:'場復',from:'19:00',to:'20:00'}]}));
 assert.equal(r.issues.length,1);
});
test('預算差額及未填實支',()=>{
 const b=[{name:'補助經費',planned:230500,actual:231193}];
 let r=calculate(state([],[],{budget:b}));assert.equal(r.actual-r.planned,693);
 r=calculate(state([],[],{budget:[...b,{name:'待補',planned:10,actual:null}]}));assert.equal(r.actual,null);
});
test('搜尋達上限時揭露限制',()=>{
 const r=calculate(trap(),{nodeLimit:0});assert.equal(r.searchLimited,true);assert.equal(r.assigned.length,2);
});
test('不跨日期混用可用時段',()=>{
 const r=calculate(state([person('A',['X'],{date:'2026-04-02'})],[shift('X')]));assert.equal(r.assigned.length,0);
});
test('不限技能仍需符合出勤',()=>{
 const r=calculate(state([person('A',[])],[shift('X',[])]));assert.equal(r.assigned.length,1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {bimesters,validatePlanItem,planRows,planTotals,planCsv} from '../assets/work-plan.mjs';
import {validateData,balances} from '../assets/finance.mjs';
const a={id:'fapemat',name:'Projeto fictício A',source:'FAPEMAT',rubrics:[{id:'r',name:'Serviços',budget:130000}]};
const b={id:'capes',name:'Projeto fictício B',source:'CAPES',rubrics:[{id:'p',name:'Diárias',budget:51200}]};
const row={id:'1',projectId:a.id,year:2027,title:'Uma ação',component:'Meta 2',estimate:12999,rubricId:'r',periods:[0,3,5]};
const data={version:1,projects:[a,b],entries:[],actions:[],documents:[],messages:[],audit:[]};
test('old backups are accepted and a new plan survives JSON round-trip without affecting balances',()=>{
  assert.equal(validateData(data),data);
  const restored=validateData(JSON.parse(JSON.stringify({...data,workPlan:[row]})));
  assert.deepEqual(restored.workPlan,[row]);
  assert.deepEqual(balances(a,restored.entries),balances(a,data.entries));
  assert.deepEqual(restored.actions,[]);
});
test('the year and funding source do not mix and blank estimates do not count as zero',()=>{
  const rows=planRows([row,{...row,id:'2',projectId:b.id},{...row,id:'3',year:2026},{...row,id:'4',estimate:null}],a.id,2027);
  assert.deepEqual(rows.map(r=>r.id),['1','4']);
  assert.deepEqual(planTotals(rows),{estimated:12999,withoutEstimate:1});
  assert.equal(bimesters.length,6);
});
test('plan rejects other project rubric, duplicate periods, invalid year and amount, and duplicate IDs',()=>{
  for(const patch of [{rubricId:'p'},{periods:[1,1]},{periods:[6]},{year:1900},{estimate:-10}])assert.throws(()=>validatePlanItem({...row,...patch},a));
  assert.throws(()=>validateData({...data,workPlan:[row,row]}));
});
test('CSV escapes formulas, quotes and accurately marks only planned bimesters',()=>{
  const out=planCsv(a,2027,[{...row,title:'  =1+1',component:'Meta "A"'}],String);
  assert.match(out,/Jan–Fev.*Nov–Dez/);
  assert.match(out,/"'  =1\+1"/);
  assert.match(out,/"Meta ""A""";"X";"";"";"X";"";"X"$/);
  assert.ok(!out.includes(b.name));
});

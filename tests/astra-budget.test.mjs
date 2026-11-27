import test from 'node:test';
import assert from 'node:assert/strict';
import {runAstra,reserveAmount,MAX_OUTPUT} from '../backend/astra-budget.mjs';
const payload = {model:'gpt-6.2-astra',input:'Nota de papelaria fictícia: R$ 18,00'};
const response = (data, status=200) => new Response(JSON.stringify(data),{status});
function setup({tokens=10000, used=0, output, status=200, providerThrow=false}={}) {
  const events=[];
  const args={payload,post:async (suffix,p)=>{
    events.push(suffix||'generate');
    if(suffix==='/input_tokens') return response({input_tokens:tokens});
    assert.equal(p.store,false);
    assert.equal(p.service_tier,'default');
    assert.equal(p.max_output_tokens,MAX_OUTPUT);
    assert.equal(p.reasoning.effort,'high');
    assert.ok(!p.tools);
    if(providerThrow)throw new Error('timeout');
    return response(output??{status:'completed',usage:{input_tokens:10000,output_tokens:1000}},status);
  },reserve:async held=>{
    events.push('reserve');
    if(used+held>4_750_000)return null;
    used+=held;return {id:'test',committed:used};
  },settle:async (id,micros)=>{
    events.push('settle');assert.equal(id,'test');
    used+=micros-reserveAmount(tokens);return used;
  }};
  return {args,events,total:()=>used};
}
test('reserves input and reasoning allowance at public short context rates',()=>{
  assert.equal(reserveAmount(10000),208192);
  assert.equal(reserveAmount(62976),632000);
  for(const value of [null,-2,0,1.1,62977,272001])assert.equal(reserveAmount(value),null);
});
test('reserves before generation and reconciles to observed upper cost',async()=>{
  const s=setup({used:3_950_000});
  const r=await runAstra(s.args);
  assert.deepEqual(s.events,['/input_tokens','reserve','generate','settle']);
  assert.equal(s.total(),4_070_000);
  assert.equal(r.warning,true);
});
test('does not generate after budget denial',async()=>{
  const s=setup({used:4_600_000});
  assert.equal((await runAstra(s.args)).failure,'budget');
  assert.deepEqual(s.events,['/input_tokens','reserve']);
  assert.equal(s.total(),4_600_000);
});
test('oversize invoice never reaches generation',async()=>{
  const s=setup({tokens:200000});
  assert.equal((await runAstra(s.args)).failure,'size');
  assert.deepEqual(s.events,['/input_tokens']);
});
test('generation failures, timeouts and unknown usage keep the reservation',async()=>{
  for(const options of [{status:500},{providerThrow:true},{output:{status:'completed'}}]) {
    const s=setup(options);
    if(options.providerThrow)await assert.rejects(runAstra(s.args),/timeout/);
    else await runAstra(s.args);
    assert.equal(s.total(),208192);
    assert.ok(!s.events.includes('settle'));
  }
});
test('incomplete response still reconciles billable usage',async()=>{
  const s=setup({output:{status:'incomplete',usage:{input_tokens:10000,output_tokens:3000}}});
  await runAstra(s.args);
  assert.equal(s.total(),200000);
});

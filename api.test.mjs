import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from './dist/server/index.js';
const sql=new DatabaseSync(':memory:');sql.exec(readFileSync('0000_initial.sql','utf8'));
const DB={prepare(query){const stmt=sql.prepare(query);return {bind(...values){return {first:async()=>stmt.get(...values),all:async()=>({results:stmt.all(...values)}),run:async()=>stmt.run(...values)}}}}};
async function call(path,body,owner='a'){const headers={'Content-Type':'application/json'};if(owner)headers['oai-authenticated-user-id']=owner;const r=await worker.fetch(new Request('https://example.test/api/'+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)}),{DB});return {status:r.status,body:await r.json()}}
test('authenticated workflow, overlap prevention and owner isolation',async()=>{
 assert.equal((await call('state',undefined,null)).status,401);
 assert.equal((await call('employees',{name:'Aki',role:'Cashier',rate:1200})).status,200);
 const state=(await call('state')).body,e=state.employees[0];assert.equal(e.name,'Aki');
 assert.deepEqual((await call('state',undefined,'b')).body.employees,[]);
 assert.equal((await call('employees',{id:e.id,name:'Intrusion',role:'x',rate:0},'b')).status,404);
 const shift={employee_id:e.id,day:'2027-01-04',start_time:'09:00',end_time:'17:00',break_minutes:60};
 assert.equal((await call('shifts',shift)).status,200);
 assert.equal((await call('shifts',{...shift,start_time:'10:00'})).status,409);
 assert.equal((await call('shifts',{...shift,day:'2027-02-30'})).status,400);
 assert.equal((await call('clock',{employee_id:e.id,action:'in'})).status,200);
 assert.equal((await call('clock',{employee_id:e.id,action:'in'})).status,409);
 assert.equal((await call('employees/archive',{id:e.id})).status,400);
 assert.equal((await call('clock',{employee_id:e.id,action:'out',break_minutes:0})).status,200);
 const after=(await call('state')).body;assert.ok(after.attendance[0].clock_out);assert.equal(after.attendance[0].rate,1200);
 assert.equal((await call('employees/archive',{id:e.id})).status,200);
 assert.equal((await call('shifts',{...shift,day:'2027-01-05'})).status,400);
});

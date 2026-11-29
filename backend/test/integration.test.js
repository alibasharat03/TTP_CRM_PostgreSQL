import { test,before,after } from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {connectDB,closeDB,query,getPools,transaction,topology} from '../config/db.js';
import {ensureDemoWorkspace} from '../controllers/auth.controller.js';
import app from '../server.js';

let server,base,demo,first,second;
const created=[];
const call=async(path,method='GET',body,token)=>{
  const response=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});
  return {status:response.status,...await response.json()};
};
before(async()=>{
  if(!process.env.DATABASE_URLS&&!process.env.DATABASE_URL)throw new Error('Set the local PostgreSQL coordinator DATABASE_URL before integration testing.');
  process.env.JWT_SECRET||='isolated-integration-test-secret-2026';
  if(getPools().some(p=>!/^((127\.)|localhost:|coordinator:)/.test(p.demoEndpoint)))throw new Error('Integration tests only target the local demo cluster.');
  await connectDB();await ensureDemoWorkspace();await ensureDemoWorkspace();
  server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));base=`http://127.0.0.1:${server.address().port}/api`;
  demo=await call('/auth/login','POST',{email:'abcd@gmail.com',password:'umair@basha'});assert.equal(demo.status,200);
  for(const name of ['First','Second']){
    const account=await call('/auth/register','POST',{name:name+' fixture',email:`${randomUUID()}@example.invalid`,password:'sql-test-password'});assert.equal(account.status,201);created.push(account.user.id);if(name==='First')first=account;else second=account;
  }
});
after(async()=>{
  for(const owner of created){for(const table of ['notes','tasks','contacts','leads'])await query(`DELETE FROM ${table} WHERE owner_id=$1`,[owner]);await query('DELETE FROM users WHERE id=$1',[owner]);}
  if(server)await new Promise(resolve=>server.close(resolve));await closeDB();
});
test('real PostgreSQL Citus engine, three workers, physical shard placement',async()=>{
  const info=await topology();assert.match(info.version,/^PostgreSQL /);assert.ok(info.citus);assert.equal(info.placements.length,12);assert.equal(new Set(info.placements.map(p=>p.host)).size,3);assert.equal(info.nodes.length,3);assert.equal(getPools().length,1);
  assert.equal((await call('/analytics/database')).status,401);const result=await call('/analytics/database','GET',undefined,first.token);assert.equal(result.database.nodes.length,3);
});
test('demo login and repeat seed retain exactly one demo account',async()=>{
  const result=await query('SELECT count(*) AS n FROM users WHERE email=$1',['abcd@gmail.com']);assert.equal(Number(result.rows[0].n),1);
  const leads=await call('/leads','GET',undefined,demo.token);assert.ok(leads.leads.length>=12);assert.ok(leads.leads.some(l=>l.name==='Ayesha Khan'));
  assert.equal((await call('/auth/login','POST',{email:'abcd@gmail.com',password:'wrong'})).status,401);
  assert.equal((await call('/auth/register','POST',{name:'Reserved',email:'abcd@gmail.com',password:'valid-password'})).status,409);
});
test('new accounts are empty and password hashes never leave the API',async()=>{
  for(const section of ['leads','contacts','tasks','notes'])assert.deepEqual((await call('/'+section,'GET',undefined,first.token))[section],[]);
  const overview=await call('/analytics/overview','GET',undefined,first.token);assert.equal(overview.stats.totalLeads,0);
  const me=await call('/auth/me','GET',undefined,first.token);assert.equal(me.user.password,undefined);assert.equal(me.user.passwordHash,undefined);
  assert.equal((await call('/auth/register','POST',{name:'Weak',email:`${randomUUID()}@example.invalid`,password:'123'})).status,400);
});
test('CRUD, ownership, typed validation and composite foreign keys',async()=>{
  const lead=await call('/leads','POST',{name:'Owned lead',value:1234,owner:second.user.id},first.token);assert.equal(lead.status,201);assert.equal(lead.lead.owner,first.user.id);
  const id=lead.lead._id;
  for(const method of ['GET','PUT','DELETE'])assert.equal((await call('/leads/'+id,method,method==='PUT'?{name:'Intrusion'}:undefined,second.token)).status,404);
  assert.equal((await call('/ai/lead-summary','POST',{leadId:id},second.token)).status,404);
  assert.equal((await call('/tasks','POST',{title:'Wrong link',relatedLead:id},second.token)).status,400);
  assert.equal((await call('/notes','POST',{content:'Wrong link',lead:id},second.token)).status,400);
  assert.equal((await call('/leads','POST',{name:'Invalid',value:-1},first.token)).status,400);
  assert.equal((await call('/leads/'+id,'PUT',{$set:{owner:second.user.id}},first.token)).lead.owner,first.user.id);
  const contact=await call('/contacts','POST',{name:'Contact',favorite:true,tags:['VIP']},first.token);assert.equal(contact.status,201);
  const task=await call('/tasks','POST',{title:'Follow up',relatedLead:id,relatedContact:contact.contact._id},first.token);assert.equal(task.status,201);
  const note=await call('/notes','POST',{content:'Context',lead:id,contact:contact.contact._id},first.token);assert.equal(note.status,201);
  const tasks=await call('/tasks','GET',undefined,first.token);assert.equal(tasks.tasks[0].relatedLead.name,'Owned lead');
  assert.equal((await call('/tasks/'+task.task._id,'PUT',{status:'Completed'},first.token)).task.status,'Completed');
  assert.equal((await call('/leads/'+id,'DELETE',undefined,first.token)).status,200);
  const notes=await call('/notes','GET',undefined,first.token);assert.equal(notes.notes[0].lead,null);
  const after=await call('/tasks','GET',undefined,first.token);assert.equal(after.tasks[0].relatedLead,null);
});
test('cursor pagination preserves microsecond ordering and prevents oversized pages/injection',async()=>{
  const ids=[];const values=[];const groups=[];
  for(let n=0;n<35;n++){ids.push(randomUUID());const i=values.length;values.push(ids[n],first.user.id,'Page fixture '+n,`2026-10-26T00:00:00.${String(100+n).padStart(6,'0')}Z`);groups.push(`($${i+1},$${i+2},$${i+3},$${i+4}::timestamptz)`);}
  await query('INSERT INTO leads(id,owner_id,name,created_at) VALUES '+groups.join(','),values);
  let cursor=null;const found=[];
  do{const result=await call('/leads?limit=7&search=Page%20fixture'+(cursor?'&cursor='+encodeURIComponent(cursor):''),'GET',undefined,first.token);assert.equal(result.status,200);assert.ok(result.leads.length<=7);found.push(...result.leads.map(l=>l._id));cursor=result.pagination.nextCursor;}while(cursor);
  assert.equal(found.length,35);assert.equal(new Set(found).size,35);
  assert.equal((await call('/leads?limit=100000','GET',undefined,first.token)).status,400);
  assert.equal((await call('/leads?cursor=garbage','GET',undefined,first.token)).status,400);
  const attack=await call('/leads?search='+encodeURIComponent("%' OR 1=1; DROP TABLE users; --"),'GET',undefined,first.token);assert.equal(attack.status,200);assert.equal(attack.leads.length,0);
  assert.equal((await call('/auth/me','GET',undefined,first.token)).status,200);
});
test('pipeline update is atomic and does not update another owner',async()=>{
  const mine=await call('/leads','POST',{name:'Pipeline mine'},first.token);const other=await call('/leads','POST',{name:'Pipeline other'},second.token);
  const response=await call('/leads/reorder','PATCH',{updates:[{id:mine.lead._id,status:'Won',order:0},{id:other.lead._id,status:'Won',order:1}]},first.token);assert.equal(response.status,404);
  assert.equal((await call('/leads/'+mine.lead._id,'GET',undefined,first.token)).lead.status,'New');
  const success=await call('/leads/reorder','PATCH',{updates:[{id:mine.lead._id,status:'Proposal',order:0}]},first.token);assert.equal(success.status,200);
});
test('PostgreSQL transaction rollback leaves no partial data',async()=>{
  const id=randomUUID();await assert.rejects(()=>transaction(async client=>{await query('INSERT INTO distributed_demo_checks(id,marker) VALUES($1,$2)',[id,'rollback'],client);throw new Error('intentional rollback');}));
  assert.equal((await query('SELECT id FROM distributed_demo_checks WHERE id=$1',[id])).rows.length,0);
});
test('AI endpoint persists structured output on SQL; transport is explicitly mocked',async()=>{
  const lead=await call('/leads','POST',{name:'AI lead'},first.token);
  const realFetch=globalThis.fetch;process.env.GEMINI_API_KEY='offline-sql-integration-key';
  globalThis.fetch=async(url,options)=>{
    if(String(url).includes('generativelanguage.googleapis.com'))return new Response(JSON.stringify({candidates:[{content:{role:'model',parts:[{text:JSON.stringify({summary:'Review the lead context.',riskScore:40,suggestedPriority:'Medium',nextBestAction:'Confirm budget.'})}]},finishReason:'STOP'}]}),{status:200,headers:{'Content-Type':'application/json'}});
    return realFetch(url,options);
  };
  try{const result=await call('/ai/lead-summary','POST',{leadId:lead.lead._id},first.token);assert.equal(result.status,200);assert.equal(result.riskScore,40);assert.equal((await call('/leads/'+lead.lead._id,'GET',undefined,first.token)).lead.aiRiskScore,40);}finally{globalThis.fetch=realFetch;delete process.env.GEMINI_API_KEY;}
});

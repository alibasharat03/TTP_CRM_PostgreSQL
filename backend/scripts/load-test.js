import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { connectDB,query,closeDB,getPools } from '../config/db.js';
import { generateToken } from '../utils/generateToken.js';

const folder=fileURLToPath(new URL('../load-results/',import.meta.url));
const fixtures=path.join(folder,'fixtures.json');
const requireLocal=()=>{for(const p of getPools())if(!/^((127\.)|localhost:|coordinator:)/.test(p.demoEndpoint))throw new Error('Load fixtures are restricted to the local demo cluster.');};

export async function seed({tenants=20,leadsPerTenant=200}={}) {
  await connectDB();requireLocal();
  await mkdir(folder,{recursive:true});
  try{const prior=JSON.parse(await readFile(fixtures,'utf8'));const check=await query('SELECT count(*) AS n FROM load_test_accounts WHERE fixture_id=$1',[prior.id]);if(Number(check.rows[0].n)===prior.accounts.length&&prior.accounts.length){console.log('Reusing isolated load fixtures:',prior.accounts.length,'accounts');return prior;}}catch{/* create new fixtures */}
  if(!Number.isInteger(tenants)||tenants<1||tenants>200||!Number.isInteger(leadsPerTenant)||leadsPerTenant<1||leadsPerTenant>10000)throw new Error('Invalid fixture size');
  const run={id:randomUUID(),accounts:[]};const hash=await bcrypt.hash(randomUUID(),10);
  for(let t=0;t<tenants;t++){
    const owner=randomUUID();await query('INSERT INTO users(id,name,email,password_hash,company) VALUES($1,$2,$3,$4,$5)',[owner,'Load fixture '+t,`load-${owner}@example.invalid`,hash,'Isolated capacity fixture']);
    await query('INSERT INTO load_test_accounts(owner_id,fixture_id) VALUES($1,$2)',[owner,run.id]);
    const ids=[];
    for(let offset=0;offset<leadsPerTenant;offset+=100){
      const size=Math.min(100,leadsPerTenant-offset);const values=[];const groups=[];
      for(let n=0;n<size;n++){const id=randomUUID();ids.push(id);const base=values.length;values.push(id,owner,'Fixture lead '+(offset+n),'Fixture Company',1000+(offset+n),['New','Qualified','Proposal','Won','Lost'][(offset+n)%5]);groups.push('('+[1,2,3,4,5,6].map(i=>'$'+(base+i)).join(',')+')');}
      await query('INSERT INTO leads(id,owner_id,name,company,value,status) VALUES '+groups.join(','),values);
    }
    const values=[];const groups=[];for(let n=0;n<20;n++){const b=values.length;values.push(randomUUID(),owner,'Fixture contact '+n,'Fixture Company');groups.push('('+[1,2,3,4].map(i=>'$'+(b+i)).join(',')+')');}
    await query('INSERT INTO contacts(id,owner_id,name,company) VALUES '+groups.join(','),values);
    run.accounts.push({owner,leadIds:ids});
  }
  await writeFile(fixtures,JSON.stringify(run,null,2),{mode:0o600});console.log('Prepared',tenants,'isolated accounts and',tenants*leadsPerTenant,'leads. Normal accounts were not populated.');return run;
}

export async function run({rate=Number(process.env.LOAD_RATE)||600,duration=Number(process.env.LOAD_SECONDS)||60,baseURL=process.env.LOAD_BASE_URL||'http://127.0.0.1:8000',maxConcurrency=Number(process.env.LOAD_MAX_CONCURRENCY)||240,warmupSeconds=Number(process.env.LOAD_WARMUP_SECONDS??10),fixture=null}={}) {
  const url=new URL(baseURL);if(!['localhost','127.0.0.1'].includes(url.hostname)&&process.env.LOAD_ALLOW_REMOTE!=='true')throw new Error('The load tester targets localhost by default. Do not load-test a remote service without authorization.');
  if(!Number.isFinite(rate)||rate<1||rate>5000||!Number.isFinite(duration)||duration<5||duration>86400)throw new Error('Invalid rate or duration');
  const data=fixture||JSON.parse(await readFile(fixtures,'utf8'));if(!data.accounts?.length)throw new Error('Run npm.cmd run load:seed first.');
  const accounts=data.accounts.map(a=>({...a,token:generateToken(a.owner)}));
  const ready=await fetch(new URL('/health/ready',baseURL),{signal:AbortSignal.timeout(15000)});if(!ready.ok)throw new Error('API is not ready');
  if(!Number.isFinite(warmupSeconds)||warmupSeconds<0||warmupSeconds>120)throw new Error('Invalid warmup duration');
  // Warm connection pools separately; none of these requests count as measured traffic.
  if(warmupSeconds){console.log('Unmeasured connection warmup:',warmupSeconds,'seconds');const until=performance.now()+warmupSeconds*1000;while(performance.now()<until){await Promise.all(accounts.map(async a=>{const response=await fetch(new URL('/api/leads?limit=25',baseURL),{headers:{Authorization:'Bearer '+a.token},signal:AbortSignal.timeout(12000)});await response.arrayBuffer();if(!response.ok)throw new Error('Warmup failed with HTTP '+response.status);}));await new Promise(r=>setTimeout(r,100));}}
  const elapsed=[];const byType={};const codes={};let started=0,completed=0,successful=0,active=0,dropped=0;let issued=0;
  const planned=Math.floor(rate*duration);const start=performance.now();
  const send=async index=>{
    active++;started++;const a=accounts[index%accounts.length];const bucket=index%20;
    const type=bucket<14?'leads':bucket<17?'analytics':bucket<19?'contacts':'write';
    const endpoint=type==='analytics'?'/api/analytics/overview':type==='write'?'/api/leads/'+a.leadIds[Math.floor(index/20)%a.leadIds.length]:'/api/'+type+'?limit=25';
    const began=performance.now();let code='network';let ok=false;
    try{
      const response=await fetch(new URL(endpoint,baseURL),{method:type==='write'?'PUT':'GET',headers:{Authorization:'Bearer '+a.token,'Content-Type':'application/json'},...(type==='write'?{body:JSON.stringify({notes:'Capacity check '+index})}:{}),signal:AbortSignal.timeout(12000)});
      code=String(response.status);const body=await response.json();ok=response.ok&&body.success===true;
    }catch(error){code=error.name||'network';}
    finally{active--;completed++;if(ok)successful++;codes[code]=(codes[code]||0)+1;elapsed.push(performance.now()-began);const row=byType[type]||{requests:0,successful:0};row.requests++;if(ok)row.successful++;byType[type]=row;}
  };
  let lastProgress=0;
  while(issued<planned){
    const elapsedMS=performance.now()-start;const due=Math.min(planned,Math.floor(elapsedMS*rate/1000));
    while(issued<due){const index=issued++;if(active>=maxConcurrency){dropped++;continue;}void send(index);}
    if(elapsedMS-lastProgress>=10000){lastProgress=elapsedMS;console.log(JSON.stringify({seconds:Math.round(elapsedMS/1000),started,successful,active,dropped}));}
    await new Promise(r=>setTimeout(r,5));
  }
  while(active)await new Promise(r=>setTimeout(r,20));
  elapsed.sort((a,b)=>a-b);const percentile=p=>elapsed.length?elapsed[Math.min(elapsed.length-1,Math.ceil(elapsed.length*p)-1)]:0;
  const wallSeconds=(performance.now()-start)/1000;
  const successfulRPS=successful/wallSeconds;const errorRate=started?(started-successful)/started:1;
  const result={fixtureId:data.id,generatedAt:new Date().toISOString(),workload:'70% authenticated paginated lead reads, 15% SQL aggregate analytics, 10% contact reads, 5% lead updates; no health/cache/AI requests counted',targetDailyRequests:50000000,requiredAverageRPS:50000000/86400,offeredRate:rate,warmupSeconds,durationSeconds:duration,wallSeconds,planned,started,completed,successful,dropped,successfulRPS,errorRate,p50MS:percentile(.5),p95MS:percentile(.95),p99MS:percentile(.99),byType,statusCodes:codes,
    baselineCriteria:{minimumSeconds:300,minimumSuccessfulRPS:50000000/86400,maximumErrorRate:.01,maximumP95MS:1000,zeroDropped:true},
    baselinePassed:duration>=300&&successfulRPS>=50000000/86400&&errorRate<=.01&&percentile(.95)<=1000&&dropped===0,
    limitation:'A local short benchmark is not a 24-hour production capacity guarantee. The generator, API and database may share CPU/RAM. Test production peaks, data size, failover and a 24-hour soak separately. AI provider traffic is excluded.'};
  await mkdir(folder,{recursive:true});const output=path.join(folder,'result-'+Date.now()+'.json');await writeFile(output,JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));console.log('Saved',output);return result;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{if(process.argv[2]==='seed')await seed({tenants:Number(process.env.LOAD_TENANTS)||20,leadsPerTenant:Number(process.env.LOAD_LEADS_PER_TENANT)||200});else if(process.argv[2]==='run')await run();else throw new Error('Use seed or run');}
  catch(error){console.error('Load test:',error.message);process.exitCode=1;}
  finally{await closeDB();}
}

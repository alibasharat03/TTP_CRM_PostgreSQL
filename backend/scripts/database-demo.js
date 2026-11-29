import 'dotenv/config';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {connectDB,closeDB,query,topology} from '../config/db.js';
const compose=fileURLToPath(new URL('../../compose.yaml',import.meta.url));
const docker=args=>new Promise((resolve,reject)=>{const p=spawn('docker',['compose','-f',compose,...args],{stdio:'inherit',windowsHide:true});p.once('error',reject);p.once('exit',code=>code?reject(new Error('Docker command failed')):resolve());});
export async function status(){const info=await topology();console.log(info.engine,info.citus);console.table(info.nodes);console.table(info.shards);console.log('Actual lead shard placements:');console.table(info.placements);}
export async function verify(){
  const info=await topology();if(info.placements.length!==12||new Set(info.placements.map(p=>p.host)).size<3)throw new Error('Expected 12 lead shards across 3 workers');
  const physical=await query("SELECT shardid::text,success,result FROM run_command_on_shards('leads', 'SELECT count(*) FROM %s') ORDER BY shardid");
  if(physical.rows.length!==12||physical.rows.some(row=>!row.success))throw new Error('A physical shard query failed');
  console.table(physical.rows);console.log('PASS: real physical PostgreSQL shard queries completed across workers. One owner maps to one colocated shard; different owners may use different workers.');
}
export async function failure(){
  if(process.env.NODE_ENV==='production'||!/127\.0\.0\.1|localhost/.test(process.env.DATABASE_URL||''))throw new Error('Failure demo only controls the local Docker stack.');
  console.log('This sharded classroom stack has no automatic standby promotion. Stopping a worker makes its shards unavailable; it does not prove high availability.');
  let stopped=false;
  try{await docker(['stop','worker1']);stopped=true;const result=await query('SELECT * FROM citus_check_cluster_node_health()');console.table(result.rows);console.log('Worker outage shown. Other workers retain their own shards; no replica failover is claimed.');}
  finally{if(stopped){await docker(['start','worker1']);console.log('Worker restarted with its persistent volume.');}}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{await connectDB();const action=process.argv[2];if(action==='status')await status();else if(action==='verify')await verify();else if(action==='failure')await failure();else if(action==='migrate')console.log('PostgreSQL distributed schema ready');else throw new Error('Use status, verify, failure or migrate');}
 catch(error){console.error('Database demo:',error.message);process.exitCode=1;}finally{await closeDB();}
}

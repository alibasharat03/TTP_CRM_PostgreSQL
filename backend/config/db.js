import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { ApiError } from '../utils/ApiError.js';

const { Pool, types } = pg;
types.setTypeParser(1700, Number);
types.setTypeParser(20, Number);
let pools = [];
let counter = 0;
const metrics = { queries: 0, failures: 0, transactionsRetried: 0 };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const transient = error => ['ECONNREFUSED','ECONNRESET','EPIPE','57P01','57P02','57P03','08006'].includes(error?.code);

export function getPools() {
  if (pools.length) return pools;
  const urls = (process.env.DATABASE_URLS || process.env.DATABASE_URL || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!urls.length) throw new Error('Set DATABASE_URLS in backend/.env. Use the PostgreSQL Citus coordinator URL.');
  pools = urls.map(connectionString => {
    const url = new URL(connectionString);
    if (!['postgres:','postgresql:'].includes(url.protocol)) throw new Error('DATABASE_URLS must contain PostgreSQL-compatible SQL URLs.');
    const local = ['localhost','[::1]','coordinator'].includes(url.hostname) || /^127(?:\.\d{1,3}){3}$/.test(url.hostname);
    if (process.env.NODE_ENV === 'production' && (!process.env.DB_SSL_CA || !url.password || url.password === 'postgres')) throw new Error('Production requires a database password and DB_SSL_CA for certificate verification.');
    if (!local && !process.env.DB_SSL_CA) throw new Error('Remote databases require DB_SSL_CA. Do not disable TLS verification.');
    const pool = new Pool({ connectionString, max: Number(process.env.DB_POOL_MAX) || 12,
      connectionTimeoutMillis: 3000, idleTimeoutMillis: 30000,
      statement_timeout: Number(process.env.DB_STATEMENT_TIMEOUT_MS) || 8000,
      query_timeout: 10000, application_name: 'ttp-crm',
      ...(process.env.DB_SSL_CA ? { ssl: { rejectUnauthorized: true, ca: process.env.DB_SSL_CA.replace(/\\n/g,'\n') } } : {}),
    });
    pool.on('error', error => console.warn('[SQL pool]',error.code || 'connection-error'));
    pool.demoEndpoint = `${url.hostname}:${url.port || '5432'}`;
    return pool;
  });
  return pools;
}

function choosePool() {
  const available=getPools();let index=counter++%available.length;
  for(let n=0;n<available.length;n++){if((available[index].retryAfter||0)<=Date.now())break;index=(index+1)%available.length;}
  return {available,index,pool:available[index]};
}
async function acquireTransactionClient() {
  const count=getPools().length;let lastError;
  for(let n=0;n<count;n++){
    const {pool}=choosePool();
    if(pool.waitingCount >= (Number(process.env.DB_MAX_QUEUE)||200))throw new ApiError(503,'Database is busy. Please retry shortly.');
    try{return await pool.connect();}
    catch(error){if(!transient(error))throw error;lastError=error;pool.retryAfter=Date.now()+10000;}
  }
  throw lastError;
}

export async function query(text, values = [], client = null) {
  metrics.queries++;
  if (client) return client.query(text, values);
  const {available,index,pool}=choosePool();
  if (pool.waitingCount >= (Number(process.env.DB_MAX_QUEUE) || 200)) throw new ApiError(503, 'Database is busy. Please retry shortly.');
  // Read-only statements may fail over to a second SQL gateway. Writes are not
  // blindly replayed after an ambiguous disconnect.
  try { return await pool.query(text, values); }
  catch (error) {
    metrics.failures++;
    if(transient(error))pool.retryAfter=Date.now()+10000;
    if (available.length > 1 && transient(error) && /^\s*(SELECT|WITH)\b/i.test(text) && !/\b(INSERT|UPDATE|DELETE)\b/i.test(text)) {
      return available[(index + 1) % available.length].query(text, values);
    }
    throw error;
  }
}

export async function transaction(work) {
  for (let attempt = 0; attempt < 3; attempt++) {
    // Switching gateways before BEGIN is safe: no write has been issued yet.
    const client = await acquireTransactionClient();
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      // Retry only explicit transaction conflicts; never repeat an uncertain commit.
      if (['40001','40P01'].includes(error.code) && attempt < 2) {
        metrics.transactionsRetried++;
        await sleep(30 * 2 ** attempt + Math.random() * 40);
      } else throw error;
    } finally { client.release(); }
  }
}

export async function configureCluster() {
  await query('CREATE EXTENSION IF NOT EXISTS citus');
  if(process.env.AUTO_REGISTER_WORKERS!=='true')return;
  if(process.env.NODE_ENV==='production')throw new Error('Worker bootstrap is separate from production API startup.');
  await query('SELECT citus_set_coordinator_host($1,$2)',[process.env.CITUS_COORDINATOR_HOST||'coordinator',Number(process.env.CITUS_COORDINATOR_PORT)||5432]);
  for(const endpoint of (process.env.CITUS_WORKERS||'worker1:5432,worker2:5432,worker3:5432').split(',')){
    const [host,port]=endpoint.trim().split(':');
    const existing=await query('SELECT 1 FROM pg_dist_node WHERE nodename=$1 AND nodeport=$2',[host,Number(port)||5432]);
    if(!existing.rows.length)await query('SELECT citus_add_node($1,$2)',[host,Number(port)||5432]);
  }
}
export async function migrate() {
  const sql=await readFile(fileURLToPath(new URL('../migrations/001_initial.sql',import.meta.url)),'utf8');
  const checksum=createHash('sha256').update(sql).digest('hex');
  const client=await getPools()[0].connect();
  try{
    await client.query('BEGIN');
    await client.query("SET LOCAL statement_timeout='120s'");
    await client.query("SET LOCAL citus.multi_shard_modify_mode='sequential'");
    await client.query("SET LOCAL citus.shard_count=12");
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY,checksum TEXT NOT NULL,applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
    await client.query('LOCK TABLE schema_migrations IN EXCLUSIVE MODE');
    const existing=await client.query('SELECT checksum FROM schema_migrations WHERE version=1');
    if(existing.rows[0]){if(existing.rows[0].checksum!==checksum)throw new Error('Applied migration changed. Use a new migration version.');}
    else{await client.query({text:sql,query_timeout:120000});await client.query('INSERT INTO schema_migrations(version,checksum) VALUES(1,$1)',[checksum]);}
    await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
  finally{client.release();}
}
export async function topology() {
  const version=await query('SELECT version() AS version,citus_version() AS citus');
  const nodes=await query("SELECT nodeid AS uuid,nodename AS host,nodeport AS port,isactive,noderole::text AS role FROM pg_dist_node WHERE groupid>0 ORDER BY nodeid");
  const shards=await query("SELECT p.logicalrelid::regclass::text AS table_name,count(DISTINCT s.shardid)::int AS shard_count FROM pg_dist_partition p JOIN pg_dist_shard s ON s.logicalrelid=p.logicalrelid WHERE p.partmethod='h' GROUP BY p.logicalrelid ORDER BY 1");
  const placements=await query("SELECT s.shardid::text,s.logicalrelid::regclass::text AS table_name,n.nodename AS host,n.nodeport AS port FROM pg_dist_shard s JOIN pg_dist_placement p ON p.shardid=s.shardid JOIN pg_dist_node n ON n.groupid=p.groupid AND n.noderole='primary' WHERE s.logicalrelid='leads'::regclass ORDER BY s.shardid");
  return {engine:'PostgreSQL + Citus',version:version.rows[0].version,citus:version.rows[0].citus,nodes:nodes.rows,shards:shards.rows,placements:placements.rows,
    gatewayPools:getPools().map(p=>({endpoint:p.demoEndpoint,total:p.totalCount,idle:p.idleCount,waiting:p.waitingCount})),metrics:{...metrics},
    consistency:'PostgreSQL READ COMMITTED transactions with row locks and Citus distributed commit',
    note:'Owner-based sharding across three workers. This demo has one placement per shard, not automatic replica failover.'};
}
export async function connectDB() {
  const version=await query('SELECT version() AS version');
  if(!/^PostgreSQL /i.test(version.rows[0].version)||/YB-|yugabyte/i.test(version.rows[0].version))throw new Error('This edition requires PostgreSQL with the Citus extension.');
  await configureCluster();
  const workers=await query("SELECT nodeid FROM pg_dist_node WHERE groupid>0 AND isactive AND noderole='primary'");
  if(workers.rows.length<3)throw new Error('Start all three PostgreSQL Citus workers first: npm.cmd run db:start');
  if(process.env.AUTO_MIGRATE!=='false')await migrate();
  console.log(`PostgreSQL Citus connected: ${workers.rows.length} registered workers; API uses coordinator.`);
}
export async function closeDB(){const old=pools;pools=[];await Promise.all(old.map(p=>p.end()));}

import { randomUUID } from 'node:crypto';
import { query, transaction } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function requireId(id) { if (typeof id !== 'string' || !UUID.test(id)) throw new ApiError(400,'Invalid record ID'); return id; }
const text = (required=false,max=500,def='') => ({ type:'text',required,max,default:def });
const enumField = (values,def) => ({ type:'enum',values,default:def });
const common = { name:text(true,160), email:text(false,254),phone:text(false,60),company:text(false,240) };
const priorities=['Low','Medium','High'];
export const fields = {
  leads:{...common,status:enumField(['New','Qualified','Proposal','Won','Lost'],'New'),priority:enumField(priorities,'Medium'),source:enumField(['Website','Referral','Cold Outreach','Social','Event','Other'],'Other'),value:{type:'number',min:0,max:1e12,default:0},notes:text(false,10000),tags:{type:'tags',default:[]},aiSummary:text(false,10000),aiRiskScore:{type:'integer',min:0,max:100,default:null},order:{type:'integer',min:0,max:1e9,default:0}},
  contacts:{...common,title:text(false,240),notes:text(false,10000),tags:{type:'tags',default:[]},favorite:{type:'boolean',default:false}},
  tasks:{title:text(true,240),description:text(false,10000),dueDate:{type:'date',default:null},completedAt:{type:'date',default:null},status:enumField(['Pending','In Progress','Completed'],'Pending'),priority:enumField(priorities,'Medium'),relatedLead:{type:'id',default:null},relatedContact:{type:'id',default:null}},
  notes:{content:text(true,20000),lead:{type:'id',default:null},contact:{type:'id',default:null},pinned:{type:'boolean',default:false}},
};
const columns={aiSummary:'ai_summary',aiRiskScore:'ai_risk_score',order:'sort_order',dueDate:'due_date',completedAt:'completed_at',relatedLead:'related_lead',relatedContact:'related_contact',lead:'lead_id',contact:'contact_id'};
const relationMap={tasks:{relatedLead:['leads','related_lead'],relatedContact:['contacts','related_contact']},notes:{lead:['leads','lead_id'],contact:['contacts','contact_id']}};
const col=key=>columns[key]||key;

export function validate(table,body,partial=false,{allowAI=false}={}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400,'Expected a JSON object');
  const output={};
  for(const [key,rule] of Object.entries(fields[table])) {
    if (!allowAI && ['aiSummary','aiRiskScore'].includes(key)) { if(!partial) output[key]=rule.default; continue; }
    if (!Object.hasOwn(body,key)) { if(!partial) {if(rule.required)throw new ApiError(400,`${key} is required`);output[key]=rule.default;}continue; }
    let value=body[key];
    if(value===null && rule.default===null){output[key]=null;continue;}
    if(rule.type==='text') {
      if(typeof value!=='string')throw new ApiError(400,`${key} must be text`);
      value=value.trim();if((rule.required&&!value)||value.length>rule.max)throw new ApiError(400,`${key} is empty or too long`);
      if(key==='email') {value=value.toLowerCase();if(value&&!/^\S+@\S+\.\S+$/.test(value))throw new ApiError(400,'Invalid email');}
    } else if(rule.type==='enum') {if(!rule.values.includes(value))throw new ApiError(400,`Invalid ${key}`);}
    else if(rule.type==='boolean') {if(typeof value!=='boolean')throw new ApiError(400,`${key} must be true or false`);}
    else if(rule.type==='tags') {if(!Array.isArray(value)||value.length>20||value.some(t=>typeof t!=='string'||t.length>80))throw new ApiError(400,'Invalid tags');value=[...new Set(value.map(t=>t.trim()).filter(Boolean))];}
    else if(rule.type==='id') {if(value===''){value=null;}else requireId(value);}
    else if(rule.type==='date') {if(value==='')value=null;else {if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))throw new ApiError(400,`Invalid ${key}`);value=new Date(value).toISOString();}}
    else {if(typeof value!=='number'||!Number.isFinite(value)||value<rule.min||value>rule.max||(rule.type==='integer'&&!Number.isInteger(value)))throw new ApiError(400,`Invalid ${key}`);}
    output[key]=value;
  }
  if(table==='tasks'&&Object.hasOwn(output,'status')) output.completedAt=output.status==='Completed'?new Date().toISOString():null;
  return output;
}

export function document(table,row) {
  if(!row)return null;
  const result={_id:row.id,owner:row.owner_id,createdAt:row.created_at,updatedAt:row.updated_at};
  for(const key of Object.keys(fields[table]))result[key]=row[col(key)];
  for(const key of Object.keys(relationMap[table]||{}))if(Object.hasOwn(row,'pop_'+key))result[key]=row['pop_'+key];
  return result;
}
function projection(table) {
  let joins='',extra='';let i=0;
  for(const [key,[target,column]]of Object.entries(relationMap[table]||{})) {
    const alias='rel'+i++;
    joins+=` LEFT JOIN ${target} ${alias} ON ${alias}.id=t.${column} AND ${alias}.owner_id=t.owner_id`;
    extra+=`,CASE WHEN ${alias}.id IS NULL THEN NULL ELSE json_build_object('_id',${alias}.id,'name',${alias}.name,'company',${alias}.company) END AS "pop_${key}"`;
  }
  return {joins,select:`t.*,t.created_at::text AS cursor_at${extra}`};
}
function decodeCursor(value) {
  if(typeof value!=='string'||value.length>300)throw new ApiError(400,'Invalid cursor');
  try {const parsed=JSON.parse(Buffer.from(value,'base64url').toString());requireId(parsed.id);if(!Number.isFinite(Date.parse(parsed.at)))throw new Error();return parsed;}
  catch {throw new ApiError(400,'Invalid cursor');}
}

export function createRepository(table) {
  if(!fields[table])throw new Error('Unknown repository');
  const {joins,select}=projection(table);
  return {
    async list(owner,options={}) {
      requireId(owner);
      const limit=options.limit===undefined?200:Number(options.limit);
      if(!Number.isInteger(limit)||limit<1||limit>500)throw new ApiError(400,'limit must be between 1 and 500');
      const values=[owner];const where=['t.owner_id=$1'];
      const condition=(column,value,operator='=')=>{values.push(value);where.push(`t.${column} ${operator} $${values.length}`);};
      for(const key of ['status','priority','source'])if(options[key]&&fields[table][key]){if(!fields[table][key].values.includes(options[key]))throw new ApiError(400,`Invalid ${key}`);condition(col(key),options[key]);}
      for(const key of Object.keys(relationMap[table]||{}))if(options[key])condition(col(key),requireId(options[key]));
      if(options.tag){if(typeof options.tag!=='string'||options.tag.length>80)throw new ApiError(400,'Invalid tag');values.push(options.tag);where.push(`$${values.length}=ANY(t.tags)`);}
      if(options.search) {
        if(typeof options.search!=='string'||options.search.length>160)throw new ApiError(400,'Search must be at most 160 characters');
        values.push('%'+options.search.replace(/[\\%_]/g,'\\$&')+'%');
        const keys=table==='notes'?['content']:table==='tasks'?['title','description']:['name','email','company'];
        where.push('('+keys.map(k=>`t.${k} ILIKE $${values.length} ESCAPE E'\\\\'`).join(' OR ')+')');
      }
      if(options.pinned && table==='notes') {
        if(!['true','false'].includes(options.pinned))throw new ApiError(400,'Invalid pinned filter');
        condition('pinned',options.pinned==='true');
      }
      if(options.linked && table==='notes') {
        if(!['true','false'].includes(options.linked))throw new ApiError(400,'Invalid linked filter');
        where.push(options.linked==='true'?'(t.lead_id IS NOT NULL OR t.contact_id IS NOT NULL)':'(t.lead_id IS NULL AND t.contact_id IS NULL)');
      }
      if(options.overdue==='true' && table==='tasks')where.push("t.due_date<now() AND t.status<>'Completed'");
      if(options.cursor){const c=decodeCursor(options.cursor);values.push(c.at,c.id);where.push(`(t.created_at,t.id)<($${values.length-1}::timestamptz,$${values.length}::uuid)`);}
      values.push(limit+1);
      const res=await query(`SELECT ${select} FROM ${table} t ${joins} WHERE ${where.join(' AND ')} ORDER BY t.created_at DESC,t.id DESC LIMIT $${values.length}`,values);
      const hasMore=res.rows.length>limit;const rows=res.rows.slice(0,limit);const last=rows.at(-1);
      return {records:rows.map(r=>document(table,r)),pagination:{limit,hasMore,nextCursor:hasMore?Buffer.from(JSON.stringify({at:last.cursor_at,id:last.id})).toString('base64url'):null}};
    },
    async get(owner,id,client=null) {
      requireId(owner);requireId(id);
      const result=await query(`SELECT ${select} FROM ${table} t ${joins} WHERE t.owner_id=$1 AND t.id=$2`,[owner,id],client);
      return document(table,result.rows[0]);
    },
    async create(owner,body,client=null,options={}) {
      requireId(owner);const data=validate(table,body,false,options);const id=randomUUID();const keys=Object.keys(data);const values=[id,owner,...keys.map(k=>data[k])];
      const result=await query(`INSERT INTO ${table}(id,owner_id,${keys.map(col).join(',')}) VALUES(${values.map((_,i)=>'$'+(i+1)).join(',')}) RETURNING *`,values,client);
      return document(table,result.rows[0]);
    },
    async update(owner,id,body,client=null,options={}) {
      requireId(owner);requireId(id);const data=validate(table,body,true,options);const keys=Object.keys(data);
      if(!keys.length)return this.get(owner,id,client);
      const values=[owner,id,...keys.map(k=>data[k])];
      const result=await query(`UPDATE ${table} SET ${keys.map((k,i)=>`${col(k)}=$${i+3}`).join(',')},updated_at=now() WHERE owner_id=$1 AND id=$2 RETURNING *`,values,client);
      return document(table,result.rows[0]);
    },
    async remove(owner,id) {
      requireId(owner);requireId(id);
      return transaction(async client=>{
        const found=await query(`SELECT id FROM ${table} WHERE owner_id=$1 AND id=$2 FOR UPDATE`,[owner,id],client);if(!found.rows.length)return false;
        if(table==='leads'||table==='contacts') {
          const taskColumn=table==='leads'?'related_lead':'related_contact';const noteColumn=table==='leads'?'lead_id':'contact_id';
          await query(`UPDATE tasks SET ${taskColumn}=NULL,updated_at=now() WHERE owner_id=$1 AND ${taskColumn}=$2`,[owner,id],client);
          await query(`UPDATE notes SET ${noteColumn}=NULL,updated_at=now() WHERE owner_id=$1 AND ${noteColumn}=$2`,[owner,id],client);
        }
        await query(`DELETE FROM ${table} WHERE owner_id=$1 AND id=$2`,[owner,id],client);return true;
      });
    },
  };
}

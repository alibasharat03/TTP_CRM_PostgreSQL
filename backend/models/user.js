import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { query } from '../config/db.js';
import { requireId } from './repository.js';
import { ApiError } from '../utils/ApiError.js';

export const publicUser=row=>row?{_id:row.id,name:row.name,email:row.email,role:row.role,company:row.company,avatar:row.avatar,createdAt:row.created_at,updatedAt:row.updated_at}:null;
export function userInput(body,{partial=false}={}) {
  if(!body||typeof body!=='object'||Array.isArray(body))throw new ApiError(400,'Expected a JSON object');
  const result={};
  for(const key of ['name','email','company','avatar','password']) {
    if(!Object.hasOwn(body,key)){if(!partial&&['name','email','password'].includes(key))throw new ApiError(400,`${key} is required`);continue;}
    let value=body[key];if(typeof value!=='string')throw new ApiError(400,`${key} must be text`);
    if(key!=='password')value=value.trim();
    if(value.length>(key==='password'?72:key==='avatar'?2000:254))throw new ApiError(400,`${key} is too long`);
    if(key==='name'&&!value)throw new ApiError(400,'Name is required');
    if(key==='email'){value=value.toLowerCase();if(!/^\S+@\S+\.\S+$/.test(value))throw new ApiError(400,'Invalid email');}
    if(key==='password'&&Buffer.byteLength(value)<8)throw new ApiError(400,'Password must contain at least 8 characters');
    if(key==='password'&&Buffer.byteLength(value)>72)throw new ApiError(400,'Password must be at most 72 UTF-8 bytes');
    result[key]=value;
  }
  return result;
}
export const User={
  async findById(id){requireId(id);return publicUser((await query('SELECT id,name,email,role,company,avatar,created_at,updated_at FROM users WHERE id=$1',[id])).rows[0]);},
  async findByEmail(email,{password=false}={}) {
    const row=(await query(`SELECT id,name,email,role,company,avatar,created_at,updated_at${password?',password_hash':''} FROM users WHERE email=$1`,[email])).rows[0];
    return row?{...publicUser(row),...(password?{passwordHash:row.password_hash}:{})}:null;
  },
  async create(body,client=null) {
    const data=userInput(body);const hash=await bcrypt.hash(data.password,10);
    const row=(await query('INSERT INTO users(id,name,email,password_hash,company,avatar) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,name,email,role,company,avatar,created_at,updated_at',[randomUUID(),data.name,data.email,hash,data.company||'',data.avatar||''],client)).rows[0];
    return publicUser(row);
  },
  async update(id,body){
    const data=userInput(body,{partial:true});delete data.email;
    if(data.password){data.password_hash=await bcrypt.hash(data.password,10);delete data.password;}
    const keys=Object.keys(data);if(!keys.length)return this.findById(id);
    const row=(await query(`UPDATE users SET ${keys.map((k,i)=>`${k}=$${i+2}`).join(',')},updated_at=now() WHERE id=$1 RETURNING id,name,email,role,company,avatar,created_at,updated_at`,[requireId(id),...keys.map(k=>data[k])])).rows[0];return publicUser(row);
  },
};

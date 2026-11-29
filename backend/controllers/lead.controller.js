import { Lead, LEAD_STATUSES } from '../models/Lead.js';
import { transaction, query } from '../config/db.js';
import { requireId } from '../models/repository.js';
import { asyncHandler } from '../utils/AsyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
export const getLeads=asyncHandler(async(req,res)=>{const {records,pagination}=await Lead.list(req.user._id,req.query);res.json({success:true,count:records.length,leads:records,pagination});});
export const getLead=asyncHandler(async(req,res)=>{const lead=await Lead.get(req.user._id,req.params.id);if(!lead)throw new ApiError(404,'Lead not found');res.json({success:true,lead});});
export const createLead=asyncHandler(async(req,res)=>res.status(201).json({success:true,lead:await Lead.create(req.user._id,req.body)}));
export const updateLead=asyncHandler(async(req,res)=>{const lead=await Lead.update(req.user._id,req.params.id,req.body);if(!lead)throw new ApiError(404,'Lead not found');res.json({success:true,lead});});
export const deleteLead=asyncHandler(async(req,res)=>{if(!await Lead.remove(req.user._id,req.params.id))throw new ApiError(404,'Lead not found');res.json({success:true,message:'Lead deleted'});});
export const reorderLeads=asyncHandler(async(req,res)=>{
  const {updates}=req.body;
  if(!Array.isArray(updates)||updates.length>500)throw new ApiError(400,'updates must contain at most 500 records');
  const ids=new Set();for(const u of updates){requireId(u?.id);if(ids.has(u.id)||!LEAD_STATUSES.includes(u.status)||!Number.isInteger(u.order)||u.order<0||u.order>1e9)throw new ApiError(400,'Invalid pipeline updates');ids.add(u.id);}
  await transaction(async client=>{
    if(!updates.length)return;
    const owned=await query('SELECT id FROM leads WHERE owner_id=$1 AND id=ANY($2::uuid[]) FOR UPDATE',[req.user._id,[...ids]],client);
    if(owned.rows.length!==updates.length)throw new ApiError(404,'A lead was not found in your workspace');
    for(const u of updates)await Lead.update(req.user._id,u.id,{status:u.status,order:u.order},client);
  });
  res.json({success:true,message:'Pipeline updated'});
});

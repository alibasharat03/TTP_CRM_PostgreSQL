import { Contact } from '../models/Contact.js';
import { asyncHandler } from '../utils/AsyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
export const getContacts=asyncHandler(async(req,res)=>{const {records,pagination}=await Contact.list(req.user._id,req.query);res.json({success:true,count:records.length,contacts:records,pagination});});
export const createContact=asyncHandler(async(req,res)=>res.status(201).json({success:true,contact:await Contact.create(req.user._id,req.body)}));
export const updateContact=asyncHandler(async(req,res)=>{const record=await Contact.update(req.user._id,req.params.id,req.body);if(!record)throw new ApiError(404,'Contact not found');res.json({success:true,contact:record});});
export const deleteContact=asyncHandler(async(req,res)=>{if(!await Contact.remove(req.user._id,req.params.id))throw new ApiError(404,'Contact not found');res.json({success:true,message:'Contact deleted'});});
export const getContact=asyncHandler(async(req,res)=>{const contact=await Contact.get(req.user._id,req.params.id);if(!contact)throw new ApiError(404,'Contact not found');res.json({success:true,contact});});

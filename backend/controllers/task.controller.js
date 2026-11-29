import { Task } from '../models/Task.js';
import { asyncHandler } from '../utils/AsyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
export const getTasks=asyncHandler(async(req,res)=>{const {records,pagination}=await Task.list(req.user._id,req.query);res.json({success:true,count:records.length,tasks:records,pagination});});
export const createTask=asyncHandler(async(req,res)=>res.status(201).json({success:true,task:await Task.create(req.user._id,req.body)}));
export const updateTask=asyncHandler(async(req,res)=>{const record=await Task.update(req.user._id,req.params.id,req.body);if(!record)throw new ApiError(404,'Task not found');res.json({success:true,task:record});});
export const deleteTask=asyncHandler(async(req,res)=>{if(!await Task.remove(req.user._id,req.params.id))throw new ApiError(404,'Task not found');res.json({success:true,message:'Task deleted'});});

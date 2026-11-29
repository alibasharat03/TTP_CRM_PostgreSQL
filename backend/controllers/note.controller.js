import { Note } from '../models/Note.js';
import { asyncHandler } from '../utils/AsyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
export const getNotes=asyncHandler(async(req,res)=>{const {records,pagination}=await Note.list(req.user._id,req.query);res.json({success:true,count:records.length,notes:records,pagination});});
export const createNote=asyncHandler(async(req,res)=>res.status(201).json({success:true,note:await Note.create(req.user._id,req.body)}));
export const updateNote=asyncHandler(async(req,res)=>{const record=await Note.update(req.user._id,req.params.id,req.body);if(!record)throw new ApiError(404,'Note not found');res.json({success:true,note:record});});
export const deleteNote=asyncHandler(async(req,res)=>{if(!await Note.remove(req.user._id,req.params.id))throw new ApiError(404,'Note not found');res.json({success:true,message:'Note deleted'});});

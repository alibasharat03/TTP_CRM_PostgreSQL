import { ApiError } from '../utils/ApiError.js';
export const notFound=(req,res,next)=>next(new ApiError(404,'Route not found'));
export const errorHandler=(error,req,res,next)=>{
  if(res.headersSent)return next(error);
  let status=error.statusCode||500;
  let message=error.isOperational?error.message:'An unexpected error occurred';
  if(error.code==='23505'){status=409;message='A record with that unique value already exists';}
  if(error.code==='23503'){status=400;message='Related record not found in your workspace, or the record is still referenced';}
  if(['23514','23502','22P02','22003'].includes(error.code)){status=400;message='The supplied record contains invalid values';}
  if(['40001','40P01','53300','57014','57P01','57P02','57P03','ECONNREFUSED','ECONNRESET','08006'].includes(error.code)||/timeout|connection terminated/i.test(error.message||'')){status=503;message='Database is temporarily busy or unavailable. Please retry shortly';}
  if(error.type==='entity.too.large'){status=413;message='Request body is too large';}
  if(error instanceof SyntaxError && error.status===400){status=400;message='Invalid JSON body';}
  console.warn('[request error]',req.method,req.path,'status='+status,'code='+(error.code||error.name));
  res.status(status).json({success:false,message});
};

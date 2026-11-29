import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { connectDB, closeDB, query } from './config/db.js';
import { notFound,errorHandler } from './middleware/error.middleware.js';
import { ensureDemoWorkspace } from './controllers/auth.controller.js';
import authRoutes from './routes/auth.routes.js';
import leadRoutes from './routes/lead.routes.js';
import contactRoutes from './routes/contact.routes.js';
import noteRoutes from './routes/note.routes.js';
import taskRoutes from './routes/task.routes.js';
import aiRoutes from './routes/ai.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import { protect } from './middleware/auth.middleware.js';

const app=express();
app.disable('x-powered-by');app.disable('etag');
if(process.env.TRUST_PROXY_HOPS)app.set('trust proxy',Number(process.env.TRUST_PROXY_HOPS));
app.use(helmet());app.use(cors({origin:process.env.CLIENT_URL||'http://localhost:5173',credentials:true}));
app.use(express.json({limit:'64kb'}));app.use(express.urlencoded({extended:false,limit:'64kb'}));
let active=0;
app.use((req,res,next)=>{
  if(active>=(Number(process.env.API_MAX_INFLIGHT)||800))return res.status(503).json({success:false,message:'Server is busy. Please retry shortly.'});
  active++;let released=false;const done=()=>{if(!released){active--;released=true;}};res.once('finish',done);res.once('close',done);next();
});
app.get(['/app/health','/health/live'],(req,res)=>res.json({success:true,status:'ok',service:'TTP CRM PostgreSQL Citus API'}));
app.get('/health/ready',async(req,res)=>{try{await query('SELECT 1');res.json({success:true,ready:true});}catch{res.status(503).json({success:false,ready:false});}});
const authLimit=rateLimit({windowMs:15*60000,limit:Number(process.env.AUTH_RATE_LIMIT)||100,standardHeaders:'draft-8',legacyHeaders:false,message:{success:false,message:'Too many sign-in attempts. Please try later.'}});
app.use('/api/auth/login',authLimit);app.use('/api/auth/register',authLimit);
app.use('/api',rateLimit({windowMs:60000,limit:Number(process.env.API_RATE_LIMIT)||120000,standardHeaders:'draft-8',legacyHeaders:false,message:{success:false,message:'Request limit reached. Please retry shortly.'}}));
app.use('/api/auth',authRoutes);
app.use('/api/leads',leadRoutes);app.use('/api/contacts',contactRoutes);app.use('/api/notes',noteRoutes);app.use('/api/tasks',taskRoutes);
// A separate, small provider budget. CRUD capacity is not Gemini capacity.
let activeAI=0;
app.use('/api/ai',protect,rateLimit({windowMs:60000,limit:6,keyGenerator:req=>req.user._id,standardHeaders:'draft-8',legacyHeaders:false,message:{success:false,message:'AI request limit reached. Wait a minute before retrying.'}}),(req,res,next)=>{
  if(req.method==='GET')return next();
  if(activeAI>=4)return res.status(503).json({success:false,message:'AI is busy. Please retry shortly.'});
  activeAI++;let released=false;const done=()=>{if(!released){activeAI--;released=true;}};res.once('finish',done);res.once('close',done);next();
},aiRoutes);
app.use('/api/analytics',analyticsRoutes);app.use(notFound);app.use(errorHandler);

export async function startServer(){
  if(!process.env.JWT_SECRET||process.env.JWT_SECRET.length<24)throw new Error('Set a JWT_SECRET of at least 24 characters in backend/.env');
  await connectDB();await ensureDemoWorkspace();
  if(process.argv.includes('--seed')){console.log('Demo workspace ready: abcd@gmail.com');await closeDB();return null;}
  const server=app.listen(Number(process.env.PORT)||8000,process.env.HOST||'127.0.0.1',()=>console.log(`TTP CRM PostgreSQL API listening on port ${Number(process.env.PORT)||8000}`));
  const stop=()=>{server.close(async()=>{await closeDB();process.exit(0);});setTimeout(()=>process.exit(1),10000).unref();};
  process.once('SIGTERM',stop);process.once('SIGINT',stop);return server;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){startServer().catch(error=>{console.error('Startup failed:',error.message);process.exitCode=1;closeDB();});}
export default app;

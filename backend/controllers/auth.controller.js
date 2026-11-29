import bcrypt from 'bcryptjs';
import { User, publicUser, userInput } from '../models/user.js';
import { Lead } from '../models/Lead.js';
import { Contact } from '../models/Contact.js';
import { Task } from '../models/Task.js';
import { Note } from '../models/Note.js';
import { query, transaction } from '../config/db.js';
import { asyncHandler } from '../utils/AsyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { generateToken } from '../utils/generateToken.js';

const toClientUser=user=>({id:user._id,name:user.name,email:user.email,role:user.role,company:user.company,avatar:user.avatar,createdAt:user.createdAt});
export const register=asyncHandler(async(req,res)=>{
  const data=userInput(req.body);
  if(data.email==='abcd@gmail.com')throw new ApiError(409,'This email belongs to the demo workspace. Use another email for a fresh start.');
  const user=await User.create(data);
  res.status(201).json({success:true,token:generateToken(user._id),user:toClientUser(user)});
});
export const login=asyncHandler(async(req,res)=>{
  const {email,password}=req.body;
  if(typeof email!=='string'||typeof password!=='string'||email.length>254||Buffer.byteLength(password)>72)throw new ApiError(400,'Provide a valid email and password');
  const user=await User.findByEmail(email.trim().toLowerCase(),{password:true});
  // Use a real dummy hash to avoid an account-existence timing shortcut.
  const hash=user?.passwordHash||'$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.';
  const valid=await bcrypt.compare(password,hash);
  if(!user||!valid)throw new ApiError(401,'Invalid email or password');
  res.json({success:true,token:generateToken(user._id),user:toClientUser(user)});
});
export const getMe=asyncHandler(async(req,res)=>res.json({success:true,user:toClientUser(req.user)}));
export const updateProfile=asyncHandler(async(req,res)=>{
  const user=await User.update(req.user._id,req.body);
  res.json({success:true,user:toClientUser(user)});
});

export async function ensureDemoWorkspace() {
  const existing=await User.findByEmail('abcd@gmail.com');
  if(!existing){try{await User.create({name:'Umair Basha',email:'abcd@gmail.com',password:'umair@basha',company:'TTP Studio'});}catch(error){if(error.code!=='23505')throw error;}}
  return transaction(async client=>{
    await query('SELECT pg_advisory_xact_lock(9274471)',[],client);
    const row=(await query('SELECT * FROM users WHERE email=$1',['abcd@gmail.com'],client)).rows[0];
    if(row.demo_seeded_at)return publicUser(row);
    const owner=row.id;
  const rows = [
    ["Ayesha Khan", "Northstar Digital", "Proposal", "High", "Referral", 18000, "Budget confirmed. Asked for a revised scope and a kickoff date next month."],
    ["Hassan Ali", "Cedar & Co", "Qualified", "High", "Website", 12500, "Needs a website and customer support automation. Discovery call completed; decision expected this week."],
    ["Sara Ahmed", "Bloom Retail", "New", "Medium", "Social", 6800, "Interested in an online store. Budget and timeline still need to be confirmed."],
    ["Omar Farooq", "Atlas Logistics", "Proposal", "High", "Event", 24000, "Operations lead reviewed the proposal. Finance approval is pending; follow up with a cost breakdown."],
    ["Zain Malik", "Juniper Foods", "Won", "High", "Referral", 9500, "Signed the agreement for a restaurant ordering website. Schedule the onboarding call."],
    ["Mariam Sheikh", "Forma Interiors", "Qualified", "Medium", "Website", 7200, "Portfolio redesign requested. Collect reference sites before preparing a proposal."],
    ["Bilal Raza", "Peak Fitness", "New", "Low", "Cold Outreach", 4200, "Replied to initial outreach. Ask about their current booking process."],
    ["Noor Siddiqui", "Harbor Services", "Won", "High", "Referral", 15000, "Customer onboarding automation approved and deposit received."],
    ["Danish Iqbal", "Lumen Studio", "Lost", "Low", "Social", 5000, "Project postponed because of budget constraints. Revisit next quarter."],
    ["Hina Mir", "Olive Market", "Qualified", "Medium", "Event", 11000, "Interested in stock alerts and a new storefront. Request product catalogue details."],
    ["Saad Ahmed", "Vertex Consulting", "Proposal", "High", "Website", 16500, "Wants a final demo before signing. Prepare examples of reporting workflows."],
    ["Amna Tariq", "Canvas Collective", "New", "Medium", "Other", 5800, "Enquiry for a portfolio website. Book a short introduction call."],
  ];
    const stored=[];
    for(let i=0;i<rows.length;i++){
      const [name,company,status,priority,source,value,notes]=rows[i];
      stored.push(await Lead.create(owner,{name,company,status,priority,source,value,notes,email:`contact${i+1}@example.com`,tags:['Demo'],order:i},client));
    }
    for(let i=0;i<6;i++)await Contact.create(owner,{name:stored[i].name,company:stored[i].company,email:stored[i].email,title:['Founder','Operations Manager','Marketing Lead','Director','Owner','Creative Director'][i],favorite:i<3,tags:['Demo'],notes:'Fictional sample contact.'},client);
    const titles=["Send Northstar's revised proposal","Book Cedar's product demo","Confirm Atlas finance approval","Onboard Juniper Foods","Follow up with Bloom Retail"];
    for(let i=0;i<titles.length;i++)await Task.create(owner,{title:titles[i],description:'Review the lead notes before reaching out.',dueDate:new Date(Date.now()+(i-1)*86400000).toISOString(),status:i===3?'Completed':i===1?'In Progress':'Pending',priority:i<3?'High':'Medium',relatedLead:stored[[0,1,3,4,2][i]]._id},client);
    for(const [i,content]of ['Demo workspace: all people and companies are fictional. New accounts start empty.','Discovery checklist: confirm budget, decision maker and timeline.','Northstar: share two scope options and confirm the proposed kickoff date.','Weekly focus: prioritise active proposals, then schedule follow-ups.'].entries())await Note.create(owner,{content,pinned:i<2},client);
    await query('UPDATE users SET demo_seeded_at=now() WHERE id=$1',[owner],client);
    return publicUser(row);
  });
}

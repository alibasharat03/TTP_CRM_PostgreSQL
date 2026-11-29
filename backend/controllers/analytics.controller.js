import { query, topology } from '../config/db.js';
import { LEAD_STATUSES } from '../models/Lead.js';
import { document } from '../models/repository.js';
import { asyncHandler } from '../utils/AsyncHandler.js';

export async function pipelineStats(owner,client=null) {
  const result=await query('SELECT status,count(*) AS count,coalesce(sum(value),0) AS value FROM leads WHERE owner_id=$1 GROUP BY status',[owner],client);
  const stages={};let totalLeads=0,totalPipelineValue=0;
  for(const row of result.rows){stages[row.status]={count:Number(row.count),value:Number(row.value)};totalLeads+=Number(row.count);totalPipelineValue+=Number(row.value);}
  const closed=(stages.Won?.count||0)+(stages.Lost?.count||0);
  return {totalLeads,totalPipelineValue,winRate:closed?Math.round((stages.Won?.count||0)/closed*100):0,stages};
}
export const getOverview=asyncHandler(async(req,res)=>{
  const owner=req.user._id;
  const [summary,taskResult,recentResult,trendResult]=await Promise.all([
    pipelineStats(owner),
    query("SELECT count(*) AS count FROM tasks WHERE owner_id=$1 AND status <> 'Completed'",[owner]),
    query('SELECT * FROM leads WHERE owner_id=$1 ORDER BY updated_at DESC,id DESC LIMIT 6',[owner]),
    query(`WITH months AS (SELECT generate_series(date_trunc('month',now())-interval '5 months',date_trunc('month',now()),interval '1 month') AS month),
      incoming AS (SELECT date_trunc('month',created_at) AS month,count(*) AS leads FROM leads WHERE owner_id=$1 AND created_at >= date_trunc('month',now())-interval '5 months' GROUP BY 1),
      wins AS (SELECT date_trunc('month',updated_at) AS month,sum(value) AS won FROM leads WHERE owner_id=$1 AND status='Won' AND updated_at >= date_trunc('month',now())-interval '5 months' GROUP BY 1)
      SELECT to_char(months.month,'Mon') AS month,coalesce(incoming.leads,0) AS leads,coalesce(wins.won,0) AS won FROM months LEFT JOIN incoming USING(month) LEFT JOIN wins USING(month) ORDER BY months.month`,[owner]),
  ]);
  const pipeline=LEAD_STATUSES.map(stage=>({stage,count:summary.stages[stage]?.count||0,value:summary.stages[stage]?.value||0}));
  const pipelineValue=pipeline.filter(s=>!['Won','Lost'].includes(s.stage)).reduce((sum,s)=>sum+s.value,0);
  res.json({success:true,stats:{pipelineValue,revenueWon:summary.stages.Won?.value||0,conversionRate:summary.winRate,totalLeads:summary.totalLeads,openTasks:Number(taskResult.rows[0].count)},pipeline,trend:trendResult.rows.map(r=>({...r,leads:Number(r.leads),won:Number(r.won)})),recentLeads:recentResult.rows.map(row=>document('leads',row))});
});
export const databaseStatus=asyncHandler(async(req,res)=>res.json({success:true,database:await topology()}));

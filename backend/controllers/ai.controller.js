import { pipelineStats } from "./analytics.controller.js";
import { Lead } from "../models/Lead.js";
import { asyncHandler } from "../utils/AsyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import {
  generateLeadSummary,
  generateEmail,
  generateSalesInsights,
  isAIConfigured,
  getAIModel,
} from "../services/ai.service.js";

// Helper: lead dhoondta hai. Do tareeqe: leadId (DB se) ya inline lead object
const resolveLead = async (req) => {
  if (req.body.leadId) {
    const lead = await Lead.get(req.user._id, req.body.leadId);
    if (!lead) throw new ApiError(404, "Lead not found");
    return lead;
  }
  if (req.body.lead) return req.body.lead;
  throw new ApiError(400, "Provide a leadId or an inline lead object");
};

// GET /api/ai/status
export const aiStatus = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    configured: isAIConfigured(),
    model: getAIModel(),
  });
});

// POST /api/ai/lead-summary
export const leadSummary = asyncHandler(async (req, res) => {
  const lead = await resolveLead(req);
  const result = await generateLeadSummary(lead);

  // Sirf tab save karo jab lead DB wali ho (leadId aaya ho)
  if (req.body.leadId) {
    await Lead.update(req.user._id, req.body.leadId,
      { aiSummary: result.summary, aiRiskScore: result.riskScore }, null, { allowAI: true });
  }

  res.json({ success: true, ...result });
});

export const generateEmailDraft = asyncHandler(async (req, res) => {
  const lead = await resolveLead(req);
  const { purpose, tone } = req.body;

  const result = await generateEmail({
    lead,
    purpose,
    tone,
    sender: { name: req.user.name, company: req.user.company },
  });

  res.json({ success: true, ...result });
});

export const salesInsights = asyncHandler(async (req, res) => {
  const stats = await pipelineStats(req.user._id);
  if (!stats.totalLeads) throw new ApiError(400, "Add a lead first so AI has something to analyse.");

  const result = await generateSalesInsights(stats);
  res.json({ success: true, ...result });
});

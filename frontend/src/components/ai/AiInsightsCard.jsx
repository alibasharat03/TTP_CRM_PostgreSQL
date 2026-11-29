import { useEffect, useState } from "react";
import { Sparkles, TrendingUp, Lightbulb, ArrowUpRight, RefreshCw, AlertCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../ui";
import { aiApi } from "../../lib/services";

export function AiInsightsCard({ hasLeads = true }) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [configured, setConfigured] = useState(null);
  useEffect(() => {
    let active = true;
    aiApi.status().then(res => { if (active) setConfigured(res.configured); })
      .catch(() => { if (active) setConfigured(null); });
    return () => { active = false; };
  }, []);
  const run = async () => {
    if (loading) return;
    setLoading(true); setError("");
    try { setData(await aiApi.salesInsights({})); }
    catch (err) { setError(err.message || "Could not generate insights. Please try again."); }
    finally { setLoading(false); }
  };
  return (
    <section className="ai-brief-card" aria-labelledby="ai-brief-title" aria-busy={loading}>
      <div className="flex items-center justify-between gap-3"><span className="eyebrow"><Sparkles size={14}/> THE BIGGER PICTURE</span><span className="rounded-full border border-brand-200 bg-white/60 px-2.5 py-1 text-[10px] font-medium text-brand-800">AI pipeline brief</span></div>
      <h2 id="ai-brief-title" className="mt-6 text-2xl font-semibold leading-tight sm:text-[30px]">Less guesswork.<br/>A better next move.</h2>
      <p className="mt-3 max-w-lg text-sm leading-relaxed text-ink-soft">Turn your pipeline into a focused brief: what looks promising, what needs attention, and where to go next.</p>
      {configured === false && <div role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">AI is not connected yet. Add your Gemini API key to backend/.env and restart the backend.</div>}
      {error && <div role="alert" className="mt-4 flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><AlertCircle size={17} className="mt-0.5 shrink-0"/>{error}</div>}
      <div className="mt-6 flex flex-wrap items-center gap-3"><Button onClick={run} loading={loading} disabled={!hasLeads || configured === false} className="rounded-xl">{data ? <RefreshCw size={16}/> : <Sparkles size={16}/>} {loading ? "Reading your pipeline…" : data ? "Refresh brief" : "Analyse my pipeline"}</Button><Link to="/pipeline" className="inline-flex items-center gap-1 text-xs font-medium text-brand-800">View pipeline<ArrowUpRight size={14}/></Link></div>
      {loading && <p role="status" className="mt-3 text-xs text-ink-soft">Gathering the details. This request has a time limit.</p>}
      {!hasLeads && <p className="mt-3 text-xs text-ink-soft">Add your first lead to create a pipeline brief.</p>}
      {data && !loading && <div className="mt-6 space-y-5 border-t border-brand-200 pt-5 animate-fade-up"><div className="flex items-start justify-between gap-4"><p className="text-sm font-semibold leading-relaxed">{data.headline}</p><span className="shrink-0 rounded-xl bg-white px-3 py-2 text-center text-brand-800"><strong className="text-xl">{data.healthScore}</strong><span className="block text-[10px]">/ 100 health</span></span></div><div className="grid gap-5 sm:grid-cols-2"><Section icon={TrendingUp} title="What stands out" items={data.insights}/><Section icon={Lightbulb} title="Where to focus" items={data.recommendations}/></div><p className="text-[11px] text-ink-soft">AI assessment based on your current lead data. Review before making decisions.</p></div>}
    </section>
  );
}
function Section({ icon: Icon, title, items = [] }) {
  return <div><h3 className="mb-2 flex items-center gap-2 text-xs font-semibold text-brand-900"><Icon size={14}/>{title}</h3><ul className="space-y-2">{items.map((item,i) => <li key={i} className="flex gap-2 text-xs leading-relaxed text-ink-soft"><span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand-500"/>{item}</li>)}</ul></div>;
}

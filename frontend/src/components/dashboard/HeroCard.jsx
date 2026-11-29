import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { currency } from "../../lib/format";
export function HeroCard({ value = 0, label = "Open pipeline" }) {
  return <Link to="/pipeline" className="block rounded-2xl border border-brand-200 bg-brand-50 p-5 transition hover:border-brand-400"><div className="flex items-center justify-between gap-2"><span className="text-xs font-medium text-brand-800">{label}</span><ArrowUpRight size={15} className="text-brand-600"/></div><p className="mt-3 text-2xl font-semibold text-brand-900">{currency(value,{compact:true})}</p><span className="mt-2 block text-xs text-brand-700">Opportunities ahead</span></Link>;
}

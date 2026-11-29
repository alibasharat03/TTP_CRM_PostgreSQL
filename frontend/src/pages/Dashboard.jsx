import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CreditCard,
  Sparkles,
  ArrowUpRight,
  Mail,
  CalendarRange,
  Plus,
  Target,
  Layers,
  PieChart as PieIcon,
  CalendarClock,
  Trophy,
  Clock,
  AlertTriangle,
  Building2,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import { format, isPast } from "date-fns";
import { HeroCard } from "../components/dashboard/HeroCard";
import { AiInsightsCard } from "../components/ai/AiInsightsCard";
import { Card, SectionHeading, Badge, Skeleton, Avatar } from "../components/ui";
import { analyticsApi, contactsApi, leadsApi, tasksApi } from "../lib/services";
import { currency, shortDate, timeOf } from "../lib/format";
import { STAGE_STYLES, PRIORITY_STYLES } from "../lib/constants";
import { useAuth } from "../context/AuthContext";
import { cn } from "../lib/utils";

// Donut chart ke rang
const SOURCE_COLORS = ["#358b76", "#62a992", "#165e50", "#94c5b4", "#1c7562", "#bdddd0"];

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null); // null = load ho raha hai, false = fail
  const [contacts, setContacts] = useState([]);
  const [leads, setLeads] = useState([]);
  const [tasks, setTasks] = useState([]);

  // Page khulte hi 4 jagah se data mangwao (ek saath)
  useEffect(() => {
    analyticsApi.overview().then(setData).catch(() => setData(false));
    contactsApi.list().then((res) => setContacts(res.contacts || [])).catch(() => {});
    leadsApi.list().then((res) => setLeads(res.leads || [])).catch(() => {});
    tasksApi.list().then((res) => setTasks(res.tasks || [])).catch(() => {});
  }, []);

  if (data === null) return <DashboardSkeleton />;
  const stats = data?.stats || {};

  // Header ki goli mein pichhle 6 mahine ki tareekh
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth() - 5, 1);
  const rangeLabel = `${format(start, "dd MMM")} – ${format(today, "dd MMM, yyyy")}`;

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><span className="eyebrow"><Sparkles size={13}/> YOUR AI WORKSPACE</span><h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">A clearer day, {user?.name?.split(" ")[0]}.</h1><p className="mt-2 text-sm text-ink-soft">Your relationships in focus. Your next move within reach.</p></div>
        <Link to="/leads" className="site-primary self-start"><Plus size={16}/> Add a lead</Link>
      </div>
      {data === false ? <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6"><h2 className="font-semibold text-rose-800">Your workspace could not load</h2><p className="mt-2 text-sm text-rose-700">Check the backend connection, then try again.</p><button className="mt-4 font-semibold underline" onClick={() => window.location.reload()}>Reload workspace</button></div> : <>
        <div className="grid items-stretch gap-5 lg:grid-cols-[1.6fr_1fr]">
          <AiInsightsCard hasLeads={leads.length > 0}/>
          <div className="grid gap-4">
            <Link to="/leads" className="ai-tool-card group"><div className="ai-tool-icon"><Target size={21}/></div><div><span className="tool-kicker">UNDERSTAND</span><h2>Get to know your next deal.</h2><p>Open a lead for a brief, risk assessment and next step.</p></div><ArrowUpRight className="shrink-0 text-brand-600" size={19}/></Link>
            <Link to="/leads" className="ai-tool-card group"><div className="ai-tool-icon warm"><Mail size={21}/></div><div><span className="tool-kicker">CONNECT</span><h2>Make the follow-up personal.</h2><p>Open a lead and let AI help with your email draft.</p></div><ArrowUpRight className="shrink-0 text-brand-600" size={19}/></Link>
          </div>
        </div>
        {!leads.length && <div className="rounded-2xl border border-dashed border-brand-200 bg-brand-50/40 p-6"><h2 className="text-lg font-semibold">Your next relationship starts here.</h2><p className="mt-2 text-sm text-ink-soft">Add your first lead with a few notes. Then ask AI for a brief or a draft email.</p><Link to="/leads" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand-700">Add your first lead <ArrowUpRight size={16}/></Link></div>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4 pt-3"><h2 className="text-xl font-semibold">The relationship picture</h2><span className="flex items-center gap-2 text-xs text-ink-soft"><CalendarRange size={14}/>{rangeLabel}</span></div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <HeroCard value={stats.pipelineValue}/>
          <Card className="border border-line p-5"><span className="text-xs font-medium text-ink-soft">Revenue won</span><p className="mt-3 text-2xl font-semibold">{currency(stats.revenueWon, {compact:true})}</p><span className="mt-2 block text-xs text-ink-soft">Closed relationships</span></Card>
          <Card className="border border-line p-5"><span className="text-xs font-medium text-ink-soft">Win rate</span><p className="mt-3 text-2xl font-semibold">{stats.conversionRate ?? 0}%</p><span className="mt-2 block text-xs text-ink-soft">Across closed deals</span></Card>
          <Card className="border border-line p-5"><span className="text-xs font-medium text-ink-soft">Your leads</span><p className="mt-3 text-2xl font-semibold">{stats.totalLeads ?? 0}</p><span className="mt-2 block text-xs text-ink-soft">{stats.openTasks ?? 0} open follow-ups</span></Card>
        </div>
        <div className="grid items-start gap-5 lg:grid-cols-2"><UpcomingTasks tasks={tasks}/><TopDeals leads={leads}/></div>
        <div className="grid items-start gap-5 lg:grid-cols-2"><Card className="p-6"><SectionHeading icon={CreditCard} title="A growing conversation" subtitle="New leads over the last six months"/><div className="mt-4"><EngagementChart trend={data?.trend || []}/></div></Card><PipelineByStage pipeline={data?.pipeline || []}/></div>
        <Card className="p-6"><SectionHeading title="Recent relationships" subtitle="Your latest lead activity" to="/leads"/><div className="mt-4"><ActivityTable leads={data?.recentLeads || []}/></div></Card>
        <div className="grid items-start gap-5 md:grid-cols-3"><LeadsBySource leads={leads}/><TopContactsCard contacts={contacts}/><Card className="p-6"><SectionHeading title="Won over time" subtitle="Value of closed-won deals" to="/pipeline"/><BalanceChart trend={data?.trend || []}/></Card></div>
      </>}
    </div>
  );
}

/* PipelineByStage: har stage ki value ki patti */
function PipelineByStage({ pipeline, className }) {
  const maxValue = Math.max(...pipeline.map((s) => s.value), 1);
  const totalValue = pipeline.reduce((sum, s) => sum + s.value, 0);

  return (
    <Card className={cn("p-6", className)}>
      <SectionHeading
        icon={Layers}
        title="Pipeline by Stage"
        subtitle="Deal value across each stage"
        to="/pipeline"
      />
      <div className="mt-5 space-y-4">
        {pipeline.map((s) => {
          const style = STAGE_STYLES[s.stage] || STAGE_STYLES.New;
          const pct = totalValue ? Math.round((s.value / totalValue) * 100) : 0;
          return (
            <div key={s.stage}>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-medium text-ink">
                  <span className={cn("h-2.5 w-2.5 rounded-full", style.dot)} />
                  {s.stage}
                  <span className="text-ink-soft">· {s.count}</span>
                </span>
                <span className="font-semibold text-ink">
                  {currency(s.value, { compact: true })}
                  <span className="ml-1.5 text-xs font-normal text-ink-soft">{pct}%</span>
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-surface-muted">
                <div
                  className={cn("h-full rounded-full transition-all", style.bar)}
                  style={{ width: `${Math.max((s.value / maxValue) * 100, 2)}%` }}
                />
              </div>
            </div>
          );
        })}
        {pipeline.length === 0 && (
          <p className="py-6 text-center text-sm text-ink-soft">No pipeline data yet.</p>
        )}
      </div>
    </Card>
  );
}

/* LeadsBySource: leads kahan se aaye (donut chart) */
function LeadsBySource({ leads }) {
  // source ke hisaab se gino: { Website: 3, Referral: 2 }
  const grouped = leads.reduce((acc, l) => {
    const key = l.source || "Other";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const dataset = Object.entries(grouped).map(([name, value]) => ({ name, value }));

  return (
    <Card className="p-6">
      <SectionHeading icon={PieIcon} title="Leads by Source" subtitle="Where leads come from" />
      {dataset.length === 0 ? (
        <p className="py-10 text-center text-sm text-ink-soft">No leads yet.</p>
      ) : (
        <div className="mt-2 flex items-center gap-4">
          <div className="relative h-36 w-36 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={dataset}
                  dataKey="value"
                  innerRadius={44}
                  outerRadius={66}
                  paddingAngle={2}
                  stroke="none"
                >
                  {dataset.map((_, i) => (
                    <Cell key={i} fill={SOURCE_COLORS[i % SOURCE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip unit=" leads" />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-xl font-bold text-ink">{leads.length}</span>
              <span className="text-[11px] text-ink-soft">leads</span>
            </div>
          </div>
          <ul className="flex-1 space-y-1.5">
            {dataset.map((d, i) => (
              <li key={d.name} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-ink-soft">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: SOURCE_COLORS[i % SOURCE_COLORS.length] }}
                  />
                  {d.name}
                </span>
                <span className="font-medium text-ink">{d.value}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

/* UpcomingTasks: agle 4 adhoore tasks (tareekh ke hisaab se) */
function UpcomingTasks({ tasks }) {
  const upcoming = tasks
    .filter((t) => t.status !== "Completed")
    .sort((a, b) => {
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate) - new Date(b.dueDate);
    })
    .slice(0, 4);

  return (
    <Card className="flex flex-col p-6">
      <SectionHeading
        icon={CalendarClock}
        title="Upcoming Follow-ups"
        subtitle="Don't let these slip"
        to="/tasks"
      />
      {upcoming.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-soft">You're all caught up 🎉</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {upcoming.map((t) => {
            const overdue = t.dueDate && isPast(new Date(t.dueDate));
            return (
              <li key={t._id} className="flex items-start gap-3">
                <span
                  className={cn(
                    "mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
                    overdue ? "bg-rose-50 text-rose-600" : "bg-brand-50 text-brand-600"
                  )}
                >
                  {overdue ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : (
                    <Clock className="h-3.5 w-3.5" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{t.title}</p>
                  <p className={cn("text-xs", overdue ? "text-rose-600" : "text-ink-soft")}>
                    {t.dueDate ? shortDate(t.dueDate) : "No due date"}
                    {t.relatedLead?.name ? ` · ${t.relatedLead.name}` : ""}
                  </p>
                </div>
                <Badge className={PRIORITY_STYLES[t.priority]}>{t.priority}</Badge>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* TopDeals: sab se bari 5 khuli deals */
function TopDeals({ leads }) {
  const deals = [...leads]
    .filter((l) => l.status !== "Won" && l.status !== "Lost")
    .sort((a, b) => (b.value || 0) - (a.value || 0))
    .slice(0, 5);

  return (
    <Card className="flex flex-col p-6">
      <SectionHeading
        icon={Trophy}
        title="Top Open Deals"
        subtitle="Biggest active opportunities"
        to="/leads"
      />
      {deals.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-soft">No open deals yet.</p>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {deals.map((l, i) => {
            const style = STAGE_STYLES[l.status] || STAGE_STYLES.New;
            return (
              <li key={l._id} className="flex items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-semibold text-ink-soft">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{l.name}</p>
                  <p className="flex items-center gap-1 truncate text-xs text-ink-soft">
                    <Building2 className="h-3 w-3" /> {l.company || "—"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-ink">
                    {currency(l.value, { compact: true })}
                  </p>
                  <span className={cn("text-[11px] font-medium", style.badge, "bg-transparent px-0")}>
                    {l.status}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* EngagementChart: har mahine ke naye leads ka bar chart. Sab se unchi patti par bubble */
function EngagementChart({ trend }) {
  const counts = trend.map((t) => t.leads);
  const max = Math.max(...counts, 1);
  const maxIndex = counts.indexOf(max);
  const prev = maxIndex > 0 ? counts[maxIndex - 1] : 0;
  const growth = prev > 0 ? Math.round(((max - prev) / prev) * 1000) / 10 : null;

  // Bubble: pichhle mahine se barhao (%), na ho to sirf ginti
  const renderPeak = (props) => {
    const { x, y, width, index } = props;
    if (index !== maxIndex || max === 0) return null;
    const cx = x + width / 2;
    const text = growth !== null ? `${growth >= 0 ? "+" : ""}${growth}%` : `${max}`;
    return (
      <g>
        <circle cx={cx} cy={y} r={5} fill="#165e50" stroke="#fff" strokeWidth={2} />
        <rect x={cx - 26} y={y - 34} width={52} height={22} rx={11} fill="#165e50" />
        <text x={cx} y={y - 19} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">
          {text}
        </text>
      </g>
    );
  };

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={trend} barCategoryGap="28%" margin={{ top: 30 }}>
        <CartesianGrid vertical={false} stroke="#e8eef3" strokeDasharray="4 4" />
        <XAxis
          dataKey="month"
          axisLine={false}
          tickLine={false}
          tick={{ fill: "#64748b", fontSize: 12 }}
          dy={6}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fill: "#64748b", fontSize: 12 }}
          width={30}
          allowDecimals={false}
        />
        <Tooltip cursor={{ fill: "#f1f5f9" }} content={<ChartTooltip unit=" leads" />} />
        <Bar dataKey="leads" radius={[14, 14, 14, 14]} maxBarSize={42} label={renderPeak}>
          {trend.map((t, i) => (
            <Cell key={i} fill={i === maxIndex ? "#165e50" : "#bdddd0"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/* BalanceChart: jeet ki value ka chhota area chart */
function BalanceChart({ trend }) {
  return (
    <ResponsiveContainer width="100%" height={120}>
      <AreaChart data={trend} margin={{ top: 14, right: 0, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="balance" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#358b76" stopOpacity={0.3} />
            <stop offset="100%" stopColor="#358b76" stopOpacity={0} />
          </linearGradient>
        </defs>
        <Tooltip content={<ChartTooltip prefix="$" />} />
        <Area type="monotone" dataKey="won" stroke="#1c7562" strokeWidth={2.5} fill="url(#balance)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/* ChartTooltip: chart par mouse le jane par dikhne wala chhota dibba */
function ChartTooltip({ active, payload, label, prefix = "", unit = "" }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 shadow-[var(--shadow-pop)]">
      <p className="text-xs font-medium text-ink-soft">{label ?? payload[0].name}</p>
      <p className="text-sm font-semibold text-ink">
        {prefix}
        {Number(payload[0].value).toLocaleString()}
        {unit}
      </p>
    </div>
  );
}

/* ActivityTable: haal mein badle hue leads ki table */
function ActivityTable({ leads }) {
  if (!leads.length)
    return <p className="py-10 text-center text-sm text-ink-soft">No recent activity yet.</p>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-ink-soft">
            <th className="pb-3 font-medium">Name</th>
            <th className="pb-3 font-medium">Date</th>
            <th className="hidden pb-3 font-medium sm:table-cell">Time</th>
            <th className="pb-3 font-medium">Status</th>
            <th className="pb-3 text-right font-medium">Value</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((l) => {
            const style = STAGE_STYLES[l.status] || STAGE_STYLES.New;
            return (
              <tr key={l._id} className="border-t border-line transition hover:bg-surface-muted/50">
                <td className="py-3.5">
                  <div className="flex items-center gap-3">
                    <Avatar name={l.name} size="sm" />
                    <div>
                      <p className="font-medium text-ink">{l.name}</p>
                      <p className="text-xs text-ink-soft">{l.company || "—"}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3.5 text-ink-soft">{shortDate(l.updatedAt)}</td>
                <td className="hidden py-3.5 text-ink-soft sm:table-cell">{timeOf(l.updatedAt)}</td>
                <td className="py-3.5">
                  <span className="inline-flex items-center gap-1.5 text-sm text-ink">
                    <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} />
                    {l.status}
                  </span>
                </td>
                <td className="py-3.5 text-right font-semibold text-ink">{currency(l.value)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* TopContactsCard: contacts ke gol chehre ek dusre par chadhe hue */
function TopContactsCard({ contacts }) {
  const top = contacts.slice(0, 4);
  const overflow = Math.max(contacts.length - top.length, 0);

  return (
    <Card className="p-6">
      <SectionHeading title="Top Contacts" subtitle="Your key relationships" to="/contacts" />
      {contacts.length === 0 ? (
        <p className="mt-4 text-sm text-ink-soft">No contacts yet.</p>
      ) : (
        <div className="mt-5 flex items-center justify-between">
          <div className="flex -space-x-3">
            {top.map((c) => (
              <Avatar key={c._id} name={c.name} size="md" className="ring-2 ring-surface" />
            ))}
            {overflow > 0 && (
              <div className="brand-gradient flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold text-white ring-2 ring-surface">
                +{overflow}
              </div>
            )}
          </div>
          <Link to="/contacts" className="text-sm font-medium text-brand-700 hover:underline">
            View all
          </Link>
        </div>
      )}
    </Card>
  );
}

/* DashboardSkeleton: load hote waqt dhundle dibbe */
function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-12 w-80" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-3">
          <Skeleton className="h-64 rounded-3xl" />
          <Skeleton className="h-24 rounded-3xl" />
        </div>
        <div className="space-y-5 lg:col-span-6">
          <Skeleton className="h-80 rounded-3xl" />
          <Skeleton className="h-64 rounded-3xl" />
        </div>
        <div className="space-y-5 lg:col-span-3">
          <Skeleton className="h-56 rounded-3xl" />
          <Skeleton className="h-32 rounded-3xl" />
          <Skeleton className="h-32 rounded-3xl" />
        </div>
      </div>
    </div>
  );
}
import { useEffect, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  useDroppable,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  arrayMove,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Sparkles,
  GripVertical,
  Building2,
  TrendingUp,
  Layers,
  Target,
  DollarSign,
} from "lucide-react";
import { PageHeader } from "../components/common/PageHeader";
import { Spinner, Avatar, Badge, Card } from "../components/ui";
import { leadsApi, aiApi } from "../lib/services";
import { currency } from "../lib/format";
import { PIPELINE_STAGES, STAGE_STYLES, PRIORITY_STYLES } from "../lib/constants";
import { cn } from "../lib/utils";
import { toast } from "sonner";

/* Seedhi list ko stage ke hisaab se dabbon mein baanto:
   { New: [...], Contacted: [...], ... } */
const toBoard = (leads) => {
  const board = Object.fromEntries(PIPELINE_STAGES.map((s) => [s, []]));
  for (const l of leads) (board[l.status] || board.New).push(l);
  return board;
};

export default function Pipeline() {
  const [board, setBoard] = useState(null); // null = load ho raha hai
  const [pagination,setPagination]=useState({hasMore:false,nextCursor:null});
  const [loadingMore,setLoadingMore]=useState(false);
  const [activeId, setActiveId] = useState(null); // jo card abhi pakda hua hai

  // Mouse ko 6px hilne par hi drag shuru ho (warna click aur drag mix ho jate)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  useEffect(() => {
    leadsApi
      .list()
      .then((res) => {setBoard(toBoard(res.leads));setPagination(res.pagination);})
      .catch(() => setBoard(toBoard([])));
  }, []);

  const loadMore=async()=>{
    if(loadingMore||!pagination.nextCursor)return;
    setLoadingMore(true);
    try {const result=await leadsApi.list({cursor:pagination.nextCursor,limit:200});setBoard(current=>{const all=Object.values(current).flat();const seen=new Set(all.map(l=>l._id));return toBoard([...all,...result.leads.filter(l=>!seen.has(l._id))]);});setPagination(result.pagination);}
    catch(err){toast.error(err.message||"Could not load the next page");}finally{setLoadingMore(false);}
  };
  if (!board) return <Spinner />;

  // Ye id kis column ki hai? (id column ka naam ho ya kisi card ki)
  const findContainer = (id) => {
    if (id in board) return id;
    return PIPELINE_STAGES.find((s) => board[s].some((l) => l._id === id));
  };

  const activeLead = activeId
    ? Object.values(board).flat().find((l) => l._id === activeId)
    : null;

  /* Drag ke dauran: card doosre column par pahunche to usay wahan foran daal do */
  const handleDragOver = ({ active, over }) => {
    if (!over) return;
    const from = findContainer(active.id);
    const to = findContainer(over.id);
    if (!from || !to || from === to) return;

    setBoard((prev) => {
      const fromItems = [...prev[from]];
      const toItems = [...prev[to]];
      const idx = fromItems.findIndex((l) => l._id === active.id);
      if (idx === -1) return prev;
      const [picked] = fromItems.splice(idx, 1);
      const moved = { ...picked, status: to }; // copy banao, purane ko mat chhedo
      // Jis card par ho uske saamne daalo, column par ho to aakhir mein
      const overIdx = toItems.findIndex((l) => l._id === over.id);
      toItems.splice(overIdx === -1 ? toItems.length : overIdx, 0, moved);
      return { ...prev, [from]: fromItems, [to]: toItems };
    });
  };

  /* Chhorte hi: aakhri tarteeb tay karo aur backend mein mehfooz karo */
  const handleDragEnd = ({ active, over }) => {
    setActiveId(null);
    if (!over) return;
    const container = findContainer(over.id);
    if (!container) return;

    const items = board[container];
    const oldIdx = items.findIndex((l) => l._id === active.id);
    const newIdx = items.findIndex((l) => l._id === over.id);
    const reordered =
      oldIdx !== -1 && newIdx !== -1 ? arrayMove(items, oldIdx, newIdx) : items;
    const next = { ...board, [container]: reordered };
    setBoard(next);

    // Har card ke liye { id, status, order } ki fehrist
    const updates = [];
    PIPELINE_STAGES.forEach((stage) => {
      next[stage].forEach((l, order) =>
        updates.push({ id: l._id, status: stage, order })
      );
    });
    (async()=>{for(let i=0;i<updates.length;i+=200)await leadsApi.reorder(updates.slice(i,i+200));})().catch(()=>toast.error("Could not save pipeline; refresh before moving another card"));
  };

  /* ── Upar ke dibbon ke number ── */
  const allLeads = Object.values(board).flat();
  const totalValue = allLeads.reduce((s, l) => s + (l.value || 0), 0);
  const openDeals = allLeads.filter((l) => l.status !== "Won" && l.status !== "Lost");
  const wonLeads = allLeads.filter((l) => l.status === "Won");
  const wonValue = wonLeads.reduce((s, l) => s + (l.value || 0), 0);
  const closedCount = wonLeads.length + (board.Lost?.length || 0);
  const winRate = closedCount > 0 ? Math.round((wonLeads.length / closedCount) * 100) : 0;
  
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3 text-xs text-ink-soft"><span>Pipeline totals describe loaded cards. Load earlier records to include them.</span>{pagination.hasMore&&<button disabled={loadingMore} onClick={loadMore} className="font-semibold text-brand-700">{loadingMore?"Loading…":"Load more leads"}</button>}</div>
      <PageHeader
        title="Pipeline"
        subtitle={`${allLeads.length} leads · ${currency(totalValue, { compact: true })} in play`}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          icon={DollarSign}
          tint="bg-brand-50 text-brand-600"
          label="Total pipeline"
          value={currency(totalValue, { compact: true })}
        />
        <StatTile
          icon={Layers}
          tint="bg-sky-50 text-sky-600"
          label="Open deals"
          value={openDeals.length}
        />
        <StatTile
          icon={Target}
          tint="bg-emerald-50 text-emerald-600"
          label="Won value"
          value={currency(wonValue, { compact: true })}
        />
        <StatTile
          icon={TrendingUp}
          tint="bg-violet-50 text-violet-600"
          label="Win rate"
          value={`${winRate}%`}
        />
      </div>

      {/* DndContext = drag aur drop ka poora ilaqa */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={({ active }) => setActiveId(active.id)}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="flex gap-4 overflow-x-auto pb-4">
          {PIPELINE_STAGES.map((stage) => (
            <Column key={stage} stage={stage} leads={board[stage]} />
          ))}
        </div>

        {/* Ghaseette waqt ungli ke saath chalne wali card ki parchhai */}
        <DragOverlay>
          {activeLead ? <LeadCard lead={activeLead} overlay /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}

/* StatTile: upar ka chhota dibba */
function StatTile({ icon: Icon, label, value, tint }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl", tint)}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs text-ink-soft">{label}</p>
          <p className="font-display text-lg font-bold text-ink">{value}</p>
        </div>
      </div>
    </Card>
  );
}

/* Column: ek stage ka khana (jahan cards giraye jate hain) */
function Column({ stage, leads }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const style = STAGE_STYLES[stage] || STAGE_STYLES.New;
  const value = leads.reduce((s, l) => s + (l.value || 0), 0);

  return (
    <div className="flex w-80 shrink-0 flex-col">
      <div className={cn("mb-2 h-1 w-full rounded-full", style.bar)} />

      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className={cn("h-2.5 w-2.5 rounded-full", style.dot)} />
          <h3 className="text-sm font-semibold text-ink">{stage}</h3>
          <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-xs font-medium text-ink-soft shadow-sm">
            {leads.length}
          </span>
        </div>
        <span className="text-xs font-medium text-ink-soft">
          {currency(value, { compact: true })}
        </span>
      </div>

      <div
        ref={setNodeRef}
        className={cn(
          "flex min-h-[60vh] flex-1 flex-col gap-3 rounded-3xl border-2 border-dashed border-transparent bg-surface-muted/60 p-3 transition",
          isOver && "border-brand-300 bg-brand-50/60"
        )}
      >
        <SortableContext
          items={leads.map((l) => l._id)}
          strategy={verticalListSortingStrategy}
        >
          {leads.map((lead) => (
            <SortableCard key={lead._id} lead={lead} />
          ))}
        </SortableContext>
        {leads.length === 0 && (
          <p className="mt-6 text-center text-xs text-ink-soft">Drop leads here</p>
        )}
      </div>
    </div>
  );
}

/* SortableCard: card ko "ghaseetne ke qabil" banane wala lifafa */
function SortableCard({ lead }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: lead._id });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(isDragging && "opacity-40")}
    >
      <LeadCard lead={lead} dragHandle={{ attributes, listeners }} />
    </div>
  );
}

/* LeadCard: card ki shakal (naam, company, value, priority, AI button) */
function LeadCard({ lead, dragHandle, overlay }) {
  const [suggesting, setSuggesting] = useState(false);

  // AI: is lead ka agla behtareen qadam (Marhala 9 wala hi AI)
  const suggest = async (e) => {
    e.stopPropagation();
    setSuggesting(true);
    try {
      const res = await aiApi.leadSummary({ leadId: lead._id });
      toast(`AI suggestion for ${lead.name}`, {
        description: `${res.nextBestAction} (suggested priority: ${res.suggestedPriority})`,
        duration: 7000,
      });
    } catch (err) {
      toast.error(err.message || "AI unavailable");
    } finally {
      setSuggesting(false);
    }
  };

  return (
    <div
      className={cn(
        "group rounded-2xl border border-line/60 bg-surface p-3.5 shadow-[var(--shadow-soft)] transition",
        overlay ? "rotate-2 shadow-[var(--shadow-pop)]" : "hover:shadow-[var(--shadow-card)]"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Avatar name={lead.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{lead.name}</p>
            <p className="flex items-center gap-1 truncate text-xs text-ink-soft">
              <Building2 className="h-3 w-3 shrink-0" />
              {lead.company || "—"}
            </p>
          </div>
        </div>
        {dragHandle && (
          <button
            {...dragHandle.attributes}
            {...dragHandle.listeners}
            className="cursor-grab text-ink-soft/50 transition hover:text-ink-soft active:cursor-grabbing"
            aria-label="Drag"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between">
        <span className="text-sm font-bold text-ink">{currency(lead.value)}</span>
        <Badge className={PRIORITY_STYLES[lead.priority]}>{lead.priority}</Badge>
      </div>

      {!overlay && (
        <button
          onClick={suggest}
          disabled={suggesting}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand-50 py-1.5 text-xs font-medium text-brand-700 opacity-0 transition hover:bg-brand-100 group-hover:opacity-100 disabled:opacity-60"
        >
          <Sparkles className={cn("h-3.5 w-3.5", suggesting && "animate-pulse")} />
          {suggesting ? "Thinking…" : "AI suggest next step"}
        </button>
      )}
    </div>
  );
}
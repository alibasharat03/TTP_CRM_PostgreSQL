import { Button } from '../ui';
export function RecordPages({pager}) {
  if(pager.records===null)return null;
  return <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-xs text-ink-soft">
    <span>{pager.records.length} records loaded. Filters and search query the database; summary counts on this list describe loaded records.</span>
    {pager.error&&<span role="alert" className="text-rose-700">{pager.error}<button onClick={pager.refresh} className="ml-2 underline">Retry</button></span>}
    {pager.pagination.hasMore&&<Button size="sm" variant="outline" onClick={pager.loadMore} loading={pager.loadingMore}>Load more</Button>}
  </div>;
}

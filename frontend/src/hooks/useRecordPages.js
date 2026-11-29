import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export function useRecordPages(api, key, params = {}) {
  const [records,setRecords]=useState(null);
  const [pagination,setPagination]=useState({hasMore:false,nextCursor:null});
  const [loadingMore,setLoadingMore]=useState(false);
  const [error,setError]=useState('');
  const sequence=useRef(0);
  const queryKey=JSON.stringify(params);
  const options=useMemo(()=>JSON.parse(queryKey),[queryKey]);
  const refresh=useCallback(async()=>{
    const version=++sequence.current;setError('');setRecords(null);
    try {const res=await api.list({...options,limit:100});if(version!==sequence.current)return;setRecords(res[key]||[]);setPagination(res.pagination||{hasMore:false,nextCursor:null});}
    catch(err){if(version===sequence.current){setError(err.message||'Could not load records');setRecords([]);}}
  },[api,key,options]);
  useEffect(()=>{
    let active=true;
    Promise.resolve().then(()=>{if(active)refresh();});
    // This ref is a request counter, not a DOM node; cleanup invalidates old requests.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return()=>{active=false;sequence.current++;};
  },[refresh]);
  const loadMore=async()=>{
    if(loadingMore||!pagination.nextCursor)return;
    const version=sequence.current;setLoadingMore(true);setError('');
    try{const res=await api.list({...options,limit:100,cursor:pagination.nextCursor});if(version!==sequence.current)return;setRecords(current=>{const seen=new Set((current||[]).map(r=>r._id));return [...(current||[]),...(res[key]||[]).filter(r=>!seen.has(r._id))];});setPagination(res.pagination);}
    catch(err){if(version===sequence.current)setError(err.message||'Could not load more records');}
    finally{setLoadingMore(false);}
  };
  return {records,setRecords,refresh,pagination,loadMore,loadingMore,error};
}

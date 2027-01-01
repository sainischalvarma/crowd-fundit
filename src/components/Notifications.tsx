import {Week} from './Delivery';
import {useRecords} from '../services/operations';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, RefreshCw } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { API_BASE_URL } from '../services/api';
import { useSaved } from '../hooks/useSaved';
import { useCampaigns } from '../contexts/CampaignContext';
import './notifications.css';

type Notice={id:string;at:string;title:string;body:string;category:string;to:string;read:boolean};
const base=API_BASE_URL+'/notifications';

function useInbox(){
  const {user}=useAuth();
  const key=['notifications',user?.id,user?.role];
  const query=useQuery<Notice[]>({
    queryKey:key, enabled:!!user, gcTime:0, retry:1, refetchInterval:30000,
    queryFn:async({signal})=>{
      const res=await fetch(base,{credentials:'include',cache:'no-store',signal});
      if(!res.ok) throw new Error('Inbox unavailable');
      return res.json();
    }
  });
  return {query,key,user};
}

export function NotificationBell(){
  const {query,user}=useInbox();
  const client=useQueryClient();
  const live=useRecords<{live:boolean}>('/profile/preferences',!!user).data?.live;
  const id=user?.id;
  useEffect(()=>{
    if(!live||!id||typeof EventSource==='undefined')return;
    const source=new EventSource(base+'/stream',{withCredentials:true});
    const refresh=()=>{
      void client.invalidateQueries({queryKey:['notifications',id]});
      void client.invalidateQueries({predicate:q=>q.queryKey[1]===id&&String(q.queryKey[2]).startsWith('/journal/mine/')});
    };
    let connected=false;
    source.onopen=()=>{
      if(connected)refresh();
      connected=true;
    };
    source.onmessage=refresh;
    return ()=>source.close();
  },[id,client,live]);
  if(!user) return null;
  const count=query.error?0:query.data?.filter(row=>!row.read).length || 0;
  return <Link className="icon-btn inbox-bell" aria-label={'Notifications, '+count+' unread'}
    to={'/'+user.role+'-dashboard?tab=notifications'}>
    <Bell size={19}/>{count>0 && <span>{count}</span>}
  </Link>;
}

export default function Notifications(){
  const {query,key,user}=useInbox();
  const client=useQueryClient();
  const [unread,setUnread]=useState(false);
  const [category,setCategory]=useState('');
  const saved=useSaved();
  const {campaigns}=useCampaigns();
  const ending=campaigns.filter(c=>{
    const left=Date.parse(c.endDate)-Date.now();
    return saved.items.includes(c.id) && c.status==='active' && left>0 && left<=7*86400000;
  });
  const mutation=useMutation({
    mutationFn:async({ids,read}:{ids:string[];read:boolean})=>{
      const res=await fetch(base+'/read',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({ids,read})});
      if(!res.ok) throw new Error();
    },
    onSuccess:(_,change)=>client.setQueryData<Notice[]>(key,old=>old?.map(n=>change.ids.includes(n.id)?{...n,read:change.read}:n)),
    onSettled:()=>client.invalidateQueries({queryKey:key})
  });
  const rows=query.data || [];
  const pending=rows.filter(r=>!r.read);
  const categories=[...new Set(rows.map(r=>r.category))];
  const visible=rows.filter(r=>(!unread || !r.read)&&(!categories.includes(category)||category===r.category));
  return <section className="inbox">
    {user?.role!=='admin'&&<Week/>}
    <div className="inbox-tools"><h2>Messages and reminders</h2>
      <button disabled={query.isFetching} onClick={()=>{mutation.reset();void query.refetch();}}><RefreshCw size={15}/>Refresh inbox</button>
    </div>
    {query.error?<p role="alert">Inbox unavailable. Refresh to try again.</p>:query.isPending?<p role="status">Loading notifications…</p>:<>
      <p>{pending.length} unread · Latest 50 updates · Automatic refresh</p>
      <div className="inbox-tools">
        <button aria-pressed={!unread} onClick={()=>setUnread(false)}>All updates</button>
        <button aria-pressed={unread} onClick={()=>setUnread(true)}>Unread ({pending.length})</button>
        <select aria-label="Notification category" value={categories.includes(category)?category:''} onChange={e=>setCategory(e.target.value)}>
          <option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}
        </select>
        <button disabled={!pending.length||mutation.isPending} onClick={()=>mutation.mutate({ids:pending.map(r=>r.id),read:true})}>
          <CheckCheck size={16}/>Mark all as read</button>
      </div>
      {mutation.error && <p role="alert">Could not update read status. Refresh the inbox and try again.</p>}
      {!visible.length && <p className="py-6 text-center">{unread?'No unread updates here.':'No updates yet.'}</p>}
      {visible.map(n=><article key={n.id} data-unread={!n.read}>
        <small>{n.category} · <time dateTime={n.at}>{new Date(n.at).toLocaleString('en-IN')}</time></small>
        <Link to={n.to} onClick={()=>{if(!n.read)mutation.mutate({ids:[n.id],read:true});}}>
          <strong>{n.title}</strong><span>{n.body}</span>
        </Link>
        <button disabled={mutation.isPending} onClick={()=>mutation.mutate({ids:[n.id],read:!n.read})}>{n.read?'Mark unread':'Mark read'}</button>
      </article>)}
      {!unread && !category && user?.role!=='admin' && ending.length>0 && <>
        <h3>Saved on this device · Closing this week</h3>
        {ending.map(c=><article key={c.id}><Link to={'/campaign/'+c.id}>{c.title} · Ends {new Date(c.endDate).toLocaleDateString('en-IN')}</Link></article>)}
      </>}
    </>}
  </section>;
}

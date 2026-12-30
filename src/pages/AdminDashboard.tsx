import WorkspaceNav from '../components/WorkspaceNav';
import { useSearchParams } from 'react-router-dom';
import Notifications from '../components/Notifications';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bell, Activity, ChartColumn, Download, RefreshCw, Shield, Target, UserCheck, Users, Wallet, Flag } from 'lucide-react';
import VerificationPanel from '../components/VerificationModal';
import SubmissionQueue from '../components/SubmissionQueue';
import { API_BASE_URL } from '../services/api';
import './admin.css';

const tabs = {
  overview: ['Overview', ChartColumn],
  review: ['Review queue', Shield],
  verification: ['Creator reviews', UserCheck],
  accounts: ['Accounts', Users],
  campaigns: ['Campaigns', Target],
  transactions: ['Transactions', Wallet],
  alerts: ['Risk alerts', Flag],
  activity: ['Admin activity', Activity],
  notifications:['Notifications', Bell],
} as const;
type Tab = keyof typeof tabs;
type View = Exclude<Tab, 'review' | 'verification' | 'notifications'>;
type Row = Record<string, string | number | boolean>;
type Daily = {date:string; amount:number; count:number};
type Summary = {daily:Daily[]; accounts:number; creators:number; active:number; submissions:number; reviews:number};
type Report = {demo:boolean} & (Summary | {rows:Row[]; truncated:boolean});
const columns = {
  accounts: ['name','role','email','phone','suspended','_id','createdAt'],
  campaigns: ['title','creatorName','status','currentAmount','goal','endDate','_id'],
  transactions: ['createdAt','amount','paymentMethod','transactionId','donor','campaign'],
  alerts: ['hour','donor','count','largest','total'],
  activity: ['date','target','action','reason','reviewer','record']
};
const labels: Record<string,string> = {
  _id:'ID', createdAt:'Created', creatorName:'Creator', currentAmount:'Raised', endDate:'Deadline',
  suspended:'Access', paymentMethod:'Method', transactionId:'Transaction ID', hour:'Hour (UTC)'
};
const money = (amount:number) => '₹' + amount.toLocaleString('en-IN');
const base = API_BASE_URL + '/admin/';
function display(key:string, value:Row[string]) {
  if (key === 'suspended') return value ? 'Suspended' : 'Active';
  if (value == null || value === '') return '—';
  if (['amount','total','largest','goal','currentAmount'].includes(key)) return money(Number(value));
  if (['createdAt','date','endDate','hour'].includes(key)) return new Date(String(value)).toLocaleString('en-GB',{timeZone:'UTC'});
  return String(value);
}
function download(view:View, keys:string[], rows:Row[]) {
  const escape = (value:unknown) => {
    const text = String(value ?? '');
    const safe = /^[=+@-]/.test(text.trimStart()) || text.charCodeAt(0) < 32 ? "'" + text : text;
    return '"' + safe.replace(/"/g,'""') + '"';
  };
  const csv = [keys, ...rows.map(row=>keys.map(key=>row[key]))].map(line=>line.map(escape).join(',')).join('\r\n');
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  anchor.download = 'crowdfundit-' + view + '.csv';
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(anchor.href),1000);
}

function Overview({data, go}:{data:Summary; go:(tab:Tab)=>void}) {
  const [hover,setHover] = useState<number>();
  const {daily} = data;
  const amount = daily.reduce((sum,item)=>sum+item.amount,0);
  const count = daily.reduce((sum,item)=>sum+item.count,0);
  const peak = Math.max(1,...daily.map(item=>item.amount));
  const selected = daily[hover ?? daily.length-1];
  return <>
    <div className="ops-metrics">
      <button onClick={()=>go('accounts')}><Users size={18}/>Accounts<strong>{data.accounts}</strong>{data.creators} creators</button>
      <button onClick={()=>go('campaigns')}><Target size={18}/>Active campaigns<strong>{data.active}</strong>Open for support</button>
      <button onClick={()=>go('review')}><Shield size={18}/>Campaign reviews<strong>{data.submissions}</strong>View queue →</button>
      <button onClick={()=>go('verification')}><UserCheck size={18}/>Creator reviews<strong>{data.reviews}</strong>View queue →</button>
    </div>
    <div className="ops-chart">
      <p>Contributions · Last {daily.length} days</p>
      <h3>{money(amount)}</h3>
      <p>{count} transactions</p>
      {count === 0 ? <p className="ops-empty">No contributions in this period. Choose a different date range to check earlier activity.</p> : <>
      <div className="ops-bars" onMouseLeave={()=>setHover(undefined)}>
        {daily.map((item,index)=><button key={item.date}
          aria-label={item.date+' · '+money(item.amount)+' · '+item.count+' transactions'}
          onMouseEnter={()=>setHover(index)} onFocus={()=>setHover(index)} onClick={()=>setHover(index)}>
          <span style={{height:Math.max(1,item.amount/peak*100)+'%'}}/>
        </button>)}
      </div>
      <div className="flex justify-between"><span>{daily[0].date}</span><span>{daily[daily.length-1].date}</span></div>
      <p className="mt-4">{selected.date} UTC · {money(selected.amount)} · {selected.count} transactions</p>
      </>}
    </div>
  </>;
}

function Records({view,rows,truncated,reload}:{view:keyof typeof columns;rows:Row[];truncated:boolean;reload:()=>void}) {
  const [search,setSearch] = useState('');
  const [page,setPage] = useState(0);
  const [target,setTarget] = useState<Row>();
  const [reason,setReason] = useState('');
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const keys = columns[view];
  const filtered = rows.filter(row=>keys.some(k=>display(k,row[k]).toLowerCase().includes(search.trim().toLowerCase())));
  const last = Math.max(0,Math.ceil(filtered.length/10)-1);
  const current = Math.min(page,last);
  async function changeAccess() {
    if (!target || busy) return;
    setBusy(true);
    try {
      const response = await fetch(base+'accounts/'+target._id,{
        method:'POST', credentials:'include', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({suspended:!target.suspended,reason})
      });
      if (!response.ok) throw new Error();
      setMessage(target.suspended ? 'Account restored. A new login is required.' : 'Account suspended. Existing sessions have been revoked.');
      setTarget(undefined);
      reload();
    } catch { setMessage('Could not change access. Refresh and check the current account status.'); }
    finally { setBusy(false); }
  }
  return <>
    {view==='alerts' && <p>Manual review only. Flags show five or more contributions by one donor in a UTC hour, or a single contribution of ₹1,00,000 or more.</p>}
    {view==='activity' && <p>Recorded account changes and campaign and creator review decisions.</p>}
    <div className="ops-tools">
      <input type="search" aria-label="Search records" placeholder="Search records…" value={search}
        onChange={e=>{setSearch(e.target.value);setPage(0);}}/>
      <button disabled={!filtered.length} onClick={()=>download(view,keys,filtered)}><Download size={16}/>Export CSV ({filtered.length})</button>
    </div>
    {truncated && <p>Search and export cover the latest 500 records.</p>}
    {target && <form className="ops-confirm" onSubmit={e=>{e.preventDefault();void changeAccess();}}>
      <strong>{target.suspended?'Restore':'Suspend'} access for {target.name} ({target.email || target.phone})?</strong>
      <p>Access changes require a fresh login. Published campaigns remain unchanged.</p>
      <input aria-label="Reason for access change" required maxLength={300} placeholder="Reason for the activity log" value={reason} onChange={e=>setReason(e.target.value)}/>
      <div className="ops-tools"><button disabled={!reason.trim() || busy}>Confirm change</button>
      <button type="button" disabled={busy} onClick={()=>setTarget(undefined)}>Cancel</button></div>
    </form>}
    <p role="status">{message}</p>
    {filtered.length ? <>
      <div className="ops-scroll" tabIndex={0}>
        <table><thead><tr>{view==='accounts' && <th>Action</th>}{keys.map(k=><th key={k}>{labels[k] || k}</th>)}</tr></thead>
        <tbody>{filtered.slice(current*10,current*10+10).map((row,i)=><tr key={i}>
          {view==='accounts' && <td>{row.role!=='admin' && <button disabled={busy} onClick={()=>{
            setTarget(row);setReason('');setMessage('');
          }}>{row.suspended?'Restore':'Suspend'}</button>}</td>}
          {keys.map(k=><td key={k}>{display(k,row[k])}</td>)}
        </tr>)}</tbody></table>
      </div>
      <div className="ops-tools"><button disabled={!current} onClick={()=>setPage(current-1)}>Previous</button>
        <span>{current+1} / {last+1}</span><button disabled={current===last} onClick={()=>setPage(current+1)}>Next</button></div>
    </> : <p className="py-8 text-center">{search?'No matching records.':'No records to show.'}</p>}
  </>;
}

function Reports({view,go}:{view:View;go:(tab:Tab)=>void}) {
  const [days,setDays] = useState(30);
  const {data,error,refetch,isFetching,dataUpdatedAt} = useQuery<Report>({
    queryKey:['admin',view,days], gcTime:0, retry:false, refetchInterval:30000,
    queryFn:async({signal})=>{
      const res = await fetch(base+view+'?days='+days,{signal,credentials:'include',cache:'no-store'});
      if (!res.ok) throw new Error('Unable to load records. Check your admin session and try again.');
      return res.json();
    }
  });
  return <section className="ops">
    <div className="ops-tools">
      <h2>{tabs[view][0]}</h2>
      {!['accounts','campaigns'].includes(view) && <select value={days} aria-label="Date range" onChange={e=>setDays(Number(e.target.value))}>
        {[7,30,90].map(n=><option key={n} value={n}>Last {n} days</option>)}
      </select>}
      <button disabled={isFetching} onClick={()=>void refetch()}><RefreshCw size={15}/>Refresh</button>
    </div>
    {error ? <p role="alert">{error.message}</p> : !data ? <p>Loading records…</p> : <>
      <p className="ops-meta">{data.demo && 'Practice data · '}Updated {new Date(dataUpdatedAt).toLocaleTimeString()} · Dates in UTC</p>
      {'daily' in data ? <Overview key={days} data={data} go={go}/> :
        view!=='overview' && <Records key={days} view={view} rows={data.rows} truncated={data.truncated} reload={()=>void refetch()}/>}
    </>}
  </section>;
}

export default function AdminDashboard() {
  const [params,setParams]=useSearchParams();
  const requested=params.get('tab') || '';
  const active=Object.prototype.hasOwnProperty.call(tabs,requested)?requested as Tab:'overview';
  const setActive=(tab:Tab)=>setParams({tab});
  return <div className="dashboard admin-workspace"><div>
    <header className="dash-head"><div className="eyebrow">Admin workspace</div>
      <div className="creator-line"><h1>{active==='overview'?'Admin Dashboard':tabs[active][0]}</h1>
        <button className="btn-hero" onClick={()=>setActive(active==='review'?'verification':'review')}>
          <Shield size={18}/>{active==='review'?'Review creators':'Review campaigns'}
        </button>
      </div>
    </header>
    <WorkspaceNav label="Administration" current={tabs[active][0]}>
      {(Object.keys(tabs) as Tab[]).map(id=>{
        const [label,Icon] = tabs[id];
        return <button key={id} className="flex items-center gap-2 text-sm" aria-current={active===id?'page':undefined}
          onClick={()=>setActive(id)}><Icon size={18}/><span>{label}</span></button>;
      })}
    </WorkspaceNav>
    <div className="dash-content">
      {active==='notifications'?<Notifications/>:active==='verification'?<VerificationPanel admin/>:active==='review'?<SubmissionQueue admin/>:<Reports key={active} view={active} go={setActive}/>}
    </div>
  </div></div>;
}

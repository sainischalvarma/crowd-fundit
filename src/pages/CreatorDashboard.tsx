import {useLanguage} from '../hooks/useLanguage';
import {Insights} from '../components/Community';
import WorkspaceNav from '../components/WorkspaceNav';
import Notifications from '../components/Notifications';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, Bell, ChartColumn, Heart, LayoutDashboard, Plus, Settings, Target, Users, Wallet, ArrowUpRight } from 'lucide-react';
import { API_BASE_URL, apiService, type Campaign, type Contribution } from '../services/api';
import { mySubmission } from '../services/verificationService';
import { useAuth } from '../contexts/AuthContext';
import { useCampaigns } from '../contexts/CampaignContext';
import { useSaved } from '../hooks/useSaved';
import VerificationPanel from '../components/VerificationModal';
import SubmissionQueue from '../components/SubmissionQueue';
import './creator.css';

const tabs = {
  overview:['Overview',LayoutDashboard], campaigns:['My campaigns',Target],
  verification:['Verification',BadgeCheck], donors:['Donors',Users],
  finances:['Finances',Wallet], analytics:['Analytics',ChartColumn],
  notifications:['Notifications',Bell], settings:['Settings',Settings]
} as const;
type Tab = keyof typeof tabs;
type Gift = { _id:string; amount:number; campaign:string; name:string; createdAt:string; message?:string; thanks?:string };
type Inbox = {unique:number; repeat:number; rows:Gift[]};
const receivedUrl = API_BASE_URL+'/campaigns/received';
const money = (value:number)=>'₹'+value.toLocaleString('en-IN');
const date = (value:string)=>new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
const total = (rows:{amount:number}[])=>rows.reduce((n,r)=>n+r.amount,0);
const demo = import.meta.env.MODE==='demo';
const link = (tab:string)=>'/creator-dashboard?tab='+tab;

async function load() {
  const [campaigns, inbox, verification] = await Promise.all([
    apiService.submissions(false),
    fetch(receivedUrl,{credentials:'include',cache:'no-store'}).then(res=>{
      if (!res.ok) throw new Error();
      return res.json() as Promise<Inbox>;
    }),
    mySubmission().catch(()=>undefined)
  ]);
  return {campaigns,inbox,verification};
}

function download(name:string, text:string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff',text],{type:name.endsWith('.csv')?'text/csv':'text/plain'}));
  a.download = name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

function Metrics({items}:{items:[string,string|number,string][]}) {
  return <div className="creator-stats">{items.map(([label,value,to])=>{
    const Icon = to in tabs ? tabs[to as Tab][1] : Heart;
    return <Link key={label} to={link(to)}><Icon size={18}/>{label}<strong>{value}</strong></Link>;
  })}</div>;
}

function Progress({row}:{row:Campaign}) {
  const [notice,setNotice] = useState('');
  const raised = row.currentAmount || row.raised || 0;
  const goal = row.goalAmount || row.goal || 1;
  const percent = Math.floor(100*raised/goal);
  const url = '/campaign/'+row._id;
  const share = location.origin+url;
  return <article className="creator-row">
    <div className="creator-line"><Link className="font-bold" to={url}>{row.title} ↗</Link>
      <span>{row.status==='active' && Date.parse(row.endDate)<=Date.now()?'Ended':row.status}</span></div>
    <progress max={100} value={Math.min(percent,100)} aria-label={row.title}/>
    <div className="creator-line"><span>{money(raised)} of {money(goal)} · {percent}%</span><span>{row.backersCount || 0} contributions</span></div>
    <div className="creator-line mt-3">
      <Link to={url+'#journal'}>Manage updates & questions →</Link>
      <span>{date(row.endDate)}</span>
      <button onClick={async()=>{
        try {await navigator.clipboard.writeText(share);setNotice('Link copied');}
        catch {setNotice(share);}
      }}>Copy link</button>
      <a href={'https://wa.me/?text='+encodeURIComponent(row.title+' '+share)} target="_blank" rel="noreferrer">WhatsApp ↗</a>
    </div><p role="status">{notice}</p>
  </article>;
}

function Chart({rows,campaigns}:{rows:Gift[];campaigns:Campaign[]}) {
  const [days,setDays] = useState(30);
  const [id,setId] = useState('');
  const [selected,setSelected] = useState('');
  const today = new Date();
  today.setUTCHours(0,0,0,0);
  const start = today.getTime()-(days-1)*86400000;
  const filtered = rows.filter(r=>(!id || r.campaign===id) && Date.parse(r.createdAt)>=start);
  const buckets = new Map<string,number>();
  for (let i=0;i<days;i++) buckets.set(new Date(start+i*86400000).toISOString().slice(0,10),0);
  for (const r of filtered) {
    const key = r.createdAt.slice(0,10);
    buckets.set(key,(buckets.get(key)||0)+r.amount);
  }
  const peak = Math.max(1,...buckets.values());
  const current = buckets.has(selected)?selected:today.toISOString().slice(0,10);
  return <section className="creator-panel">
    <div className="creator-line"><h2>Fundraising trend</h2>
      <select aria-label="Campaign" value={id} onChange={e=>setId(e.target.value)}>
        <option value="">All campaigns</option>
        {campaigns.map(c=><option key={c._id} value={c._id}>{c.title}</option>)}
      </select>
      <select aria-label="Period" value={days} onChange={e=>setDays(Number(e.target.value))}>
        {[7,30,90].map(n=><option key={n} value={n}>Last {n} days</option>)}
      </select>
    </div>
    <p className="mt-4"><strong>{money(total(filtered))}</strong> · {filtered.length} contributions</p>
    {filtered.length ? <>
      <div className="creator-bars">{[...buckets].map(([day,n])=>
        <button key={day} onMouseEnter={()=>setSelected(day)} onFocus={()=>setSelected(day)} onClick={()=>setSelected(day)}
          aria-label={day+' '+money(n)}><span style={{height:Math.max(2,100*n/peak)+'%'}}/></button>)}</div>
      <div className="creator-line"><span>{current} UTC · {money(buckets.get(current)||0)}</span>
        <button onClick={()=>download('fundraising.csv',['Date UTC,Amount INR',...[...buckets].map(([d,n])=>d+','+n)].join('\r\n'))}>Export daily CSV</button>
      </div>
    </>:<p className="mt-2">No contributions during this period.</p>}
  </section>;
}

function ThankYou({gift,reload}:{gift:Gift;reload:()=>void}) {
  const [status,setStatus] = useState('');
  if (gift.thanks) return <p>Thank-you sent · {gift.thanks}</p>;
  return <details><summary className="cursor-pointer">Send a thank-you</summary>
    <form onSubmit={async e=>{
      e.preventDefault();
      const text = new FormData(e.currentTarget).get('text');
      setStatus('Sending…');
      try {
        const res = await fetch(receivedUrl+'/'+gift._id+'/thanks',{method:'POST',credentials:'include',
          headers:{'Content-Type':'application/json'},body:JSON.stringify({text})});
        if (!res.ok) throw new Error();
        setStatus('Sent');reload();
      } catch {setStatus('Unable to send. Refresh to check the message.');}
    }}>
      <input required maxLength={300} name="text" aria-label="Thank-you message" placeholder="Write a private reply"/>
      <button disabled={status==='Sending…'||status==='Sent'}>Send</button><span role="status">{status}</span>
    </form>
  </details>;
}

function Giving({id}:{id:string}) {
  const {campaigns} = useCampaigns();
  const saved = useSaved();
  const bookmarks = campaigns.filter(c=>c.creatorId!==id && saved.items.includes(c.id));
  const {data,error} = useQuery({queryKey:['personal-giving',id],queryFn:()=>apiService.contributions(),gcTime:0,refetchInterval:30000});
  if (!data) return <p>{error?'Unable to load your donations. Please refresh.':'Loading donations…'}</p>;
  const supported = new Set(data.map(d=>d.campaign?._id).filter(Boolean));
  function receipt(row:Contribution) {
    download('contribution-'+row._id+'.txt',[
      'CrowdFundIt · '+(demo?'Practice contribution · No payment transferred':'Contribution record'),
      row.campaign?.title || 'Unavailable campaign',money(row.amount),row.createdAt,row.transactionId,'Not a tax receipt.'
    ].join('\r\n'));
  }
  return <>
    <Metrics items={[[demo?'Practice giving':'Total given',money(total(data)),'giving'],['Campaigns backed',supported.size,'giving'],['Contributions',data.length,'giving']]}/>
    <Link to="/donor-dashboard" className="creator-check">Open donor dashboard for reports and achievements →</Link>
    <section className="creator-panel"><h2>Donation history</h2>
      {!data.length && <p className="mt-3">Your first contribution to another creator will appear here.</p>}
      {data.map(r=><article className="creator-row" key={r._id}>
        <div className="creator-line">{r.campaign?<Link to={'/campaign/'+r.campaign._id}>{r.campaign.title} ↗</Link>:'Unavailable campaign'}<strong>{money(r.amount)}</strong></div>
        <div className="creator-line">{date(r.createdAt)}<button onClick={()=>receipt(r)}>Download record</button></div>
        {r.thanks && <p>From the creator · {r.thanks}</p>}
      </article>)}
    </section>
    <section className="creator-panel"><h2>Saved on this device</h2>
      {!bookmarks.length && <p className="mt-3">Tap the heart on a campaign to save it here.</p>}
      {bookmarks.map(c=><div className="creator-row creator-line" key={c.id}>
        <Link to={'/campaign/'+c.id}>{c.title} ↗</Link>
        <button onClick={()=>saved.toggle(c.id)}>Remove</button>
      </div>)}
    </section>
  </>;
}

function Fundraising({tab,id}:{tab:Tab;id:string}) {
  const {data,error,refetch} = useQuery({queryKey:['fundraising',id],enabled:tab!=='verification',queryFn:load,gcTime:0,refetchInterval:30000,retry:1});
  if (tab==='verification') return <VerificationPanel/>;
  if (tab==='settings') return <section className="creator-panel"><h2>Account settings</h2>
    <p className="my-4">Manage your profile and contact information.</p><Link to="/profile">Open profile →</Link></section>;
  if (error) return <p role="alert">Unable to refresh your workspace. <button onClick={()=>void refetch()}>Try again</button></p>;
  if (!data) return <p role="status">Loading your workspace…</p>;
  const {campaigns,inbox,verification} = data;
  const published = campaigns.filter(c=>['active','completed','expired'].includes(c.status));
  const active = published.filter(c=>c.status==='active' && Date.parse(c.endDate)>Date.now());
  const pending = campaigns.filter(c=>c.status==='pending' && c.evidenceUntil);
  const missing = campaigns.filter(c=>c.status==='pending' && !c.evidenceUntil);
  const changes = campaigns.filter(c=>c.status==='rejected');
  const status = verification === undefined ? 'unavailable' : verification?.status || 'not submitted';
  const names = new Map(campaigns.map(c=>[c._id,c.title]));
  const overview = tab==='overview';
  const payments = tab==='finances';
  const metrics = <Metrics items={[[demo?'Practice funds raised':'Funds raised',money(total(inbox.rows)),'finances'],
    ['Active campaigns',active.length,'campaigns'],['Unique donors',inbox.unique,'donors'],['Pending review',pending.length,'campaigns']]}/>;
  const notice = <Link to={link('verification')} className="creator-check">
    <BadgeCheck/><span><strong>Creator verification · {status}</strong><br/>
      {verification?.feedback || (status==='approved'?'Approved for publication under '+verification?.name+'.' : status==='pending'?'Your documents are with the review team.':status==='unavailable'?'Open verification to check your status.':'Submit your documents before publishing a campaign.')}</span><ArrowUpRight/>
  </Link>;
  if (tab==='donors' || payments) return <>
    {payments ? <div className="creator-banner"><p>{demo?'Practice contributions':'Recorded contributions'}</p>
      <h2>{money(total(inbox.rows))}</h2><p>Withdrawals and refunds are unavailable. No payout balance is calculated.</p></div> :
      <Metrics items={[[ 'Unique donors',inbox.unique,'donors'],['Repeat donors',inbox.repeat,'donors'],['Contributions',inbox.rows.length,'donors']]}/>}
    <section className="creator-panel"><h2>{payments?'Incoming transactions':'Supporters'}</h2>
      {!inbox.rows.length && <p className="mt-3">No contributions received yet.</p>}
      {inbox.rows.map(r=><article key={r._id} className="creator-row">
        <div className="creator-line"><strong>{payments?names.get(r.campaign):r.name}</strong>{money(r.amount)}</div>
        <p>{date(r.createdAt)} · {payments?r._id:names.get(r.campaign)}</p>
        {!payments && <>{r.message && <p>{r.message}</p>}<ThankYou gift={r} reload={()=>void refetch()}/></>}
      </article>)}
    </section>
  </>;
  return <>
    {campaigns.filter(c=>c.status==='paused').map(c=><section className="creator-panel" key={c._id}>
      <h2>Paused · {c.title}</h2><p>{c.note}</p><Link to="/support">Contact support →</Link>
    </section>)}
    {overview && <>{metrics}{notice}
      {!!missing.length && <Link className="creator-panel" to={link('campaigns')}>Evidence required for {missing.length} campaign(s) →</Link>}
      {!!changes.length && <Link className="creator-panel" to={link('campaigns')}>Changes requested on {changes.length} submission(s) →</Link>}
      {!campaigns.length && <div className="creator-banner"><h2>Start your first fundraiser</h2>
        <p>Save a draft today and submit it when your story is ready.</p>
        <Link to="/create-campaign">Create a campaign →</Link></div>}
    </>}
    {tab==='campaigns' && <>{notice}<SubmissionQueue onRevised={()=>void refetch()}/></>}
    {tab==='analytics'&&<Insights/>}
    {(tab==='analytics'||(overview && !!campaigns.length)) && <Chart rows={inbox.rows} campaigns={published}/>}
    {(!overview || !!published.length) && <section className="creator-panel">
      <div className="creator-line"><h2>Published campaigns</h2>{overview && <Link to={link('campaigns')}>View all →</Link>}</div>
      {!published.length && <p className="mt-3">Published campaigns will appear here.</p>}
      {published.slice(0,overview?3:undefined).map(c=><Progress key={c._id} row={c}/>)}
    </section>}
  </>;
}

export default function CreatorDashboard() {
  const {t}=useLanguage();
  const {user} = useAuth();
  const [params] = useSearchParams();
  const key = params.get('tab') || '';
  const giving = key==='giving';
  const tab = Object.prototype.hasOwnProperty.call(tabs,key)?key as Tab:'overview';
  if (!user) return null;
  return <div className="dashboard creator-space"><div>
    <header className="dash-head">
      <div className="eyebrow">Creator workspace</div>
      <div className="creator-line"><h1>{t(giving?'My donations':tab==='overview'?'Fundraising overview':tabs[tab][0])}</h1>
        <Link className="btn-hero" to={giving?'/explore':'/create-campaign'}>{giving?<Heart size={17}/>:<Plus size={17}/>}{giving?'Explore campaigns':'Create campaign'}</Link>
      </div>
      <div className="creator-switch"><Link aria-current={!giving?'page':undefined} to={link('overview')}>Fundraising</Link>
        <Link aria-current={giving?'page':undefined} to={link('giving')}>My donations</Link></div>
    </header>
    <WorkspaceNav label="Creator workspace" current={t(giving?'My donations':tabs[tab][0])}>
      {(Object.keys(tabs) as Tab[]).map(k=>{
        const [label,Icon] = tabs[k];
        return <Link key={k} to={link(k)} aria-current={!giving && tab===k?'page':undefined}><Icon size={18}/>{t(label)}</Link>;
      })}
    </WorkspaceNav>
    <div className="dash-content creator-content">{!giving && tab==='notifications'?<Notifications/>:giving?<Giving id={user.id}/>:<Fundraising tab={tab} id={user.id}/>}</div>
  </div></div>;
}

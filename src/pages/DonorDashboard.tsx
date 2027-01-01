import {useLanguage} from '../hooks/useLanguage';
import {useRecords} from '../services/operations';
import WorkspaceNav from '../components/WorkspaceNav';
import Notifications from '../components/Notifications';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Award, Bell, ChartColumn, Compass, Heart, LayoutDashboard, Newspaper, Settings, Wallet } from 'lucide-react';
import { apiService, API_BASE_URL, type Contribution } from '../services/api';

import { useAuth } from '../contexts/AuthContext';
import { useSaved } from '../hooks/useSaved';
import { useCampaigns, type Campaign } from '../contexts/CampaignContext';
import { CampaignCard } from '../components/CampaignCard';
import { money, sum } from '../services/donorReports';
import { Achievements, History, Report } from './DonorReports';
import Profile from './Profile';
import './creator.css';
import './donor.css';

const tabs={
  overview:['Overview',LayoutDashboard], donations:['My donations',Wallet],
  saved:['Saved campaigns',Heart], impact:['My impact',ChartColumn],
  updates:['Campaign updates',Newspaper], badges:['Achievements',Award],
  notifications:['Notifications',Bell], settings:['Settings',Settings]
} as const;
type Tab=keyof typeof tabs;
const link=(key:Tab)=>'/donor-dashboard?tab='+key;
const days=(c:Campaign)=>Math.ceil((Date.parse(c.endDate)-Date.now())/86400000);
const open=(c:Campaign)=>c.status==='active' && days(c)>0 && c.currentAmount<c.goalAmount;

function Preferences({creator}:{creator:boolean}) {

  const [confirm,setConfirm]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  async function change(action:'become-creator'|'logout-others'){
    setBusy(true);
    setNotice('');
    try {
      const response=await fetch(API_BASE_URL+'/users/me/'+action,{
        method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirm})
      });
      if(!response.ok) throw new Error();
      if(action==='become-creator') window.location.assign('/creator-dashboard');
      else setNotice('Other sessions signed out.');
    } catch {setNotice('Could not confirm this change. Refresh and check your account.');}
    finally {setBusy(false);}
  }
  return <>
    <section className="creator-panel space-y-4">
      <h2>Privacy and access</h2>
      <button disabled={busy} onClick={()=>void change('logout-others')}>Sign out other sessions</button>
      <p role="status">{notice}</p>
      {creator?<Link to="/creator-dashboard">Return to fundraising →</Link>:<details>
        <summary className="cursor-pointer">Become a creator</summary>
        <p className="my-3">Your account will switch to creator. You keep your donations, saved campaigns and donor dashboard. Publishing requires document review.</p>
        <label><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/> I understand this is a permanent account change.</label>
        <button className="block mt-3" disabled={!confirm || busy} onClick={()=>void change('become-creator')}>Enable fundraising</button>
      </details>}
    </section>
    <Profile/>
  </>;
}

function Activity({rows,backed}:{rows:Contribution[];backed:Campaign[]}){
  const followed=useRecords<{_id:string;title:string;lastPostAt?:string}[]>('/journal/following');
  const thanks=rows.filter(r=>r.thanks);
  return <section className="creator-panel">
    <h2>Following</h2>
    {followed.isError?<button onClick={()=>void followed.refetch()}>Reload followed campaigns</button>:
      followed.isLoading?<p>Loading…</p>:followed.data?.length?followed.data.map(c=>
        <div key={c._id} className="creator-row"><Link to={'/campaign/'+c._id+'#journal'}>{c.title} · View timeline →</Link>
        <p>{c.lastPostAt?'Last update · '+new Date(c.lastPostAt).toLocaleDateString('en-IN'):'Waiting for the first update'}</p></div>):
        <p>Follow a campaign to see its updates across devices.</p>}
    <h2 className="mt-6">Campaigns you supported</h2>
    {backed.map(c=><div key={c.id} className="creator-row">
      <div className="creator-line"><Link to={'/campaign/'+c.id}>{c.title} ↗</Link>
        <strong>{c.status==='completed'?'Goal reached':open(c)?days(c)+' days left':'Closed'}</strong></div>
      <progress aria-label={c.title} max={c.goalAmount} value={Math.min(c.goalAmount,c.currentAmount)}/>
      <p>{money(c.currentAmount)} of {money(c.goalAmount)}</p>
    </div>)}
    {thanks.map(r=><div key={r._id} className="creator-row"><strong>Thank-you · {r.campaign?.title || 'Creator'}</strong><p>{r.thanks}</p></div>)}
    {!backed.length && !thanks.length && <p>Track fundraising progress here after you contribute.</p>}
  </section>;
}

function Workspace({tab,rows,id}:{tab:Tab;rows:Contribution[];id:string}){
  const saved=useSaved();
  const {campaigns,loadError,refreshCampaigns}=useCampaigns();
  const ids=new Set(rows.map(r=>r.campaign?._id).filter(Boolean));
  const bookmarks=campaigns.filter(c=>saved.items.includes(c.id));
  const backed=campaigns.filter(c=>ids.has(c.id));
  const ending=bookmarks.filter(c=>open(c)&&days(c)<=7).sort((a,b)=>days(a)-days(b));
  const categories=new Set([...rows.map(r=>r.campaign?.category),...bookmarks.map(c=>c.category)]);
  const picks=campaigns.filter(c=>open(c)&&c.creatorId!==id&&!ids.has(c.id)&&!saved.items.includes(c.id))
    .sort((a,b)=>Number(categories.has(b.category))-Number(categories.has(a.category)) || days(a)-days(b)).slice(0,3);
  function cards(items:Campaign[]){
    return <div className={'fund-grid'+(items.length===1?' solo':'')}>{items.map(c=><CampaignCard key={c.id} row={c} saved={saved}/>)}</div>;
  }
  if(tab==='donations'||tab==='impact') return <Report key={tab} rows={rows} impact={tab==='impact'}/>;
  if(tab==='badges') return <Achievements rows={rows}/>;

  if(loadError) return <p role="alert">Campaigns unavailable. <button onClick={()=>void refreshCampaigns()}>Retry</button></p>;
  if(tab==='saved') return <>
    <section className="creator-panel"><h2>Saved on this device</h2>
      <p>{bookmarks.length} available · {ending.length} closing in the next seven days</p>
      {!bookmarks.length && <p className="mt-3">Select the heart on a campaign to save it here. <Link to="/explore">Browse campaigns →</Link></p>}
    </section>{cards(bookmarks)}
  </>;
  if(tab==='updates') return <Activity rows={rows} backed={backed}/>;
  return <>
    <div className="creator-stats">
      <Link to={link('impact')}><Wallet size={18}/>Total given<strong>{money(sum(rows))}</strong></Link>
      <Link to={link('updates')}><Newspaper size={18}/>Campaigns backed<strong>{ids.size}</strong></Link>
      <Link to={link('donations')}><Award size={18}/>Contributions<strong>{rows.length}</strong></Link>
      <Link to={link('saved')}><Heart size={18}/>Saved campaigns<strong>{bookmarks.length}</strong></Link>
    </div>
    {ending.length>0 && <Link className="creator-check" to={link('notifications')}><Bell size={18}/>{ending.length} saved campaign(s) closing this week →</Link>}
    {rows.length?<section className="creator-panel">
      <div className="creator-line"><h2>Recent donations</h2><Link to={link('donations')}>View history →</Link></div>
      <History rows={rows.slice(0,3)}/>
    </section>:<div className="creator-banner"><h2>Find a cause you care about</h2>
      <p>Save ideas for later or follow a campaign’s progress after your first contribution.</p>
      <Link to="/explore">Explore campaigns →</Link></div>}
    {picks.length>0 && <><div><h2 className="text-xl font-bold">Discover campaigns</h2>
      <p>{categories.size?'Your supported and saved categories come first.':'Open campaigns with upcoming deadlines.'}</p></div>{cards(picks)}</>}
  </>;
}

export default function DonorDashboard(){
  const {t}=useLanguage();
  const {user}=useAuth();
  const [params]=useSearchParams();
  const value=params.get('tab') || '';
  const tab=Object.prototype.hasOwnProperty.call(tabs,value)?value as Tab:'overview';
  const {refreshCampaigns,loading}=useCampaigns();
  const {data,error,refetch,isFetching}=useQuery({queryKey:['giving',user?.id],gcTime:0,
    enabled:!!user&&!['notifications','settings'].includes(tab),refetchInterval:30000,retry:1,queryFn:()=>apiService.contributions()});
  if(!user) return null;
  return <div className="dashboard creator-space donor-space"><div>
    <header className="dash-head">
      <div className="eyebrow">Donor workspace</div>
      <div className="creator-line"><h1>{tab==='overview'?'Welcome, '+user.name:t(tabs[tab][0])}</h1>
        <Link className="btn-hero" to="/explore"><Compass size={18}/>Explore campaigns</Link>
      </div>
      <div className="creator-line">
        <p>{import.meta.env.MODE==='demo'?'Practice contributions · No money transferred':'Your personal giving history'}</p>
        {!['notifications','settings'].includes(tab) && <button className="text-primary font-semibold" disabled={isFetching || loading} onClick={()=>{void refetch();void refreshCampaigns();}}>{isFetching || loading?'Refreshing…':'Refresh'}</button>}
      </div>
    </header>
    <WorkspaceNav label="Donor workspace" current={t(tabs[tab][0])}>
      {(Object.keys(tabs) as Tab[]).map(k=>{
        const [label,Icon]=tabs[k];
        return <Link key={k} to={link(k)} aria-current={tab===k?'page':undefined}><Icon size={18}/>{t(label)}</Link>;
      })}
    </WorkspaceNav>
    <div className="dash-content creator-content">
      {tab==='notifications'?<Notifications/>:tab==='settings'?<Preferences key={user.id} creator={user.role==='creator'}/>:
        error?<p role="alert">Could not load your donations. Use Refresh to try again.</p>:
        data?<Workspace key={user.id} tab={tab} rows={data} id={user.id}/>:<p role="status">Loading donations…</p>}
    </div>
  </div></div>;
}

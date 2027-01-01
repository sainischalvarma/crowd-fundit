import {useLanguage} from '../hooks/useLanguage';
import { samples } from '../sampleCampaigns';
import { useSaved } from '../hooks/useSaved';
import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Sparkles, Flag, Coins, CircleCheck, Activity, Search, FileText, HeartHandshake, ShieldCheck } from 'lucide-react';
import { useCampaigns } from '../contexts/CampaignContext';
import { CampaignCard } from '../components/CampaignCard';
const Globe = lazy(()=>import('../components/Globe'));

export default function Landing() {
  const {t}=useLanguage();
  const { getActiveCampaigns, getCampaignStats, loading, loadError, refreshCampaigns }=useCampaigns();
  const active=getActiveCampaigns().slice(0,3);
  const featured=active.length?active:samples;
  const totals=getCampaignStats();
  const saved=useSaved();
  const stats=[
    {name:'Total campaigns',value:totals.total,Icon:Flag},
    {name:['demo','showcase'].includes(import.meta.env.MODE)?'Demo funds raised':'Funds raised',value:'₹'+totals.totalRaised.toLocaleString('en-IN'),Icon:Coins},
    {name:'Active campaigns',value:totals.active,Icon:Activity},
    {name:'Goals reached',value:totals.completed,Icon:CircleCheck}
  ];
  return <>
    <section className="impact">
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <div className="eyebrow"><Sparkles size={16}/> {t('Community crowdfunding')}</div>
          <h1>{t('Small acts.')}<br/><em>{t('Global impact.')}</em></h1>
          <p>{t('Bring a project to life or back a cause you believe in. Every campaign starts with someone who cares.')}</p>
          <div className="hero-actions">
            <Link to="/explore" className="btn-hero">{t('Explore campaigns')} <ArrowRight size={19}/></Link>
            <Link to={import.meta.env.MODE==='showcase'?'/product-tour':'/signup?role=creator'} className="btn-outline-hero">{t(import.meta.env.MODE==='showcase'?'Product tour':'Start fundraising')} <ArrowUpRight size={18}/></Link>
          </div>
          <div className="trust"><ShieldCheck size={18}/> Campaigns reviewed before publication</div>
        </div>
        <Suspense fallback={<div className="planet loading-planet"/>}><Globe/></Suspense>
      </div>
    </section>
    <div className="wrap numbers">{stats.map(({name,value,Icon})=><div key={name}><span><Icon size={22}/></span>
      <div><strong>{loadError||loading?'—':value}</strong><small>{name}</small></div></div>)}</div>
    <section className="wrap featured">
      <div className="section-title"><div><div className="eyebrow">In the spotlight</div><h2>{active.length?'Featured campaigns':'Sample campaigns'}</h2></div><Link to="/explore">{t('View all')} <ArrowRight size={18}/></Link></div>
      {loading?<div className="skeleton" role="status">Loading campaigns…</div>:loadError?<button className="btn-outline-hero" onClick={refreshCampaigns}>Couldn’t load campaigns. Retry</button>:
        <>
          {!active.length && <p className="text-muted-foreground mb-5">Explore fictional projects while the first campaigns await publication. Samples cannot receive donations.</p>}
          <div className={'fund-grid '+(featured.length===1?'solo':'')}>{featured.map(row=><CampaignCard row={row} saved={saved} key={row.id}/>)}</div>
        </>}
    </section>
    <section id="how" className="how"><div className="wrap"><div className="eyebrow">Getting started</div><div className="section-title"><h2>{t('How it works')}</h2><Link to="/start">{t('Getting started')} <ArrowRight size={18}/></Link></div>
      <div className="steps">{[
        {Icon:Search,title:'Find a cause',text:'Browse by category, check the deadline and save campaigns on this device.'},
        {Icon:FileText,title:'Share your idea',text:'Create a fundraiser with a clear goal. A reviewer checks it before it goes public.'},
        {Icon:HeartHandshake,title:'Follow progress',text:'Track campaign totals and see how close each project is to reaching its goal.'}
      ].map(({Icon,title,text})=><div key={title}><Icon/><h3>{title}</h3><p>{text}</p></div>)}</div>
    </div></section>
  </>;
}

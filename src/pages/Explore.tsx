import {useLanguage} from '../hooks/useLanguage';
import { samples } from '../sampleCampaigns';
import { useSaved } from '../hooks/useSaved';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {useAuth} from '../contexts/AuthContext';
import {recommendationScores,historyList,relevance} from '../services/discovery';
import { Search, Heart, SlidersHorizontal } from 'lucide-react';
import { useCampaigns } from '../contexts/CampaignContext';
import { CampaignCard } from '../components/CampaignCard';

export default function Explore() {
  const {t}=useLanguage();
  const { campaigns, getActiveCampaigns, loading, loadError, refreshCampaigns } = useCampaigns();
  const [params]=useSearchParams();
  const onlySaved=params.has('saved');
  const saved=useSaved();
  const [search,setSearch]=useState('');
  const [category,setCategory]=useState('');
  const [sort,setSort]=useState('Best match');
  const [place,setPlace]=useState('');
  const [goal,setGoal]=useState('');
  const [limit,show]=useState(12);
  const [urgent,setUrgent]=useState(false);
  const key='discover-'+(useAuth().user?.id||'guest');
  const [,refresh]=useState(0);
  const reset=()=>{setPlace('');setGoal('');setCategory('');setSearch('');setUrgent(false);setSort('Best match');};
  const list=onlySaved?[...campaigns,...samples].filter(c=>saved.items.includes(c.id)):[...getActiveCampaigns(),...samples];
  const recent=historyList(key).flatMap(id=>list.filter(c=>c.id===id));
  const terms=historyList(key+'-terms');
  const interests=list.filter(c=>saved.items.includes(c.id)||recent.includes(c));
  const scores=sort==='For you'?recommendationScores(list,interests):null;
  const now=Date.now();
  const rows=list.flatMap(c=>{
    const end=Date.parse(c.endDate)||Infinity;
    if((category&&category!==c.category)||(place&&!c.location?.toLowerCase().includes(place.toLowerCase()))||
      (goal&&c.goalAmount>Number(goal))||(urgent&&(end<=now||end>now+7*86400000)))return [];
    const match=relevance(c,search);
    if(!match)return [];
    const start=Date.parse(c.createdAt)||0;
    const score=sort==='Ending soon'?-end:sort==='Most supported'?c.backersCount:
      sort==='Most funded'?c.currentAmount:sort==='Trending'?c.backersCount/Math.max(1,(now-start)/86400000):
      sort==='For you'?(scores?.get(c.id)||0):
      sort==='Recently viewed'?(recent.includes(c)?6-recent.indexOf(c):0):sort==='Newest'?start:match;
    return [{c,score,start}];
  }).sort((a,b)=>b.score-a.score||b.start-a.start).map(x=>x.c);
  function remember(){
    if(search.trim()){historyList(key+'-terms',search.trim());refresh(n=>n+1);}
  }
  return <section className="wrap browse">
    <div className="section-title"><div><div className="eyebrow">{t('Campaign directory')}</div><h1>{t(onlySaved?'Saved campaigns':'Explore campaigns')}</h1></div>
      <Link to={onlySaved?'/explore':'/explore?saved=1'}><Heart size={18}/>{onlySaved?'Explore all':'Saved ('+saved.items.length+')'}</Link>
    </div>
    <p className="text-muted-foreground mb-5">Sample campaigns use fictional figures and cannot receive donations.</p>
    <div className="filter-row">
      <label><Search size={20}/><input type="search" maxLength={80} list="matches" onKeyDown={e=>{if(e.key==='Enter')remember();}} aria-label="Search campaigns" placeholder={t('Search causes or creators')} value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <label><SlidersHorizontal size={18}/><select aria-label="Category" value={category} onChange={e=>setCategory(e.target.value)}>
        <option value="">{t('All categories')}</option>{[...new Set(list.map(c=>c.category))].sort().map(v=><option key={v}>{v}</option>)}
      </select></label>
      <label><select aria-label="Sort campaigns" value={sort} onChange={e=>setSort(e.target.value)}>
        {['Best match','For you','Trending','Recently viewed','Newest','Most supported','Ending soon','Most funded'].map(v=><option key={v} value={v}>{t(v)}</option>)}
      </select></label>
    </div>
    <datalist id="matches">{rows.slice(0,6).map(c=><option key={c.id} value={c.title}/>)}</datalist>
    <div className="action-line mb-4">
      <input placeholder={t('City or region')} aria-label="Location" value={place} onChange={e=>setPlace(e.target.value)}/>
      <input type="number" min="1" placeholder={t('Maximum goal (₹)')} aria-label="Maximum goal" value={goal} onChange={e=>setGoal(e.target.value)}/>
      <label><input type="checkbox" checked={urgent} onChange={e=>setUrgent(e.target.checked)}/> {t('Ends within 7 days')}</label>
      <button onClick={reset}>{t('Reset filters')}</button>
    </div>
    {sort==='For you'&&<p>Based on story keywords, categories, tags and locations of saved and recently viewed campaigns on this device.</p>}
    {sort==='Trending'&&<p>Ranked by average backers per day since launch.</p>}
    {!!(recent.length+terms.length)&&<div className="action-line mb-5 text-sm">Recent
      {terms.map(t=><button key={t} onClick={()=>setSearch(t)}>{t}</button>)}
      {recent.map(c=><Link key={c.id} to={'/campaign/'+c.id}>{c.title}</Link>)}
      <button onClick={()=>{localStorage.removeItem(key);localStorage.removeItem(key+'-terms');refresh(n=>n+1);}}>Clear history</button>
    </div>}
    {loading?<div className="skeleton" role="status">Loading campaigns…</div>:loadError?<button className="btn-outline-hero" onClick={refreshCampaigns}>Campaigns unavailable. Retry</button>:<>
      <p className="text-muted-foreground mb-6" role="status">{rows.length} campaign{rows.length!==1?'s':''}{onlySaved?' saved on this device':''}</p>
      {rows.length?<div onClickCapture={e=>{if((e.target as HTMLElement).closest('a'))remember();}} className={rows.length===1?'fund-grid solo':'fund-grid'}>{rows.slice(0,limit).map(row=><CampaignCard key={row.id} saved={saved} row={row}/>)}</div>:
      <div className="empty"><h2>{onlySaved&&!list.length?'Save a campaign with the heart button':'No matching campaigns'}</h2>
        {search||category||place||urgent||goal?<button className="btn-outline-hero" onClick={reset}>Clear filters</button>:
        <Link className="btn-hero" to={onlySaved?'/explore':'/signup?role=creator'}>{onlySaved?'Browse campaigns':'Start fundraising'}</Link>}</div>}
      {rows.length>limit&&<button className="btn-outline-hero mt-6" onClick={()=>show(n=>n+12)}>Show more campaigns</button>}
    </>}
  </section>;
}

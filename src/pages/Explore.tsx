import { samples } from '../sampleCampaigns';
import { useSaved } from '../hooks/useSaved';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Heart, SlidersHorizontal } from 'lucide-react';
import { useCampaigns } from '../contexts/CampaignContext';
import { CampaignCard } from '../components/CampaignCard';

export default function Explore() {
  const { campaigns, getActiveCampaigns, loading, loadError, refreshCampaigns } = useCampaigns();
  const [params]=useSearchParams();
  const onlySaved=params.has('saved');
  const saved=useSaved();
  const [search,setSearch]=useState('');
  const [category,setCategory]=useState('');
  const [sort,setSort]=useState('Newest');
  const list=onlySaved?[...campaigns,...samples].filter(c=>saved.items.includes(c.id)):[...getActiveCampaigns(),...samples];
  const rows=list.filter(c=>(!category||category===c.category)&&
    [c.title,c.shortDescription,c.creatorName,c.category].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a,b)=>sort==='Most supported'?b.backersCount-a.backersCount:sort==='Ending soon'?Date.parse(a.endDate)-Date.parse(b.endDate):
      sort==='Most funded'?b.currentAmount-a.currentAmount:Date.parse(b.createdAt)-Date.parse(a.createdAt));
  return <section className="wrap browse">
    <div className="section-title"><div><div className="eyebrow">Campaign directory</div><h1>{onlySaved?'Saved campaigns':'Explore campaigns'}</h1></div>
      <Link to={onlySaved?'/explore':'/explore?saved=1'}><Heart size={18}/>{onlySaved?'Explore all':'Saved ('+saved.items.length+')'}</Link>
    </div>
    <p className="text-muted-foreground mb-5">Sample campaigns use fictional figures and cannot receive donations.</p>
    <div className="filter-row">
      <label><Search size={20}/><input type="search" aria-label="Search campaigns" placeholder="Search causes or creators" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <label><SlidersHorizontal size={18}/><select aria-label="Category" value={category} onChange={e=>setCategory(e.target.value)}>
        <option value="">All categories</option>{[...new Set(list.map(c=>c.category))].sort().map(v=><option key={v}>{v}</option>)}
      </select></label>
      <label><select aria-label="Sort campaigns" value={sort} onChange={e=>setSort(e.target.value)}>
        {['Newest','Most supported','Ending soon','Most funded'].map(v=><option key={v}>{v}</option>)}
      </select></label>
    </div>
    {loading?<div className="skeleton" role="status">Loading campaigns…</div>:loadError?<button className="btn-outline-hero" onClick={refreshCampaigns}>Campaigns unavailable. Retry</button>:<>
      <p className="text-muted-foreground mb-6" role="status">{rows.length} campaign{rows.length!==1?'s':''}{onlySaved?' saved on this device':''}</p>
      {rows.length?<div className={rows.length===1?'fund-grid solo':'fund-grid'}>{rows.map(row=><CampaignCard key={row.id} saved={saved} row={row}/>)}</div>:
      <div className="empty"><h2>{onlySaved&&!list.length?'Save a campaign with the heart button':'No matching campaigns'}</h2>
        {search||category?<button className="btn-outline-hero" onClick={()=>{setCategory('');setSearch('');}}>Clear filters</button>:
        <Link className="btn-hero" to={onlySaved?'/explore':'/signup?role=creator'}>{onlySaved?'Browse campaigns':'Start fundraising'}</Link>}</div>}
    </>}
  </section>;
}

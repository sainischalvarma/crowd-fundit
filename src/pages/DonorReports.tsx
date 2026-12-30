import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Download } from 'lucide-react';
import type { Contribution } from '../services/api';

import { money,sum,mode,save,report } from '../services/donorReports';
const demo = import.meta.env.MODE==='demo';
export function History({rows}:{rows:Contribution[]}) {
  return <>{rows.map(r=><article className="creator-row" key={r._id}>
    <div className="creator-line">
      {r.campaign?<Link to={'/campaign/'+r.campaign._id}>{r.campaign.title} ↗</Link>:'Unavailable campaign'}
      <strong>{money(r.amount)}</strong>
    </div>
    <p>{new Date(r.createdAt).toLocaleDateString('en-IN',{timeZone:'UTC'})} UTC · {r.campaign?.category || 'Other'}{r.anonymous?' · Anonymous':''}</p>
    <div className="creator-line"><small className="break-all">{r.transactionId}</small>
      <button onClick={()=>save('contribution-'+r._id+'.txt',[
        'CrowdFundIt · '+mode,r.campaign?.title || 'Unavailable',money(r.amount),r.createdAt,r.transactionId,
        demo?'Simulation only. No money was transferred.':'This record is not a tax receipt.'
      ].join('\r\n'))}>Download record</button>
    </div>
    {r.thanks && <p>From the creator · {r.thanks}</p>}
  </article>)}</>;
}

export function Report({rows,impact}:{rows:Contribution[];impact:boolean}) {
  const [year,setYear]=useState('');
  const [month,setMonth]=useState('');
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState('');
  const years = [...new Set(rows.map(r=>r.createdAt.slice(0,4)))].sort().reverse();
  const period=year+((year && month)?'-'+month:'');
  const matches=rows.filter(r=>r.createdAt.startsWith(period) &&
    [r.campaign?.title,r.campaign?.category,r.transactionId].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const groups=new Map<string,number>();
  for(const r of matches){
    const key=r.campaign?.category || 'Other';
    groups.set(key,(groups.get(key)||0)+r.amount);
  }
  const filtered=category?matches.filter(r=>(r.campaign?.category||'Other')===category):matches;
  const total=sum(matches);
  return <section className="creator-panel">
    <div className="creator-line"><h2>{impact?'Giving by category':'Donation history'}</h2>
      <button disabled={!filtered.length} onClick={()=>report(filtered)}><Download size={15} className="inline"/> Export CSV</button>
    </div>
    <div className="creator-line my-4">
      <input type="search" aria-label="Search donations" placeholder="Campaign, category or reference" value={query}
        onChange={e=>{setQuery(e.target.value);setCategory('');}}/>
      <select aria-label="Year" value={year} onChange={e=>{setYear(e.target.value);setMonth('');setCategory('');}}>
        <option value="">All years</option>{years.map(y=><option key={y}>{y}</option>)}
      </select>
      <select aria-label="Month" disabled={!year} value={month} onChange={e=>{setMonth(e.target.value);setCategory('');}}>
        <option value="">All months</option>
        {Array.from({length:12},(_,i)=><option key={i} value={String(i+1).padStart(2,'0')}>
          {new Date(2024,i,1).toLocaleDateString('en-IN',{month:'long'})}
        </option>)}
      </select>
    </div>
    {impact && [...groups].sort((a,b)=>b[1]-a[1]).map(([name,n])=>
      <button key={name} className="donor-bar" aria-pressed={category===name} onClick={()=>setCategory(category===name?'':name)}>
        <span className="creator-line">{name}<span>{money(n)} · {Math.round(100*n/total)}%</span></span>
        <progress aria-label={name} value={n} max={total}/>
      </button>)}
    <p className="mt-4">{category && <button onClick={()=>setCategory('')}>Clear {category} filter × </button>}
      {filtered.length} contributions · <strong>{money(sum(filtered))}</strong></p>
    {filtered.length?<History rows={filtered}/>:<p className="my-4">{rows.length?'No matching donations.':'Your first contribution will appear here.'}</p>}
  </section>;
}

export function Achievements({rows}:{rows:Contribution[]}) {
  const badges:[string,string,boolean][]=[
    ['First step','Support a campaign',rows.length>0],
    ['Returning supporter','Contribute three times',rows.length>=3],
    ['Across causes','Support two categories',new Set(rows.map(r=>r.campaign?.category).filter(Boolean)).size>=2],
    ['Community builder','Back five campaigns',new Set(rows.map(r=>r.campaign?._id).filter(Boolean)).size>=5]
  ];
  return <section className="creator-panel">
    <h2>Your milestones</h2>
    <p>{badges.filter(b=>b[2]).length} of {badges.length} earned · Cards omit your identity and amounts.</p>
    {badges.map(([title,description,earned])=><div className="creator-row creator-line" key={title}>
      <Award size={28} className={earned?'text-primary':'text-muted-foreground'}/>
      <div className="flex-1"><strong>{title}</strong><p>{description}</p></div>
      {earned?<button onClick={()=>save('achievement.svg',`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
        <rect width="960" height="540" rx="32" fill="#103f37"/>
        <circle cx="820" cy="40" r="230" fill="#166653"/><circle cx="850" cy="0" r="135" fill="#86e6bf"/>
        <g font-family="sans-serif" fill="#effff7"><text x="60" y="85" font-size="30">CrowdFundIt</text>
        <text x="60" y="280" font-weight="bold" font-size="68">${title}</text>
        <text x="60" y="355" font-size="32">${description}</text>
        <text x="60" y="477" font-size="24" fill="#86e6bf">${demo?'Practice achievement':'Supporter achievement'}</text></g></svg>`,'image/svg+xml')}>Download card</button>:<small>Locked</small>}
    </div>)}
  </section>;
}

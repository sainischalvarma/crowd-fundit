import { Link } from 'react-router-dom';
import { BadgeCheck, Clock3, Heart, ArrowUpRight } from 'lucide-react';
import type { Campaign } from '../contexts/CampaignContext';
import type { useSaved } from '../hooks/useSaved';

import fallback from '../assets/hero-crowdfunding.jpg';

export function CampaignCard({row,saved}:{row:Campaign;saved:ReturnType<typeof useSaved>}) {
  const percent=Math.max(0,Math.min(100,Math.round(row.currentAmount/row.goalAmount*100)));
  const days=Math.max(0,Math.ceil((Date.parse(row.endDate)-Date.now())/86400000));
  const liked=saved.items.includes(row.id);
  return <article className="fund-card" onPointerMove={e=>{
    if(e.pointerType!=='mouse')return;
    const b=e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--tilt',((e.clientX-b.left)/b.width-.5)*4+'deg');
  }} onPointerLeave={e=>e.currentTarget.style.removeProperty('--tilt')}>
    <div className="photo"><img loading="lazy" alt="" src={row.images[0]?.includes('/api/campaigns/')&&row.images[0].includes('/photo/')?row.images[0]+'?size=card':row.images[0] || fallback} onError={e=>{e.currentTarget.src=fallback;}}/>
      <span>{row.sample?'Sample · ':''}{row.category}</span>
      <button className="icon-btn" onClick={()=>saved.toggle(row.id)} aria-label={(liked?'Unsave ':'Save ')+row.title} aria-pressed={liked}><Heart size={18} fill={liked?'currentColor':'none'}/></button>
    </div>
    <div className="card-info">
      <div className="byline"><span>{row.creatorName}{row.creatorVerified && <BadgeCheck size={17} className="text-primary" aria-label="Creator documents reviewed"/>}</span>{!row.sample && <span><Clock3 size={14}/> {days?days+'d left':'Ended'}</span>}</div>
      <h3><Link to={'/campaign/'+row.id}>{row.title}<ArrowUpRight size={21}/></Link></h3>
      <p>{row.shortDescription}</p>
      <div className="card-meter"><strong>{percent}% funded</strong><span>{row.backersCount.toLocaleString()} backers</span></div>
      <progress value={percent} max="100" aria-label="Funding progress"/>
      <div className="byline"><span><strong>₹{row.currentAmount.toLocaleString('en-IN')}</strong> of ₹{row.goalAmount.toLocaleString('en-IN')}</span><b aria-hidden="true">↗</b></div>
    </div>
  </article>;
}

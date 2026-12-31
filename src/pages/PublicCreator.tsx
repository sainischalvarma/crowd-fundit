import {useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {BadgeCheck,Share2,MapPin,ArrowUpRight} from 'lucide-react';
import {useRecords} from '../services/operations';
import {money} from '../services/donorReports';
import './profile.css';

type Creator={name:string;bio?:string;avatar:string;location:string;verified:boolean;
  website?:string;instagram?:string;linkedin?:string;
  campaigns:{_id:string;title:string;category:string;currentAmount:number;goal:number;status:string}[]};

export default function PublicCreator(){
  const {id}=useParams();
  const [share,setShare]=useState('Share profile');
  const {data,error}=useRecords<Creator>('/profile/creator/'+encodeURIComponent(id||''),!!id);
  if(error||import.meta.env.MODE==='showcase')return <div className="pf"><h1>Creator page unavailable</h1><Link to="/explore">Explore campaigns →</Link></div>;
  if(!data)return <p role="status" className="pf">Loading creator…</p>;
  const campaigns=data.campaigns;
  return <article className="pf">
    <header className="pf-head"><div className="pf-avatar">{data.avatar?<img alt="" src={data.avatar}/>:data.name[0]}</div>
      <div><small>Creator profile</small><h1>{data.name}</h1>
        <div className="pf-actions">
          {data.verified&&<span><BadgeCheck size={17}/> Documents reviewed</span>}
          {data.location&&<span><MapPin size={16}/>{data.location}</span>}
          <button onClick={async()=>{
            try{
              if(navigator.share)await navigator.share({title:data.name,url:location.href});
              else{await navigator.clipboard.writeText(location.href);setShare('Link copied');}
            }catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))setShare('Copy the address above');}
          }}><Share2 size={16}/>{share}</button>
        </div>
      </div>
    </header>
    <div className="pf-grid">
      <div><section><h2>About {data.name}</h2>
        <p className="whitespace-pre-wrap">{data.bio||'This creator hasn’t added a story yet.'}</p>
        <div className="pf-actions">{(['website','instagram','linkedin'] as const).map(key=>data[key]&&
          <a key={key} className="capitalize" target="_blank" rel="nofollow noopener noreferrer" href={data[key]}>{key}<ArrowUpRight size={15}/></a>)}</div>
      </section>
      <section><h2>Campaigns · {campaigns.length}</h2>
        {!campaigns.length&&<p>No published campaigns yet.</p>}
        {campaigns.map(c=><Link className="pf-project" key={c._id} to={'/campaign/'+c._id}>
          <small>{c.category} · {c.status}</small><strong>{c.title} ↗</strong>
          <progress value={c.currentAmount} max={c.goal} aria-label={c.title}/>
          <p>{money(c.currentAmount)} of {money(c.goal)}</p>
        </Link>)}
      </section></div>
      <div><section><small>{import.meta.env.MODE==='demo'?'Practice contributions':'Total raised'}</small>
        <h2>{money(campaigns.reduce((n,c)=>n+c.currentAmount,0))}</h2>
        <p>{campaigns.filter(c=>c.currentAmount>=c.goal).length} campaigns reached their goal</p>
        <Link to="/explore">Explore all campaigns →</Link>
      </section></div>
    </div>
  </article>;
}

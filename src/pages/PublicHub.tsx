import {useState,useEffect} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight,Compass,ShieldCheck,MessageCircle,Activity} from 'lucide-react';
import {useAuth} from '../contexts/AuthContext';
import {API_BASE_URL} from '../services/api';
import {useLanguage} from '../hooks/useLanguage';

const faq=[
  ['How do I start a campaign?','Choose a creator account, verify your identity or organization and open Create campaign. Complete the story, goal, media and evidence steps. Track the decision under My campaigns.'],
  ['What happens to my documents?','Use the private upload fields. Only send documents you have permission to share. Pending files expire after seven days. The reviewer removes private evidence when deciding. Never include ID or payment details in a public story.'],
  ['What does a badge mean?','A reviewer checked submitted documents for the named creator. A badge does not promise project delivery or confirm a bank transfer.'],
  ['Can I make a payment?','Real donations and payouts are disabled. Never send money directly to someone requesting payment through messages.'],
  ['Where are my updates?','Open a campaign and choose Follow campaign. Approved updates appear in your inbox. Manage email preferences on your profile.'],
  ['How do I recover access?','Use Forgot password for an email and password account. For Google or OTP, sign in with the original method. Review active devices and remove unfamiliar passkeys in Account security.'],
  ['How do I raise a concern?','Open Report this campaign from the campaign page. Include dates and a clear explanation. Never include an OTP, password or full ID number.'],
  ['How do referrals work?','Open Invite a friend in your profile. New signups on the same browser within one day of opening your link count once. There is no financial reward.']
];
const guides=[
  [['Find a cause','Search by location or topic. Sample campaigns are marked.','/explore'],['Check the evidence','Read the timeline and look at what the reviewer checked.','/product-tour'],['Stay connected','Sign in to follow progress or ask the creator a private question.','/login']],
  [['Introduce yourself','Create your account and choose the creator role.','/signup?role=creator'],['Prepare evidence','Choose personal or organization review. Have your documents ready.','/creator-dashboard?tab=verification'],['Tell your story','Explain the need, the budget, dates and how you will share results.','/create-campaign']]
];
function Guide(){
  const [role,choose]=useState(0);
  const [step,go]=useState(0);
  const [title,copy,path]=guides[role][step];
  const {user}=useAuth();
  const target=import.meta.env.MODE==='showcase'&&path!=='/explore'?'/product-tour':user&&path.includes('signup')?'/profile':path;
  return <section className="pulse-panel"><div className="action-line">
    {['Support a cause','Start a campaign'].map((name,i)=><button key={name} aria-pressed={role===i} onClick={()=>{choose(i);go(0);}}>{name}</button>)}
    </div><div aria-live="polite"><progress className="w-full my-5 accent-primary" value={step+1} max="3"/>
    <h2>{step+1} / 3 · {title}</h2><p>{copy}</p></div>
    <div className="action-line">{step>0&&<button onClick={()=>go(step-1)}>Back</button>}
    {step<2&&<button onClick={()=>go(step+1)}>Next step</button>}<Link to={target}>Open this step <ArrowRight size={16}/></Link></div></section>;
}
function Health(){
  const [check,set]=useState<{ready:boolean;when:string}>();
  const [tick,retry]=useState(0);
  useEffect(()=>{
    const c=new AbortController();
    const timeout=setTimeout(()=>c.abort(),9000);
    let active=true;
    set(undefined);
    Promise.all(['/config','/campaigns?page=1'].map(async path=>{
      const response=await fetch(API_BASE_URL+path,{cache:'no-store',signal:c.signal});
      if(!response.ok)throw Error();
      const value=await response.json();
      return path==='/config'?value.contributions==='disabled'||value.contributions==='demo':Array.isArray(value.rows);
    })).then(v=>v.every(Boolean),()=>false).then(ready=>{
      if(active)set({ready,when:new Date().toLocaleTimeString()});
    });
    return ()=>{active=false;c.abort();clearTimeout(timeout);};
  },[tick]);
  return <div className="pulse-panel"><h2 aria-live="polite">{!check?'Checking services…':check.ready?'Campaign directory and API responding':'We could not reach all services'}</h2>
    <p>{check&&'Checked at '+check.when+' · '}A live check from this browser. Sign-in providers and email delivery are checked separately.</p>
    <p>Real payments are disabled.</p><button onClick={()=>retry(n=>n+1)}>Check again</button></div>;
}
export default function PublicHub({page}:{page:'about'|'help'|'status'|'start'}){
  const [q,search]=useState('');
  const {t}=useLanguage();
  const matches=faq.filter(row=>row.join(' ').toLowerCase().includes(q.trim().toLowerCase()));
  const title={about:'About CrowdFundIt',help:'Help centre',status:'Service status',start:'Getting started'}[page];
  return <section className="wrap hub"><div className="hub-banner"><div><div className="eyebrow">CrowdFundIt</div>
    <h1>{t(title)}</h1><p>{{about:'Our mission is to make community fundraising easier to understand and easier to follow.',help:'Find answers about accounts, reviews and campaign updates.',status:'Check the availability of our public services.',start:'Choose a path and follow three short steps.'}[page]}</p></div>
    <svg className="hub-art" aria-hidden="true" viewBox="0 0 300 200">
      <ellipse cx="150" cy="110" rx="133" ry="68" fill="none" stroke="#75dbbc" strokeDasharray="4 7"/>
      <path d="M45 126 150 70 255 126 150 184Z" fill="#047b63"/><path d="M45 112 150 56 255 112 150 170Z" fill="#74dab1"/>
      <path d="M84 107 151 73 218 107 151 144Z" fill="#cdfbe7"/>
      <path d="M150 120V66q-48 0-48-46 48 0 48 46 0-38 49-38 0 47-49 47" fill="#fdcf73" stroke="#fdcf73" strokeWidth="6"/>
      <circle cx="238" cy="45" r="8" fill="#ecfff6"/><circle cx="51" cy="81" r="5" fill="#fdcf73"/>
    </svg></div>
    {page==='about'&&<><div className="hub-grid">{[[Compass,'Discover','Explore campaigns by topic, location and deadline.'],[ShieldCheck,'Review','Reviewers check documents and ask for changes before publication.'],[MessageCircle,'Follow','Ask questions and track milestones in the public timeline.']].map(([Icon,label,copy])=><article className="pulse-panel" key={String(label)}><Icon/><h2>{String(label)}</h2><p>{String(copy)}</p></article>)}</div>
      <div className="pulse-panel"><span className="eyebrow">Founder</span><h2>Sai Nischal Varma</h2><p>CrowdFundIt is a platform for people who want to organize and follow community projects.</p></div></>}
    {page==='start'&&<Guide/>}
    {page==='status'&&(import.meta.env.MODE==='showcase'?<p>Preview only. Live checks are unavailable.</p>:<Health/>)}
    {page==='help'&&<div className="pulse-panel"><div className="action-line"><input className="w-full" type="search" placeholder="Search help articles" aria-label="Search help articles" value={q} onChange={e=>search(e.target.value)}/></div>
      {matches.map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
      {!matches.length&&<p>No match. Try a shorter phrase or contact support.</p>}</div>}
    <div className="action-line"><Link to="/start">{t('Getting started')}</Link>
      <Link to="/status"><Activity size={17}/>{t('Service status')}</Link>
      {import.meta.env.MODE!=='showcase'&&<Link to="/support">Contact support</Link>}</div>
  </section>;
}

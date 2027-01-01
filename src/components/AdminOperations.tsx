import {useState,type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {useQueryClient} from '@tanstack/react-query';
import {CircleCheck,RefreshCw,ShieldCheck,X} from 'lucide-react';
import {call,useRecords,type Settings} from '../services/operations';
import {useCampaigns} from '../contexts/CampaignContext';

type Event={_id:string;at:string;action:string;user:string;alert:boolean;device:string};
type Health={incidents?:{_id:string;area:string;status:number;count:number;last:string}[];overdue?:number;ready:boolean;latency:number;demo:boolean;channels:string[];google:boolean;mail:boolean;documents:boolean;checked:string};
type Security={factor:boolean;events:Event[]};
type Project={_id:string;title:string;status:string;currentAmount:number};
type Note={_id:string;date:string;reason:string};
type Detail=Project & {creator:string;creatorName:string;description:string;category:string;location?:string;
  reports:number;featured:boolean;goal:number;endDate:string;evidenceReviewed:boolean;
  reviews:{_id:string;decision:string;at:string;note:string}[];
  name:string;role:string;contact:string;email?:string|null;phone?:string|null;bio?:string;createdAt:string;google:boolean;suspended:boolean;
  checks?:{status:string;kind:string;decisions:{_id:string;status:string;note:string;at:string}[]};
  projects:Project[];notes:Note[];gifts:{_id:string;amount:number;createdAt:string;campaign?:Project}[];
  events:Event[];sessions:{_id:string;device:string;expires:string}[]};

const when=(date:string)=>new Date(date).toLocaleString();
const amount=(n:number)=>'₹'+n.toLocaleString('en-IN');
function History({events}:{events:Event[]}){
  return <div className="op-history">{events.map(row=><div key={row._id}>
    <strong>{row.alert?'⚑ ':''}{row.action}</strong>
    <small>{when(row.at)} · {row.device}</small>
    {row.user && <Link to={'/admin-dashboard?tab=accounts&id='+row.user}>Inspect account →</Link>}
  </div>)}{!events.length && 'No recent events.'}</div>;
}

export function Inspector({id,person,close,reload}:{id:string;person:boolean;close:()=>void;reload:()=>void}){
  const path='/admin/'+(person?'people/':'projects/')+id;
  const {data:d,refetch,error}=useRecords<Detail>(path);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const {refreshCampaigns}=useCampaigns();
  async function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const form=e.currentTarget;
    const body=Object.fromEntries(new FormData(form));
    setBusy(true);setNotice('');
    try {
      await call(path,body);
      form.reset();
      setNotice('Saved to admin activity.');
      await refetch();reload();
      if(!person)void refreshCampaigns();
    } catch(err){setNotice((err as Error).message);}
    finally{setBusy(false);}
  }
  return <article className="ops-block inspect">
    <div className="ops-tools"><h2>{person?'Account details':'Campaign details'}</h2><button onClick={close}><X size={16}/>Close</button></div>
    {error?<p role="alert">{error.message}</p>:!d?'Loading details…':<>
      <h3>{person?d.name:d.title}</h3>
      {person?<>
        <p>{d.role} · {d.suspended?'Suspended':'Active'} · Joined {when(d.createdAt)}</p>
        <p>{d.contact} {d.google && '· Google linked'}</p>
        {d.email!==undefined && <p>Email · {d.email?'Verified '+when(d.email):'No verification timestamp'}</p>}
        {d.phone!==undefined && <p>Phone · {d.phone?'Verified '+when(d.phone):'No verification timestamp'}</p>}
        <p>{d.bio}</p>
        {d.role==='creator' && <p>Document review · {d.checks?.status||'No submission'} {d.checks?.kind}</p>}
      </>:<>
        <p><span className="op-tag">{d.status}</span> {d.featured && 'Featured · '}{d.category} · {d.location || 'Location pending'}</p>
        <p>{amount(d.currentAmount)} of {amount(d.goal)} · Deadline {when(d.endDate)}</p>
        <Link to={'/admin-dashboard?tab=accounts&id='+d.creator}>{d.creatorName || 'Creator'} →</Link>
        <p className="whitespace-pre-wrap">{d.description}</p>
        <p>{d.evidenceReviewed?'Evidence reviewed':'Evidence review pending'} · {d.reports} open reports</p>
        {d.status==='pending' && <Link to="/admin-dashboard?tab=review">Go to review queue →</Link>}
      </>}
      {d.role!=='admin' && <form className="ops-form" onSubmit={save}>
        <label>Action<select name="action">
          <option value={person?'note':'investigate'}>Add private investigation note</option>
          {person && <option value="logout">Sign out all devices</option>}
          {d.status==='active' && <><option value="pause">Pause and hide campaign</option>
            <option value={d.featured?'unfeature':'feature'}>{d.featured?'Remove from spotlight':'Feature on homepage'}</option></>}
          {d.status==='paused' && <option value="resume">Resume campaign</option>}
        </select></label>
        <label>Note or reason<textarea name="reason" maxLength={300} required rows={2}/></label>
        <p>Private notes stay with the owner. Campaign action reasons are shared with the creator.</p>
        <button className="ops-primary" disabled={busy}>Confirm action</button>
      </form>}
      <p role="status">{notice}</p>
      {d.notes.map(n=><p className="ops-message" key={n._id}>Private · {when(n.date)}<br/>{n.reason}</p>)}
      {person?<>
        <details><summary>Active sessions ({d.sessions.length})</summary>{d.sessions.map(s=><p key={s._id}>{s.device || 'Earlier session'} · Expires {when(s.expires)}</p>)}</details>
        <details><summary>Recent sign-in activity</summary><History events={d.events}/></details>
        <details><summary>Recent campaigns ({d.projects.length})</summary>{d.projects.map(p=><p key={p._id}><Link to={'/admin-dashboard?tab=campaigns&id='+p._id}>{p.title}</Link> · {p.status} · {amount(p.currentAmount)}</p>)}</details>
        <details><summary>Recent contributions ({d.gifts.length})</summary>{d.gifts.map(g=><p key={g._id}>{g.campaign?.title||'Unavailable'} · {amount(g.amount)} · {when(g.createdAt)}</p>)}</details>
        {d.checks?.decisions.map(r=><p key={r._id}>{r.status} · {when(r.at)} {r.note}</p>)}
      </>:d.reviews.map(r=><p key={r._id}>{r.decision} · {when(r.at)} {r.note}</p>)}
    </>}
  </article>;
}

function SettingsForm({data}:{data:Settings}){
  const [revision,setRevision]=useState(data.version);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const client=useQueryClient();
  async function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const form=new FormData(e.currentTarget);
    const values={version:revision,announcement:form.get('announcement'),emailFooter:form.get('emailFooter'),
      maintenance:form.has('maintenance'),registration:form.has('registration'),donationsPaused:form.has('donationsPaused'),
      minimum:Number(form.get('minimum')),maxDays:Number(form.get('maxDays')),
      categories:String(form.get('categories')).split(',').map(c=>c.trim()).filter(Boolean)};
    if(!window.confirm('Apply these settings across the site?'))return;
    setBusy(true);setMessage('');
    try {
      const result=await call<{version:number}>('/admin/settings',values);
      setRevision(result.version);
      await client.invalidateQueries({queryKey:['operations']});
      setMessage('Platform settings saved.');
    } catch(err){setMessage((err as Error).message);}
    finally{setBusy(false);}
  }
  return <form className="ops-form" onSubmit={save}>
    <div className="ops-block ops-form">
      <h3>Access and availability</h3>
      {([['registration','Allow new accounts'],['maintenance','Maintenance · pause registration, new campaigns and donations'],['donationsPaused','Emergency donation pause']] as const).map(([key,label])=>
        <label key={key} className="op-switch"><input type="checkbox" name={key} defaultChecked={data[key]}/>{label}</label>)}
      <p>Existing users retain sign-in and support access. These switches cannot enable live payments.</p>
    </div>
    <div className="ops-block ops-form">
      <h3>Campaign rules</h3>
      <label>Categories, separated by commas<textarea name="categories" rows={3} required defaultValue={data.categories.join(', ')}/></label>
      <div className="op-grid">
        <label>Maximum days<input name="maxDays" type="number" required min={1} max={730} defaultValue={data.maxDays}/></label>
        <label>Minimum practice gift (₹)<input name="minimum" type="number" required min={1} max={100000} defaultValue={data.minimum}/></label>
      </div>
    </div>
    <div className="ops-block ops-form">
      <h3>Communications</h3>
      <label>Announcement banner<textarea name="announcement" rows={2} maxLength={200} placeholder="Leave blank to hide" defaultValue={data.announcement}/></label>
      <label>Sign-in and recovery email footer<input name="emailFooter" maxLength={120} defaultValue={data.emailFooter}/></label>
      <p>The verification code and security instructions are fixed.</p>
    </div>
    {revision!==data.version && <p role="alert">The saved settings have changed. Reload this page before editing.</p>}
    <button className="ops-primary" disabled={busy||revision!==data.version}>Save platform settings</button>
    <p role="status">{message}</p>
  </form>;
}

export function SystemPanel({view}:{view:'security'|'settings'|'health'}){
  const {data,error,refetch,isFetching}=useRecords<Settings|Health|Security>('/admin/'+view);
  return <section className="ops">
    <div className="ops-tools"><h2>{{security:'Security centre',health:'System health',settings:'Platform settings'}[view]}</h2>
      <button disabled={isFetching} onClick={()=>void refetch()}><RefreshCw size={16}/>Refresh</button></div>
    {error?<p role="alert">{error.message}</p>:!data?'Loading…':'events' in data?<>
      <div className="ops-block"><ShieldCheck/><h3>Owner two-factor authentication · {data.factor?'On':'Off'}</h3>
        <Link to="/security">Manage authenticator and owner sessions →</Link></div>
      <h3>Owner activity and account alerts</h3><History events={data.events}/>
    </>:'ready' in data?<>
      {!!data.incidents?.length&&<div role="alert" className="ops-block"><h3>API incidents · last 24 hours</h3>
          {data.incidents.map(i=><p key={i._id}>{i.area} · HTTP {i.status} × {i.count} · {when(i.last)}</p>)}</div>}
        {!!data.overdue&&<p role="status">{data.overdue} unresolved support threads with no update in 24 hours</p>}
        <p className="ops-meta">Checked {when(data.checked)} · {data.demo?'Practice':'Standard API'}</p>
      <div className="op-grid">
        {Object.entries({'Database':data.ready?'Ready · '+data.latency+' ms':'Unavailable','API':'Responding',
          'Sign-in codes':data.channels.join(' / ')||'Disabled','Google sign-in':data.google?'Configured':'Unavailable',
          'Security emails':data.mail?'Configured':'Disabled','Document encryption':data.documents?'Configured':'Unavailable',
          'Real payments':'Disabled'}).map(([label,value])=><div className="ops-block" key={label}>
            <small>{label}</small><h3>{value}</h3></div>)}
      </div><p>Provider state reflects configuration. No messages or payments are sent by this check.</p>
    </>:<><p className="ops-meta"><CircleCheck size={14} className="inline"/> Current revision {data.version}</p><SettingsForm data={data}/></>}
  </section>;
}

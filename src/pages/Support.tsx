import {useState,type FormEvent} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {MessageSquare,RefreshCw} from 'lucide-react';
import {call,useRecords} from '../services/operations';
import {useAuth} from '../contexts/AuthContext';
import './admin.css';

type Ticket={_id:string;subject:string;status:string;priority:string;requester:string;__v:number;
  campaign?:{title:string;status:string;_id:string};
  messages:{_id:string;text:string;owner:boolean;at:string}[]};
const statuses=['Open','Investigating','Resolved'];

export default function Support({kind}:{kind?:'reports'|'support'}){
  const [params,setParams]=useSearchParams();
  const {user}=useAuth();
  const [page,setPage]=useState(0);
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const campaign=kind?null:params.get('campaign');
  const {data,error,refetch}=useRecords<{rows:Ticket[];more:boolean}>('/support?kind='+(kind||'mine')+'&status='+status+'&page='+page);
  async function submit(event:FormEvent<HTMLFormElement>,ticket?:Ticket){
    event.preventDefault();
    const form=event.currentTarget;
    const fields=new FormData(form);
    setBusy(true);setNotice('');
    try{
      await call('/support'+(ticket?'/'+ticket._id:''),{
        ...Object.fromEntries(fields),campaign:ticket?undefined:campaign||undefined,version:ticket?.__v
      });
      form.reset();
      if(!ticket){setPage(0);setStatus('');setParams({});}
      setNotice(ticket?'Reply sent.':'Request received. Follow the conversation below.');
      await refetch();
    }catch(err){setNotice((err as Error).message);}
    finally{setBusy(false);}
  }
  if(!kind && user?.role==='admin')return <Link to="/admin-dashboard?tab=support">Open support inbox</Link>;
  return <section className={'ops '+(kind?'':'help-desk')}>
    <div className="ops-tools"><h2>{kind?(kind==='reports'?'Reported campaigns':'Support inbox'):'Help centre'}</h2>
      <select aria-label="Ticket status" value={status} onChange={e=>{setStatus(e.target.value);setPage(0);}}>
        <option value="">All statuses</option>{statuses.map(item=><option key={item}>{item}</option>)}
      </select>
      <button onClick={()=>void refetch()}><RefreshCw size={15}/>Refresh</button>
    </div>
    {!kind && <form className="ops-block ops-form" onSubmit={e=>void submit(e)}>
      <h3>{campaign?'Report a campaign':'Contact support'}</h3>
      {campaign && <Link to={'/campaign/'+campaign}>View campaign →</Link>}
      <p>Include only the details needed to investigate. Never share passwords, OTPs, ID numbers or bank details.</p>
      <label>Subject<input name="subject" required maxLength={100} placeholder="What do you need help with?"/></label>
      <label>Details<textarea required name="message" maxLength={1200} rows={4}/></label>
      <button className="ops-primary" disabled={busy}>{campaign?'Submit report':'Send request'}</button>
    </form>}
    <p role="status">{notice}</p>
    {error?<p role="alert">{error.message}</p>:!data?<p>Loading conversations…</p>:<>
      {!data.rows.length && <p className="ops-block">No conversations here yet.</p>}
      {data.rows.map(ticket=><details key={ticket._id} className="ops-block">
        <summary><span className="op-tag">{ticket.priority} · {ticket.status}</span> {ticket.subject}
          <small>{ticket.messages.length} {ticket.messages.length===1?'message':'messages'} · {new Date(ticket.messages.at(-1)!.at).toLocaleString()}</small>
        </summary>
        {ticket.campaign && <p>{kind?<Link to={'/admin-dashboard?tab=campaigns&id='+ticket.campaign._id}>Inspect {ticket.campaign.title} →</Link>:ticket.campaign.title} · {ticket.campaign.status}</p>}
        {kind && <Link to={'/admin-dashboard?tab=accounts&id='+ticket.requester}>Requester profile →</Link>}
        {ticket.messages.map(msg=><div key={msg._id} className={'ops-message '+(msg.owner?'owner':'')}>
          <strong>{msg.owner?'CrowdFundIt support':kind?'Requester':'You'}</strong> · {new Date(msg.at).toLocaleString()}
          <p className="whitespace-pre-wrap">{msg.text}</p>
        </div>)}
        {ticket.messages.length>=100?<p>Conversation limit reached. Start a new request.</p>:
        <form className="ops-form" onSubmit={e=>void submit(e,ticket)}>
          <label>Reply<textarea name="message" required maxLength={1200} rows={3}/></label>
          <div className="ops-tools">
            {kind && <><select name="status" aria-label="Update status" defaultValue={ticket.status}>{statuses.map(item=><option key={item}>{item}</option>)}</select>
              <select name="priority" aria-label="Priority" defaultValue={ticket.priority}><option>Normal</option><option>High</option><option>Urgent</option></select></>}
            <button disabled={busy} className="ops-primary"><MessageSquare size={16}/>{!kind && ticket.status==='Resolved'?'Reopen and reply':'Send reply'}</button>
          </div>
        </form>}
      </details>)}
      <div className="ops-tools"><button disabled={!page} onClick={()=>setPage(page-1)}>Previous</button>
        Page {page+1}<button disabled={!data.more} onClick={()=>setPage(page+1)}>Next</button></div>
    </>}
  </section>;
}

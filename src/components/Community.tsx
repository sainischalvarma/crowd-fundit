import {useState} from 'react';
import {Heart, Download} from 'lucide-react';
import {useAuth} from '../contexts/AuthContext';
import {useRecords,call} from '../services/operations';

type Message={reported?:boolean;_id:string;body:string;createdAt:string};
type Risk={id:string;title:string;score:number;state:string;reasons:string[];note:string;signals:string};
function useAction(refresh:()=>Promise<unknown>){
  const [status,set]=useState('');
  const busy=status==='Saving…';
  async function save(path:string,data:object,success:string){
    set('Saving…');
    try{await call('/community/'+path,data);await refresh();set(success);return true;}
    catch(e){set(e instanceof Error?e.message:'Please retry.');return false;}
  }
  return {busy,save,notice:<p role="status">{status}</p>};
}

export function Community({id}:{id:string}){
  const {user}=useAuth();
  const {data,isError,refetch}=useRecords<{count:number;posts:Message[]}>('/community/wall/'+id);
  const [body,setBody]=useState('');
  const {busy,save,notice}=useAction(refetch);
  if(!data)return isError?<button onClick={()=>void refetch()}>Retry community messages</button>:null;
  return <section className="pulse-panel">
    <h2>Community support</h2>
    <div className="action-line"><Heart size={18}/> {data.count} cheers
      {user&&user.role!=='admin'&&<>
        <button disabled={busy} onClick={()=>save('wall/'+id,{kind:'cheer'},'Cheer saved')}>Cheer</button>
        <button disabled={busy} onClick={()=>save('wall/'+id,{kind:'remove'},'Cheer removed')}>Remove cheer</button>
      </>}
    </div>
    {data.posts.map(m=><blockquote key={m._id}><span>{m.body}</span><small className="block">{new Date(m.createdAt).toLocaleDateString()}</small>
      {user&&user.role!=='admin'&&<button disabled={busy} onClick={()=>{if(confirm('Send this public message to support for review?'))void save('report/'+m._id,{},'Reported to support.');}}>Report message</button>}
    </blockquote>)}
    {user&&user.role!=='admin'&&<form onSubmit={async e=>{
      e.preventDefault();
      if(await save('wall/'+id,{kind:'message',body},'Sent for moderation.'))setBody('');
    }}>
      <label>Public encouragement
        <textarea disabled={busy} maxLength={400} required value={body} onChange={e=>setBody(e.target.value)} placeholder="Leave a message of support"/>
      </label>
      <p>Posted without your name after review. Leave out personal details.</p>
      <button disabled={busy||!body.trim()}>Submit encouragement</button>
    </form>}
    {notice}
  </section>;
}

export function Moderation(){
  const {data,isError,refetch}=useRecords<(Message&{campaign?:{title:string}})[]>('/community/queue');
  const {busy,save,notice}=useAction(refetch);
  return <section className="pulse-panel"><h2>Community review</h2>
    {isError?<button onClick={()=>void refetch()}>Retry queue</button>:!data?'Loading…':!data.length?'No messages awaiting review.':
    data.map(m=><article key={m._id}><strong>{m.reported?'Reported · ':''}{m.campaign?.title}</strong><p>{m.body}</p>
      <div className="action-line">{['approved','rejected'].map(status=><button key={status} disabled={busy}
        onClick={()=>save('moderate/'+m._id,{status},'Message '+status)}>{m.reported?(status==='approved'?'Keep visible':'Remove message'):(status==='approved'?'Publish message':'Reject message')}</button>)}</div>
    </article>)}
    {notice}
  </section>;
}

function CaseReview({row,refresh}:{row:Risk;refresh:()=>Promise<unknown>}){
  const [note,set]=useState('');
  const {busy,save,notice}=useAction(refresh);
  return <details><summary>{row.score}/100 · {row.title} · {row.state}</summary>
    <p>{row.reasons.join(' · ')}</p>
    {row.note&&<p>Last review — {row.note}</p>}
    <textarea placeholder="Private review note" aria-label={'Review note for '+row.title} value={note} onChange={e=>set(e.target.value)} maxLength={500}/>
    <div className="action-line">{['Investigating','Reviewed'].map(state=><button key={state} disabled={busy||!note.trim()}
      onClick={async()=>{if(await save('risks/'+row.id,{state,note,signals:row.signals},'Review saved'))set('');}}>{state}</button>)}</div>{notice}
  </details>;
}
export function Risks(){
  const {data,isError,refetch}=useRecords<Risk[]>('/community/risks');
  return <section className="pulse-panel"><h2>Campaign review priorities</h2>
    <p>Higher scores indicate more signals to investigate. No automatic restrictions apply.</p>
    {isError?<button onClick={()=>void refetch()}>Retry risk checks</button>:!data?'Checking…':!data.length?'No campaigns flagged.':
      data.map(row=><CaseReview key={row.id+row.signals} row={row} refresh={refetch}/>)}
  </section>;
}

type Report={demo:boolean;start:number;daily:number[];rows:{_id:string;title:string;status:string;total:number;previous:number;count:number;activity:number}[]};
const money=(n:number)=>'₹'+n.toLocaleString('en-IN');
const date=(n:number)=>new Date(n).toISOString().slice(0,10);
function exportReport(data:Report){
  const rows=[['Campaign','Status','INR','Previous INR','Contributions','Community actions','From UTC','Days','Mode'],
    ...data.rows.map(r=>[r.title,r.status,r.total,r.previous,r.count,r.activity,date(data.start),data.daily.length,data.demo?'Practice':'Hosted'])];
  const csv=rows.map(row=>row.map(v=>'"'+String(v).replace(/^\s*[=+\-@]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  link.download='campaigns-'+date(data.start)+'.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
export function Insights(){
  const [days,setDays]=useState(30);
  const {data,isError,refetch}=useRecords<Report>('/community/insights?days='+days);
  const total=data?.daily.reduce((a,b)=>a+b,0)||0;
  const previous=data?.rows.reduce((a,b)=>a+b.previous,0)||0;
  const peak=Math.max(1,...(data?.daily||[]));
  return <section className="pulse-panel">
    <div className="action-line"><h2>Campaign performance</h2>
      <select aria-label="Performance period" value={days} onChange={e=>setDays(Number(e.target.value))}>
        {[7,30,90].map(d=><option value={d} key={d}>{d} days</option>)}
      </select>
      {data&&<button onClick={()=>exportReport(data)}><Download size={16}/> Export CSV</button>}
    </div>
    {isError?<button onClick={()=>void refetch()}>Retry performance report</button>:!data?'Loading report…':<>
      <p>{data.demo?'Practice · ':''}From {date(data.start)} through today (UTC)</p>
      <strong className="text-3xl">{money(total)}</strong>
      <p>Previous {days} days · {money(previous)} · Change {money(total-previous)}</p>
      {total>0?<div className="daily-bars">{data.daily.map((n,i)=><span key={i}
        title={date(data.start+i*86400000)+' · '+money(n)} style={{height:(n/peak*100)+'%'}}/>)}</div>:<p>No contributions during this period.</p>}
      <p>Community actions include cheers and approved messages created during this period.</p>
      {data.rows.map(r=><article key={r._id}><strong>{r.title}</strong> · {r.status}
        <p>{money(r.total)} raised · {money(r.previous)} previously · {r.count} contributions · {r.activity} community actions</p>
      </article>)}
    </>}
  </section>;
}

import {useEffect,useState,type FormEvent} from 'react';
import {Bell,Camera,ChartPie,MessagesSquare,NotebookPen,QrCode,Share2} from 'lucide-react';
import {QRCodeSVG} from 'qrcode.react';
import {Link} from 'react-router-dom';
import {API_BASE_URL} from '../services/api';
import {call,useRecords} from '../services/operations';
import {money} from '../services/donorReports';
import {useAuth} from '../contexts/AuthContext';
import {useCampaigns,type Campaign} from '../contexts/CampaignContext';
import './journey.css';

const kinds={update:'Progress update',milestone:'Milestone',expense:'Spending report',outcome:'Beneficiary story',edit:'Story revision',extension:'Deadline extension'};
type Kind=keyof typeof kinds;
type Entry={_id:string;kind:Kind;body:string;amount?:number;date?:string;previous?:string;note?:string;status?:string;createdAt:string;reviewedAt:string;hasPhoto?:boolean;proofType?:string};
type PrivateData={history:Entry[];revisions?:{title:string;description:string;at:string}[];following:boolean;questions:{_id:string;createdAt:string;body:string;answer?:string;blocked:boolean;closed:boolean;thread?:{_id:string;sender:string;text:string;at:string}[]}[]};
type Review=Entry&{campaign:{title:string;status:string;currentAmount:number;reportedSpend?:number;endDate:string}|null};
const root=API_BASE_URL+'/journal/';
const date=(value:string)=>new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
function Report({rows,title,raised,spent}:{rows:Entry[];title:string;raised:number;spent:number}){
  const photos=rows.filter(r=>r.hasPhoto).sort((a,b)=>Date.parse(a.reviewedAt)-Date.parse(b.reviewedAt));
  function download(){
    const lines=[title,'Raised '+money(raised),'Creator-reported expenses '+money(spent),'Only approved updates are included.',
      ...rows.map(r=>[date(r.reviewedAt),kinds[r.kind],r.amount?money(r.amount):'',r.body].join(' · '))];
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([lines.join('\n\n')],{type:'text/plain;charset=utf-8'}));
    link.download='campaign-transparency.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  return <><button type="button" onClick={download}>Download transparency report</button>
    {photos.length>1&&<div className="impact-pair">{[photos[0],photos[photos.length-1]].map((r,i)=>
      <figure key={r._id}><img src={root+'photo/'+r._id} loading="lazy" alt={i?'Latest creator photo':'First creator photo'}/>
        <figcaption>{i?'Latest':'First'} · {date(r.reviewedAt)}</figcaption></figure>)}</div>}</>;
}
function useAction(){
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState('');
  const [error,setError]=useState('');
  async function run(fn:()=>Promise<void>,message:string){
    if(busy)return;
    setBusy(true);setResult('');setError('');
    try{await fn();setResult(message);}
    catch(e){setError(e instanceof Error?e.message:'Could not confirm the change. Refresh to check.');}
    finally{setBusy(false);}
  }
  return {busy,run,feedback:error?<p role="alert">{error}</p>:<p role="status">{result}</p>};
}
function EntryText({row}:{row:Entry}){
  return <div className="journal-copy">
    <strong>{kinds[row.kind]} {row.amount?money(row.amount):''}</strong>
    {row.date&&<p>{row.kind==='extension'?'New deadline':'Milestone date'} · {date(row.date)} UTC</p>}
    <div className="whitespace-pre-wrap">{row.body}</div>
  </div>;
}

export function ReviewUpdates(){
  const queue=useRecords<Review[]>('/journal/queue');
  const {refreshCampaigns}=useCampaigns();
  const {busy,feedback,run}=useAction();
  return <section className="journey">
    <h2><NotebookPen size={20}/>Campaign changes</h2>
    <p>Review public updates, spending evidence and proposed changes before publication.</p>
    <button onClick={()=>void queue.refetch()}>Refresh changes</button>
    {feedback}
    {queue.isError?<p role="alert">Unable to load changes.</p>:!queue.data?.length&&<p>{queue.isLoading?'Checking for changes…':'No changes waiting for review.'}</p>}
    {queue.data?.map(r=><details key={r._id}>
      <summary>{r.campaign?.title||'Campaign unavailable'} · {kinds[r.kind]}</summary>
      <small>{date(r.createdAt)} · {r.campaign?.status}</small>
      {r.previous&&<details><summary>View previous version</summary><p className="whitespace-pre-wrap">{r.previous}</p></details>}
      <EntryText row={r}/>
      {r.hasPhoto&&<img className="journal-photo" src={root+'review-photo/'+r._id} alt="Proposed public update"/>}
      {r.kind==='expense'&&r.campaign&&<p>{money(r.campaign.currentAmount)} raised · {money(r.campaign.reportedSpend||0)} already reported</p>}
      {r.proofType&&<a href={root+'proof/'+r._id}>Download private evidence · {r.proofType}</a>}
      <form onSubmit={e=>{
        e.preventDefault();
        const fields=new FormData(e.currentTarget);
        const note=String(fields.get('note')||'');
        const decision=((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement).value;
        void run(async()=>{
          if(decision==='rejected'&&!note.trim())throw Error('Add a reason before rejecting.');
          await call('/journal/decide/'+r._id,{decision,note,reviewedProof:fields.has('reviewedProof')});
          await Promise.all([queue.refetch(),refreshCampaigns()]);
        },decision==='approved'?'Change published.':'Change rejected.');
      }}>
        <label>Private feedback<textarea name="note" maxLength={500}/></label>
        {r.proofType&&<label><input type="checkbox" name="reviewedProof" required/> I reviewed the private evidence.</label>}
        <div><button value="approved" className="journal-primary" disabled={busy||!r.campaign}>Approve change</button>
          <button value="rejected" formNoValidate disabled={busy}>Reject change</button></div>
      </form>
    </details>)}
  </section>;
}

function Compose({campaign,spent,reload}:{campaign:Campaign;spent:number;reload:()=>Promise<unknown>}){
  const [kind,setKind]=useState<Kind>('update');
  const {busy,run,feedback}=useAction();
  const active=campaign.status==='active'&&Date.parse(campaign.endDate)>Date.now();
  const available=campaign.currentAmount-spent;
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const form=e.currentTarget;
    const body=new FormData(form);
    void run(async()=>{
      for(const field of ['proof','photo']){
        const file=body.get(field) as File;
        if(!file.size)body.delete(field);
        if(file.size>1500000)throw Error('Each file must be 1.5 MB or smaller.');
      }
      const res=await fetch(root+'submit/'+campaign.id,{method:'POST',credentials:'include',body});
      if(!res.ok)throw Error(res.status===409?'This change is already pending or no longer available.':res.status===422?'Choose a readable JPEG, PNG or non-interactive PDF.':res.status===429?'Too many submissions. Try later.':'Check the dates, amounts and files before retrying.');
      form.reset();setKind('update');await reload();
    },'Submitted for owner review. The public page stays unchanged until approval.');
  }
  return <div>
    <h3><NotebookPen size={18}/>Creator workspace</h3>
    <form onSubmit={submit}>
      <label>Type of change<select name="kind" value={kind} onChange={e=>setKind(e.target.value as Kind)}>
        {(Object.keys(kinds) as Kind[]).filter(k=>k==='outcome'?!active:['edit','extension'].includes(k)?active:true).map(k=>
          <option key={k} value={k} disabled={k==='expense'&&available<=0}>{kinds[k]}</option>)}
      </select></label>
      {kind==='expense'&&<label>Amount spent in rupees · {money(available)} available<input required type="number" min="1" step="1" max={available} name="amount"/></label>}
      {(kind==='milestone'||kind==='extension')&&<label>{kind==='extension'?'Proposed later deadline':'Milestone date'} (UTC)
        <input type="date" name="date" required min={kind==='extension'?campaign.endDate.slice(0,10):undefined}/></label>}
      <label>{kind==='edit'?'Replacement campaign story':'Public update'}
        <textarea key={kind} name="body" required rows={5} maxLength={kind==='edit'?20000:2500}
          defaultValue={kind==='edit'?campaign.fullDescription:''} placeholder="Describe the change, what it means and what comes next."/></label>
      <p>Share only information you have permission to publish. Keep personal numbers, addresses and receipts out of public updates.</p>
      <label>Public photo · optional<input name="photo" type="file" accept="image/jpeg,image/png"/></label>
      <p>Pending updates and attachments expire after seven days. Private evidence is removed when the reviewer decides.</p>
      <label>Private evidence · {kind==='expense'?'required':'optional'}<input name="proof" type="file" accept="application/pdf,image/jpeg,image/png" required={kind==='expense'}/></label>
      <p>JPEG or PNG, up to 1.5 MB each. Private evidence also accepts PDF and is removed after the decision.</p>
      <button disabled={busy} className="journal-primary">{busy?'Submitting…':'Send for review'}</button>
      {feedback}
    </form>
  </div>;
}

export function Media({campaign:c,fallback}:{campaign:Campaign;fallback:string}){
  const [index,setIndex]=useState(0);
  return <div className="min-w-0">
    <img className="campaign-cover" src={c.images[index]||fallback} alt={c.title} referrerPolicy="no-referrer"
      onError={e=>{if(e.currentTarget.src!==fallback)e.currentTarget.src=fallback;}}/>
    {c.images.length>1&&<div className="journal-gallery">{c.images.map((src,i)=>
      <button key={i} aria-label={'View photo '+(i+1)} aria-pressed={i===index} onClick={()=>setIndex(i)}>
        <img src={src} alt="" referrerPolicy="no-referrer"/></button>)}</div>}
    {c.video&&<a className="inline-flex items-center gap-2 mt-3 font-bold text-primary" href={c.video} target="_blank" rel="noreferrer"><Camera size={18}/>Watch on YouTube ↗</a>}
  </div>;
}

function Share({campaign:c}:{campaign:Campaign}){
  const url=location.origin+(import.meta.env.MODE==='hosted'?'/api/share/':'/campaign/')+c.id;
  const [notice,setNotice]=useState('');
  return <details><summary><QrCode size={17}/>Share campaign & QR code</summary>
    <div className="journal-share"><QRCodeSVG value={url} size={156} marginSize={4} title="Campaign QR code"/>
      <div><p>Scan to open this campaign</p>
        <button onClick={async()=>{
          try{if(navigator.share)await navigator.share({title:c.title,url});
            else{await navigator.clipboard.writeText(url);setNotice('Campaign link copied.');}}
          catch(e){if((e as Error).name!=='AbortError')setNotice(url);}
        }}><Share2 size={16}/>Share</button>
        <a href={'mailto:?subject='+encodeURIComponent(c.title)+'&body='+encodeURIComponent(url)}>Email</a>
        <a href={'https://wa.me/?text='+encodeURIComponent(c.title+' '+url)} target="_blank" rel="noreferrer">WhatsApp ↗</a>
        <button onClick={e=>{
          const svg=e.currentTarget.closest('.journal-share')?.querySelector('svg');
          if(!svg)return;
          const a=document.createElement('a');
          a.href=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}));
          a.download='campaign-qr.svg';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
        }}>Download QR</button><p role="status">{notice}</p></div>
    </div>
  </details>;
}

export default function CampaignJournal({campaign:c}:{campaign:Campaign}){
  const {user}=useAuth();
  const owner=user?.id===c.creatorId;
  const member=!!user&&user.role!=='admin';
  const feed=useRecords<{spent:number;raised:number;rows:Entry[]}>('/journal/public/'+c.id);
  const mine=useRecords<PrivateData>('/journal/mine/'+c.id,member);
  const {busy,run,feedback}=useAction();
  const info=mine.data;
  useEffect(()=>{
    if(location.hash==='#journal')document.getElementById('journal')?.scrollIntoView();
  },[c.id]);
  function question(e:FormEvent<HTMLFormElement>,id?:string,thread=false){
    e.preventDefault();
    const form=e.currentTarget;
    const body=String(new FormData(form).get('body'));
    void run(async()=>{
      await call('/journal/'+(thread?'thread/'+id:id?'answer/'+id:'ask/'+c.id),{body});
      form.reset();await mine.refetch();
    },id?'Reply sent.':'Question sent privately.');
  }
  return <div id="journal" className="journal-grid">
    <section className="journey">
      <h2><ChartPie size={20}/>Campaign transparency</h2>
      {feed.isError?<button onClick={()=>void feed.refetch()}>Reload updates</button>:!feed.data?<p>Loading updates…</p>:<>
        <div className="journal-stats">
          <div>Raised<strong>{money(feed.data.raised)}</strong></div>
          <div>Reported spent<strong>{money(feed.data.spent)}</strong></div>
          <div>Unreported<strong>{money(Math.max(0,feed.data.raised-feed.data.spent))}</strong></div>
        </div>
        <p>Creator-reported costs reviewed by the platform. Figures do not confirm a bank transfer.</p>
        <Report title={c.title} {...feed.data}/>
        <h3>Timeline</h3>
        <p>{date(c.createdAt)} · Campaign created</p>
        {[...feed.data.rows].reverse().map(row=><article className="journal-item" key={row._id}>
          <small>Published {date(row.reviewedAt)}</small><EntryText row={row}/>
          {row.hasPhoto&&<img className="journal-photo" loading="lazy" src={root+'photo/'+row._id} alt="Photo from the creator"/>}
        </article>)}
        {!feed.data.rows.length&&<p>No approved updates yet.</p>}
        <p>{date(c.endDate)} · Funding deadline (UTC)</p>
      </>}
      <Share campaign={c}/>
    </section>
    <section className="journey">
      {mine.isError&&<button onClick={()=>void mine.refetch()}>Retry account details</button>}
      {owner&&info&&feed.data&&<>
        <Compose campaign={{...c,currentAmount:feed.data.raised}} spent={feed.data.spent} reload={mine.refetch}/>
        <details><summary>Change history ({info.history.length+(info.revisions?.length||0)})</summary>
          {info.revisions?.map(r=><article key={r.at} className="journal-item">
            <small>{date(r.at)} · Earlier submission</small><b>{r.title}</b><p>{r.description}</p>
          </article>)}
          {info.history.map(r=><article key={r._id} className="journal-item">
            <small>{date(r.createdAt)} · {r.status}</small><EntryText row={r}/>
            {r.previous&&<details><summary>Previous version</summary><p>{r.previous}</p></details>}
            {r.note&&<p>Reviewer feedback · {r.note}</p>}
          </article>)}
        </details>
      </>}
      {!owner&&info&&<button type="button" aria-pressed={info.following} disabled={busy} onClick={()=>void run(async()=>{
        await call('/journal/follow/'+c.id,{follow:!info.following});await mine.refetch();
      },info.following?'Unfollowed.':'Updates will appear in your inbox.')}><Bell size={16}/>{info.following?'Unfollow campaign':'Follow campaign'}</button>}
      <h3><MessagesSquare size={18}/>Private questions</h3>
      {!user&&<Link to="/login" state={{campaign:'/campaign/'+c.id}}>Sign in to follow or ask a question</Link>}
      {user?.role==='admin'&&<p>Questions are visible only to the sender and creator.</p>}
      {info&&!owner&&<form onSubmit={e=>question(e)}>
        <label>Ask the creator<textarea required name="body" maxLength={600} placeholder="Ask about the timeline or budget…"/></label>
        <button disabled={busy}>Send question</button>
      </form>}
      {feedback}
      {owner&&!info?.questions.length&&<p>No supporter questions yet.</p>}
      {info?.questions.map(q=><article key={q._id} className="journal-item">
        <small>{date(q.createdAt)}</small><div>{q.body}</div>
        {q.answer&&<blockquote>Creator · {q.answer}</blockquote>}
        {q.thread?.map(m=><div className="thread-line" key={m._id}><small>{m.sender} · {new Date(m.at).toLocaleString()}</small><p>{m.text}</p></div>)}
        <button type="button" disabled={busy} onClick={()=>void run(async()=>{
          await call('/journal/thread/'+q._id,{block:!q.blocked});await mine.refetch();
        },q.blocked?'Messages unblocked.':'Messages from this account blocked.')}>{q.blocked?'Unblock messages':'Block messages'}</button>
        {q.blocked||q.closed?<p>Messaging paused.</p>:q.answer?<form onSubmit={e=>question(e,q._id,true)}>
          <label>Follow-up message<textarea name="body" required maxLength={1200}/></label><button disabled={busy}>Send privately</button>
        </form>:owner?<form onSubmit={e=>question(e,q._id)}>
          <label>Private reply<textarea name="body" required maxLength={1200}/></label><button disabled={busy}>Reply privately</button>
        </form>:<p>Awaiting reply</p>}
      </article>)}
    </section>
  </div>;
}

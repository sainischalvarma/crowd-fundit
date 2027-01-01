import { useEffect, useState } from 'react';
import '../pages/creation.css';
import { Building2, IdCard, Check, BadgeCheck, Clock3, Download, FileText, LockKeyhole, RefreshCw, UploadCloud, X } from 'lucide-react';
import { useCampaigns } from '../contexts/CampaignContext';
import { documentUrl, mySubmission, review, reviewQueue, submitDocuments, type Kind, type Submission } from '../services/verificationService';

const formatDate=(value:string)=>new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
const size=(bytes:number)=>Math.max(1,Math.ceil(bytes/1024)).toLocaleString('en-IN')+' KB';
const issue=(err:unknown)=>err instanceof Error && !(err instanceof TypeError)?err.message:'Connection failed. Check your network and refresh.';
const labels={identity:'Identity document',organization:'Organization certificate'};
const practice=import.meta.env.MODE==='demo';

export default function VerificationPanel({admin=false}:{admin?:boolean}) {
  const [rows,setRows]=useState<Submission[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [revision,setRevision]=useState(0);
  const [notice,setNotice]=useState('');
  const {refreshCampaigns}=useCampaigns();
  useEffect(()=>{
    let active=true;
    setLoading(true);setError('');
    async function load(){
      const results=admin?await reviewQueue():[await mySubmission()];
      if(active)setRows(results.filter((row):row is Submission=>!!row));
    }
    void load().catch(e=>{if(active)setError(issue(e));}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[admin,revision]);
  const row=rows[0];
  return <section className="verification card-elegant">
    <div className="verify-heading">
      <h2>{admin?'Creator reviews':'Creator verification'}</h2>
      <button type="button" onClick={()=>{setNotice('');setRevision(r=>r+1);}} disabled={loading}><RefreshCw size={15}/> Refresh</button>
    </div>
    {!admin && !loading && !error && <ol className="verification-path" aria-label="Verification progress">
      {['Prepare files','Admin review','Approved'].map((label,i)=>{
        const stage=row?.status==='approved'?2:row?.status==='pending'?1:0;
        const complete=i<stage || stage===2;
        return <li key={label} aria-current={i===stage?'step':undefined} data-complete={complete}>
          <span>{complete?<Check size={15}/>:i+1}</span>{label}
        </li>;
      })}
    </ol>}
    {practice && <p className="practice-code">Practice only. Use fictional files. Never upload a real ID or private certificate.</p>}
    {notice && <p className="notice" role="status">{notice}</p>}
    {loading ? <p role="status">Checking submissions…</p>:error?<p role="alert" className="form-error">{error}</p>:
    admin ? <>
      {!rows.length && <p className="text-muted-foreground">No creator documents are waiting for review.</p>}
      {rows.map(item=><ReviewCard key={item.revision} row={item} done={decision=>{
        setNotice(decision==='approved'?'Review approved. Documents removed.':'Feedback sent. Documents removed.');
        setRevision(r=>r+1);
        void refreshCampaigns();
      }}/>)}
    </>:<>
      {row && <div className={'verify-status '+row.status}>
        {row.status==='approved'?<BadgeCheck/>:<Clock3/>}
        <div><h3>{{approved:'Documents approved',pending:'Awaiting review',rejected:'Changes requested'}[row.status]}</h3>
          <p>{labels[row.kind]} · {formatDate(row.reviewedAt || row.submittedAt)}</p>
          {row.status==='pending' && <p>{row.documents.length} file(s) submitted. {row.expiresAt && 'Review deadline '+formatDate(row.expiresAt)+'.'} Refresh to check for a decision.</p>}
          {row.feedback && <p className="mt-2">Reviewer feedback · {row.feedback}</p>}
          {row.status==='approved' && <p>Published campaigns matching your reviewed name, {row.name}, can show the creator badge.</p>}
        </div>
      </div>}
      {!!row?.history?.length&&<details className="studio"><summary>Verification history</summary>
        {row.history.map((item,i)=><p key={i}>{formatDate(item.at)} · {item.status}</p>)}</details>}
      {(!row || row.status==='rejected') && <UploadForm previous={row} done={saved=>setRows([saved])}/>}
    </>}
  </section>;
}

function UploadForm({previous,done}:{previous?:Submission;done:(row:Submission)=>void}) {
  const [kind,setKind]=useState<Kind>(previous?.kind || 'identity');
  const [files,setFiles]=useState<File[]>([]);
  const [consent,setConsent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  function add(next:FileList|null) {
    if(!next || busy)return;
    const all=[...files,...Array.from(next)];
    if(all.length>3)return setError('Choose up to three documents.');
    if(all.some(file=>!['application/pdf','image/jpeg','image/png'].includes(file.type) ||
      file.size>3*1024*1024 || !file.size))return setError('Select non-empty PDF, JPEG or PNG files up to 3 MB each.');
    if(import.meta.env.MODE==='hosted' && all.reduce((n,file)=>n+file.size,0)>4*1024*1024)return setError('Keep all documents under 4 MB combined.');
    setFiles(all);setError('');setConsent(false);
  }
  return <form onSubmit={async event=>{
    event.preventDefault();
    if(!files.length||!consent||busy)return;
    setBusy(true);setError('');
    try{done(await submitDocuments(kind,files));}
    catch(err){setError(issue(err));}
    finally{setBusy(false);}
  }}>
    <fieldset disabled={busy}>
      <legend>What are you submitting?</legend>
      <div className="verify-choices">
        {(['identity','organization'] as const).map(key=><button key={key} type="button"
          aria-pressed={kind===key} onClick={()=>{setKind(key);setConsent(false);}}>
            {key==='identity'?<IdCard size={22}/>:<Building2 size={22}/>}
            {labels[key]}{kind===key && <Check size={16}/>}
          </button>)}
      </div>
      <div className="files-heading"><strong>Supporting documents</strong><span role="status">{files.length} of 3 files</span></div>
      <label className="file-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();add(e.dataTransfer.files);}}>
        <UploadCloud size={30}/>
        <strong>Choose files or drop them here</strong>
        <small>Up to 3 files · 3 MB each {import.meta.env.MODE==='hosted' && '· 4 MB combined'} · PNG, JPEG or PDF (up to 12 pages)</small>
        <input type="file" multiple aria-label="Choose verification documents" accept="application/pdf,image/png,image/jpeg"
          onChange={e=>{add(e.target.files);e.target.value='';}}/>
      </label>
      {files.map((file,i)=><div key={i} className="file-row"><FileText size={18}/>
        <span>{file.name} · {size(file.size)}</span>
        <button type="button" aria-label={'Remove '+file.name} onClick={()=>{
          setFiles(files.filter((_,n)=>n!==i));setError('');setConsent(false);
        }}><X size={18}/></button></div>)}
      <p className="privacy-note"><LockKeyhole size={17}/>Only administrators can download pending files. The app removes stored files when reviewed. Unreviewed submissions expire after seven days.</p>
      <label className="verify-consent"><input type="checkbox" checked={consent} required onChange={e=>setConsent(e.target.checked)}/>
        {practice?'I am using fictional documents only.':'I have permission to share these documents for review.'}</label>
      {error && <div className="form-error" role="alert">{error}</div>}
      <button className="btn-hero" disabled={!consent||!files.length||busy}>{busy?'Uploading…':previous?'Resubmit documents':'Submit for review'}</button>
    </fieldset>
  </form>;
}

function ReviewCard({row,done}:{row:Submission;done:(decision:string)=>void}) {
  const [note,setNote]=useState('');
  const [checked,setChecked]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function decide(decision:'approved'|'rejected'){
    if(busy || !checked)return;
    setBusy(true);setError('');
    try{await review(row.revision,decision,note);done(decision);}
    catch(err){setError(issue(err));}
    finally{setBusy(false);}
  }
  return <article className="review-files">
    <h3>{row.name}</h3>
    {row.creator && <a className="text-primary font-semibold" href={'/admin-dashboard?tab=accounts&id='+row.creator}>Inspect creator history →</a>}
    {row.duplicate && <p className="form-error">A file appears more than once in pending documents. Check the original before deciding.</p>}
    <p>{labels[row.kind]} · Submitted {formatDate(row.submittedAt)}</p>
    {row.documents.map((doc,i)=><a className="file-row" key={i} href={documentUrl(row.revision,i)} download>
      <Download size={17}/> Document {i+1} · {doc.type.toUpperCase()} · {size(doc.size)} {doc.warning&&<small>{doc.warning}</small>}
    </a>)}
    <label>Feedback for the creator (required for changes)
      <textarea value={note} maxLength={500} onChange={e=>setNote(e.target.value)}
        placeholder="Explain which details need correction. Do not include ID numbers."/>
    </label>
    <label className="verify-consent"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/>
      I reviewed the documents and understand that this decision removes the stored files.</label>
    {error && <div role="alert" className="form-error">{error}</div>}
    <div className="flex gap-3 flex-wrap">
      <button disabled={busy||!checked||!note.trim()} className="btn-outline-hero" onClick={()=>void decide('rejected')}>Request changes</button>
      <button disabled={busy||!checked} className="btn-hero" onClick={()=>void decide('approved')}>Approve documents</button>
    </div>
  </article>;
}

import { useState } from 'react';
import { LockKeyhole, MapPin } from 'lucide-react';
import { evidenceUrl, uploadEvidence, validateEvidence } from '../services/evidence';
import './evidence.css';

const fields=[
  ['city','City',80],['region','State or region',80],['country','Country',80],
  ['postal','Postal code',20],['address','Campaign address',300],
  ['beneficiary','Beneficiary or organization',120],['relationship','Your relationship to the beneficiary',100]
] as const;

type LocationCheck={place:string;postal:string};
export type ReviewConfirmation={revision:string;snapshot:string;acknowledged:boolean};
type Screening={location:LocationCheck;attention:boolean;snapshot:string;signals:{
  reason:string;reference?:string;title?:string;relation?:string
}[]};

export function EvidenceFields(){
  const [result,setResult]=useState('');
  const [busy,setBusy]=useState(false);
  async function check(form:HTMLFormElement|null){
    if(!form)return;
    const data=new FormData(form);
    const values=Object.fromEntries(['country','city','region','postal'].map(k=>[k,String(data.get(k)||'').trim()]));
    if(Object.values(values).some(v=>!v)){setResult('Complete city, region, country and postal code first.');return;}
    setBusy(true);
    try {
      const res=await fetch(evidenceUrl('check/location'),{method:'POST',credentials:'include',
        headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});
      if(!res.ok) throw new Error();
      const current=new FormData(form);
      if(Object.keys(values).some(k=>String(current.get(k)).trim()!==values[k]))return;
      const check:LocationCheck=await res.json();
      setResult(check.place+' · Postal code: '+check.postal.toLowerCase()+'.');
    } catch {setResult('Could not check the location now. The reviewer can still check your submission.');}
    finally {setBusy(false);}
  }
  const field=([name,label,max]:typeof fields[number])=><label key={name}>{label}
    <input onChange={()=>setResult('')} name={name} required maxLength={max} autoComplete="off"/>
  </label>;
  return <fieldset className="evidence-box">
    <h3><MapPin size={18}/>Campaign location</h3>
    <p>Only the city and region will appear publicly after approval.</p>
    <div className="evidence-grid">{fields.slice(0,2).map(field)}</div>
    <h3><LockKeyhole size={18}/>Private evidence for the reviewer</h3>
    <p>These details stay out of your public page and saved draft. They expire after seven days or are removed when the reviewer decides.</p>
    {import.meta.env.MODE==='demo' && <strong>Practice only. Use fictional names, addresses and files.</strong>}
    <div className="evidence-grid">{fields.slice(2).map(field)}</div>
    <button type="button" disabled={busy} onClick={e=>void check(e.currentTarget.form)}>{busy?'Checking…':'Check location'}</button>
    {result && <p role="status">{result} The directory checks place names and postal format only. Unlisted places can still be submitted for review.</p>}
    <label>Supporting photo<input name="photo" type="file" accept="image/jpeg,image/png" required/></label>
    <label>Supporting documents<input name="documents" type="file" accept="image/jpeg,image/png,application/pdf" multiple required/></label>
    <p>Include a photo of the project and one or two bills, estimates or letters. Use JPEG, PNG or PDF up to 12 pages, 3 MB per file. {import.meta.env.MODE==='hosted' && '4 MB combined.'} Omit IDs and bank details.</p>
    <label className="evidence-permission"><input name="consent" type="checkbox" value="yes" required/>
      I have permission to submit these details and files for review.</label>
  </fieldset>;
}

export function EvidenceRetry({id,done}:{id:string;done:()=>void}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  return <form onSubmit={async event=>{
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const problem=validateEvidence(data);
    if(problem){setError(problem);return;}
    setBusy(true);
    try { await uploadEvidence(id,data); done(); }
    catch(e){setError((e as Error).message);}
    finally {setBusy(false);}
  }}>
    <EvidenceFields/>
    {error && <p role="alert">{error}</p>}
    <button className="btn-hero mt-3" disabled={busy}>{busy?'Uploading…':'Submit evidence'}</button>
  </form>;
}

type Details={screening:Screening;location:string; country:string; postal:string; address:string; beneficiary:string; relationship:string; revision:string; files:string[]};

export function EvidenceReview({id,confirm}:{id:string;confirm:(review:ReviewConfirmation|undefined)=>void}){
  const [checked,setChecked]=useState(false);
  const [accepted,setAccepted]=useState(false);
  const [details,setDetails]=useState<Details>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  function update(reviewed:boolean,acknowledged:boolean){
    setChecked(reviewed);setAccepted(acknowledged);
    confirm(reviewed && details ? {revision:details.revision,snapshot:details.screening.snapshot,acknowledged:acknowledged || !details.screening.attention}:undefined);
  }
  async function open(){
    setBusy(true);setError('');
    try {
      const res=await fetch(evidenceUrl(id),{credentials:'include',cache:'no-store'});
      if(!res.ok) throw new Error();
      setDetails(await res.json());
    } catch {setError('Evidence unavailable or expired. Refresh the review queue.');}
    finally {setBusy(false);}
  }
  return <div className="evidence-box">
    <h3><LockKeyhole size={18}/>Private campaign evidence</h3>
    {error && <p role="alert">{error}</p>}
    {!details?<button type="button" disabled={busy} className="underline" onClick={open}>Review private evidence</button>:<>
      <p><strong>Public location</strong> · {details.location}</p>
      <p><strong>Address</strong> · {details.address}, {details.location}, {details.postal}, {details.country}</p>
      <p><strong>Beneficiary</strong> · {details.beneficiary} · {details.relationship}</p>
      <div className="screening" data-attention={details.screening.attention}>
        <strong>{details.screening.attention?'Manual checks needed':'No automated flags'}</strong>
        <p>{details.screening.location.place} · Postal code: {details.screening.location.postal.toLowerCase()}</p>
        <p>Directory checks do not verify the street address or postal delivery area.</p>
        {details.screening.signals.map((signal,index)=><div className="mt-3" key={index}>
          <strong>{signal.reason}</strong>
          {signal.reference && <p>{signal.title} · {signal.relation} · Campaign {signal.reference}</p>}
        </div>)}
        {details.screening.attention && <>
          <p>These are review prompts. A match may be legitimate. Request changes if you need clarification.</p>
          <label className="evidence-permission"><input type="checkbox" checked={accepted} onChange={e=>update(checked,e.target.checked)}/>
            I checked the flagged details and can explain why approval is appropriate.</label>
        </>}
      </div>
      {details.files.map((type,i)=><a key={i} className="underline" download href={evidenceUrl(id)+'/'+details.revision+'/'+i}>
        Download {i?'document '+i:'supporting photo'} · {type.toUpperCase()}
      </a>)}
      <p>Check the location, beneficiary and supporting files against the campaign. This decision removes the server copies. Remove local downloads after review.</p>
      <label className="evidence-permission"><input type="checkbox" checked={checked} onChange={e=>update(e.target.checked,accepted)}/>
        I reviewed this evidence and the public location.</label>
    </>}
  </div>;
}

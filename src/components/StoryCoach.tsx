import {call,useRecords} from '../services/operations';
import {Studio} from './Studio';
import {useMemo,useState} from 'react';
import {Sparkles} from 'lucide-react';
import {coach} from '../services/storyCoach';
import './journey.css';

type Draft={title:string;fullDescription:string;shortDescription:string;tags:string[]};
export default function StoryCoach({data,apply}:{data:Draft;apply:(patch:Partial<Draft>)=>void}){
  const advice=useMemo(()=>coach(data.title,data.fullDescription),[data.title,data.fullDescription]);
  const [undo,setUndo]=useState<string>();
  const service=useRecords<{enabled:boolean}>('/assistant',true,false);
  const [task,choose]=useState('title');
  const [consent,allow]=useState(false);
  const [message,tell]=useState('');
  const [busy,lock]=useState(false);
  const [preview,show]=useState<{value:string;source:string;task:string}>();
  const [restore,keep]=useState<Partial<Draft>>();
  const text=data.fullDescription;
  async function request(){
    lock(true);show(undefined);tell('Preparing a preview…');
    try{
      const {value}=await call<{value:string}>('/assistant',{task,text,consent});
      show({value,source:text,task});tell('Check every amount and claim before applying.');
    }catch{tell('No suggestion available. Check your text or use the on-device tools.');}
    finally{lock(false);allow(false);}
  }
  return <section className="journey coach">
    <h3><Sparkles size={18}/>Campaign assistant</h3>
    <p>On-device AI · English story suggestions. Review the facts before publishing.</p>
    <details className="studio"><summary>Writing studio</summary>
      <p>{service.data?.enabled?'Only the story text is sent to OpenAI when you request a suggestion. Remove private information first.':'Cloud suggestions are off. Use the on-device tools or the draft suggestions below.'}</p>
      {service.data?.enabled&&<>
        <select value={task} aria-label="Writing task" disabled={busy} onChange={e=>{choose(e.target.value);allow(false);show(undefined);}}>
          <option value="title">Suggest title</option><option value="summary">Write summary</option>
          <option value="draft">Rewrite in English</option><option value="hi">Hindi translation</option><option value="te">Telugu translation</option>
        </select>
        <label><input type="checkbox" checked={consent} onChange={e=>allow(e.target.checked)}/> I agree to send this story to OpenAI for this request.</label>
        <p>Use 20 to 6,000 characters without personal details.</p>
        <button type="button" disabled={!consent||busy||advice.privateInfo||text.trim().length<20||text.length>6000} onClick={request}>Generate preview</button>
        <p role="status">{message}</p>
        {preview?.source===text&&preview.task===task&&<><blockquote>{preview.value}</blockquote>
          <button type="button" onClick={()=>{
            const key=task==='title'?'title':task==='summary'?'shortDescription':'fullDescription';
            keep({[key]:data[key]});apply({[key]:preview.value});show(undefined);
          }}>Apply suggestion</button></>}
        {restore&&<button type="button" onClick={()=>{apply(restore);keep(undefined);}}>Undo suggestion</button>}
      </>}
    </details>
    {advice.privateInfo&&<strong role="alert">Check for personal numbers, links or contact details before sharing this story.</strong>}
    {advice.long&&<p>Try splitting sentences over 32 words for mobile readers.</p>}
    <label>Story coverage · {(4-advice.missing.length)*25}%<progress className="w-full accent-primary" max="4" value={4-advice.missing.length}/></label>
    {advice.warning&&<strong role="alert">Review promises of guaranteed returns or requests for payment outside the platform.</strong>}
    {!advice.privateInfo&&<Studio text={data.fullDescription} apply={fullDescription=>apply({fullDescription})}/>}
    <ul>{advice.missing.map(q=><li key={q}>{q}</li>)}</ul>
    {!advice.missing.length&&<p>Your story mentions all four topics. Check the costs, dates and permissions yourself.</p>}
    {advice.summary&&<><small>Suggested summary from your story</small><blockquote>{advice.summary}</blockquote>
      {data.shortDescription!==advice.summary&&<button type="button" onClick={()=>{setUndo(data.shortDescription);apply({shortDescription:advice.summary});}}>Use as summary</button>}</>}
    {undo!==undefined&&<button type="button" onClick={()=>{apply({shortDescription:undo});setUndo(undefined);}}>Undo summary</button>}
    <div>{advice.tags.filter(t=>!data.tags.includes(t)).map(t=><button type="button" key={t} onClick={()=>apply({tags:[...data.tags,t]})}>+ {t}</button>)}</div>
  </section>;
}

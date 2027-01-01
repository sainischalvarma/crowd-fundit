import {Studio} from './Studio';
import {useMemo,useState} from 'react';
import {Sparkles} from 'lucide-react';
import {coach} from '../services/storyCoach';
import './journey.css';

type Draft={title:string;fullDescription:string;shortDescription:string;tags:string[]};
export default function StoryCoach({data,apply}:{data:Draft;apply:(patch:Partial<Draft>)=>void}){
  const advice=useMemo(()=>coach(data.title,data.fullDescription),[data.title,data.fullDescription]);
  const [undo,setUndo]=useState<string>();
  return <section className="journey coach">
    <h3><Sparkles size={18}/>Campaign assistant</h3>
    <p>On-device AI · English story suggestions. Review the facts before publishing.</p>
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

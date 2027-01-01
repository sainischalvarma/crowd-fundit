import type {Campaign} from '../contexts/CampaignContext';

function near(a:string,b:string){
  if(a.length<4||Math.abs(a.length-b.length)>1)return false;
  let i=0;
  while(i<a.length&&a[i]===b[i])i++;
  if(a.length===b.length)return a.slice(i+1)===b.slice(i+1)||
    (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
  return a.length>b.length?a.slice(i+1)===b.slice(i):a.slice(i)===b.slice(i+1);
}
const norm=(s:string)=>s.normalize('NFKC').toLowerCase().trim();
export function relevance(c:Campaign,q:string){
  if(!q.trim())return 1;
  const title=norm(c.title);
  const text=norm([title,c.shortDescription,c.creatorName,c.location,c.category,...(c.tags||[])].join(' '));
  const words=text.split(/[^\p{L}\p{N}\p{M}]+/u);
  return Math.min(...norm(q).split(/\s+/).map(t=>title.includes(t)?4:text.includes(t)?2:words.some(w=>near(t,w))?1:0));
}
export function affinity(a:Campaign,b:Campaign){
  return Number(a.category===b.category)*3+Number(!!a.location&&a.location===b.location)+
    (a.tags||[]).filter(t=>b.tags?.includes(t)).length;
}
export function historyList(key:string,item?:string){
  try{
    const values:unknown=JSON.parse(localStorage.getItem(key)||'[]');
    const list:string[]=Array.isArray(values)?values.filter(v=>typeof v==='string').slice(0,6):[];
    if(!item)return list;
    const next=[item,...list.filter(x=>x!==item)].slice(0,6);
    localStorage.setItem(key,JSON.stringify(next));
    return next;
  }catch{return [];}
}

// TF-IDF cosine similarity against a local interest profile. Exclude self-matches.
export function recommendationScores(list:Campaign[],interests:Campaign[]){
  const scores=new Map<string,number>();
  if(!interests.length)return scores;
  const frequency=new Map<string,number>();
  const vectors=list.map(c=>{
    const text=norm([c.title,c.shortDescription,c.category,c.location,...(c.tags||[])].join(' '));
    const v=new Map<string,number>();
    for(const word of text.match(/[\p{L}\p{M}]{3,}/gu)||[])v.set(word,(v.get(word)||0)+1);
    for(const w of v.keys())frequency.set(w,(frequency.get(w)||0)+1);
    return v;
  });
  const profile=new Map<string,number>();
  const seen=new Set(interests.map(c=>c.id));
  vectors.forEach((v,i)=>{
    let length=0;
    for(const [word,n] of v){
      const value=(1+Math.log(n))*Math.log((1+list.length)/(frequency.get(word)!));
      length+=value*value;
      v.set(word,value);
    }
    for(const [word,n] of v){
      const weight=n/Math.sqrt(length);
      v.set(word,weight);
      if(seen.has(list[i].id))profile.set(word,(profile.get(word)||0)+weight);
    }
  });
  vectors.forEach((v,i)=>{
    let score=0;
    if(!seen.has(list[i].id))for(const [w,n] of v)score+=n*(profile.get(w)||0);
    scores.set(list[i].id,score);
  });
  return scores;
}

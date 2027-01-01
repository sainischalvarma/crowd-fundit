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

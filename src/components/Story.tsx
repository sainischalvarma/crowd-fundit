export function Story({text}:{text:string}){
  return <div className="whitespace-pre-wrap break-words">{text.split(/\n(?=## )/).map((part,i)=>{
    const [title,...lines]=part.split('\n');
    return title.startsWith('## ')?<div key={i}><h3 className="text-lg font-bold mt-5">{title.slice(3)}</h3><p>{lines.join('\n')}</p></div>:<p key={i}>{part}</p>;
  })}</div>;
}

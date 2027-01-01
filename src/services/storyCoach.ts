// A small multinomial Naive Bayes model for English fundraising copy.
// Original examples are bundled so creators' drafts never leave the browser.
const examples={
  need:'students lack school books classroom children need clean water families cannot afford medical treatment community patients shelter village missing access urgent problem help supplies',
  costs:'budget spend costs funds purchase buy equipment expenses rent transport materials supplies pay rupees fees item breakdown allocate money price',
  plan:'plan timeline deliver delivery week month days deadline schedule launch start finish distribute complete phase milestone next before after by',
  impact:'impact outcome results report progress receipts transparent updates proof publish share photos measure success track benefit reached'
};
const prompts={
  need:'Who will benefit, and what do they need today?',
  costs:'How much will each item cost? Explain how the amounts add up to your goal.',
  plan:'When will the first milestone happen? Include a date or a timeframe.',
  impact:'How will you show supporters the results? Describe the updates or receipts you will share.'
};
type Topic=keyof typeof examples;
const topics=Object.keys(examples) as Topic[];
const corpus=topics.map(k=>examples[k].split(' '));
const vocabulary=new Set(corpus.flat());
const words=(s:string)=>s.toLowerCase().match(/[\p{L}\p{M}]+/gu)||[];
function classify(s:string){
  const tokens=words(s).filter(t=>vocabulary.has(t));
  if(!tokens.length)return;
  const scores=corpus.map(doc=>tokens.reduce((n,w)=>n+Math.log((1+Number(doc.includes(w)))/(doc.length+vocabulary.size)),0));
  return topics[scores.indexOf(Math.max(...scores))];
}
const sensitive=/\S+@\S+|\d(?:[ -]?\d){9,}|https?:\/\/|(?:aadhaar|aadhar|account number|upi id)/i;
const stop=new Set('the and for our will this that with from your help are have they their into need can about you'.split(' '));
export function coach(title:string,story:string){
  const lines=(story.slice(0,20000).match(/[^.!?\n]+[.!?]*/gu)||[]).map(s=>s.trim()).filter(Boolean);
  const found=new Set(lines.map(classify));
  if(/₹|\b(?:INR|Rs\.)/i.test(story))found.add('costs');
  if(/\b\d{4}-\d\d-\d\d\b/.test(story))found.add('plan');
  const missing=topics.filter(k=>!found.has(k)).map(k=>prompts[k]);
  // Extract a representative sentence using its similarity to the draft's term-frequency centroid.
  const freq=new Map<string,number>();
  for(const word of words(title+' '+title+' '+story))if(word.length>2&&!stop.has(word))freq.set(word,1+(freq.get(word)||0));
  const rank=(s:string)=>[...new Set(words(s))].reduce((n,w)=>n+(freq.get(w)||0),0)/Math.sqrt(s.length);
  const privateInfo=sensitive.test(story+' '+title);
  const eligible=lines.filter(s=>s.length>=20&&s.length<=200&&!s.startsWith('#')&&!s.endsWith('?')&&!sensitive.test(s));
  const summary=privateInfo?'':eligible.map(s=>({s,score:rank(s)})).sort((a,b)=>b.score-a.score)[0]?.s||'';
  const tags=privateInfo?[]:[...freq].sort((a,b)=>b[1]-a[1]).filter(([w,n])=>n>1&&w.length<25).slice(0,4).map(([w])=>w);
  const warning=/guaranteed (?:return|profit)|double your money|wire (?:me|funds)|send (?:crypto|bitcoin)|pay (?:me )?directly/i.test(title+' '+story);
  return {warning,summary,missing,privateInfo,tags,long:lines.some(s=>words(s).length>32)};
}

export function outline(story:string){
  const parts=new Map<Topic|'other',string[]>();
  for(const sentence of (story.match(/[^.!?\n]+[.!?]*/gu)||[])){
    const topic=classify(sentence)||'other';
    const rows=parts.get(topic)||[];
    if(sentence.trim())rows.push(sentence.trim());
    parts.set(topic,rows);
  }
  const titles={need:'The need',costs:'Budget',plan:'Plan',impact:'Impact',other:'Background'};
  return ([...topics,'other'] as const).filter(k=>parts.get(k)?.length)
    .map(k=>titles[k]+'\n'+parts.get(k)!.join(' ')).join('\n\n');
}

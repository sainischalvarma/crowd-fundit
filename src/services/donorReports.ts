import type { Contribution } from './api';
export const money = (n:number)=>'₹'+n.toLocaleString('en-IN');
export const sum = (rows:Contribution[])=>rows.reduce((acc,row)=>acc+row.amount,0);
const demo = import.meta.env.MODE==='demo';
export const mode = demo?'Practice contribution':'Contribution';
export function save(filename:string,content:string,type='text/plain') {
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}));
  a.download=filename;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

export function report(rows:Contribution[]) {
  function cell(value:string) {
    const safe = /^[=+@-]/.test(value.trimStart()) || value.charCodeAt(0)<32 ? "'"+value : value;
    return '"'+safe.replace(/"/g,'""')+'"';
  }
  const lines = [['Type','Date UTC','Campaign','Category','Amount INR','Reference'],...rows.map(r=>[
    mode,r.createdAt,r.campaign?.title || 'Unavailable',r.campaign?.category || '',String(r.amount),r.transactionId
  ])];
  save('giving-report.csv','\ufeff'+lines.map(line=>line.map(cell).join(',')).join('\r\n'),'text/csv');
}

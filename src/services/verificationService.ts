import { API_BASE_URL } from './api';

export type Kind = 'identity' | 'organization';
export type Decision = 'approved' | 'rejected';
export interface Submission {
  creator?:string;
  duplicate?:boolean;
  revision: string;
  name: string;
  kind: Kind;
  status: 'pending' | Decision;
  history?:{at:string;status:string}[];
  submittedAt: string;
  expiresAt?: string;
  reviewedAt?: string;
  feedback?: string;
  documents: {type: 'pdf' | 'jpg'; size: number;warning?:string}[];
}

const base = API_BASE_URL + '/verification';
async function call<T>(path:string, options?:RequestInit):Promise<T> {
  const response=await fetch(base+path, {credentials:'include',cache:'no-store',...options});
  if(!response.ok) {
    const messages:Record<number,string>={
      400:'Check the document selection and review details.',
      401:'Your session expired. Please sign in again.',
      403:'This action is unavailable for your account.',
      409:'This submission has already changed. Refresh to check its status.',
      413:'Each document must be 3 MB or smaller.',
      422:'Use readable JPEG or PNG images, or non-interactive PDFs of up to 12 pages.',
      429:'Too many requests. Please wait before trying again.',
      503:'Private storage is unavailable. Please try again later.'
    };
    throw new Error(messages[response.status] || 'The server could not confirm your request. Refresh to check the current status.');
  }
  return response.json();
}
export const mySubmission=()=>call<Submission|null>('/mine');
export const reviewQueue=()=>call<Submission[]>('/queue');
export const documentUrl=(revision:string,index:number)=>base+'/'+encodeURIComponent(revision)+'/files/'+index;
export function submitDocuments(kind:Kind,files:File[]) {
  const data=new FormData();
  data.append('kind',kind);
  files.forEach(file=>data.append('documents',file));
  return call<Submission>('/mine',{method:'POST',body:data});
}
export function review(revision:string,decision:Decision,note:string) {
  return call<Submission>('/'+encodeURIComponent(revision)+'/review',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({decision,note})
  });
}

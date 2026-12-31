import { API_BASE_URL } from './api';

export const evidenceUrl = (id:string)=>API_BASE_URL+'/evidence/'+id;

export function validateEvidence(data:FormData) {
  const docs=data.getAll('documents');
  if(docs.length>2) return 'Choose up to two documents.';
  let bytes=0;
  for(const file of [data.get('photo'),...docs]){
    if(!(file instanceof File)|| !file.size || file.size>3*1024*1024) return 'Each file must be nonempty and at most 3 MB.';
    bytes+=file.size;
    if(import.meta.env.MODE==='hosted' && bytes>4*1024*1024) return 'Keep all evidence files under 4 MB combined.';
    const allowed=file===data.get('photo')?['image/png','image/jpeg']:['image/png','image/jpeg','application/pdf'];
    if(!allowed.includes(file.type)) return 'Use JPEG or PNG photos and PDF, JPEG or PNG documents.';
  }
  for(const field of ['city','region','country','address','postal','beneficiary','relationship']){
    if(!String(data.get(field)||'').trim()) return 'Complete all location and beneficiary details.';
  }
  for(const field of ['city','region']){
    const value=String(data.get(field)).trim();
    if(!/^[\p{L}\p{M} .’'-]+$/u.test(value)||!/\p{L}/u.test(value)) return 'Enter only the city and region names, without numbers or address details.';
  }
  if(data.get('consent')!=='yes') return 'Confirm permission to share this evidence.';
  return '';
}

export async function uploadEvidence(id:string,data:FormData) {
  const res=await fetch(evidenceUrl(id),{method:'POST',credentials:'include',body:data});
  if(!res.ok) throw new Error(res.status===422?'Choose readable images or a non-interactive PDF of up to 12 pages.':
    res.status===409?'Evidence already exists. Refresh to see its status.':
    res.status===429?'Upload limit reached. Try again in 15 minutes.':'Upload could not be confirmed. Check My campaigns before retrying.');
}

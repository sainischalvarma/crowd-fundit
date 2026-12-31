import { API_BASE_URL } from './api';

export async function security<T=void>(path:string, body?:object):Promise<T> {
  const response=await fetch(API_BASE_URL+path,{
    credentials:'include',cache:'no-store',
    ...(body && {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  });
  if(!response.ok) {
    const messages:Record<number,string>={
      400:'Check your details. If setup expired, start again.',
      401:'Check your password or code. Use a fresh code and try again.',
      403:'This method is unavailable for this account. Use your original sign-in method.',
      409:'Your settings have changed. Refresh the page.',
      429:'Too many attempts. Wait '+(response.headers.get('Retry-After') || '900')+' seconds before trying again.'
    };
    throw new Error(messages[response.status] || 'Security service unavailable. Please try again later.');
  }
  return response.status===204?undefined as T:response.json();
}

export function passwordError(data:FormData) {
  const password=String(data.get('password'));
  if([...password.trim()].length<15 || new TextEncoder().encode(password).length>72)
    return 'Use at least 15 characters and at most 72 UTF-8 bytes.';
  if(password!==data.get('confirm')) return 'The new passwords do not match.';
  if(password===data.get('previous')) return 'Choose a different password.';
}

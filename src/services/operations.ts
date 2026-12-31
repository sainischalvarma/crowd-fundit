import { useQuery } from '@tanstack/react-query';
import { API_BASE_URL } from './api';
import { useAuth } from '../contexts/AuthContext';

export type Settings={
  version:number; registration:boolean; maintenance:boolean; donationsPaused:boolean;
  minimum:number; maxDays:number; announcement:string; categories:string[]; emailFooter:string;
};
export async function call<T=void>(path:string,body?:object,signal?:AbortSignal):Promise<T>{
  const result=await fetch(API_BASE_URL+path,{credentials:'include',cache:'no-store',signal,
    ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  if(!result.ok) throw new Error(({
    400:'Check the fields and try again.',401:'Sign in again to continue.',403:'Access denied.',
    404:'This record is unavailable.',409:'This record changed or a report is already open. Refresh and try again.',
    429:'Too many attempts. Try again later.'
  } as Record<number,string>)[result.status] || 'Service unavailable. Please retry.');
  return result.status===204?undefined as T:result.json();
}
export function useRecords<T>(path:string,enabled=true,refresh:number|false=30000){
  const {user}=useAuth();
  return useQuery({queryKey:['operations',user?.id,path],gcTime:0,retry:false,
    enabled:enabled && import.meta.env.MODE!=='showcase',refetchInterval:refresh,staleTime:10000,
    queryFn:({signal})=>call<T>(path,undefined,signal)});
}
export function usePlatform(){
  return useRecords<Omit<Settings,'version'|'emailFooter'|'donationsPaused'> & {contributions:string}>('/config').data;
}

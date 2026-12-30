import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
export function useSaved() {
  const { user } = useAuth();
  const key='saved-campaigns-'+(user?.id || 'guest');
  const [snapshot,setSnapshot]=useState({key:'',items:[] as string[]});
  let items=snapshot.items;
  if(snapshot.key!==key) {
    try { const data=JSON.parse(localStorage.getItem(key)||'[]');items=Array.isArray(data)?data:[]; }
    catch { items=[]; }
  }
  return { items, toggle(id:string) {
    const next=items.includes(id)?items.filter(i=>i!==id):[...items,id];
    setSnapshot({key,items:next});
    try {localStorage.setItem(key,JSON.stringify(next));} catch { /* Current view stays usable without storage. */ }
  }};
}

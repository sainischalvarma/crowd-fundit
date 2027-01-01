import {useEffect,useState} from 'react';
import {KeyRound} from 'lucide-react';
import {call} from '../services/operations';
import type {RegistrationResponseJSON,AuthenticationResponseJSON} from '@simplewebauthn/browser';

type Stored={_id:string;created:string};
const list=()=>call<Stored[]>('/passkeys/list',{});
export default function Passkeys({manage=false}:{manage?:boolean}){
  const [rows,set]=useState<Stored[]>([]);
  const [status,tell]=useState('');
  const [busy,lock]=useState(false);
  const supported=!!window.PublicKeyCredential&&location.hostname!=='127.0.0.1';
  useEffect(()=>{if(manage&&supported)list().then(set).catch(()=>tell('Passkeys unavailable.'));},[manage,supported]);
  if(!supported)return manage?<p>Use a supported browser on HTTPS or localhost for passkeys.</p>:null;
  async function act(remove?:string){
    lock(true);tell('');
    try{
      if(remove)await call('/passkeys/remove',{id:remove});
      else{
        const {startRegistration,startAuthentication}=await import('@simplewebauthn/browser');
        const {id,options}=await call<{id:string;options:Parameters<typeof startRegistration>[0]['optionsJSON']}>('/passkeys/'+(manage?'enroll':'begin'),{});
        const response:RegistrationResponseJSON|AuthenticationResponseJSON=manage?
          await startRegistration({optionsJSON:options}):await startAuthentication({optionsJSON:options});
        await call('/passkeys/'+(manage?'save':'login'),{id,response});
        if(!manage){location.replace('/');return;}
      }
      set(await list());tell(remove?'Passkey removed':'Passkey added');
    }catch{tell(manage?'Could not update passkeys. Sign in again and try within five minutes.':'Passkey sign-in did not finish. Retry or choose another method.');}
    finally{lock(false);}
  }
  return <div className={manage?'pulse-panel':'my-3'}>
    {manage&&<><h2>Passkeys</h2><p>Use your device lock to sign in. Manage keys within five minutes of signing in. Password resets invalidate existing keys.</p>
      {rows.map((row,i)=><div className="action-line" key={row._id}>Key {i+1} · {new Date(row.created).toLocaleString()}
        <button disabled={busy} onClick={()=>{if(confirm('Remove this passkey?'))void act(row._id);}}>Remove key</button></div>)}</>}
    <button type="button" className="btn-outline-hero w-full" disabled={busy} onClick={()=>void act()}>
      <KeyRound size={17}/>{manage?'Add passkey':'Sign in with a passkey'}</button>
    {status&&<p role="status">{status}</p>}
  </div>;
}

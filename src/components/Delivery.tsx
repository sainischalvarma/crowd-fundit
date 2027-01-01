import {useState} from 'react';
import {call,useRecords} from '../services/operations';
export default function Delivery(){
  const {data,refetch}=useRecords<{publicKey?:string;active:boolean}>('/delivery');
  const [status,tell]=useState('');
  const [busy,lock]=useState(false);
  if(!data?.publicKey||!('PushManager' in window)||!('serviceWorker' in navigator))return null;
  async function change(){
    lock(true);
    try{
      if(data?.active)await call('/delivery',{disable:true});
      else{
        const permission=await Notification.requestPermission();
        if(permission!=='granted')throw Error();
        const worker=await navigator.serviceWorker.getRegistration();
        if(!worker)throw Error();
        const subscription=await worker.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:data?.publicKey});
        await call('/delivery',subscription.toJSON());
      }
      await refetch();tell('Notification preferences updated.');
    }catch{tell('Could not change notifications. Check browser permissions.');}
    finally{lock(false);}
  }
  return <div><button type="button" disabled={busy} onClick={change}>{data.active?'Disable':'Enable'} device alerts for this session</button><small role="status">{status}</small></div>;
}
export function Week(){
  const {data}=useRecords<{ending:number;updates:number;quiet:number}>('/delivery/week',true,120000);
  if(!data)return null;
  return <div className="pulse-panel"><h3>This week</h3>
    <p>{data.updates} new updates on followed campaigns · {data.ending} ending in the next seven days</p>
    {data.quiet>0&&<p>Share progress on {data.quiet} of your campaigns without an update in seven days.</p>}</div>;
}

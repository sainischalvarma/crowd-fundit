import {useState,useEffect} from 'react';

interface Prompt extends Event {prompt:()=>Promise<{outcome:string}>}
export default function Install(){
  const [prompt,set]=useState<Prompt>();
  const [installed,done]=useState(()=>window.matchMedia('(display-mode: standalone)').matches);
  useEffect(()=>{
    function offer(event:Event){event.preventDefault();set(event as Prompt);}
    function finish(){done(true);}
    window.addEventListener('beforeinstallprompt',offer);
    window.addEventListener('appinstalled',finish);
    return ()=>{
      window.removeEventListener('beforeinstallprompt',offer);
      window.removeEventListener('appinstalled',finish);
    };
  },[]);
  if(installed||!('serviceWorker' in navigator))return null;
  return <div className="wrap action-line py-5">
    {prompt?<button onClick={async()=>{try{await prompt.prompt();}finally{set(undefined);}}}>Install CrowdFundIt</button>:
      <details><summary>Add CrowdFundIt to your home screen</summary>
        <p>Open the share or browser menu and choose Add to Home Screen or Install app if available.</p>
      </details>}
  </div>;
}

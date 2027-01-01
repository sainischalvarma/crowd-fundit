import {useLanguage} from '../hooks/useLanguage';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, KeyRound, Mail, Smartphone, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/min';
import { useAuth } from '../contexts/AuthContext';
import { identity, type IdentityResult, type SignInOptions, type CodeRequest } from '../services/api';

type Method = 'email'|'sms'|'password';
type GoogleApi = {
  initialize(config:{client_id:string;nonce:string;callback:(response:{credential:string})=>void}):void;
  renderButton(node:HTMLElement,config:object):void;
};
const regionNames=new Intl.DisplayNames(['en'],{type:'region'});
const countries=getCountries().map(code=>({code,label:regionNames.of(code)||code,prefix:'+'+getCountryCallingCode(code)}))
  .sort((a,b)=>a.label.localeCompare(b.label));
const methods = [
  {key:'email',label:'Email OTP',Icon:Mail},
  {key:'sms',label:'Phone OTP',Icon:Smartphone},
  {key:'password',label:'Password',Icon:KeyRound}
] as const;

let script:Promise<GoogleApi>|undefined;
function loadGoogle() {
  if(!script) script=new Promise((resolve,reject)=>{
    const node=document.createElement('script');
    node.src='https://accounts.google.com/gsi/client';
    node.async=true;
    node.onload=()=>{
      const api=(window as Window & {google?:{accounts:{id:GoogleApi}}}).google?.accounts?.id;
      if(api)resolve(api);
      else reject(new Error('Google sign-in unavailable.'));
    };
    node.onerror=()=>{script=undefined;reject(new Error('Google sign-in could not load.'));};
    document.head.append(node);
  });
  return script;
}

export function GoogleButton({clientId,onCredential}:{clientId:string;onCredential:(credential:string)=>void}) {
  const target=useRef<HTMLDivElement>(null);
  const callback=useRef(onCredential);
  callback.current=onCredential;
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let active=true;
    async function render() {
      const api=await loadGoogle();
      if(!active) return;
      const {nonce}=await identity<{nonce:string}>('nonce',{});
      if(!active || !target.current) return;
      api.initialize({client_id:clientId,nonce,callback:result=>{if(active) callback.current(result.credential);}});
      api.renderButton(target.current,{theme:'outline',type:'standard',text:'continue_with',shape:'rectangular',
        size:'large',width:Math.min(400,target.current.clientWidth)});
    }
    void render().catch(()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[clientId]);
  return <div ref={target}>{failed && <p role="alert">Google sign-in unavailable. Choose another method.</p>}</div>;
}

interface Props { children?: ReactNode; signup?: boolean; linking?: boolean; channel?:'sms'|'email'; contact?:string; onLinked?:()=>void }
export default function IdentityPanel({children,signup=false,linking=false,channel='sms',contact='',onLinked}:Props) {
  const {t}=useLanguage();
  const {startVerifiedSession}=useAuth();
  const [options,setOptions]=useState<SignInOptions>();
  const [method,setMethod]=useState<Method>(linking?channel:'email');
  const [country,setCountry]=useState<CountryCode>('IN');
  const [value,setValue]=useState(contact);
  const [destination,setDestination]=useState('');
  const [pending,setPending]=useState<CodeRequest>();
  const [ticket,setTicket]=useState('');
  const [name,setName]=useState('');
  const [role,setRole]=useState<'creator'|'donor'>(()=>new URLSearchParams(window.location.search).get('role')==='creator'?'creator':'donor');
  const [accepted,setAccepted]=useState(false);
  const [code,setCode]=useState('');
  const [sentAt,setSentAt]=useState(0);
  const [now,setNow]=useState(Date.now);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [retry,setRetry]=useState(0);
  const path=linking?'link/':'';
  useEffect(()=>{
    let active=true;
    identity<SignInOptions>('options').then(data=>{
      if(!active)return;
      setOptions(data);
      if(!linking && !data.channels.includes('email'))setMethod(data.channels.includes('sms')?'sms':'password');
    }).catch(()=>{if(active){setError('Could not reach the sign-in service.');if(!linking)setMethod('password');}});
    return ()=>{active=false;};
  },[linking]);
  useEffect(()=>{
    if(!pending)return;
    const timer=window.setInterval(()=>setNow(Date.now()),1000);
    return ()=>clearInterval(timer);
  },[pending]);
  const elapsed=Math.floor((now-sentAt)/1000);
  const wait=Math.max(0,(pending?.retryAfter||0)-elapsed);
  const left=Math.max(0,(pending?.expiresIn||0)-elapsed);
  const reset=()=>{setError('');setTicket('');setPending(undefined);setCode('');setRetry(n=>n+1);};
  async function run(action:()=>Promise<void>) {
    if(busy)return;
    setBusy(true);setError('');
    try {await action();}
    catch(err){setError(err instanceof Error && !(err instanceof TypeError)?err.message:'Connection failed. Please try again.');}
    finally {setBusy(false);}
  }
  function finish(result:IdentityResult) {
    if('ticket' in result){setTicket(result.ticket);setPending(undefined);setCode('');return;}
    if(!result._id)throw new Error('Missing account details.');
    startVerifiedSession({id:result._id,name:result.name,email:result.email,phone:result.phone,role:result.role});
    onLinked?.();
  }
  const liveSms=method==='sms' && options?.liveSms===true;
  const liveEmail=method==='email' && options?.liveEmail===true;
  const preview=options?.demo && !liveSms && !liveEmail;
  async function send() {
    let target=value.trim();
    if(method==='sms'){
      const phone=parsePhoneNumberFromString(target,{defaultCountry:country,extract:false});
      if(!phone?.isValid() || phone.ext)throw new Error('Check the country code and phone number.');
      target=phone.number;
    }
    if(options?.demo){
      const current=await identity<SignInOptions>('options');
      setOptions(current);
      const live=method==='sms'?current.liveSms:current.liveEmail;
      if(current.demo!==options.demo || Boolean(live)!==(liveSms||liveEmail)){
        setPending(undefined);
        setCode('');
        throw new Error('Delivery settings changed. No code was sent. Review the updated option and try again.');
      }
    }
    const response=await identity<CodeRequest>(path+'send',{channel:method,destination:target,liveSms,liveEmail});
    const timestamp=Date.now();
    setDestination(target);setNow(timestamp);setSentAt(timestamp);setCode('');setPending(response);
  }
  const showMethods=!pending&&!ticket;
  const localGoogle=options?.demo && location.hostname==='127.0.0.1' && options.googleClientId;
  const available=method==='password'||options?.channels.includes(method);
  return <div className="identity">
    {showMethods && !linking && <>
      {localGoogle ? <a className="google-pending" href={'http://localhost:5175'+location.pathname+location.search}>
        Open Google sign-in on localhost ↗
      </a> : options?.googleClientId ? <GoogleButton key={retry} clientId={options.googleClientId} onCredential={credential=>{
        void run(async()=>{try{finish(await identity<IdentityResult>('google',{credential}));} finally {setRetry(n=>n+1);}});
      }}/> : options?.demo && <div className="google-pending" role="button" aria-disabled="true"><span>G</span>Continue with Google <small>Setup required</small></div>}
      {(options?.googleClientId || options?.demo) && <div className="or-line">or</div>}
      <div className="method-list" role="group" aria-label="Sign-in method">
        {methods.map(({key,label,Icon})=><button type="button" aria-pressed={method===key} key={key}
          disabled={busy || (key!=='password' && !options?.channels.includes(key))}
          onClick={()=>{if(method!==key){setError('');setValue('');setMethod(key);}}}><Icon size={17}/>{t(label)}</button>)}
      </div>
    </>}
    {error && <p role="alert" className="form-error">{error}</p>}
    {ticket ? <form onSubmit={e=>{e.preventDefault();void run(async()=>finish(await identity<IdentityResult>('complete',{ticket,name,role,accepted})));}}>
      <h3>Finish your profile</h3>
      <p>Your contact is verified. Choose how you’ll use CrowdFundIt.</p>
      <label>Display name<input autoComplete="name" required maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>
      <div className="roles">{(['donor','creator'] as const).map(r=><button key={r} type="button" aria-pressed={role===r} onClick={()=>setRole(r)}>{r==='donor'?'Donor':'Creator'}</button>)}</div>
      <label className="consent"><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)} required/>
        <span>I agree to the <Link to="/terms" target="_blank">terms</Link> and <Link to="/privacy" target="_blank">privacy overview</Link>.</span></label>
      <button className="btn-hero w-full" disabled={busy||!name.trim()||!accepted}>Create account</button>
      <button type="button" className="plain" onClick={reset} disabled={busy}>Start over</button>
    </form> : pending ? <form onSubmit={e=>{e.preventDefault();void run(async()=>finish(await identity<IdentityResult>(path+'verify',{challenge:pending.challenge,code})));}}>
      <h3>{preview?'Enter the practice code':method==='sms'?'Check your phone':'Check your inbox'}</h3>
      <p>{preview?'Practice verification for ':'Enter the six-digit code sent to '}<strong>{destination}</strong>.</p>
      {preview && pending.preview && left>0 && <div className="practice-code">No message sent · Test code <strong>{pending.preview}</strong></div>}
      <label>Verification code<input autoFocus autoComplete="one-time-code" className="otp-input" placeholder="000000" inputMode="numeric"
        value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))}/></label>
      <p>{left?'Expires in '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'Code expired. Request a new code.'}</p>
      <button className="btn-hero w-full" disabled={busy||code.length!==6||!left}>{busy?'Verifying…':linking?'Confirm contact':'Verify and continue'}</button>
      <div className="resend"><button type="button" disabled={busy} onClick={reset}>Change {method==='sms'?'phone':'email'}</button>
        <button type="button" disabled={busy||wait>0} onClick={()=>void run(send)}>Resend{wait?' in '+wait+'s':' code'}</button></div>
    </form> : method==='password'?children:!available ? <p>{options?'This verification method is currently unavailable.':'Checking availability…'}</p> :
    <form onSubmit={e=>{e.preventDefault();void run(send);}}>
      {method==='sms'?<>
        <label>Country or region<select value={country} onChange={e=>setCountry(e.target.value as CountryCode)}>
          {countries.map(c=><option key={c.code} value={c.code}>{c.label} ({c.prefix})</option>)}</select></label>
        <label>{t('Phone number')}<input type="tel" autoComplete="tel" placeholder="Mobile number or +country code" readOnly={!!contact} value={value} onChange={e=>{
          const input=e.target.value;
          setValue(input);
          if(input.trim().startsWith('+')){
            const parsed=parsePhoneNumberFromString(input);
            if(parsed?.country)setCountry(parsed.country);
          }
        }} required maxLength={35}/></label>
      </>:<label>{t('Email address')}<input type="email" autoComplete="email" placeholder="name@example.com" required readOnly={!!contact} value={value} maxLength={254} onChange={e=>setValue(e.target.value)}/></label>}
      <p className="code-help"><ShieldCheck size={16}/>{liveSms?'Real SMS via Twilio. Use your verified trial number. This uses your SMS allowance.':preview?'Practice only. Use fictional details. No message will be sent.':'One-time code · Valid for 5 minutes'}</p>
      <button disabled={busy} className="btn-hero w-full">{busy?'Requesting…':preview?'Get practice code':t(method==='sms'?'Send SMS code':'Send email code')} <ArrowRight size={17}/></button>
      {signup && <p>After verification, choose a donor or creator profile.</p>}
    </form>}
  </div>;
}

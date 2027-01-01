import Passkeys from '../components/Passkeys';
import {useEffect,useState,type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {QRCodeSVG} from 'qrcode.react';
import {ShieldCheck,Monitor,History,KeyRound} from 'lucide-react';
import {useAuth} from '../contexts/AuthContext';
import {security,passwordError} from '../services/security';
import PasswordFields,{field} from '../components/PasswordFields';

type Settings={
  password:boolean;factor:boolean;remaining?:number;
  sessions:{_id:string;device?:string;method?:string;lastSeen?:string;started?:string;expires:string;current:boolean}[];
  events:{_id:string;device:string;at:string;action:string;alert:boolean}[];
};
type Setup={ticket:string;secret:string;uri:string;codes:string[]};
const date=(value:string)=>new Date(value).toLocaleString();
const card='card-elegant p-5 sm:p-7 space-y-4';
const title='text-xl font-bold flex items-center gap-3';
const note='text-sm text-muted-foreground';

export default function Security(){
  const {user}=useAuth();
  const admin=user?.role==='admin';
  const [settings,setSettings]=useState<Settings>();
  const [setup,setSetup]=useState<Setup>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [confirm,setConfirm]=useState(false);
  const [edit,setEdit]=useState(false);
  useEffect(()=>{
    let active=true;
    security<Settings>('/security').then(data=>{if(active)setSettings(data);})
      .catch(()=>{if(active)setError('Could not load security settings. Refresh or sign in again.');});
    return ()=>{active=false;};
  },[]);
  async function run(path:string,body:object){
    setBusy(true);
    setError('');
    try {
      if(path==='factor/setup') setSetup(await security<Setup>('/security/'+path,body));
      else {
        await security('/security/'+path,body);
        if(path==='revoke') setSettings(await security<Settings>('/security'));
        else window.location.replace(admin?'/admin':'/login');
      }
    } catch(err){setError((err as Error).message);}
    finally{setBusy(false);}
  }
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const password=data.get('password');
    if(!admin){
      const problem=passwordError(data);
      if(problem) return setError(problem);
      return void run('password',{password,previous:data.get('previous')});
    }
    const action=settings?.factor?'disable':setup?'enable':'setup';
    void run('factor/'+action,{password,code:data.get('code'),ticket:setup?.ticket,saved:data.has('saved')});
  }
  const warning=error && <p role="alert" className="text-destructive">{error}</p>;
  return <section className="max-w-5xl mx-auto px-4 pt-12 pb-20 space-y-6">
    <Link className="font-semibold text-primary" to="/profile">← Profile settings</Link>
    <h1 className="font-bold text-4xl tracking-tight">Account security</h1>
    {!admin&&<Passkeys manage/>}
    {!settings?warning || <p role="status">Loading security settings…</p>:
    <div className="grid md:grid-cols-2 gap-5 items-start">
      <div className="space-y-5 min-w-0">
        <article className={card}>
          <h2 className={title}><KeyRound className="text-primary"/>{admin?'Admin two-factor authentication':'Sign-in method'}</h2>
          {admin?<p>{settings.factor?'Enabled · '+settings.remaining+' recovery codes left.':'Off · Protect the owner dashboard with an authenticator app.'}</p>:
            <p>{settings.password?'Use a unique password for CrowdFundIt.':'This account uses passwordless sign-in. Continue using your original method.'}</p>}
          {(admin || settings.password) && (!edit?
            <button className="btn-hero" onClick={()=>{setEdit(true);setError('');}}>
              {admin?settings.factor?'Disable two-factor authentication':'Set up authenticator':'Change password'}
            </button>:
            <form className="space-y-4" onSubmit={submit}>
              <label className="block font-semibold">Current password
                <input className={field} type="password" name={admin?'password':'previous'} required autoComplete="current-password"/>
              </label>
              {!admin && <PasswordFields/>}
              {admin && setup && <>
                <p>Scan this QR code in your authenticator app or enter the key manually. Finish within ten minutes.</p>
                <QRCodeSVG value={setup.uri} size={180} marginSize={4} title="Private authenticator setup"/>
                <code className="block break-all">{setup.secret}</code>
                <h3 className="font-bold">Save your recovery codes</h3>
                <p className={note}>Store these privately in a password manager. Each works once if you lose your phone. They appear only during setup.</p>
                <div className="rounded-xl bg-muted p-3 font-mono text-sm break-all">{setup.codes.map(code=><div key={code}>{code}</div>)}</div>
                <label className="block"><input required type="checkbox" name="saved"/> I saved my recovery codes</label>
              </>}
              {admin && (setup || settings.factor) && <label className="block font-semibold">
                {setup?'Authenticator code':'Authenticator or recovery code'}
                <input className={field} name="code" maxLength={setup?6:20} required autoComplete="one-time-code"/>
              </label>}
              {(!admin || setup || settings.factor) && <p className={note}>Saving signs you out everywhere. {setup && 'Wait for a new authenticator code before signing in again.'}</p>}
              {warning}
              <div className="flex gap-4 flex-wrap">
                <button disabled={busy} className="btn-hero">{busy?'Checking…':admin?settings.factor?'Confirm disable':setup?'Enable and sign out':'Show setup key':'Save and sign out'}</button>
                <button disabled={busy} type="button" onClick={()=>{setEdit(false);setSetup(undefined);setError('');}}>Cancel</button>
              </div>
            </form>)}
        </article>
        <article className={card}>
          <h2 className={title}><Monitor className="text-primary"/>Active sessions</h2>
          {settings.sessions.map(item=><div key={item._id} className="border-t pt-3">
            <strong>{item.device || 'Earlier session'}</strong>
            {item.current?<span className="text-primary text-sm"> · This session</span>:
            <button disabled={busy} className="block text-destructive font-semibold" onClick={()=>void run('revoke',{id:item._id})}>Sign out device</button>}
            <p className={note}>{item.method||'Sign-in'} · Expires {date(item.expires)}</p>
            {item.lastSeen&&<p className={note}>Last active around {date(item.lastSeen)}</p>}
          </div>)}
          {!edit && warning}
          {confirm?<div className="space-y-3">
            <p>This will also sign you out here.</p>
            <button disabled={busy} className="font-semibold text-destructive mr-4" onClick={()=>void run('logout-all',{})}>Confirm sign out</button>
            <button disabled={busy} onClick={()=>setConfirm(false)}>Cancel</button>
          </div>:<button className="font-semibold text-destructive" onClick={()=>setConfirm(true)}>Sign out everywhere</button>}
        </article>
      </div>
      <article className={card}>
        <h2 className={title}><History className="text-primary"/>Recent activity</h2>
        <p className={note}>Up to 30 events from the last 30 days. If you see an unfamiliar sign-in, sign out everywhere and secure your sign-in method.</p>
        {!settings.events.length && <p>No recent activity.</p>}
        {settings.events.map(item=><div className="pt-3 border-t" key={item._id}>
          {item.alert && <div className="text-primary font-semibold text-xs flex gap-1 items-center"><ShieldCheck size={16}/> SECURITY ALERT</div>}
          <p className="font-semibold">{item.action}</p>
          <p className={note}>{item.device}</p><p className={note}>{date(item.at)}</p>
        </div>)}
      </article>
    </div>}
  </section>;
}

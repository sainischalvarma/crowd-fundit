import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Bell, Camera, Download, Fingerprint, Globe2, ShieldCheck, UserRound} from 'lucide-react';
import {useQueryClient} from '@tanstack/react-query';
import Delivery from '../components/Delivery';
import {Invite} from '../components/Studio';
import {useAuth} from '../contexts/AuthContext';
import IdentityPanel,{GoogleButton} from '../components/IdentityPanel';
import {API_BASE_URL,identity,type SignInOptions} from '../services/api';
import {call,useRecords} from '../services/operations';
import './profile.css';

const inputs=['city','region','country','website','instagram','linkedin'] as const;
type Toggle='weekly'|'live'|'anonymous'|'publicPage'|'showLocation'|'giving'|'reviews'|'support';
type Preferences=Record<Toggle,boolean>&Partial<Record<typeof inputs[number],string>>&{language:string};
type Account={name:string;avatar:string;bio?:string;google:boolean;email?:string;phone?:string;
  emailVerifiedAt?:string;phoneVerifiedAt?:string;preferences:Preferences;passwordRequired:boolean;emailAvailable:boolean;practice:boolean};

export default function Profile(){
  const {user}=useAuth();
  const query=useRecords<Account>('/profile',!!user,false);
  if(!user)return null;
  if(!query.data)return <div className="p-8" role="status">{query.isError?
    <button onClick={()=>void query.refetch()}>Profile unavailable. Retry</button>:'Loading profile…'}</div>;
  return <Settings key={user.id} account={query.data}/>;
}

function Settings({account:a}:{account:Account}){
  const {user,startVerifiedSession}=useAuth();
  const client=useQueryClient();
  const options=useRecords<SignInOptions>('/identity/options',true,false);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  const [action,setAction]=useState('DEACTIVATE');
  const [confirm,setConfirm]=useState('');
  const [pending,setPending]=useState<Partial<Preferences>>({});
  const prefs={...a.preferences,...pending};
  const creator=user?.role==='creator';
  const owner=user?.role==='admin';
  const refresh=()=>client.invalidateQueries({queryKey:['operations',user?.id]});
  async function run(task:()=>Promise<void>,message:string){
    if(busy)return;
    setBusy(true);setStatus('');setError('');
    try{await task();await refresh();setStatus(message);}
    catch(e){setError(e instanceof Error?e.message:'Please try again.');}
    finally{setPending({});setBusy(false);}
  }
  function save(values:object,message='Preference saved.'){
    void run(async()=>{
      const saved=await call<Account>('/profile',values);
      if(user&&saved.name!==user.name)startVerifiedSession({...user,name:saved.name});
    },message);
  }
  async function photo(file?:File){
    if(file&&file.size>3*1024*1024)throw new Error('Choose a photo under 3 MB.');
    const result=await fetch(API_BASE_URL+'/profile/avatar',{credentials:'include',method:file?'POST':'DELETE',body:file});
    if(!result.ok)throw new Error('Use a still JPG, PNG or WebP under 3 MB and 16 megapixels.');
  }
  function toggle(key:Toggle,label:string,disabled=false){
    return <label className="pf-switch"><span>{label}</span><input type="checkbox" checked={prefs[key]}
      disabled={busy||disabled} onChange={e=>{const change={[key]:e.target.checked};setPending(change);save(change);}}/></label>;
  }
  const emailReady=a.emailAvailable&&!!a.emailVerifiedAt;
  return <div className="pf">
    <header className="pf-head">
      <div className="pf-avatar">{a.avatar?<img src={a.avatar} alt=""/>:a.name[0]}</div>
      <div><small>{user?.role} account</small><h1>{a.name}</h1>
        <div className="pf-actions">
          <label><Camera size={16}/>Change photo<input className="sr-only" type="file" disabled={busy} accept="image/jpeg,image/png,image/webp"
            onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void run(()=>photo(file),'Photo updated.');}}/></label>
          {a.avatar&&<button disabled={busy} onClick={()=>void run(()=>photo(),'Photo removed.')}>Remove</button>}
        </div>
      </div>
    </header>
    {error?<p role="alert" className="pf-feedback">{error}</p>:status&&<p className="pf-feedback" role="status">{status}</p>}
    <div className="pf-grid"><div>
      <section><h2><UserRound/>Personal details</h2>
        <form onSubmit={e=>{e.preventDefault();save(Object.fromEntries(new FormData(e.currentTarget)),'Profile saved.');}}>
          <label>Display name<input name="name" maxLength={80} required defaultValue={a.name}/></label>
          {creator&&<p>Changing your name may affect your verification badge.</p>}
          <label>Your story<textarea name="bio" rows={4} maxLength={1500} defaultValue={a.bio} placeholder="What brings you to CrowdFundIt?"/></label>
          <div className="pf-fields">{inputs.map((name,i)=><label key={name}>{['City','State or region','Country','Website','Instagram','LinkedIn'][i]}
            <input name={name} defaultValue={prefs[name]} maxLength={i<3?80:300} type={i<3?'text':'url'} placeholder={i<3?'Optional':'https://…'}/></label>)}</div>
          <button disabled={busy} className="btn-hero">Save profile</button>
        </form>
      </section>
      {creator&&<section><h2><Globe2/>Public creator page</h2>
        <p>Publishing shares your saved name, photo, story, links and public campaigns. Contact details stay private unless you write them in your story.</p>
        {toggle('publicPage','Publish my creator page')}
        {toggle('showLocation','Show my location',!prefs.publicPage)}
        {a.preferences.publicPage&&prefs.publicPage&&<Link to={'/creator/'+user?.id}>View public page</Link>}
      </section>}
      <section><h2><Fingerprint/>Sign-in methods</h2>
        {(['email','phone'] as const).map(field=>{
          const verified=field==='email'?a.emailVerifiedAt:a.phoneVerifiedAt;
          if(owner&&field==='phone')return null;
          return <div key={field} className="pf-contact"><b>{a[field]||'No '+field+' linked'}</b>
            {verified?' · Verified':<details><summary>{a[field]?'Verify':'Add'} {field}</summary>
              <IdentityPanel linking channel={field==='email'?'email':'sms'} contact={a[field]} onLinked={()=>{void refresh();setStatus(a.practice?'Practice contact confirmed.':'Contact verified.');}}/>
            </details>}</div>;
        })}
        {a.google?<b>Google connected</b>:!owner&&a.email&&!a.practice&&options.data?.googleClientId&&
          <details><summary>Connect Google</summary><p>Use the same Gmail or Workspace address as your account.</p>
            <GoogleButton key={attempt} clientId={options.data.googleClientId} onCredential={credential=>void run(async()=>{
              try{await identity('link/google',{credential});}finally{setAttempt(i=>i+1);}
            },'Google connected.')}/></details>}
        <Link to="/security">Account security →</Link>
        {user?.role!=='admin'&&<Invite/>}
      </section>
    </div><div>
      <section><h2><Bell/>Notifications</h2>
        <Delivery/>
        {!owner&&toggle('weekly','Weekly email summary in English',!emailReady&&!prefs.weekly)}
        {toggle('live','Live inbox updates')}
        <p>Your inbox also checks for updates every 30 seconds.</p>
        <label>Update email language<select value={prefs.language} disabled={busy} onChange={e=>{const change={language:e.target.value};setPending(change);save(change);}}>
          <option value="en-IN">English</option><option value="te-IN">తెలుగు</option><option value="hi-IN">हिन्दी</option>
        </select></label>
        <h3>Optional emails</h3>
        {!emailReady&&<p>{a.emailAvailable?'A verified email is required.':'Update emails are unavailable in this environment.'}</p>}
        {(creator||owner)&&toggle('reviews','Campaign and document reviews',!emailReady&& !prefs.reviews)}
        {!owner&&toggle('giving','Contributions and thanks',!emailReady&&!prefs.giving)}
        {toggle('support','Support messages',!emailReady&&!prefs.support)}
        <p>Security alerts are separate from these preferences.</p>
      </section>
      <section><h2><ShieldCheck/>Privacy and data</h2>
        {!owner&&toggle('anonymous','Hide my name from creators by default')}
        <p>Download your account, campaign records, giving history, support conversations and recent activity.</p>
        <a href={API_BASE_URL+'/profile/export'}><Download size={16}/> Download my data</a>
        {!owner&&<details><summary>Deactivate or delete account</summary>
          <p>Sign in again if your session is over five minutes old. Resolve pending, active or paused campaigns first.</p>
          <form onSubmit={e=>{
            e.preventDefault();
            const password=new FormData(e.currentTarget).get('password');
            void run(async()=>{
              const result=await fetch(API_BASE_URL+'/profile/close',{credentials:'include',method:'POST',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({action,confirm,password})});
              if(!result.ok)throw new Error(result.status===412?'Sign out and sign in again first.':result.status===409?'Resolve open campaigns first.':'Check your password and confirmation.');
              window.location.replace('/login');
            },'Signed out.');
          }}>
            <select aria-label="Account action" value={action} onChange={e=>{setAction(e.target.value);setConfirm('');}}>
              <option value="DEACTIVATE">Deactivate temporarily</option><option value="DELETE">Delete permanently</option>
            </select>
            <p>{action==='DELETE'?'This removes your profile, documents and support tickets permanently. Completed campaign content, anonymized donations and audit records may remain.':'Your page is hidden and all sessions end. Signing in restores your account and previous visibility.'}</p>
            {a.passwordRequired&&<label>Current password<input name="password" required type="password" autoComplete="current-password"/></label>}
            <label>Type {action} to confirm<input value={confirm} autoComplete="off" onChange={e=>setConfirm(e.target.value)}/></label>
            <button className="pf-danger" disabled={busy||confirm!==action}>{action==='DELETE'?'Permanently delete':'Deactivate account'}</button>
          </form></details>}
      </section>
    </div></div>
  </div>;
}

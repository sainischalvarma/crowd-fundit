import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck, KeyRound } from 'lucide-react';
import { security, passwordError } from '../services/security';
import PasswordFields,{field} from '../components/PasswordFields';
import type { CodeRequest, SignInOptions } from '../services/api';

export default function Recovery(){
  const [email,setEmail]=useState('');
  const [request,setRequest]=useState<CodeRequest>();
  const [done,setDone]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      if(!request){
        const options=await security<SignInOptions>('/identity/options');
        if(options.demo && options.liveEmail && !window.confirm('Practice mode will send a real email. Continue?')) return;
        setRequest(await security<CodeRequest>('/identity/forgot',{
          channel:'email',destination:email.trim(),liveEmail:options.liveEmail
        }));
      } else {
        const problem=passwordError(data);
        if(problem) throw new Error(problem);
        await security('/identity/reset',{challenge:request.challenge,code:data.get('code'),password:data.get('password')});
        setRequest(undefined);
        setDone(true);
      }
    } catch(err){setError((err as Error).message);}
    finally {setBusy(false);}
  }
  return <section className="mx-auto max-w-lg py-16 px-4">
    <div className="card-elegant p-6 sm:p-9 space-y-5">
      {request?<MailCheck className="text-primary" size={34}/>:<KeyRound className="text-primary" size={34}/>}
      <h1 className="text-3xl font-bold">{done?'Password updated':request?'Check your email':'Reset your password'}</h1>
      {done?<p>All sessions have ended. Sign in again with your new password.</p>:
      <form onSubmit={submit} className="space-y-5">
        {!request?<>
          <p className="text-muted-foreground">Enter the email you used for password sign-in. If you joined with Google or OTP, use that method to sign in.</p>
          <label className="block font-semibold">Email address
            <input type="email" className={field} autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/>
          </label>
        </>:<>
          <p className="break-words">Enter the reset code for <strong>{email}</strong> within five minutes. Changing your password signs you out everywhere.</p>
          {request.preview && <p>Practice code · {request.preview}</p>}
          <label className="block font-semibold">Reset code
            <input name="code" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6} className={field}/>
          </label>
          <PasswordFields/>
          <button type="button" disabled={busy} className="text-primary font-semibold" onClick={()=>{setRequest(undefined);setError('');}}>Change email or request another code</button>
        </>}
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <button disabled={busy} className="btn-hero w-full">{busy?'Please wait…':request?'Reset password':'Get reset code'}</button>
      </form>}
      <Link className="block text-center font-semibold text-primary" to="/login">Back to sign in</Link>
    </div>
  </section>;
}

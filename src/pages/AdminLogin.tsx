import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { API_BASE_URL } from '../services/api';

export default function AdminLogin() {
  const { user, isLoading } = useAuth();
  const [factor,setFactor] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (isLoading) return <p role="status">Checking session…</p>;
  if (user?.role === 'admin') return <Navigate to="/admin-dashboard" replace />;

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const result = await fetch(API_BASE_URL + '/users/admin-login', {
        method: 'POST', credentials: 'include', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({email: String(fields.get('email')).trim(), password: fields.get('password'),code: String(fields.get('code') || '').trim()})
      });
      if (result.ok) {
        window.location.replace('/admin-dashboard');
        return;
      }
      if(result.status===401 && (await result.json().catch(()=>null))?.factorRequired) {
        setFactor(true);
        return;
      }
      if (result.status === 429) setError('Too many attempts. Try again in 15 minutes.');
      else if (result.status === 503 && import.meta.env.MODE === 'demo') {
        setError('Admin access is unavailable. Run npm run setup-admin in the backend folder if you haven’t set up your account.');
      } else if (result.status === 409) setError('This email belongs to an existing personal account. Admin access was not granted.');
      else setError(factor?'Check your credentials and use a fresh authenticator or recovery code.':'Check your admin email and password.');
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="dashboard flex items-center justify-center px-5 py-20 min-h-[75vh]">
    <form className="card-elegant max-w-md w-full p-8 space-y-5" onSubmit={signIn}>
      <ShieldCheck size={36} className="text-primary"/>
      <div className="eyebrow">CrowdFundIt · Owner access</div>
      <h1 className="text-3xl font-bold tracking-tight">Admin sign in</h1>
      <label className="block font-medium">Admin email
        <input className="block mt-2 border rounded-xl p-3 w-full bg-background" name="email" type="email" autoComplete="username" required/>
      </label>
      <label className="block font-medium">Admin password
        <input className="block mt-2 border rounded-xl p-3 w-full bg-background" name="password" type="password" autoComplete="current-password" required/>
      </label>
      {factor && <label className="block font-medium">Authenticator or recovery code
        <input className="block mt-2 border rounded-xl p-3 w-full bg-background" autoFocus required name="code" autoComplete="one-time-code" maxLength={20}/>
        <span className="text-sm text-muted-foreground">Enter a fresh six-digit code or one unused recovery code.</span>
      </label>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <button className="btn-hero w-full" disabled={busy}>{busy?'Signing in…':'Open admin dashboard'}</button>
    </form>
  </main>;
}

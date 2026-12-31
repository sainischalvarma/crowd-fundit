import { Link } from 'react-router-dom';
import IdentityPanel from '../components/IdentityPanel';
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

export default function Profile() {
  const { user, saveName } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await saveName(name);
      setStatus('Name saved.');
    } catch {
      setStatus('Could not save your name. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card-elegant p-8 max-w-xl mx-auto my-10 space-y-5">
      <h2 className="text-2xl font-semibold">Profile settings</h2>
      <p className="text-muted-foreground">{user?.email || user?.phone} · {user?.role}</p>
      <Link to="/security" className="block rounded-xl border p-4 font-semibold text-primary">Account security →<span className="block text-sm font-normal text-muted-foreground">Sign-in methods, devices and activity</span></Link>
      <form className="space-y-4" onSubmit={submit}>
      <label className="block">Display name
        <input required maxLength={80} disabled={busy} value={name}
          onChange={e => { setName(e.target.value); setStatus(''); }}
          className="block w-full rounded-lg bg-background border mt-2 px-3 py-2" />
      </label>
      <button disabled={busy || !name.trim()} className="btn-hero">{busy ? 'Saving…' : 'Save changes'}</button>
      <p role="status">{status}</p>
    </form>
    {user?.phone && user.email && <p>Verified phone · {user.phone}</p>}
    {user && !user.phone && user.role !== "admin" && <details><summary className="cursor-pointer text-primary font-bold">Link a phone for OTP login</summary><IdentityPanel linking/></details>}
    </section>
  );
}

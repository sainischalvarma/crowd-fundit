import { EvidenceReview, EvidenceRetry, type ReviewConfirmation } from './CampaignEvidence';
import { useLocation } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import { API_BASE_URL, apiService, type Campaign } from '../services/api';
import { useCampaigns } from '../contexts/CampaignContext';

export default function SubmissionQueue({ admin = false, onRevised }: { admin?: boolean; onRevised?:()=>void }) {
  const location=useLocation();
  const [confirmed,setConfirmed]=useState<Record<string,ReviewConfirmation|undefined>>({});
  const [rows, setRows] = useState<Campaign[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(!admin && location.state?.evidenceError ? 'Campaign saved privately. '+location.state.evidenceError : '');
  const { refreshCampaigns } = useCampaigns();

  const load = useCallback(async () => {
    setBusy(true);
    if(admin) setRows([]);
    setError('');
    try {
      const data = await apiService.submissions(admin);
      setConfirmed({});
      setRows(data.filter(row => ['pending', 'rejected'].includes(row.status)));
    } catch {
      setError('Submissions unavailable. Refresh to try again.');
    } finally {
      setBusy(false);
    }
  }, [admin]);

  useEffect(() => { void load(); }, [load]);

  async function submit(row: Campaign, action: 'approve' | 'reject' | 'revise', text: string, endDate?: string) {
    if (!row._id || busy) return;
    if (action !== 'approve' && !text.trim()) {
      setError(action === 'reject' ? 'Explain what needs to change.' : 'Enter an updated description.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (action === 'revise') {
        await apiService.updateCampaign(row._id, { description: text.trim(), endDate });
        onRevised?.();
      }
      else {
        const review=confirmed[row._id];
        if(!review) throw new Error();
        await apiService.decide(row._id,action,text,review);
      }
      setMessage(action === 'approve' ? 'Campaign published.' :
        action === 'reject' ? 'Feedback sent to the creator dashboard.' : 'Revision saved. Submit fresh evidence below to return it to review.');
      await Promise.all([load(), refreshCampaigns()]);
    } catch {
      setError('Change could not be confirmed. Refresh to check the current status.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-5 mb-8" aria-busy={busy}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold">{admin ? 'Awaiting review' : 'Your submissions'}</h2>
        <button disabled={busy} className="underline text-primary" onClick={load}>Refresh</button>
      </div>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <p role="status">{busy ? 'Updating submissions…' : message}</p>
      {!rows.length && !busy && !error && <p className="text-muted-foreground">No outstanding submissions.</p>}
      {rows.map(row => (
        <article key={row._id} className="card-elegant p-6 space-y-3 break-words">
          <p className="text-sm font-medium text-primary">{row.status === 'pending' ? (admin || row.evidenceUntil?'In review':'Evidence required') : 'Changes requested'} · {row.category}</p>
          <h3 className="text-xl font-semibold">{row.title}</h3>
          <p>{row.creatorName} · ₹{row.goal?.toLocaleString('en-IN')} · Ends {new Date(row.endDate).toLocaleDateString('en-IN')}</p>
          {row.video&&<a href={row.video} target="_blank" rel="noreferrer" className="underline">Watch campaign video ↗</a>}
          {row.shortDescription && <p>{row.shortDescription}</p>}
          <p className="whitespace-pre-wrap">{row.description}</p>
          {admin && row._id && <EvidenceReview id={row._id} confirm={review=>setConfirmed(prev=>({...prev,[row._id!]:review}))}/>}
          {!admin && row.status==='pending' && row._id && (row.evidenceUntil?
            <p>Evidence expires {new Date(row.evidenceUntil).toLocaleString()}.</p>:
            <EvidenceRetry id={row._id} done={()=>{setMessage('Evidence submitted.');void load();onRevised?.();}}/>)}
          {admin && !row.creatorVerified && <p>Waiting for creator verification under this campaign name.</p>}
          {admin && row.images?.map((src, i) => (
            <img src={src.startsWith('/api/campaigns/')?API_BASE_URL+src.slice(4):src} alt={'Submission image ' + (i+1)} key={i} referrerPolicy="no-referrer" className="max-h-48 rounded-lg" />
          ))}
          {admin && !!row.rewards?.length && <details><summary>Proposed rewards</summary>
            <pre className="whitespace-pre-wrap">{JSON.stringify(row.rewards, null, 2)}</pre></details>}
          {!admin&&!!row.revisions?.length&&<details><summary>Earlier submission versions</summary>
            {row.revisions.map(r=><div key={r.at}><strong>{r.title} · {new Date(r.at).toLocaleDateString()}</strong><p>{r.description}</p></div>)}
          </details>}
          {row.note && <p className="rounded-lg bg-muted p-3">Reviewer feedback · {row.note}</p>}
          {(admin || row.status === 'rejected') && (
            <form className="space-y-3" onSubmit={event => {
              event.preventDefault();
              const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement;
              const text = String(new FormData(event.currentTarget).get('text') || '');
              const deadline = new FormData(event.currentTarget).get('deadline');
              void submit(row, admin ? (button?.value === 'approve' ? 'approve' : 'reject') : 'revise', text, deadline ? String(deadline)+'T23:59:59.999Z' : undefined);
            }}>
              <label className="block">{admin ? 'Feedback (required for rejection)' : 'Updated description'}
                <textarea className="mt-2 w-full p-3 border rounded-lg bg-background" name="text"
                  maxLength={admin ? 500 : 20000} defaultValue={admin ? '' : row.description} />
              </label>
              {!admin && <label className="block">New deadline (UTC)
                <input className="block border p-2 rounded-lg bg-background" type="date" name="deadline"
                  required={Date.parse(row.endDate)<=Date.now()} min={new Date().toISOString().slice(0,10)}/>
              </label>}
              <div className="flex gap-3 flex-wrap">
                {admin && <button value="reject" disabled={busy || !confirmed[row._id!]} className="border px-4 py-2 rounded-lg">Request changes</button>}
                <button value="approve" disabled={busy || (admin && (!confirmed[row._id!]?.acknowledged || !row.creatorVerified || new Date(row.endDate) <= new Date()))} className="btn-hero disabled:opacity-50">
                  {admin ? 'Approve and publish' : 'Resubmit for review'}
                </button>
              </div>
            </form>
          )}
        </article>
      ))}
    </section>
  );
}

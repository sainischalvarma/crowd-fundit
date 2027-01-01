import {Insights} from '../components/Community';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useCampaigns } from '../contexts/CampaignContext';
import { apiService, type Contribution } from '../services/api';

const money = (value: number) => '₹' + value.toLocaleString('en-IN');

export default function Analytics() {
  const { user } = useAuth();
  const { campaigns, loading, loadError } = useCampaigns();
  const [history, setHistory] = useState<Contribution[]>();
  const [error, setError] = useState(false);
  const donor = user?.role === 'donor';

  useEffect(() => {
    if (!donor) return;
    let active = true;
    apiService.contributions().then(rows => {
      if (active) setHistory(rows);
    }).catch(() => {
      if (active) setError(true);
    });
    return () => { active = false; };
  }, [donor, user?.id]);

  if (donor ? error : loadError) return <p role="alert" className="p-8">Analytics unavailable. Please reload.</p>;
  if (donor ? !history : loading) return <p role="status" className="p-8">Loading analytics…</p>;

  const scope = user?.role === 'admin' ? campaigns : campaigns.filter(c => c.creatorId === user?.id);
  const rows = donor ? (history || []).map(row => ({
    id: row.campaign?._id, category: row.campaign?.category || 'Other', amount: row.amount, count: 1
  })) : scope.map(c => ({
    id: c.id, category: c.category, amount: c.currentAmount, count: c.backersCount
  }));
  const total = rows.reduce((sum, item) => sum + item.amount, 0);
  const count = rows.reduce((sum, item) => sum + item.count, 0);
  const categories = new Map<string, number>();
  for (const item of rows) {
    categories.set(item.category, (categories.get(item.category) || 0) + item.amount);
  }
  const stats = [
    [donor ? 'Contributed' : 'Raised', money(total)],
    ['Campaigns', new Set(rows.map(item => item.id).filter(Boolean)).size],
    ['Contributions', count],
    ['Average contribution', money(count ? Math.round(total / count) : 0)]
  ];

  return (
    <main className="container mx-auto py-12 px-5 max-w-5xl">
      <h1 className="text-3xl font-bold mb-2">Funding analytics</h1>
      <p className="text-muted-foreground mb-8">
        {import.meta.env.MODE==='demo'&&'Practice · '}{donor ? 'Your contributions' : user?.role === 'admin' ? 'All campaigns' : 'Your campaigns'} · All time
      </p>
      {!donor&&<Insights/>}
      <dl className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {stats.map(([label, value]) => (
          <div className="card-elegant p-5" key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-2xl font-semibold mt-2 break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <section className="card-elegant mt-8 p-6 space-y-5">
        <h2 className="text-xl font-semibold">Funding by category</h2>
        {!rows.length && <p>No data yet. <Link className="underline text-primary" to="/explore">Explore campaigns</Link></p>}
        {[...categories].sort((a,b) => b[1] - a[1]).map(([category, amount]) => (
          <div key={category}>
            <div className="flex justify-between"><span>{category}</span><strong>{money(amount)}</strong></div>
            <progress className="w-full accent-primary" aria-label={category} max={total || 1} value={amount} />
          </div>
        ))}
      </section>
    </main>
  );
}

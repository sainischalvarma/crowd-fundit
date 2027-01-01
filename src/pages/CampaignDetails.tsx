import {affinity,historyList} from '../services/discovery';
import {Community} from '../components/Community';
import { samples } from '../sampleCampaigns';
import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Clock, Heart, ArrowLeft, BadgeCheck, Link2, MapPin, HandHeart, ArrowRight } from 'lucide-react';
import { useCampaigns } from '../contexts/CampaignContext';
import { useAuth } from '../contexts/AuthContext';
import PaymentModal from '../components/PaymentModal';
import { getCampaignComments, addComment } from '../services/commentsService';

import { useSaved } from '../hooks/useSaved';
import fallback from '../assets/hero-crowdfunding.jpg';
import './campaign.css';
import CampaignJournal,{Media} from '../components/CampaignJournal';
import {Studio} from '../components/Studio';
import {Story} from '../components/Story';

const CampaignDetails = () => {
  const { id } = useParams<{ id: string }>();
  const { getActiveCampaigns, getCampaignById, loading, loadError } = useCampaigns();
  const { user } = useAuth();
  const saved = useSaved();
  const example = samples.find(row=>row.id===id);
  const campaign = example ?? getCampaignById(id || '');
  useEffect(()=>{
    if(campaign)historyList('discover-'+(user?.id||'guest'),campaign.id);
  },[campaign,user?.id]);
  const [demoEnabled, setDemoEnabled] = useState(false);
  useEffect(() => {
    if (import.meta.env.MODE !== 'demo') return;
    fetch('/api/config').then(response => response.json())
      .then(config => setDemoEnabled(config.contributions === 'demo')).catch(() => setDemoEnabled(false));
  }, []);
  const [share,setShare]=useState('Copy link');
  const [showPayment, setShowPayment] = useState(false);
  const [comments, setComments] = useState(getCampaignComments(id || ''));
  const [newComment, setNewComment] = useState('');

  useEffect(() => {
    if (id) {
      if(location.hash!=='#journal')window.scrollTo({top:0,behavior:'instant'});
      setComments(getCampaignComments(id));
      setShare('Copy link');
      setNewComment('');
      setShowPayment(false);
    }
  }, [id]);

  if (!example && loading) return <p role="status">Loading campaign…</p>;
  if (!example && loadError) return <p role="alert">Campaign unavailable. Please reload.</p>;
  if (!campaign) {
    return <div className="min-h-screen flex items-center justify-center">Campaign not found</div>;
  }

  const liked = saved.items.includes(campaign.id);
  const progress = (campaign.currentAmount / campaign.goalAmount) * 100;
  const daysLeft = Math.max(0, Math.ceil((new Date(campaign.endDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)));

  const open = daysLeft > 0 && campaign.status === 'active' && campaign.currentAmount < campaign.goalAmount;

  const handleAddComment = () => {
    if (newComment.trim() && user) {
      addComment(campaign.id, user.id, user.name, newComment);
      setComments(getCampaignComments(campaign.id));
      setNewComment('');
    }
  };

  return (
    <div className="detail-page">
      <div className="wrap campaign-wrap">
        <div className="detail-top">
          <Link to="/explore"><ArrowLeft size={17}/>Explore campaigns</Link>
          <button type="button" aria-pressed={liked} onClick={()=>saved.toggle(campaign.id)}>
            <Heart size={16} fill={liked?'currentColor':'none'}/>{liked?'Saved':'Save'}
          </button>
          <button type="button" onClick={async () => {
            try { await navigator.clipboard.writeText(!example&&import.meta.env.MODE==='hosted'?location.origin+'/api/share/'+campaign.id:window.location.href); setShare('Link copied'); }
            catch { setShare('Copy URL from address bar'); }
          }}><Link2 size={17}/><span aria-live="polite">{share}</span></button>
        </div>
        <header className="campaign-intro">
          <div className="eyebrow">{example && 'Sample campaign · '}{campaign.category}</div>
          <h1>{campaign.title}</h1>
          <div className="organizer">
            <span>By <strong>{campaign.creatorPublic?<Link className="underline" to={'/creator/'+campaign.creatorId}>{campaign.creatorName}</Link>:campaign.creatorName}</strong></span>
            {campaign.creatorVerified && <span><BadgeCheck size={17}/>Creator documents reviewed</span>}
            {campaign.location && <span><MapPin size={16}/>{campaign.location}</span>}
          </div>
        </header>
        <div className="campaign-layout">
          <Media key={campaign.id} campaign={campaign} fallback={fallback}/>
          <aside className="contribute">
            <div className="funding-head">
              <span>{example?'Sample funds raised':demoEnabled?'Practice funds raised':'Funds raised'}</span>
              <strong>₹{campaign.currentAmount.toLocaleString('en-IN')}</strong>
              <div><span>Goal ₹{campaign.goalAmount.toLocaleString('en-IN')}</span>
                <b>{Math.floor(progress)}% funded</b></div>
              <progress aria-label="Funding progress" max={100} value={Math.min(progress,100)}/>
            </div>
            <div className="funding-stats">
              <span><HandHeart size={18}/><b>{campaign.backersCount}</b>{campaign.backersCount===1?'contribution':'contributions'}</span>
              {example?<span><b>Demo</b>Fictional figures</span>:<span><Clock size={18}/><b>{daysLeft}</b>{daysLeft===1?'day left':'days left'}</span>}
            </div>
            {example ? <div className="text-center"><p className="mb-4">This fictional campaign cannot receive donations.</p><Link className="btn-outline-hero" to="/product-tour">View product tour</Link></div> : !open ? <p className="text-center mb-4">Campaign closed</p> : !demoEnabled ? (
              <p className="text-center mb-4" role="status">{import.meta.env.MODE==='showcase'?'Sample campaign · Donations disabled':'Contributions are currently unavailable.'}</p>
            ) : user?.id === campaign.creatorId ? (
              <p className="text-center mb-4">You cannot contribute to your own campaign.</p>
            ) : user?.role === 'admin' ? (
              <p className="text-center mb-4">Admin accounts cannot contribute.</p>
            ) : user ? (
              <button onClick={() => setShowPayment(true)} className="w-full btn-hero mb-4">
                Back this project <ArrowRight size={17}/>
              </button>
            ) : (
              <Link to="/login" state={{campaign:'/campaign/'+campaign.id}} className="block text-center btn-hero mb-4">Sign in to contribute</Link>
            )}


            {demoEnabled && open && <p className="practice-note">Practice only · No money will be transferred</p>}
            {campaign.evidenceReviewed && <p className="review-note"><BadgeCheck size={17}/>Campaign evidence reviewed</p>}
            {user && user.role!=='admin' && !example && <Link className="block text-center mt-4 text-sm underline" to={'/support?campaign='+campaign.id}>Report this campaign</Link>}
          </aside>
          <article className="campaign-story">
            <Studio text={campaign.fullDescription}/>
            {!example&&<details className="studio"><summary>What has been reviewed?</summary>
              <p>{campaign.creatorVerified?'Identity or organization documents were reviewed.':'No creator verification badge.'}</p>
              <p>{campaign.evidenceReviewed?'The reviewer checked private supporting documents for this campaign.':'No campaign evidence badge.'} Review does not guarantee an outcome or independently verify how funds were spent.</p>
            </details>}
            <h2>About this campaign</h2>
            <p>{campaign.shortDescription}</p>
            {campaign.fullDescription !== campaign.shortDescription && <Story text={campaign.fullDescription}/>}
          </article>
        </div>

        {!example&&<CampaignJournal key={campaign.id} campaign={campaign}/>}
        {!example&&<Community key={'community-'+campaign.id} id={campaign.id}/>}
        <div className="action-line my-6">Explore more
          {[...getActiveCampaigns(),...samples].filter(c=>c.id!==campaign.id)
            .sort((a,b)=>affinity(b,campaign)-affinity(a,campaign)).slice(0,3)
            .map(c=><Link key={c.id} to={'/campaign/'+c.id}>{c.title}{c.sample?' · Sample':''}</Link>)}
        </div>
        {/* Rewards Section */}
        {campaign.rewards && campaign.rewards.length > 0 && (
          <div className="mb-8">
            <h2 className="text-2xl font-bold mb-4">Rewards</h2>
            <div className="space-y-4">
              {campaign.rewards.map((reward) => (
                <div key={reward.id} className="card-elegant p-6">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-semibold">₹{reward.amount} or more</h3>
                    <span className="text-sm text-muted-foreground">
                      {reward.claimedCount} claimed
                    </span>
                  </div>
                  <h4 className="font-medium mb-2">{reward.title}</h4>
                  <p className="text-muted-foreground mb-4">{reward.description}</p>
                  <div className="text-sm text-muted-foreground">
                    Estimated delivery: {new Date(reward.estimatedDelivery).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Comments Section */}
        {!example && <div className="campaign-comments">
          <h2>Device notes ({comments.length})</h2>
          <p>Comments stay on this device. Only people using this browser can see them.</p>
          
          {user && (
            <div className="card-elegant p-4 mb-6">
              <textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                aria-label="Comment" placeholder="Write a comment…"
                className="w-full p-3 border rounded-lg resize-none bg-background"
                rows={3}
              />
              <button 
                onClick={handleAddComment}
                className="mt-2 btn-hero"
                disabled={!newComment.trim()}
              >
                Save comment on this device
              </button>
            </div>
          )}

          <div className="space-y-4">
            {comments.map((comment) => (
              <div key={comment.id} className="card-elegant p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium">{comment.userName}</span>
                  <span className="text-sm text-muted-foreground">
                    {new Date(comment.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-muted-foreground">{comment.content}</p>

              </div>
            ))}
          </div>
        </div>}
      </div>

      {!example && <PaymentModal
        isOpen={showPayment}
        onClose={() => setShowPayment(false)}
        campaignId={campaign.id}
        campaignTitle={campaign.title}
        campaignImage={campaign.images[0] || fallback}
        key={campaign.id}
      />}
    </div>
  );
};

export default CampaignDetails;
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Users, Clock, DollarSign, MessageCircle, Heart } from 'lucide-react';
import { useCampaigns } from '../contexts/CampaignContext';
import { useAuth } from '../contexts/AuthContext';
import PaymentModal from '../components/PaymentModal';
import { getCampaignComments, addComment } from '../services/commentsService';

const CampaignDetails = () => {
  const { id } = useParams<{ id: string }>();
  const { getCampaignById } = useCampaigns();
  const { user } = useAuth();
  const [campaign, setCampaign] = useState(getCampaignById(id || ''));
  const [showPayment, setShowPayment] = useState(false);
  const [comments, setComments] = useState(getCampaignComments(id || ''));
  const [newComment, setNewComment] = useState('');

  useEffect(() => {
    if (id) {
      setCampaign(getCampaignById(id));
      setComments(getCampaignComments(id));
    }
  }, [id, getCampaignById]);

  if (!campaign) {
    return <div className="min-h-screen flex items-center justify-center">Campaign not found</div>;
  }

  const progress = (campaign.currentAmount / campaign.goalAmount) * 100;
  const daysLeft = Math.max(0, Math.ceil((new Date(campaign.endDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)));

  const handleAddComment = () => {
    if (newComment.trim() && user) {
      addComment(campaign.id, user.id, user.name, newComment);
      setComments(getCampaignComments(campaign.id));
      setNewComment('');
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Campaign Header */}
        <div className="grid lg:grid-cols-3 gap-8 mb-8">
          <div className="lg:col-span-2">
            <img 
              src={campaign.images[0] || '/placeholder.svg'} 
              alt={campaign.title}
              className="w-full h-64 object-cover rounded-lg mb-6"
            />
            <h1 className="text-3xl font-bold mb-4">{campaign.title}</h1>
            <p className="text-lg text-muted-foreground mb-6">{campaign.shortDescription}</p>
            <div className="prose max-w-none">
              <p>{campaign.fullDescription}</p>
            </div>
          </div>

          {/* Donation Panel */}
          <div className="card-elegant p-6 h-fit">
            <div className="text-2xl font-bold text-primary mb-2">
              ₹{campaign.currentAmount.toLocaleString()}
            </div>
            <div className="text-muted-foreground mb-4">
              raised of ₹{campaign.goalAmount.toLocaleString()} goal
            </div>
            
            <div className="w-full bg-muted rounded-full h-3 mb-4">
              <div 
                className="bg-gradient-primary h-3 rounded-full"
                style={{ width: `${Math.min(progress, 100)}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
              <div className="text-center">
                <div className="font-bold text-lg">{campaign.backersCount}</div>
                <div className="text-muted-foreground">backers</div>
              </div>
              <div className="text-center">
                <div className="font-bold text-lg">{daysLeft}</div>
                <div className="text-muted-foreground">days to go</div>
              </div>
            </div>

            <button 
              onClick={() => setShowPayment(true)}
              className="w-full btn-hero mb-4"
            >
              Back this project
            </button>

            <div className="text-center text-sm text-muted-foreground">
              by {campaign.creatorName}
            </div>
          </div>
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
        <div className="mb-8">
          <h2 className="text-2xl font-bold mb-4">Comments ({comments.length})</h2>
          
          {user && (
            <div className="card-elegant p-4 mb-6">
              <textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Leave a comment..."
                className="w-full p-3 border rounded-lg resize-none"
                rows={3}
              />
              <button 
                onClick={handleAddComment}
                className="mt-2 btn-hero"
                disabled={!newComment.trim()}
              >
                Post Comment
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
                <div className="flex items-center mt-2 space-x-4">
                  <button className="flex items-center space-x-1 text-sm text-muted-foreground hover:text-primary">
                    <Heart className="w-4 h-4" />
                    <span>{comment.likes}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <PaymentModal
        isOpen={showPayment}
        onClose={() => setShowPayment(false)}
        campaignId={campaign.id}
        campaignTitle={campaign.title}
      />
    </div>
  );
};

export default CampaignDetails;
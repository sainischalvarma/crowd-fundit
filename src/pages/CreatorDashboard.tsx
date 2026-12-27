import { useState, useEffect } from 'react';
import { Plus, BarChart3, Upload, FileText, Users, DollarSign, TrendingUp, Calendar } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useCampaigns } from '../contexts/CampaignContext';

const CreatorDashboard = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const navigate = useNavigate();
  const { user } = useAuth();
  const { getUserCampaigns, campaigns } = useCampaigns();

  // Get user's campaigns - this will update when campaigns array changes
  const userCampaigns = getUserCampaigns(user?.id || '');

  // Calculate stats from actual campaigns
  const totalRaised = userCampaigns.reduce((sum, campaign) => sum + campaign.currentAmount, 0);
  const totalBackers = userCampaigns.reduce((sum, campaign) => sum + campaign.backersCount, 0);
  const activeCampaigns = userCampaigns.filter(campaign => campaign.status === 'active').length;
  const completedCampaigns = userCampaigns.filter(campaign => campaign.status === 'completed').length;
  const successRate = userCampaigns.length > 0 ? Math.round((completedCampaigns / userCampaigns.length) * 100) : 0;

  // Redirect to Create Campaign page when create tab is selected
  useEffect(() => {
    if (activeTab === 'create') {
      navigate('/create-campaign');
    }
  }, [activeTab, navigate]);

  // Log when campaigns update to verify integration
  useEffect(() => {
    console.log('Creator Dashboard: User campaigns updated:', userCampaigns.length);
  }, [userCampaigns]);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'create', label: 'Create Campaign', icon: Plus },
    { id: 'track', label: 'Track Progress', icon: TrendingUp },
    { id: 'updates', label: 'Post Updates', icon: Upload },
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return <OverviewTab 
          userCampaigns={userCampaigns}
          totalRaised={totalRaised}
          totalBackers={totalBackers}
          activeCampaigns={activeCampaigns}
          successRate={successRate}
        />;
      case 'track':
        return <TrackProgressTab />;
      case 'updates':
        return <UpdatesTab />;
      default:
        return <OverviewTab 
          userCampaigns={userCampaigns}
          totalRaised={totalRaised}
          totalBackers={totalBackers}
          activeCampaigns={activeCampaigns}
          successRate={successRate}
        />;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-4">
            Creator Dashboard
          </h1>
          <p className="text-xl text-muted-foreground">
            Manage your campaigns, track progress, and engage with your supporters.
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="border-b border-border mb-8">
          <nav className="-mb-px flex space-x-8">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === tab.id
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                }`}
              >
                <tab.icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Tab Content */}
        {renderTabContent()}
      </div>
    </div>
  );
};

const OverviewTab = ({ userCampaigns, totalRaised, totalBackers, activeCampaigns, successRate }: {
  userCampaigns: any[];
  totalRaised: number;
  totalBackers: number;
  activeCampaigns: number;
  successRate: number;
}) => (
  <div className="space-y-8">
    {/* Stats */}
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
      {[
        { label: 'Active Campaigns', value: activeCampaigns.toString(), icon: FileText, change: `+${activeCampaigns}` },
        { label: 'Total Raised', value: `$${totalRaised.toLocaleString()}`, icon: DollarSign, change: '+12%' },
        { label: 'Total Supporters', value: totalBackers.toString(), icon: Users, change: `+${totalBackers}` },
        { label: 'Success Rate', value: `${successRate}%`, icon: TrendingUp, change: `+${successRate}%` },
      ].map((stat) => (
        <div key={stat.label} className="card-elegant p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-primary rounded-xl flex items-center justify-center">
              <stat.icon className="w-6 h-6 text-white" />
            </div>
            <span className="text-sm font-medium text-success">{stat.change}</span>
          </div>
          <div className="text-2xl font-bold text-foreground mb-1">{stat.value}</div>
          <div className="text-sm text-muted-foreground">{stat.label}</div>
        </div>
      ))}
    </div>

    {/* Active Campaigns */}
    <div className="card-elegant p-6">
      <h3 className="text-xl font-semibold mb-6">Your Active Campaigns</h3>
      {userCampaigns.length === 0 ? (
        <div className="text-center py-12">
          <FileText className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h4 className="text-lg font-medium text-foreground mb-2">No campaigns yet</h4>
          <p className="text-muted-foreground mb-6">Create your first campaign to start raising funds for your cause.</p>
          <button 
            onClick={() => window.location.href = '/create-campaign'}
            className="btn-hero inline-flex items-center space-x-2"
          >
            <Plus className="w-4 h-4" />
            <span>Create Your First Campaign</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {userCampaigns.slice(0, 3).map((campaign) => {
            const progress = campaign.goalAmount > 0 ? (campaign.currentAmount / campaign.goalAmount) * 100 : 0;
            const daysLeft = Math.max(0, Math.ceil((new Date(campaign.endDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)));
            
            return (
              <div key={campaign.id} className="border border-border rounded-lg p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-foreground mb-2">
                      {campaign.title}
                    </h4>
                    <p className="text-muted-foreground text-sm">
                      {campaign.shortDescription}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-foreground">
                      ${campaign.currentAmount.toLocaleString()}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      of ${campaign.goalAmount.toLocaleString()}
                    </div>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-muted-foreground">Progress</span>
                      <span className="text-foreground">{Math.round(progress)}%</span>
                    </div>
                    <div className="w-full">
                      <progress
                        className="w-full h-2 appearance-none"
                        value={Math.min(progress, 100)}
                        max={100}
                        aria-label="Campaign progress"
                      />
                    </div>
                  </div>
                  
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">
                      {campaign.backersCount} backers
                    </span>
                    <span className="text-muted-foreground">
                      {daysLeft > 0 ? `${daysLeft} days left` : 'Campaign ended'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  </div>
);

const TrackProgressTab = () => (
  <div className="space-y-8">
    <div className="grid md:grid-cols-2 gap-8">
      <div className="card-elegant p-6">
        <h3 className="text-xl font-semibold mb-4">Donation Trends</h3>
        <div className="h-64 bg-muted/30 rounded-lg flex items-center justify-center">
          <div className="text-center">
            <BarChart3 className="w-12 h-12 text-primary mx-auto mb-2" />
            <p className="text-muted-foreground">Line chart showing daily donations</p>
          </div>
        </div>
      </div>

      <div className="card-elegant p-6">
        <h3 className="text-xl font-semibold mb-4">Donor Demographics</h3>
        <div className="h-64 bg-muted/30 rounded-lg flex items-center justify-center">
          <div className="text-center">
            <Users className="w-12 h-12 text-primary mx-auto mb-2" />
            <p className="text-muted-foreground">Pie chart showing donor age groups</p>
          </div>
        </div>
      </div>
    </div>
  </div>
);

const UpdatesTab = () => (
  <div className="max-w-4xl">
    <div className="card-elegant p-8">
      <h3 className="text-2xl font-semibold mb-6">Post Campaign Update</h3>
      <form className="space-y-6">
        <div>
          <label className="block text-sm font-medium mb-2">Select Campaign</label>
          <select className="w-full px-4 py-3 border border-input rounded-lg bg-background focus:border-primary focus:ring-2 focus:ring-primary/20" title="Select campaign to update">
            <option>AI-Powered Healthcare Diagnosis App</option>
            <option>Clean Water Wells in Rural Villages</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Update Title</label>
          <input 
            type="text" 
            placeholder="Brief title for this update"
            className="w-full px-4 py-3 border border-input rounded-lg bg-background focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Update Content</label>
          <textarea 
            rows={6}
            placeholder="Share progress, milestones, or important news with your supporters..."
            className="w-full px-4 py-3 border border-input rounded-lg bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 resize-none"
          ></textarea>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Attach Files</label>
          <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
            <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-muted-foreground">Upload receipts, photos, or documents</p>
          </div>
        </div>

        <button type="submit" className="btn-hero">
          Publish Update
        </button>
      </form>
    </div>
  </div>
);

export default CreatorDashboard;
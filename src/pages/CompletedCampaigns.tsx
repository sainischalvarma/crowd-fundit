import { useState } from 'react';
import { Search, Filter, Users, Clock, CheckCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCampaigns } from '../contexts/CampaignContext';

const CompletedCampaigns = () => {
  const { campaigns } = useCampaigns();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');

  const categories = [
    'All Categories',
    'Technology', 'Arts & Crafts', 'Film & Video', 'Music', 'Publishing',
    'Food & Restaurants', 'Fashion', 'Games', 'Design', 'Health & Fitness',
    'Education', 'Environment', 'Community', 'Sports', 'Travel', 'Other'
  ];

  const ProgressBar = ({ current, goal }: { current: number; goal: number }) => {
    const percentage = Math.min((current / goal) * 100, 100);
    return (
      <div className="h-3 rounded-full bg-muted overflow-hidden">
        <div 
          className={`h-full rounded-full ${percentage >= 100 ? 'bg-gradient-to-r from-green-500 to-green-600' : 'bg-gradient-to-r from-gray-400 to-gray-500'} transition-all duration-1000`}
          style={{ width: `${percentage}%` }}
        ></div>
      </div>
    );
  };

  const formatCurrency = (amount: number) => {
    return `₹${amount.toLocaleString()}`;
  };

  const getProgressPercentage = (raised: number, target: number) => {
    return Math.min((raised / target) * 100, 100);
  };

  const getDaysLeft = (endDate: string) => {
    const end = new Date(endDate);
    const now = new Date();
    const diffTime = end.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return Math.max(0, diffDays);
  };

  const completedCampaigns = campaigns.filter(campaign => {
    const matchesSearch = campaign.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         campaign.shortDescription.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'All Categories' || campaign.category === selectedCategory;
    const isCompleted = campaign.status === 'active' && getDaysLeft(campaign.endDate) === 0;
    return matchesSearch && matchesCategory && isCompleted;
  });

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-foreground mb-4">
            Completed Campaigns
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            Explore campaigns that have reached their end date and see their final results.
          </p>
        </div>

        <div className="bg-card rounded-xl border border-border p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 w-5 h-5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search completed campaigns..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-input rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div className="relative">
              <Filter className="absolute left-3 top-3 w-5 h-5 text-muted-foreground" />
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-input rounded-lg bg-background text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
              >
                {categories.map(category => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="mb-6">
          <p className="text-muted-foreground">
            Showing {completedCampaigns.length} completed campaign{completedCampaigns.length !== 1 ? 's' : ''}
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {completedCampaigns.map((campaign) => {
            const isSuccessful = campaign.currentAmount >= campaign.goalAmount;
            return (
              <div key={campaign.id} className="card-elegant overflow-hidden">
                <div className="relative">
                  <img 
                    src={campaign.images[0] || '/placeholder.svg'} 
                    alt={campaign.title}
                    className="w-full h-48 object-cover"
                  />
                  <div className="absolute top-4 left-4">
                    <span className="px-3 py-1 bg-primary/90 text-primary-foreground text-sm font-medium rounded-full">
                      {campaign.category}
                    </span>
                  </div>
                  <div className="absolute top-4 right-4">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full flex items-center ${
                      isSuccessful 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      <CheckCircle className="w-3 h-3 mr-1" />
                      {isSuccessful ? 'Successful' : 'Ended'}
                    </span>
                  </div>
                </div>
                
                <div className="p-6">
                  <h3 className="text-xl font-semibold text-foreground mb-2 line-clamp-2">
                    {campaign.title}
                  </h3>
                  <p className="text-muted-foreground mb-4 line-clamp-3">
                    {campaign.shortDescription}
                  </p>
                  <p className="text-sm text-muted-foreground mb-4">
                    by <span className="font-medium text-primary">{campaign.creatorName}</span>
                  </p>
                  
                  <div className="space-y-4">
                    <ProgressBar current={campaign.currentAmount} goal={campaign.goalAmount} />
                    
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold text-foreground">
                        {formatCurrency(campaign.currentAmount)}
                      </span>
                      <span className="text-muted-foreground">
                        {Math.round(getProgressPercentage(campaign.currentAmount, campaign.goalAmount))}%
                      </span>
                    </div>
                    
                    <div className="flex justify-between items-center pt-2">
                      <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                        <div className="flex items-center">
                          <Users className="w-4 h-4 mr-1" />
                          {campaign.backersCount}
                        </div>
                        <div className="flex items-center">
                          <Clock className="w-4 h-4 mr-1" />
                          Ended
                        </div>
                      </div>
                      <Link 
                        to={`/campaign/${campaign.id}`}
                        className="px-6 py-2 bg-muted text-foreground rounded-lg hover:bg-muted/80 transition-colors font-medium text-center"
                      >
                        View Results
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {completedCampaigns.length === 0 && (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">
              No completed campaigns found
            </h3>
            <p className="text-muted-foreground">
              Check back later for campaigns that have reached their end date.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default CompletedCampaigns;
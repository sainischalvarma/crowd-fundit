import { useState, useEffect } from 'react';
import { Search, Filter, Users, Clock, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCampaigns } from '../contexts/CampaignContext';
import { formatCurrency, calculateProgress, getDaysRemaining, getCampaignStatus, isTrending } from '../utils/campaignUtils';

const Explore = () => {
  const { campaigns, refreshCampaigns, loadSampleData } = useCampaigns();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [sortBy, setSortBy] = useState('trending');

  // Force refresh campaigns when page loads
  useEffect(() => {
    console.log('Explore page loaded, campaigns count:', campaigns.length);
  }, [campaigns]);

  const categories = [
    'All Categories',
    'Technology', 'Arts & Crafts', 'Film & Video', 'Music', 'Publishing',
    'Food & Restaurants', 'Fashion', 'Games', 'Design', 'Health & Fitness',
    'Education', 'Environment', 'Community', 'Sports', 'Travel', 'Other'
  ];

  const ProgressBar = ({ current, goal }: { current: number; goal: number }) => {
    const percentage = Math.min((current / goal) * 100, 100);
    return (
      <div className="h-3 rounded-full overflow-hidden">
        <progress
          className="w-full h-3 appearance-none"
          value={percentage}
          max={100}
          aria-label="Campaign progress"
        />
      </div>
    );
  };



  const filteredCampaigns = campaigns.filter(campaign => {
    const matchesSearch = campaign.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         campaign.shortDescription.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'All Categories' || campaign.category === selectedCategory;
    const isActive = campaign.status === 'active' && getDaysRemaining(campaign.endDate) > 0;
    return matchesSearch && matchesCategory && isActive;
  });

  const sortedCampaigns = [...filteredCampaigns].sort((a, b) => {
    switch (sortBy) {
      case 'trending':
        return b.backersCount - a.backersCount;
      case 'newest':
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      case 'ending-soon':
        return getDaysRemaining(a.endDate) - getDaysRemaining(b.endDate);
      case 'most-funded':
        return b.currentAmount - a.currentAmount;
      default:
        return 0;
    }
  });

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-foreground mb-4">
            Explore Campaigns
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            Discover inspiring projects and causes that need your support. 
            Every contribution makes a difference.
          </p>
        </div>

        {/* Filters */}
        <div className="bg-card rounded-xl border border-border p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-3 w-5 h-5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search campaigns..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-input rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>

            {/* Category Filter */}
            <div className="relative">
              <Filter className="absolute left-3 top-3 w-5 h-5 text-muted-foreground" />
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-input rounded-lg bg-background text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
                title="Filter by category"
              >
                {categories.map(category => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full px-4 py-2 border border-input rounded-lg bg-background text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
              title="Sort campaigns"
            >
              <option value="trending">Most Popular</option>
              <option value="newest">Newest First</option>
              <option value="ending-soon">Ending Soon</option>
              <option value="most-funded">Highest Funded</option>
            </select>
          </div>
        </div>

        {/* Results Count */}
        <div className="mb-6">
          <p className="text-muted-foreground">
            Showing {sortedCampaigns.length} campaign{sortedCampaigns.length !== 1 ? 's' : ''}
            {selectedCategory !== 'All Categories' && ` in ${selectedCategory}`}
          </p>
        </div>

        {/* Campaign Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sortedCampaigns.map((campaign) => {
            const daysLeft = getDaysRemaining(campaign.endDate);
            const progress = calculateProgress(campaign.currentAmount, campaign.goalAmount);
            const status = getCampaignStatus(campaign);
            const trending = isTrending(campaign);
            
            return (
              <div key={campaign.id} className="card-elegant overflow-hidden">
                <div className="relative">
                  <img 
                    src={campaign.images[0] || '/placeholder.svg'} 
                    alt={campaign.title}
                    className="w-full h-48 object-cover"
                  />
                  <div className="absolute top-4 left-4 flex gap-2">
                    <span className="px-3 py-1 bg-primary/90 text-primary-foreground text-sm font-medium rounded-full">
                      {campaign.category}
                    </span>
                    {trending && (
                      <span className="px-2 py-1 bg-orange-500/90 text-white text-xs font-medium rounded-full flex items-center gap-1">
                        <TrendingUp className="w-3 h-3" />
                        Trending
                      </span>
                    )}
                  </div>
                  <div className="absolute top-4 right-4">
                    <button 
                      className="w-8 h-8 bg-white/90 rounded-full flex items-center justify-center hover:bg-white transition-colors"
                      title="Add to favorites"
                    >
                      <Users className="w-4 h-4 text-muted-foreground hover:text-primary" />
                    </button>
                  </div>
                  <div className="absolute bottom-4 left-4">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${status.color === 'text-red-600' ? 'bg-red-500/90 text-white' : status.color === 'text-orange-600' ? 'bg-orange-500/90 text-white' : 'bg-green-500/90 text-white'}`}>
                      <Clock className="w-3 h-3 inline mr-1" />
                      {status.message}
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
                      <div>
                        <span className="font-semibold text-foreground">
                          {formatCurrency(campaign.currentAmount)}
                        </span>
                        <span className="text-muted-foreground text-xs block">
                          of {formatCurrency(campaign.goalAmount)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-muted-foreground">
                          {Math.round(progress)}%
                        </span>
                        <span className={`text-xs block ${status.color}`}>
                          {status.status}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex justify-between items-center pt-2">
                      <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                        <div className="flex items-center">
                          <Users className="w-4 h-4 mr-1" />
                          {campaign.backersCount}
                        </div>
                        <div className="flex items-center">
                          <Clock className="w-4 h-4 mr-1" />
                          {daysLeft}d
                        </div>
                      </div>
                      <Link 
                        to={`/campaign/${campaign.id}`}
                        className="px-6 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary-dark transition-colors font-medium text-center"
                      >
                        View Details
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* No Results */}
        {sortedCampaigns.length === 0 && campaigns.length === 0 && (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <Search className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">
              Loading campaigns...
            </h3>
            <p className="text-muted-foreground mb-4">
              Fetching data from database. If this takes too long, the backend might not be running.
            </p>
            <button
              onClick={() => refreshCampaigns()}
              className="px-6 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary-dark transition-colors font-medium"
            >
              Retry Loading
            </button>
          </div>
        )}
        
        {sortedCampaigns.length === 0 && campaigns.length > 0 && (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <Search className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">
              No campaigns match your filters
            </h3>
            <p className="text-muted-foreground">
              Try adjusting your search criteria or explore different categories.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Explore;
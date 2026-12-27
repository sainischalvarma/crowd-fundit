import { useState } from 'react';
import { TrendingUp, Users, DollarSign, Target, Award, MapPin } from 'lucide-react';

const Analytics = () => {
  const [viewType] = useState('donor'); // For demo, hardcoded as donor view

  const stats = [
    { label: 'Total Donated', value: '₹1,25,000', icon: DollarSign, change: '+15%' },
    { label: 'Campaigns Supported', value: '8', icon: Target, change: '+2' },
    { label: 'Impact Score', value: '94', icon: TrendingUp, change: '+5' },
    { label: 'Badges Earned', value: '3', icon: Award, change: '+1' },
  ];

  const categoryData = [
    { category: 'Education', amount: 45000, percentage: 36 },
    { category: 'Health', amount: 32000, percentage: 26 },
    { category: 'Environment', amount: 28000, percentage: 22 },
    { category: 'Technology', amount: 20000, percentage: 16 },
  ];

  const impactUpdates = [
    {
      campaign: 'Clean Water Wells',
      update: 'Your ₹5,000 helped build 2 new wells serving 500+ people',
      date: '2 days ago',
      image: 'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=200&auto=format&fit=crop'
    },
    {
      campaign: 'Solar Learning Centers',
      update: '15 children now have access to digital learning thanks to your support',
      date: '5 days ago',
      image: 'https://images.unsplash.com/photo-1497486751825-1233686d5d80?w=200&auto=format&fit=crop'
    },
    {
      campaign: 'Tree Plantation Drive',
      update: 'Your donation helped plant 50 trees in the Himalayan region',
      date: '1 week ago',
      image: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=200&auto=format&fit=crop'
    },
  ];

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-4">
            Your Impact Dashboard
          </h1>
          <p className="text-xl text-muted-foreground">
            Track your donations, see your impact, and discover how you're making a difference.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {stats.map((stat, index) => (
            <div key={stat.label} className="card-elegant p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-gradient-primary rounded-xl flex items-center justify-center">
                  <stat.icon className="w-6 h-6 text-white" />
                </div>
                <span className="text-sm font-medium text-success">{stat.change}</span>
              </div>
              <div className="text-2xl font-bold text-foreground mb-1">
                {stat.value}
              </div>
              <div className="text-sm text-muted-foreground">
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left Column - Charts */}
          <div className="lg:col-span-2 space-y-8">
            {/* Category Breakdown */}
            <div className="card-elegant p-6">
              <h3 className="text-xl font-semibold text-foreground mb-6">
                Donation by Category
              </h3>
              <div className="space-y-4">
                {categoryData.map((category) => (
                  <div key={category.category} className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium text-foreground">{category.category}</span>
                      <span className="text-muted-foreground">₹{category.amount.toLocaleString()}</span>
                    </div>
                    <div className="progress-bar">
                      <div 
                        className="progress-fill" 
                        style={{ width: `${category.percentage}%` }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Donation Timeline */}
            <div className="card-elegant p-6">
              <h3 className="text-xl font-semibold text-foreground mb-6">
                Donation History
              </h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
                  <div>
                    <div className="font-medium text-foreground">AI Healthcare App</div>
                    <div className="text-sm text-muted-foreground">Sep 20, 2024</div>
                  </div>
                  <div className="text-lg font-semibold text-primary">₹25,000</div>
                </div>
                <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
                  <div>
                    <div className="font-medium text-foreground">Solar Learning Centers</div>
                    <div className="text-sm text-muted-foreground">Sep 18, 2024</div>
                  </div>
                  <div className="text-lg font-semibold text-primary">₹15,000</div>
                </div>
                <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
                  <div>
                    <div className="font-medium text-foreground">Clean Water Wells</div>
                    <div className="text-sm text-muted-foreground">Sep 15, 2024</div>
                  </div>
                  <div className="text-lg font-semibold text-primary">₹5,000</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Badges & Impact */}
          <div className="space-y-8">
            {/* Badges */}
            <div className="card-elegant p-6">
              <h3 className="text-xl font-semibold text-foreground mb-6">
                Your Badges
              </h3>
              <div className="space-y-4">
                <div className="flex items-center space-x-4 p-4 bg-gradient-to-r from-yellow-500/10 to-orange-500/10 border border-yellow-500/20 rounded-lg">
                  <div className="badge-gold">Gold</div>
                  <div>
                    <div className="font-medium text-foreground">Super Supporter</div>
                    <div className="text-sm text-muted-foreground">Donated ₹50,000+</div>
                  </div>
                </div>
                <div className="flex items-center space-x-4 p-4 bg-gradient-to-r from-gray-400/10 to-gray-500/10 border border-gray-400/20 rounded-lg">
                  <div className="badge-silver">Silver</div>
                  <div>
                    <div className="font-medium text-foreground">Consistent Giver</div>
                    <div className="text-sm text-muted-foreground">5 campaigns supported</div>
                  </div>
                </div>
                <div className="flex items-center space-x-4 p-4 bg-gradient-to-r from-orange-600/10 to-yellow-600/10 border border-orange-600/20 rounded-lg">
                  <div className="badge-bronze">Bronze</div>
                  <div>
                    <div className="font-medium text-foreground">First Steps</div>
                    <div className="text-sm text-muted-foreground">First donation made</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Impact Updates */}
            <div className="card-elegant p-6">
              <h3 className="text-xl font-semibold text-foreground mb-6">
                Recent Impact
              </h3>
              <div className="space-y-4">
                {impactUpdates.map((update, index) => (
                  <div key={index} className="flex space-x-3 p-4 bg-muted/30 rounded-lg">
                    <img 
                      src={update.image} 
                      alt={update.campaign}
                      className="w-12 h-12 rounded-lg object-cover"
                    />
                    <div className="flex-1">
                      <div className="font-medium text-foreground text-sm mb-1">
                        {update.campaign}
                      </div>
                      <div className="text-sm text-muted-foreground mb-2">
                        {update.update}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {update.date}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Impact Map Placeholder */}
            <div className="card-elegant p-6">
              <h3 className="text-xl font-semibold text-foreground mb-4">
                Global Impact
              </h3>
              <div className="h-48 bg-muted/30 rounded-lg flex items-center justify-center">
                <div className="text-center">
                  <MapPin className="w-12 h-12 text-primary mx-auto mb-2" />
                  <div className="font-medium text-foreground">Impact Map</div>
                  <div className="text-sm text-muted-foreground">
                    Your donations reached 3 countries
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Analytics;
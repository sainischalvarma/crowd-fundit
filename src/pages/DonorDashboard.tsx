import { useState } from 'react';
import { TrendingUp, Award, User, Bell, Settings } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const DonorDashboard = () => {
  const [activeTab, setActiveTab] = useState('donations');
  const { user } = useAuth();

  const tabs = [
    { id: 'donations', label: 'My Donations', icon: User },
    { id: 'badges', label: 'Badges & Rewards', icon: Award },
    { id: 'impact', label: 'Impact Tracking', icon: TrendingUp },
    { id: 'profile', label: 'Profile Settings', icon: Settings },
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'donations':
        return <DonationsTab />;
      case 'badges':
        return <BadgesTab />;
      case 'impact':
        return <ImpactTab />;
      case 'profile':
        return <ProfileTab />;
      default:
        return <DonationsTab />;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-4xl font-bold text-foreground">
              Welcome back, {user?.name || user?.email?.split('@')[0] || 'user'}!
            </h1>
            <button 
              className="w-10 h-10 bg-card border border-border rounded-lg flex items-center justify-center hover:bg-muted transition-colors"
              title="View notifications"
              aria-label="View notifications"
            >
              <Bell className="w-5 h-5 text-muted-foreground" />
            </button>
          </div>
          <p className="text-xl text-muted-foreground">
            Your generosity has impacted 1,250+ lives across 8 campaigns.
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

const DonationsTab = () => (
  <div className="space-y-6">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
      <div className="card-elegant p-6">
        <div className="text-2xl font-bold text-primary mb-2">₹1,25,000</div>
        <div className="text-muted-foreground">Total Donated</div>
      </div>
      <div className="card-elegant p-6">
        <div className="text-2xl font-bold text-primary mb-2">8</div>
        <div className="text-muted-foreground">Campaigns Supported</div>
      </div>
      <div className="card-elegant p-6">
        <div className="text-2xl font-bold text-primary mb-2">12</div>
        <div className="text-muted-foreground">Day Streak</div>
      </div>
    </div>

    <div className="card-elegant p-6">
      <h3 className="text-xl font-semibold mb-4">Recent Donations</h3>
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center space-x-4 p-4 bg-muted/30 rounded-lg">
            <div className="w-16 h-16 rounded-lg bg-gradient-primary flex items-center justify-center text-white font-bold">
              {i === 1 ? '🏥' : i === 2 ? '☀️' : '💧'}
            </div>
            <div className="flex-1">
              <h4 className="font-medium text-foreground">
                {i === 1 ? 'AI Healthcare App' : i === 2 ? 'Solar Learning Centers' : 'Clean Water Wells'}
              </h4>
              <p className="text-sm text-muted-foreground">Sep {20 - i}, 2024</p>
              <div className="w-full mt-2">
                <progress
                  className="w-full h-2 rounded-full overflow-hidden bg-muted"
                  value={85 - i * 10}
                  max={100}
                  aria-label="Campaign progress"
                />
              </div>
            </div>
            <div className="text-right">
              <div className="font-semibold text-primary">₹{25000 - i * 5000}</div>
              <div className="text-sm text-muted-foreground">{85 - i * 10}% funded</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

function BadgesTab() {
  const badges = [
    { name: 'Gold Supporter', desc: 'Donated ₹50,000+', earned: true, type: 'gold' },
    { name: 'Silver Giver', desc: 'Donated ₹25,000+', earned: true, type: 'silver' },
    { name: 'Bronze Starter', desc: 'First donation', earned: true, type: 'bronze' },
    { name: 'Platinum Elite', desc: 'Donated ₹1,00,000+', earned: false, type: 'platinum' },
  ];

  return (
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
      {badges.map((badge) => (
        <div key={badge.name} className={`card-elegant p-6 ${badge.earned ? '' : 'opacity-50'}`}>
          <div className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center text-white font-bold text-sm mb-4 ${
            badge.type === 'gold' ? 'bg-gradient-to-r from-yellow-400 to-yellow-600' :
            badge.type === 'silver' ? 'bg-gradient-to-r from-gray-300 to-gray-500' :
            badge.type === 'bronze' ? 'bg-gradient-to-r from-orange-400 to-orange-600' :
            'bg-gradient-to-r from-purple-400 to-purple-600'
          }`}>
            {badge.type.charAt(0).toUpperCase()}
          </div>
          <h4 className="font-semibold text-foreground mb-2">{badge.name}</h4>
          <p className="text-sm text-muted-foreground">{badge.desc}</p>
          {badge.earned && (
            <div className="mt-4 text-xs text-green-600 font-medium">✓ Earned</div>
          )}
        </div>
      ))}
    </div>
  );
}

const ImpactTab = () => (
  <div className="space-y-6">
    <div className="card-elegant p-6">
      <h3 className="text-xl font-semibold mb-4">Your Impact This Month</h3>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Lives Impacted', value: '1,250+' },
          { label: 'Wells Built', value: '3' },
          { label: 'Students Helped', value: '45' },
          { label: 'Trees Planted', value: '120' },
        ].map((metric) => (
          <div key={metric.label} className="text-center p-4 bg-muted/30 rounded-lg">
            <div className="text-2xl font-bold text-primary">{metric.value}</div>
            <div className="text-sm text-muted-foreground">{metric.label}</div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const ProfileTab = () => {
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || ''
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    alert('Profile updated successfully!');
  };
  
  return (
    <div className="max-w-2xl">
      <div className="card-elegant p-6">
        <h3 className="text-xl font-semibold mb-6">Profile Information</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="fullName" className="block text-sm font-medium mb-2">Full Name</label>
            <input 
              id="fullName"
              type="text" 
              value={formData.name}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
              placeholder="Enter your full name"
              className="w-full px-3 py-2 border border-input rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="email" className="block text-sm font-medium mb-2">Email</label>
            <input 
              id="email"
              type="email" 
              value={formData.email}
              onChange={(e) => setFormData({...formData, email: e.target.value})}
              placeholder="Enter your email address"
              className="w-full px-3 py-2 border border-input rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        <div>
          <label className="block text-sm font-medium mb-2">Preferred Categories</label>
          <div className="space-y-2">
            {['Education', 'Health', 'Environment', 'Technology'].map((category) => (
              <label key={category} className="flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  className="mr-2 rounded focus:ring-2 focus:ring-primary" 
                  id={`category-${category.toLowerCase()}`}
                  defaultChecked={['Education', 'Health'].includes(category)}
                />
                <span>{category}</span>
              </label>
            ))}
          </div>
        </div>
          <button type="submit" className="btn-hero">Save Changes</button>
        </form>
      </div>
    </div>
  );
};

export default DonorDashboard;
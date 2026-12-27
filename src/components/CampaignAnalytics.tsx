import { memo } from 'react';
import { TrendingUp, Users, DollarSign, Eye } from 'lucide-react';

interface AnalyticsProps {
  views: number;
  backers: number;
  raised: number;
  goal: number;
}

const CampaignAnalytics = memo(({ views, backers, raised, goal }: AnalyticsProps) => {
  const progress = (raised / goal) * 100;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div className="bg-card p-4 rounded-lg border">
        <div className="flex items-center space-x-2">
          <Eye className="w-4 h-4 text-blue-500" />
          <span className="text-sm text-muted-foreground">Views</span>
        </div>
        <p className="text-2xl font-bold">{views.toLocaleString()}</p>
      </div>
      
      <div className="bg-card p-4 rounded-lg border">
        <div className="flex items-center space-x-2">
          <Users className="w-4 h-4 text-green-500" />
          <span className="text-sm text-muted-foreground">Backers</span>
        </div>
        <p className="text-2xl font-bold">{backers}</p>
      </div>
      
      <div className="bg-card p-4 rounded-lg border">
        <div className="flex items-center space-x-2">
          <DollarSign className="w-4 h-4 text-yellow-500" />
          <span className="text-sm text-muted-foreground">Raised</span>
        </div>
        <p className="text-2xl font-bold">${raised.toLocaleString()}</p>
      </div>
      
      <div className="bg-card p-4 rounded-lg border">
        <div className="flex items-center space-x-2">
          <TrendingUp className="w-4 h-4 text-purple-500" />
          <span className="text-sm text-muted-foreground">Progress</span>
        </div>
        <p className="text-2xl font-bold">{progress.toFixed(1)}%</p>
      </div>
    </div>
  );
});

export default CampaignAnalytics;
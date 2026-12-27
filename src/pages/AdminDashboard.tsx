import { useState } from 'react';
import { Shield, CheckCircle, XCircle, AlertTriangle, Users, DollarSign, Target, TrendingUp, Settings, FileText, BarChart3, UserCheck, CreditCard, Bell, Database, Lock, Globe, Activity } from 'lucide-react';
import { useCampaigns } from '../contexts/CampaignContext';
import { useAuth } from '../contexts/AuthContext';

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const { campaigns } = useCampaigns();
  const { user } = useAuth();

  const tabs = [
    { id: 'overview', label: 'Overview', icon: TrendingUp },
    { id: 'campaigns', label: 'Campaign Management', icon: Target },
    { id: 'users', label: 'User Management', icon: Users },
    { id: 'donations', label: 'Financial Management', icon: CreditCard },
    { id: 'analytics', label: 'Reports & Analytics', icon: BarChart3 },
    { id: 'security', label: 'Security Monitoring', icon: Shield },
    { id: 'notifications', label: 'Communications', icon: Bell },
    { id: 'system', label: 'System Management', icon: Settings },
    { id: 'admin', label: 'Admin Control', icon: Lock },
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return <OverviewTab />;
      case 'campaigns':
        return <CampaignManagementTab />;
      case 'users':
        return <UserManagementTab />;
      case 'donations':
        return <FinancialManagementTab />;
      case 'analytics':
        return <AnalyticsTab />;
      case 'security':
        return <SecurityMonitoringTab />;
      case 'notifications':
        return <CommunicationsTab />;
      case 'system':
        return <SystemManagementTab />;
      case 'admin':
        return <AdminControlTab />;
      default:
        return <OverviewTab />;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-4">Admin Dashboard</h1>
          <p className="text-xl text-muted-foreground">Complete platform management and control center.</p>
        </div>

        <div className="border-b border-border mb-8">
          <nav className="-mb-px flex space-x-8 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${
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

        {renderTabContent()}
      </div>
    </div>
  );
};

const OverviewTab = () => {
  const { campaigns } = useCampaigns();
  const activeCampaigns = campaigns.filter(c => c.status === 'active').length;
  const totalRaised = campaigns.reduce((sum, c) => sum + c.currentAmount, 0);
  const totalBackers = campaigns.reduce((sum, c) => sum + c.backersCount, 0);
  
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {[
          { label: 'Total Donations', value: `₹${totalRaised.toLocaleString()}`, icon: DollarSign, change: '+8.2%' },
          { label: 'Active Campaigns', value: activeCampaigns.toString(), icon: Target, change: '+12' },
          { label: 'Total Users', value: totalBackers.toString(), icon: Users, change: '+156' },
          { label: 'Platform Revenue', value: `₹${Math.round(totalRaised * 0.05).toLocaleString()}`, icon: TrendingUp, change: '+8.2%' },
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

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="card-elegant p-6">
          <h3 className="text-xl font-semibold mb-4">Recent Activities</h3>
          <div className="space-y-4">
            {[
              { action: 'New campaign approved', details: 'Green Park Restoration by EcoFriends', time: '2 hours ago' },
              { action: 'User verification completed', details: 'TechForYouth organization verified', time: '4 hours ago' },
              { action: 'Large donation received', details: '₹50,000 donated to Animal Shelter', time: '6 hours ago' },
            ].map((activity, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                <div>
                  <div className="font-medium text-foreground">{activity.action}</div>
                  <div className="text-sm text-muted-foreground">{activity.details}</div>
                </div>
                <span className="text-sm text-muted-foreground">{activity.time}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card-elegant p-6">
          <h3 className="text-xl font-semibold mb-4">System Alerts</h3>
          <div className="space-y-4">
            {[
              { type: 'Security', message: '3 suspicious donation patterns detected', severity: 'high' },
              { type: 'Performance', message: 'Platform response time: 1.2s avg', severity: 'medium' },
              { type: 'Growth', message: '156 new users registered today', severity: 'low' },
            ].map((alert, index) => (
              <div key={index} className="flex items-start space-x-3 p-3 bg-muted/30 rounded-lg">
                <AlertTriangle className={`w-5 h-5 mt-0.5 ${
                  alert.severity === 'high' ? 'text-destructive' :
                  alert.severity === 'medium' ? 'text-warning' :
                  'text-success'
                }`} />
                <div>
                  <div className="font-medium text-foreground">{alert.type}</div>
                  <div className="text-sm text-muted-foreground">{alert.message}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const CampaignManagementTab = () => {
  const { campaigns } = useCampaigns();
  
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-xl font-semibold">Campaign Management</h3>
        <div className="flex space-x-2">
          <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg">Add Category</button>
          <button className="px-4 py-2 border border-border rounded-lg">Export Data</button>
        </div>
      </div>

      <div className="card-elegant p-6">
        <div className="flex justify-between items-center mb-4">
          <h4 className="font-semibold">All Campaigns</h4>
          <select className="px-3 py-2 border border-border rounded-lg">
            <option>All Status</option>
            <option>Active</option>
            <option>Pending</option>
            <option>Completed</option>
            <option>Suspended</option>
          </select>
        </div>
        
        <div className="space-y-4">
          {campaigns.map((campaign) => (
            <div key={campaign.id} className="p-4 border border-border rounded-lg">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h5 className="font-medium text-foreground">{campaign.title}</h5>
                  <p className="text-sm text-muted-foreground">by {campaign.creatorName} • {campaign.category}</p>
                </div>
                <div className="flex space-x-2">
                  <button className="px-3 py-1 bg-success text-success-foreground text-sm rounded">Feature</button>
                  <button className="px-3 py-1 bg-warning text-warning-foreground text-sm rounded">Suspend</button>
                  <button className="px-3 py-1 border border-border text-sm rounded">Edit</button>
                </div>
              </div>
              <div className="flex justify-between text-sm">
                <span>Goal: ₹{campaign.goalAmount.toLocaleString()}</span>
                <span>Raised: ₹{campaign.currentAmount.toLocaleString()}</span>
                <span>Status: {campaign.status}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const UserManagementTab = () => (
  <div className="space-y-6">
    <div className="flex justify-between items-center">
      <h3 className="text-xl font-semibold">User Management</h3>
      <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg">Export Users</button>
    </div>

    <div className="grid md:grid-cols-3 gap-6">
      {[
        { role: 'Donors', count: '1,847', icon: Users, color: 'bg-blue-500' },
        { role: 'Organizers', count: '284', icon: UserCheck, color: 'bg-green-500' },
        { role: 'Pending Verification', count: '23', icon: AlertTriangle, color: 'bg-yellow-500' },
      ].map((stat) => (
        <div key={stat.role} className="card-elegant p-6">
          <div className="flex items-center space-x-3">
            <div className={`w-10 h-10 ${stat.color} rounded-lg flex items-center justify-center`}>
              <stat.icon className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-2xl font-bold">{stat.count}</div>
              <div className="text-sm text-muted-foreground">{stat.role}</div>
            </div>
          </div>
        </div>
      ))}
    </div>

    <div className="card-elegant p-6">
      <h4 className="font-semibold mb-4">Recent User Activities</h4>
      <div className="space-y-3">
        {[
          { user: 'Dr. Sarah Chen', action: 'Created campaign', status: 'verified', time: '2h ago' },
          { user: 'Tech4All Foundation', action: 'Requested verification', status: 'pending', time: '4h ago' },
          { user: 'Anonymous Donor', action: 'Donated ₹25,000', status: 'active', time: '6h ago' },
        ].map((activity, index) => (
          <div key={index} className="flex justify-between items-center p-3 bg-muted/30 rounded-lg">
            <div>
              <div className="font-medium">{activity.user}</div>
              <div className="text-sm text-muted-foreground">{activity.action}</div>
            </div>
            <div className="text-right">
              <div className={`px-2 py-1 text-xs rounded-full ${
                activity.status === 'verified' ? 'bg-success/10 text-success' :
                activity.status === 'pending' ? 'bg-warning/10 text-warning' :
                'bg-primary/10 text-primary'
              }`}>
                {activity.status}
              </div>
              <div className="text-sm text-muted-foreground mt-1">{activity.time}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const FinancialManagementTab = () => (
  <div className="space-y-6">
    <div className="flex justify-between items-center">
      <h3 className="text-xl font-semibold">Financial Management</h3>
      <div className="flex space-x-2">
        <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg">Generate Report</button>
        <button className="px-4 py-2 border border-border rounded-lg">Payment Settings</button>
      </div>
    </div>

    <div className="grid md:grid-cols-4 gap-6">
      {[
        { label: 'Total Transactions', value: '₹12,74,500', icon: CreditCard },
        { label: 'Platform Commission', value: '₹63,725', icon: DollarSign },
        { label: 'Pending Withdrawals', value: '₹2,45,000', icon: AlertTriangle },
        { label: 'Failed Transactions', value: '12', icon: XCircle },
      ].map((stat) => (
        <div key={stat.label} className="card-elegant p-6">
          <div className="flex items-center space-x-3 mb-2">
            <stat.icon className="w-8 h-8 text-primary" />
            <div className="text-2xl font-bold">{stat.value}</div>
          </div>
          <div className="text-sm text-muted-foreground">{stat.label}</div>
        </div>
      ))}
    </div>

    <div className="card-elegant p-6">
      <h4 className="font-semibold mb-4">Recent Transactions</h4>
      <div className="space-y-3">
        {[
          { donor: 'Anonymous', campaign: 'Green Park Restoration', amount: '₹5,000', status: 'success', time: '1h ago' },
          { donor: 'sainischal', campaign: 'Youth Coding Bootcamp', amount: '₹2,500', status: 'success', time: '3h ago' },
          { donor: 'nischalvarma', campaign: 'Animal Shelter', amount: '₹10,000', status: 'pending', time: '5h ago' },
        ].map((transaction, index) => (
          <div key={index} className="flex justify-between items-center p-3 border border-border rounded-lg">
            <div>
              <div className="font-medium">{transaction.donor} → {transaction.campaign}</div>
              <div className="text-sm text-muted-foreground">{transaction.time}</div>
            </div>
            <div className="text-right">
              <div className="font-semibold">{transaction.amount}</div>
              <div className={`text-sm ${
                transaction.status === 'success' ? 'text-success' :
                transaction.status === 'pending' ? 'text-warning' :
                'text-destructive'
              }`}>
                {transaction.status}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const AnalyticsTab = () => (
  <div className="space-y-8">
    <div className="flex justify-between items-center">
      <h3 className="text-xl font-semibold">Reports & Analytics</h3>
      <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg">Download Report</button>
    </div>

    <div className="grid md:grid-cols-2 gap-8">
      <div className="card-elegant p-6">
        <h4 className="font-semibold mb-4">Donation Trends</h4>
        <div className="h-64 bg-muted/30 rounded-lg flex items-center justify-center">
          <div className="text-center">
            <BarChart3 className="w-12 h-12 text-primary mx-auto mb-2" />
            <p className="text-muted-foreground">Interactive donation chart</p>
          </div>
        </div>
      </div>

      <div className="card-elegant p-6">
        <h4 className="font-semibold mb-4">Category Performance</h4>
        <div className="space-y-4">
          {[
            { category: 'Health', amount: '₹3,82,350', percentage: 30, campaigns: 15 },
            { category: 'Education', amount: '₹3,18,625', percentage: 25, campaigns: 12 },
            { category: 'Environment', amount: '₹2,55,400', percentage: 20, campaigns: 8 },
            { category: 'Technology', amount: '₹1,91,550', percentage: 15, campaigns: 6 }
          ].map((item) => (
            <div key={item.category} className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="font-medium">{item.category} ({item.campaigns} campaigns)</span>
                <span className="text-muted-foreground">{item.amount}</span>
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{width: `${item.percentage}%`}}></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

const SecurityMonitoringTab = () => (
  <div className="space-y-6">
    <div className="flex justify-between items-center">
      <h3 className="text-xl font-semibold">Security & Fraud Monitoring</h3>
      <button className="px-4 py-2 bg-destructive text-destructive-foreground rounded-lg">Emergency Lock</button>
    </div>

    <div className="grid md:grid-cols-3 gap-6">
      {[
        { label: 'Active Alerts', value: '3', icon: AlertTriangle, color: 'text-destructive' },
        { label: 'Blocked IPs', value: '127', icon: Shield, color: 'text-warning' },
        { label: 'Verified Users', value: '2,284', icon: CheckCircle, color: 'text-success' },
      ].map((stat) => (
        <div key={stat.label} className="card-elegant p-6">
          <div className="flex items-center space-x-3">
            <stat.icon className={`w-8 h-8 ${stat.color}`} />
            <div>
              <div className="text-2xl font-bold">{stat.value}</div>
              <div className="text-sm text-muted-foreground">{stat.label}</div>
            </div>
          </div>
        </div>
      ))}
    </div>

    <div className="card-elegant p-6">
      <h4 className="font-semibold mb-4">Security Alerts</h4>
      <div className="space-y-4">
        {[
          { type: 'Multiple IP Donations', severity: 'high', campaign: 'AI Healthcare App', time: '2h ago' },
          { type: 'Suspicious Withdrawal', severity: 'medium', campaign: 'Emergency Relief', time: '5h ago' },
          { type: 'Duplicate Content', severity: 'low', campaign: 'Clean Water Initiative', time: '1d ago' },
        ].map((alert, index) => (
          <div key={index} className="p-4 border border-border rounded-lg">
            <div className="flex justify-between items-start mb-2">
              <div className="flex items-center space-x-3">
                <div className={`w-3 h-3 rounded-full ${
                  alert.severity === 'high' ? 'bg-destructive' :
                  alert.severity === 'medium' ? 'bg-warning' : 'bg-success'
                }`}></div>
                <h5 className="font-medium">{alert.type}</h5>
              </div>
              <span className="text-sm text-muted-foreground">{alert.time}</span>
            </div>
            <p className="text-sm text-muted-foreground mb-2">Campaign: {alert.campaign}</p>
            <div className="flex space-x-2">
              <button className="px-3 py-1 bg-primary text-primary-foreground text-sm rounded">Investigate</button>
              <button className="px-3 py-1 border border-border text-sm rounded">Mark Safe</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const CommunicationsTab = () => (
  <div className="space-y-6">
    <div className="flex justify-between items-center">
      <h3 className="text-xl font-semibold">Notifications & Communications</h3>
      <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg">Send Announcement</button>
    </div>

    <div className="grid md:grid-cols-2 gap-6">
      <div className="card-elegant p-6">
        <h4 className="font-semibold mb-4">Broadcast Message</h4>
        <div className="space-y-4">
          <select className="w-full px-3 py-2 border border-border rounded-lg">
            <option>All Users</option>
            <option>Donors Only</option>
            <option>Organizers Only</option>
            <option>Verified Users</option>
          </select>
          <textarea 
            className="w-full px-3 py-2 border border-border rounded-lg h-32" 
            placeholder="Enter your message..."
          ></textarea>
          <div className="flex space-x-2">
            <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg">Send Email</button>
            <button className="px-4 py-2 border border-border rounded-lg">Send In-App</button>
          </div>
        </div>
      </div>

      <div className="card-elegant p-6">
        <h4 className="font-semibold mb-4">Recent Communications</h4>
        <div className="space-y-3">
          {[
            { type: 'Newsletter', recipients: '2,431 users', subject: 'Monthly Impact Report', time: '2d ago' },
            { type: 'Alert', recipients: '284 organizers', subject: 'New Policy Update', time: '1w ago' },
            { type: 'Welcome', recipients: '156 new users', subject: 'Welcome to CrowdFundIt', time: '1d ago' },
          ].map((comm, index) => (
            <div key={index} className="p-3 bg-muted/30 rounded-lg">
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-medium">{comm.subject}</div>
                  <div className="text-sm text-muted-foreground">{comm.type} • {comm.recipients}</div>
                </div>
                <span className="text-sm text-muted-foreground">{comm.time}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

const SystemManagementTab = () => (
  <div className="space-y-6">
    <div className="flex justify-between items-center">
      <h3 className="text-xl font-semibold">System Management</h3>
      <button className="px-4 py-2 bg-warning text-warning-foreground rounded-lg">Backup System</button>
    </div>

    <div className="grid md:grid-cols-2 gap-6">
      <div className="card-elegant p-6">
        <h4 className="font-semibold mb-4">Platform Configuration</h4>
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <span>Platform Name</span>
            <input className="px-3 py-1 border border-border rounded" defaultValue="CrowdFundIt" />
          </div>
          <div className="flex justify-between items-center">
            <span>Commission Rate</span>
            <input className="px-3 py-1 border border-border rounded w-20" defaultValue="5%" />
          </div>
          <div className="flex justify-between items-center">
            <span>Max Campaign Duration</span>
            <select className="px-3 py-1 border border-border rounded">
              <option>90 days</option>
              <option>120 days</option>
              <option>180 days</option>
            </select>
          </div>
          <button className="w-full px-4 py-2 bg-primary text-primary-foreground rounded-lg">Save Changes</button>
        </div>
      </div>

      <div className="card-elegant p-6">
        <h4 className="font-semibold mb-4">System Status</h4>
        <div className="space-y-3">
          {[
            { service: 'Database', status: 'online', uptime: '99.9%' },
            { service: 'Payment Gateway', status: 'online', uptime: '99.7%' },
            { service: 'Email Service', status: 'online', uptime: '99.8%' },
            { service: 'File Storage', status: 'maintenance', uptime: '98.5%' },
          ].map((service, index) => (
            <div key={index} className="flex justify-between items-center p-3 bg-muted/30 rounded-lg">
              <div className="flex items-center space-x-3">
                <div className={`w-3 h-3 rounded-full ${
                  service.status === 'online' ? 'bg-success' :
                  service.status === 'maintenance' ? 'bg-warning' : 'bg-destructive'
                }`}></div>
                <span className="font-medium">{service.service}</span>
              </div>
              <div className="text-right">
                <div className="text-sm font-medium">{service.uptime}</div>
                <div className="text-xs text-muted-foreground">{service.status}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

const AdminControlTab = () => (
  <div className="space-y-6">
    <div className="flex justify-between items-center">
      <h3 className="text-xl font-semibold">Admin Account & Control</h3>
      <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg">Add Sub-Admin</button>
    </div>

    <div className="grid md:grid-cols-2 gap-6">
      <div className="card-elegant p-6">
        <h4 className="font-semibold mb-4">Admin Profile</h4>
        <div className="space-y-4">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center">
              <Users className="w-8 h-8 text-white" />
            </div>
            <div>
              <div className="font-medium">Super Admin</div>
              <div className="text-sm text-muted-foreground">admin@crowdfundit.com</div>
            </div>
          </div>
          <div className="space-y-2">
            <button className="w-full px-4 py-2 border border-border rounded-lg text-left">Change Password</button>
            <button className="w-full px-4 py-2 border border-border rounded-lg text-left">Enable 2FA</button>
            <button className="w-full px-4 py-2 border border-border rounded-lg text-left">View Activity Log</button>
          </div>
        </div>
      </div>

      <div className="card-elegant p-6">
        <h4 className="font-semibold mb-4">Access Control</h4>
        <div className="space-y-3">
          {[
            { role: 'Super Admin', user: 'admin@crowdfundit.com', permissions: 'Full Access', status: 'active' },
            { role: 'Manager', user: 'manager@crowdfundit.com', permissions: 'Limited Access', status: 'active' },
            { role: 'Staff', user: 'staff@crowdfundit.com', permissions: 'Read Only', status: 'inactive' },
          ].map((admin, index) => (
            <div key={index} className="flex justify-between items-center p-3 border border-border rounded-lg">
              <div>
                <div className="font-medium">{admin.role}</div>
                <div className="text-sm text-muted-foreground">{admin.user}</div>
                <div className="text-xs text-muted-foreground">{admin.permissions}</div>
              </div>
              <div className="flex items-center space-x-2">
                <div className={`w-2 h-2 rounded-full ${
                  admin.status === 'active' ? 'bg-success' : 'bg-muted-foreground'
                }`}></div>
                <button className="px-2 py-1 text-xs border border-border rounded">Edit</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

export default AdminDashboard;
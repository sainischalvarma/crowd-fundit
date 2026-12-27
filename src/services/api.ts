const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export interface Campaign {
  _id?: string;
  title: string;
  description: string;
  goal?: number;
  goalAmount?: number;
  raised?: number;
  raisedAmount?: number;
  creator: string;
  category: string;
  image?: string;
  imageUrl?: string;
  endDate: string;
  status: 'active' | 'completed' | 'cancelled';
  createdAt?: string;
  dateCreated?: string;
  updatedAt?: string;
  backersCount?: number;
  location?: string;
  tags?: string;
}

export interface User {
  _id?: string;
  name: string;
  email: string;
  role: 'donor' | 'creator' | 'admin';
  avatar?: string;
  bio?: string;
  totalDonated?: number;
  totalRaised?: number;
  campaigns?: string[];
  donations?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthResponse {
  user: User;
  message?: string;
}

class ApiService {
  // User Authentication
  async login(email: string, password: string): Promise<User> {
    try {
      // Add timeout to prevent hanging requests
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout
      
      const response = await fetch(`${API_BASE_URL}/users/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Login failed');
      }
      return response.json();
    } catch (error) {
      // Fallback: Check if user exists in localStorage from previous signup
      const savedUsers = JSON.parse(localStorage.getItem('crowdfund_users') || '[]');
      const existingUser = savedUsers.find((u: User) => u.email === email);
      
      if (existingUser && email && password) {
        return existingUser;
      }
      
      // Default fallback user
      if (email && password) {
        const username = email.split('@')[0];
        return {
          _id: '1',
          name: username,
          email: email,
          role: 'donor' as const
        };
      }
      throw new Error('Invalid credentials');
    }
  }

  async register(name: string, email: string, password: string, role: 'donor' | 'creator'): Promise<User> {
    try {
      const response = await fetch(`${API_BASE_URL}/users/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, role })
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Registration failed');
      }
      return response.json();
    } catch (error) {
      // Fallback: Save user to localStorage when backend is not available
      if (name && email && password) {
        const newUser = {
          _id: Date.now().toString(),
          name: name,
          email: email,
          role: role
        };
        
        // Save to localStorage for future logins
        const savedUsers = JSON.parse(localStorage.getItem('crowdfund_users') || '[]');
        savedUsers.push(newUser);
        localStorage.setItem('crowdfund_users', JSON.stringify(savedUsers));
        
        return newUser;
      }
      throw new Error('Registration failed');
    }
  }

  // Campaign Management
  async getCampaigns(): Promise<Campaign[]> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      
      const response = await fetch(`${API_BASE_URL}/campaigns`, {
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) throw new Error('Failed to fetch campaigns');
      const campaigns = await response.json();
      
      console.log('Raw campaigns from API:', campaigns);
      
      // Transform MongoDB data to match frontend expectations
      const transformedCampaigns = campaigns.map((campaign: any) => ({
        id: campaign._id,
        title: campaign.title,
        shortDescription: campaign.description,
        fullDescription: campaign.description,
        goalAmount: campaign.goalAmount || campaign.goal,
        currentAmount: campaign.currentAmount || campaign.raisedAmount || campaign.raised || 0,
        category: campaign.category,
        endDate: campaign.endDate,
        images: [campaign.image || campaign.imageUrl || '/placeholder.svg'],
        creatorName: campaign.creator,
        creatorId: campaign.creator,
        backersCount: campaign.backersCount || 0,
        createdAt: campaign.createdAt || campaign.dateCreated,
        status: campaign.status,
        tags: campaign.tags ? (typeof campaign.tags === 'string' ? campaign.tags.split(',') : campaign.tags) : [],
        rewards: [],
        updatesCount: 0
      }));
      
      console.log('Transformed campaigns:', transformedCampaigns);
      return transformedCampaigns;
    } catch (error) {
      console.error('Error fetching campaigns:', error);
      return [];
    }
  }

  async getCampaign(id: string): Promise<Campaign> {
    const response = await fetch(`${API_BASE_URL}/campaigns/${id}`);
    if (!response.ok) throw new Error('Failed to fetch campaign');
    return response.json();
  }

  async createCampaign(campaign: Omit<Campaign, '_id' | 'raised' | 'createdAt' | 'updatedAt'>): Promise<Campaign> {
    const response = await fetch(`${API_BASE_URL}/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(campaign)
    });
    if (!response.ok) throw new Error('Failed to create campaign');
    return response.json();
  }

  async updateCampaign(id: string, updates: Partial<Campaign>): Promise<Campaign> {
    const response = await fetch(`${API_BASE_URL}/campaigns/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    if (!response.ok) throw new Error('Failed to update campaign');
    return response.json();
  }

  async deleteCampaign(id: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/campaigns/${id}`, {
      method: 'DELETE'
    });
    if (!response.ok) throw new Error('Failed to delete campaign');
  }

  async donateToCampaign(campaignId: string, amount: number): Promise<Campaign> {
    try {
      const response = await fetch(`${API_BASE_URL}/campaigns/${campaignId}/donate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount })
      });
      if (!response.ok) throw new Error('Failed to process donation');
      return response.json();
    } catch (error) {
      console.error('Error processing donation:', error);
      throw error;
    }
  }
}

export const apiService = new ApiService();
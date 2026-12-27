import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiService } from '../services/api';

const getCategoryImage = (category: string): string => {
  const categoryImages: { [key: string]: string } = {
    'Technology': 'https://images.unsplash.com/photo-1518709268805-4e9042af2176?w=500&h=300&fit=crop',
    'Games': 'https://images.unsplash.com/photo-1493711662062-fa541adb3fc8?w=500&h=300&fit=crop',
    'Environment': 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=500&h=300&fit=crop',
    'Film & Video': 'https://images.unsplash.com/photo-1489599904472-84b0e19e8b37?w=500&h=300&fit=crop',
    'Arts & Crafts': 'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=500&h=300&fit=crop',
    'Health & Fitness': 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=500&h=300&fit=crop',
    'Education': 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=500&h=300&fit=crop',
    'Charity': 'https://images.unsplash.com/photo-1559027615-cd4628902d4a?w=500&h=300&fit=crop',
    'Culture': 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500&h=300&fit=crop',
    'Health': 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1f?w=500&h=300&fit=crop'
  };
  return categoryImages[category] || 'https://images.unsplash.com/photo-1518709268805-4e9042af2176?w=500&h=300&fit=crop';
};

export interface Campaign {
  id: string;
  title: string;
  shortDescription: string;
  fullDescription: string;
  goalAmount: number;
  currentAmount: number;
  category: string;
  endDate: string;
  images: string[];
  rewards: Reward[];
  tags: string[];
  creatorId: string;
  creatorName: string;
  createdAt: string;
  status: 'active' | 'completed' | 'cancelled' | 'draft';
  backersCount: number;
  updatesCount?: number;
}

export interface Reward {
  id: string;
  title: string;
  description: string;
  amount: number;
  estimatedDelivery: string;
  limitedQuantity: boolean;
  quantity?: number;
  claimedCount: number;
}

interface CampaignContextType {
  campaigns: Campaign[];
  getUserCampaigns: (userId: string) => Campaign[];
  getCampaignById: (id: string) => Campaign | undefined;
  addCampaign: (campaign: Omit<Campaign, 'id' | 'currentAmount' | 'backersCount' | 'createdAt'>) => string;
  updateCampaign: (id: string, updates: Partial<Campaign>) => void;
  deleteCampaign: (id: string) => void;
  donateToCampaign: (campaignId: string, amount: number, donorId: string) => Promise<void>;
  refreshCampaigns: () => Promise<void>;
  loadSampleData: () => void;
  clearAllData: () => void;
  getActiveCampaigns: () => Campaign[];
  getCompletedCampaigns: () => Campaign[];
  getCampaignStats: () => { total: number; active: number; completed: number; totalRaised: number };
}

const CampaignContext = createContext<CampaignContextType | undefined>(undefined);

export const CampaignProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  // Sample campaigns with proper funding ranges and limits
  const sampleCampaigns: Campaign[] = [
    {
      id: 'sample-1',
      title: 'Revolutionary Solar Water Purifier',
      shortDescription: 'Bringing clean drinking water to rural communities using solar-powered purification technology.',
      fullDescription: 'Our innovative solar water purifier uses advanced UV sterilization and filtration to provide clean, safe drinking water without electricity. Perfect for rural communities, disaster relief, and off-grid locations.',
      goalAmount: 500000, // ₹5,00,000 - Realistic goal for technology project
      currentAmount: 287500, // ₹2,87,500 - 57.5% funded
      category: 'Technology',
      endDate: '2025-03-15', // 2 months from now
      images: [getCategoryImage('Technology')],
      rewards: [
        {
          id: 'r1',
          title: 'Early Bird Special',
          description: 'Get one water purifier at 30% discount',
          amount: 15000, // ₹15,000
          estimatedDelivery: '2025-08-01',
          limitedQuantity: true,
          quantity: 50,
          claimedCount: 23
        },
        {
          id: 'r1b',
          title: 'Standard Purifier',
          description: 'One complete solar water purifier unit',
          amount: 25000, // ₹25,000
          estimatedDelivery: '2025-09-01',
          limitedQuantity: false,
          claimedCount: 45
        }
      ],
      tags: ['technology', 'water', 'solar', 'community'],
      creatorId: 'creator-1',
      creatorName: 'Dr. Sarah Chen',
      createdAt: '2024-12-15T10:00:00Z',
      status: 'active',
      backersCount: 234,
      updatesCount: 5
    },
    {
      id: 'sample-2',
      title: 'Indie Game: Mystical Forest Adventure',
      shortDescription: 'A beautiful hand-drawn adventure game set in an enchanted forest with magical creatures.',
      fullDescription: 'Join Luna, a young forest guardian, on her quest to save the mystical forest from dark forces. Features stunning hand-drawn artwork, original soundtrack, and engaging puzzles.',
      goalAmount: 200000, // ₹2,00,000 - Realistic for indie game
      currentAmount: 152300, // ₹1,52,300 - 76% funded
      category: 'Games',
      endDate: '2025-02-28', // 1 month from now
      images: [getCategoryImage('Games')],
      rewards: [
        {
          id: 'r2',
          title: 'Digital Copy',
          description: 'Get the full game digitally on release',
          amount: 1500, // ₹1,500
          estimatedDelivery: '2025-06-01',
          limitedQuantity: false,
          claimedCount: 156
        },
        {
          id: 'r2b',
          title: 'Deluxe Edition',
          description: 'Game + soundtrack + art book + beta access',
          amount: 3500, // ₹3,500
          estimatedDelivery: '2025-06-01',
          limitedQuantity: true,
          quantity: 100,
          claimedCount: 67
        }
      ],
      tags: ['games', 'indie', 'adventure', 'art'],
      creatorId: 'creator-2',
      creatorName: 'Pixel Dreams Studio',
      createdAt: '2024-11-01T14:30:00Z',
      status: 'active',
      backersCount: 178,
      updatesCount: 8
    },
    {
      id: 'sample-3',
      title: 'Sustainable Urban Farming Kit',
      shortDescription: 'Complete hydroponic system for growing fresh vegetables in small urban spaces.',
      fullDescription: 'Transform your balcony or small space into a productive urban farm. Our kit includes everything needed for soil-free vegetable growing with minimal water usage.',
      goalAmount: 150000, // ₹1,50,000
      currentAmount: 163200, // ₹1,63,200 - 108% funded (overfunded!)
      category: 'Environment',
      endDate: '2025-02-10', // 3 weeks from now
      images: [getCategoryImage('Environment')],
      rewards: [
        {
          id: 'r3',
          title: 'Starter Kit',
          description: 'Basic hydroponic kit for beginners',
          amount: 8500, // ₹8,500
          estimatedDelivery: '2025-04-15',
          limitedQuantity: true,
          quantity: 100,
          claimedCount: 89
        },
        {
          id: 'r3b',
          title: 'Professional Kit',
          description: 'Advanced system with automated controls',
          amount: 18500, // ₹18,500
          estimatedDelivery: '2025-05-01',
          limitedQuantity: true,
          quantity: 50,
          claimedCount: 32
        }
      ],
      tags: ['environment', 'farming', 'sustainable', 'urban'],
      creatorId: 'creator-3',
      creatorName: 'GreenSpace Innovations',
      createdAt: '2024-10-20T09:15:00Z',
      status: 'active',
      backersCount: 145,
      updatesCount: 3
    },
    {
      id: 'sample-4',
      title: 'Community Art Center Revival',
      shortDescription: 'Restoring our local art center to provide creative spaces for artists and workshops for children.',
      fullDescription: 'Help us renovate the historic community art center that has been closed for 3 years. We need funds for repairs, new equipment, and program development.',
      goalAmount: 300000, // ₹3,00,000
      currentAmount: 89500, // ₹89,500 - 30% funded
      category: 'Arts & Crafts',
      endDate: '2025-04-30', // 3 months from now
      images: [getCategoryImage('Arts & Crafts')],
      rewards: [
        {
          id: 'r4',
          title: 'Thank You Card',
          description: 'Hand-painted thank you card by local artists',
          amount: 500, // ₹500
          estimatedDelivery: '2025-06-01',
          limitedQuantity: false,
          claimedCount: 45
        },
        {
          id: 'r4b',
          title: 'Art Workshop Pass',
          description: '3-month unlimited access to all workshops',
          amount: 5000, // ₹5,000
          estimatedDelivery: '2025-07-01',
          limitedQuantity: true,
          quantity: 200,
          claimedCount: 23
        }
      ],
      tags: ['arts', 'community', 'education', 'culture'],
      creatorId: 'creator-4',
      creatorName: 'Community Arts Foundation',
      createdAt: '2024-12-01T11:00:00Z',
      status: 'active',
      backersCount: 67,
      updatesCount: 2
    },
    {
      id: 'sample-5',
      title: 'Emergency Medical Equipment for Rural Clinic',
      shortDescription: 'Urgent funding needed for life-saving medical equipment in our rural healthcare clinic.',
      fullDescription: 'Our rural clinic serves 5,000+ people but lacks basic emergency equipment. Help us purchase an ambulance, oxygen concentrators, and emergency medical supplies.',
      goalAmount: 800000, // ₹8,00,000 - Higher goal for medical equipment
      currentAmount: 245000, // ₹2,45,000 - 31% funded
      category: 'Health',
      endDate: '2025-03-31', // 2.5 months from now
      images: [getCategoryImage('Health')],
      rewards: [
        {
          id: 'r5',
          title: 'Supporter Certificate',
          description: 'Official certificate of appreciation',
          amount: 1000, // ₹1,000
          estimatedDelivery: '2025-05-01',
          limitedQuantity: false,
          claimedCount: 89
        },
        {
          id: 'r5b',
          title: 'Clinic Visit & Health Checkup',
          description: 'Free comprehensive health checkup at the clinic',
          amount: 10000, // ₹10,000
          estimatedDelivery: '2025-06-01',
          limitedQuantity: true,
          quantity: 50,
          claimedCount: 12
        }
      ],
      tags: ['health', 'medical', 'emergency', 'rural'],
      creatorId: 'creator-5',
      creatorName: 'Rural Health Initiative',
      createdAt: '2024-11-15T08:30:00Z',
      status: 'active',
      backersCount: 156,
      updatesCount: 4
    }
  ];

  // Load sample campaigns immediately on mount
  useEffect(() => {
    console.log('Loading sample campaigns...');
    setCampaigns(sampleCampaigns);
    localStorage.setItem('campaigns', JSON.stringify(sampleCampaigns));
    console.log('✅ Sample campaigns loaded:', sampleCampaigns.length);
  }, []);

  // Save campaigns to localStorage whenever campaigns change
  useEffect(() => {
    localStorage.setItem('campaigns', JSON.stringify(campaigns));
  }, [campaigns]);

  const getUserCampaigns = (userId: string): Campaign[] => {
    return campaigns.filter(campaign => campaign.creatorId === userId);
  };

  const getCampaignById = (id: string): Campaign | undefined => {
    return campaigns.find(campaign => campaign.id === id);
  };

  const addCampaign = (campaignData: Omit<Campaign, 'id' | 'currentAmount' | 'backersCount' | 'createdAt'>): string => {
    const newCampaign: Campaign = {
      ...campaignData,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      currentAmount: 0,
      backersCount: 0,
      createdAt: new Date().toISOString(),
    };

    console.log('➕ Adding new campaign:', newCampaign.title);
    setCampaigns(prev => {
      const updated = [...prev, newCampaign];
      console.log('✅ Campaigns updated, total count:', updated.length);
      return updated;
    });
    return newCampaign.id;
  };

  const updateCampaign = (id: string, updates: Partial<Campaign>): void => {
    setCampaigns(prev => 
      prev.map(campaign => 
        campaign.id === id ? { ...campaign, ...updates } : campaign
      )
    );
  };

  const deleteCampaign = (id: string): void => {
    setCampaigns(prev => prev.filter(campaign => campaign.id !== id));
  };

  const donateToCampaign = async (campaignId: string, amount: number, donorId: string): Promise<void> => {
    try {
      // Try to use API first
      const updatedCampaign = await apiService.donateToCampaign(campaignId, amount);
      
      // Update local state with API response
      setCampaigns(prev => 
        prev.map(campaign => 
          campaign.id === campaignId ? {
            ...campaign,
            currentAmount: updatedCampaign.currentAmount || updatedCampaign.raised || campaign.currentAmount + amount,
            backersCount: updatedCampaign.backersCount || campaign.backersCount + 1,
            status: updatedCampaign.status || campaign.status
          } : campaign
        )
      );
      
      console.log(`✅ Donation of ${amount} processed successfully via API`);
    } catch (error) {
      console.log('API donation failed, using local fallback:', error);
      
      // Fallback to local state management
      setCampaigns(prev => 
        prev.map(campaign => {
          if (campaign.id === campaignId) {
            const newAmount = campaign.currentAmount + amount;
            const progress = (newAmount / campaign.goalAmount) * 100;
            const oldProgress = (campaign.currentAmount / campaign.goalAmount) * 100;
            
            // Determine new status based on funding and date
            let newStatus = campaign.status;
            const now = new Date();
            const endDate = new Date(campaign.endDate);
            
            if (newAmount >= campaign.goalAmount && now <= endDate) {
              newStatus = 'completed'; // Goal reached before deadline
            } else if (now > endDate) {
              newStatus = newAmount >= campaign.goalAmount ? 'completed' : 'cancelled';
            }
            
            // Check for milestones and log them
            if (progress >= 100 && oldProgress < 100) {
              console.log(`🎉 Campaign "${campaign.title}" has reached its funding goal!`);
            } else if (progress >= 75 && oldProgress < 75) {
              console.log(`🔥 Campaign "${campaign.title}" is 75% funded!`);
            } else if (progress >= 50 && oldProgress < 50) {
              console.log(`⭐ Campaign "${campaign.title}" is halfway to its goal!`);
            } else if (progress >= 25 && oldProgress < 25) {
              console.log(`🚀 Campaign "${campaign.title}" has reached 25% funding!`);
            }
            
            return {
              ...campaign,
              currentAmount: newAmount,
              backersCount: campaign.backersCount + 1,
              status: newStatus
            };
          }
          return campaign;
        })
      );
    }

    // Save donation record with more details
    const donations = JSON.parse(localStorage.getItem('donations') || '[]');
    const campaign = campaigns.find(c => c.id === campaignId);
    const newDonation = {
      id: Date.now().toString(),
      campaignId,
      campaignTitle: campaign?.title || 'Unknown Campaign',
      donorId,
      amount,
      timestamp: new Date().toISOString(),
      currency: 'INR'
    };
    localStorage.setItem('donations', JSON.stringify([...donations, newDonation]));
  };

  const refreshCampaigns = async (): Promise<void> => {
    try {
      console.log('Refreshing campaigns from database...');
      const apiCampaigns = await apiService.getCampaigns();
      if (apiCampaigns && apiCampaigns.length > 0) {
        setCampaigns(apiCampaigns);
        localStorage.setItem('campaigns', JSON.stringify(apiCampaigns));
        console.log('✅ Campaigns refreshed from database:', apiCampaigns.length);
        return;
      } else {
        console.log('No campaigns found in database, loading sample data...');
        setCampaigns(sampleCampaigns);
        localStorage.setItem('campaigns', JSON.stringify(sampleCampaigns));
      }
    } catch (error) {
      console.error('Error refreshing campaigns from API:', error);
      // Fallback to localStorage
      const savedCampaigns = localStorage.getItem('campaigns');
      if (savedCampaigns) {
        try {
          setCampaigns(JSON.parse(savedCampaigns));
        } catch (parseError) {
          console.error('Error parsing saved campaigns:', parseError);
          setCampaigns(sampleCampaigns);
        }
      } else {
        setCampaigns(sampleCampaigns);
      }
    }
  };

  const loadSampleData = (): void => {
    console.log('Loading sample data with proper funding ranges and realistic goals');
    setCampaigns(sampleCampaigns);
    localStorage.setItem('campaigns', JSON.stringify(sampleCampaigns));
    console.log('Sample data loaded:', sampleCampaigns.length, 'campaigns');
  };

  const clearAllData = (): void => {
    setCampaigns([]);
    localStorage.removeItem('campaigns');
    localStorage.removeItem('donations');
  };

  const getActiveCampaigns = (): Campaign[] => {
    const now = new Date();
    return campaigns.filter(campaign => {
      const endDate = new Date(campaign.endDate);
      return campaign.status === 'active' && 
             endDate > now && 
             campaign.currentAmount < campaign.goalAmount;
    });
  };

  const getCompletedCampaigns = (): Campaign[] => {
    return campaigns.filter(campaign => 
      campaign.status === 'completed' || 
      campaign.currentAmount >= campaign.goalAmount
    );
  };

  const getCampaignStats = () => {
    const active = getActiveCampaigns().length;
    const completed = getCompletedCampaigns().length;
    const totalRaised = campaigns.reduce((sum, campaign) => sum + campaign.currentAmount, 0);
    
    return {
      total: campaigns.length,
      active,
      completed,
      totalRaised
    };
  };

  // Auto-update campaign status based on end dates
  useEffect(() => {
    const updateExpiredCampaigns = () => {
      const now = new Date();
      setCampaigns(prev => 
        prev.map(campaign => {
          const endDate = new Date(campaign.endDate);
          if (endDate <= now && campaign.status === 'active') {
            const newStatus = campaign.currentAmount >= campaign.goalAmount ? 'completed' : 'cancelled';
            console.log(`Campaign "${campaign.title}" has ended. Status: ${newStatus}`);
            return { ...campaign, status: newStatus };
          }
          return campaign;
        })
      );
    };

    // Check every minute for expired campaigns
    const interval = setInterval(updateExpiredCampaigns, 60000);
    updateExpiredCampaigns(); // Run immediately

    return () => clearInterval(interval);
  }, [campaigns]);

  return (
    <CampaignContext.Provider value={{
      campaigns,
      getUserCampaigns,
      getCampaignById,
      addCampaign,
      updateCampaign,
      deleteCampaign,
      donateToCampaign,
      refreshCampaigns,
      loadSampleData,
      clearAllData,
      getActiveCampaigns,
      getCompletedCampaigns,
      getCampaignStats
    }}>
      {children}
    </CampaignContext.Provider>
  );
};

export const useCampaigns = () => {
  const context = useContext(CampaignContext);
  if (context === undefined) {
    throw new Error('useCampaigns must be used within a CampaignProvider');
  }
  return context;
};
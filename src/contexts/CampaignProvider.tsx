import React, { useState, useEffect } from 'react';
import { apiService } from '../services/api';
import { CampaignContext, type Campaign, type CampaignContextType } from './CampaignContext';

export const CampaignProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const refreshCampaigns = React.useCallback(async () => {
    setLoading(true);
    try {
      if (import.meta.env.MODE==='showcase') {
        setCampaigns([{
          id:'reading-room', title:'Community reading room', category:'Education',
          creatorId:'sample', creatorName:'Demo Library', images:[], rewards:[], tags:[],
          goalAmount:25000, currentAmount:14500, backersCount:24, status:'active',
          shortDescription:'Help a neighbourhood reading room buy books and desks.',
          fullDescription:'This fictional project illustrates how a campaign works. The sample budget includes books, desks and shelves for an after-school reading space.',
          createdAt:new Date(0).toISOString(),endDate:new Date(Date.now()+30*86400000).toISOString()
        }]);
      } else setCampaigns(await apiService.getCampaigns());
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refreshCampaigns(); }, [refreshCampaigns]);

  const getUserCampaigns = (userId: string): Campaign[] => {
    return campaigns.filter(campaign => campaign.creatorId === userId);
  };

  const getCampaignById = (id: string): Campaign | undefined => {
    return campaigns.find(campaign => campaign.id === id);
  };

  const addCampaign: CampaignContextType['addCampaign'] = async data => {
    const saved = await apiService.createCampaign({
      title: data.title, description: data.fullDescription, shortDescription: data.shortDescription,
      goal: data.goalAmount, goalAmount: data.goalAmount, category: data.category,
      creator: data.creatorId, creatorName: data.creatorName, endDate: data.endDate,
      image: data.images[0], images: data.images, tags: data.tags, rewards: data.rewards,
      status: 'pending'
    });
    const id = saved._id;
    if (!id) throw new Error('Missing saved campaign ID');
    return id;
  };

  const donateToCampaign = async (campaignId: string, amount: number, transactionId: string, anonymous: boolean, message: string): Promise<void> => {
    const saved = await apiService.donateToCampaign(campaignId, amount, transactionId, anonymous, message);
    const { currentAmount, backersCount, status } = saved;
    if ((status !== 'active' && status !== 'completed') || currentAmount == null || backersCount == null) throw new Error('Incomplete confirmation');
    setCampaigns(prev => prev.map(c => c.id === campaignId && currentAmount >= c.currentAmount
      ? { ...c, currentAmount, backersCount, status } : c));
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

    return () => clearInterval(interval);
  }, []);

  return (
    <CampaignContext.Provider value={{
      campaigns,
      getUserCampaigns,
      getCampaignById,
      addCampaign,
      donateToCampaign,
      refreshCampaigns,
      loading,
      loadError,
      getActiveCampaigns,
      getCompletedCampaigns,
      getCampaignStats
    }}>
      {children}
    </CampaignContext.Provider>
  );
};

import { createContext, useContext } from 'react';

export interface Campaign {
  sample?: boolean;
  id: string;
  title: string;
  shortDescription: string;
  fullDescription: string;
  goalAmount: number;
  currentAmount: number;
  category: string;
  endDate: string;
  video?:string;
  images: string[];
  rewards: Reward[];
  tags: string[];
  creatorId: string;
  creatorName: string;
  creatorPublic?: boolean;
  creatorVerified?: boolean;
  location?: string;
  evidenceReviewed?: boolean;
  createdAt: string;
  status: 'active' | 'completed' | 'cancelled' | 'expired' | 'draft';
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

export interface CampaignContextType {
  campaigns: Campaign[];
  getUserCampaigns: (userId: string) => Campaign[];
  getCampaignById: (id: string) => Campaign | undefined;
  addCampaign: (campaign: Omit<Campaign, 'id' | 'currentAmount' | 'backersCount' | 'createdAt'>) => Promise<string>;
  donateToCampaign: (campaignId: string, amount: number, transactionId: string, anonymous: boolean, message: string) => Promise<void>;
  refreshCampaigns: () => Promise<void>;
  loading: boolean;
  loadError: boolean;
  getActiveCampaigns: () => Campaign[];
  getCompletedCampaigns: () => Campaign[];
  getCampaignStats: () => { total: number; active: number; completed: number; totalRaised: number };
}

export const CampaignContext = createContext<CampaignContextType | undefined>(undefined);

export const useCampaigns = () => {
  const context = useContext(CampaignContext);
  if (context === undefined) {
    throw new Error('useCampaigns must be used within a CampaignProvider');
  }
  return context;
};
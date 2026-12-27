import { useMemo, useState } from 'react';

interface Campaign {
  id: string;
  title: string;
  category: string;
  tags: string[];
  goalAmount: number;
  raisedAmount: number;
  status: string;
}

interface FilterOptions {
  search: string;
  category: string;
  minAmount: number;
  maxAmount: number;
  status: string;
  sortBy: 'newest' | 'popular' | 'ending' | 'funded';
}

export const useCampaignFilter = (campaigns: Campaign[]) => {
  const [filters, setFilters] = useState<FilterOptions>({
    search: '',
    category: '',
    minAmount: 0,
    maxAmount: 1000000,
    status: '',
    sortBy: 'newest'
  });

  const filteredCampaigns = useMemo(() => {
    let filtered = campaigns.filter(campaign => {
      const matchesSearch = campaign.title.toLowerCase().includes(filters.search.toLowerCase()) ||
                           campaign.tags.some(tag => tag.toLowerCase().includes(filters.search.toLowerCase()));
      const matchesCategory = !filters.category || campaign.category === filters.category;
      const matchesAmount = campaign.goalAmount >= filters.minAmount && campaign.goalAmount <= filters.maxAmount;
      const matchesStatus = !filters.status || campaign.status === filters.status;

      return matchesSearch && matchesCategory && matchesAmount && matchesStatus;
    });

    // Sort campaigns
    filtered.sort((a, b) => {
      switch (filters.sortBy) {
        case 'popular':
          return b.raisedAmount - a.raisedAmount;
        case 'funded':
          return (b.raisedAmount / b.goalAmount) - (a.raisedAmount / a.goalAmount);
        default:
          return 0;
      }
    });

    return filtered;
  }, [campaigns, filters]);

  return { filteredCampaigns, filters, setFilters };
};
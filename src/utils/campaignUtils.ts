// Campaign and donation utility functions

export const DONATION_LIMITS = {
  MIN_DONATION: 100, // ₹100 minimum
  MAX_DONATION: 500000, // ₹5,00,000 maximum per donation
  MAX_TOTAL_FUNDING: 10000000, // ₹1,00,00,000 maximum total funding per campaign
};

export const CAMPAIGN_LIMITS = {
  MIN_GOAL: 10000, // ₹10,000 minimum goal
  MAX_GOAL: 10000000, // ₹1,00,00,000 maximum goal
  MIN_DURATION_DAYS: 7, // Minimum 1 week
  MAX_DURATION_DAYS: 365, // Maximum 1 year
};

// Format currency in Indian Rupees
export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

// Format large numbers with Indian numbering system
export const formatNumber = (num: number): string => {
  return new Intl.NumberFormat('en-IN').format(num);
};

// Calculate funding progress percentage
export const calculateProgress = (current: number, goal: number): number => {
  return Math.min((current / goal) * 100, 100);
};

// Check if campaign can accept more donations
export const canAcceptDonations = (campaign: any): boolean => {
  const now = new Date();
  const endDate = new Date(campaign.endDate);
  
  return (
    campaign.status === 'active' &&
    endDate > now &&
    campaign.currentAmount < DONATION_LIMITS.MAX_TOTAL_FUNDING
  );
};

// Validate donation amount
export const validateDonationAmount = (amount: number, campaign: any): { valid: boolean; error?: string } => {
  if (amount < DONATION_LIMITS.MIN_DONATION) {
    return {
      valid: false,
      error: `Minimum donation amount is ${formatCurrency(DONATION_LIMITS.MIN_DONATION)}`
    };
  }
  
  if (amount > DONATION_LIMITS.MAX_DONATION) {
    return {
      valid: false,
      error: `Maximum donation amount is ${formatCurrency(DONATION_LIMITS.MAX_DONATION)}`
    };
  }
  
  if (!canAcceptDonations(campaign)) {
    return {
      valid: false,
      error: 'This campaign is no longer accepting donations'
    };
  }
  
  const newTotal = campaign.currentAmount + amount;
  if (newTotal > DONATION_LIMITS.MAX_TOTAL_FUNDING) {
    const remaining = DONATION_LIMITS.MAX_TOTAL_FUNDING - campaign.currentAmount;
    return {
      valid: false,
      error: `Only ${formatCurrency(remaining)} more can be donated to this campaign`
    };
  }
  
  return { valid: true };
};

// Get campaign status with detailed information
export const getCampaignStatus = (campaign: any): {
  status: string;
  message: string;
  color: string;
} => {
  const now = new Date();
  const endDate = new Date(campaign.endDate);
  const progress = calculateProgress(campaign.currentAmount, campaign.goalAmount);
  
  if (campaign.status === 'cancelled') {
    return {
      status: 'Cancelled',
      message: 'This campaign has been cancelled',
      color: 'text-red-600'
    };
  }
  
  if (progress >= 100) {
    return {
      status: 'Successful',
      message: 'Funding goal achieved!',
      color: 'text-green-600'
    };
  }
  
  if (endDate <= now) {
    return {
      status: 'Ended',
      message: 'Campaign has ended',
      color: 'text-gray-600'
    };
  }
  
  const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  
  if (daysLeft <= 3) {
    return {
      status: 'Urgent',
      message: `Only ${daysLeft} day${daysLeft !== 1 ? 's' : ''} left!`,
      color: 'text-red-600'
    };
  }
  
  if (daysLeft <= 7) {
    return {
      status: 'Ending Soon',
      message: `${daysLeft} days remaining`,
      color: 'text-orange-600'
    };
  }
  
  return {
    status: 'Active',
    message: `${daysLeft} days remaining`,
    color: 'text-green-600'
  };
};

// Get suggested donation amounts based on campaign goal
export const getSuggestedDonations = (goalAmount: number): number[] => {
  const suggestions = [
    Math.max(DONATION_LIMITS.MIN_DONATION, Math.floor(goalAmount * 0.001)), // 0.1%
    Math.max(DONATION_LIMITS.MIN_DONATION, Math.floor(goalAmount * 0.005)), // 0.5%
    Math.max(DONATION_LIMITS.MIN_DONATION, Math.floor(goalAmount * 0.01)),  // 1%
    Math.max(DONATION_LIMITS.MIN_DONATION, Math.floor(goalAmount * 0.02)),  // 2%
  ];
  
  // Remove duplicates and ensure they're within limits
  return [...new Set(suggestions)]
    .filter(amount => amount <= DONATION_LIMITS.MAX_DONATION)
    .sort((a, b) => a - b);
};

// Calculate days remaining
export const getDaysRemaining = (endDate: string): number => {
  const end = new Date(endDate);
  const now = new Date();
  const diffTime = end.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
};

// Check if campaign is trending (high activity in recent days)
export const isTrending = (campaign: any): boolean => {
  const createdDate = new Date(campaign.createdAt);
  const now = new Date();
  const daysSinceCreated = (now.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24);
  
  // Consider trending if it has good backing rate
  const backingRate = campaign.backersCount / Math.max(daysSinceCreated, 1);
  return backingRate > 5; // More than 5 backers per day on average
};
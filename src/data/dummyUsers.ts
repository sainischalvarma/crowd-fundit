export const donors = [
  {
    id: 1,
    name: "Priya Sharma",
    email: "priya.sharma@gmail.com",
    totalDonated: 125000,
    campaignsSupported: 8,
    badges: ["bronze", "silver", "gold"],
    donations: [
      { campaignId: 1, amount: 5000, date: "2025-01-20" },
      { campaignId: 2, amount: 15000, date: "2025-01-18" },
      { campaignId: 3, amount: 2500, date: "2025-01-15" },
      { campaignId: 4, amount: 25000, date: "2025-01-10" }
    ],
    streakDays: 12,
    preferredCategories: ["Education", "Health"],
    location: "Mumbai, India"
  },
  {
    id: 2,
    name: "Rajesh Kumar",
    email: "rajesh.k@outlook.com",
    totalDonated: 89500,
    campaignsSupported: 15,
    badges: ["bronze", "silver"],
    donations: [
      { campaignId: 1, amount: 3000, date: "2025-01-19" },
      { campaignId: 6, amount: 8000, date: "2025-01-12" },
      { campaignId: 3, amount: 1500, date: "2025-01-08" }
    ],
    streakDays: 7,
    preferredCategories: ["Environment", "Social"],
    location: "Delhi, India"
  },
  {
    id: 3,
    name: "Anita Desai",
    email: "anita.desai@yahoo.com",
    totalDonated: 234700,
    campaignsSupported: 22,
    badges: ["bronze", "silver", "gold", "platinum"],
    donations: [
      { campaignId: 2, amount: 45000, date: "2025-01-21" },
      { campaignId: 4, amount: 75000, date: "2025-01-14" }
    ],
    streakDays: 28,
    preferredCategories: ["Technology", "Education"],
    location: "Bangalore, India"
  }
];

export const creators = [
  {
    id: 1,
    name: "WaterForAll Foundation",
    email: "contact@waterforall.org",
    campaigns: [1],
    totalRaised: 189500,
    activeCampaigns: 1,
    location: "Pune, India",
    verified: true
  },
  {
    id: 2,
    name: "BrightFuture Education",
    email: "info@brightfuture.edu",
    campaigns: [2],
    totalRaised: 156700,
    activeCampaigns: 1,
    location: "Chennai, India",
    verified: true
  },
  {
    id: 3,
    name: "MedTech Innovations",
    email: "team@medtech.in",
    campaigns: [4],
    totalRaised: 267800,
    activeCampaigns: 1,
    location: "Hyderabad, India",
    verified: false
  }
];

export const adminData = {
  totalDonations: 1274500,
  activeCampaigns: 5,
  completedCampaigns: 1,
  totalDonors: 892,
  totalCreators: 67,
  platformCommission: 63725, // 5% of total donations
  pendingApprovals: 3,
  flaggedActivities: [
    { type: "Multiple donations same IP", campaign: "AI Healthcare App", severity: "medium" },
    { type: "Suspicious withdrawal request", creator: "Unknown Creator", severity: "high" },
    { type: "Identical campaign descriptions", campaigns: ["Campaign A", "Campaign B"], severity: "low" }
  ]
};
import defaultImage from '../assets/hero-crowdfunding.jpg';
const configuredApi = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const API_BASE_URL = import.meta.env.MODE === "hosted" || import.meta.env.MODE === "demo" || import.meta.env.DEV && /^http:\/\/(localhost|127\.0\.0\.1):5000\/api\/?$/.test(configuredApi)
  ? '/api' : configuredApi;

function mediaUrl(src:string){
  return src.startsWith('/api/campaigns/')?API_BASE_URL+src.slice(4):src;
}
function request(url: string, init?: RequestInit) {
  return fetch(url, { ...init, credentials: 'include' });
}

export interface Campaign {
  _id?: string;
  title: string;
  description: string;
  goal?: number;
  goalAmount?: number;
  currentAmount?: number;
  creatorName?: string;
  creatorPublic?: boolean;
  creatorVerified?: boolean;
  shortDescription?: string;
  video?:string;
  images?: string[];
  rewards?: unknown[];
  raised?: number;
  raisedAmount?: number;
  creator: string;
  category: string;
  image?: string;
  imageUrl?: string;
  endDate: string;
  revisions?:{title:string;description:string;at:string}[];
  note?: string;
  status: 'pending' | 'rejected' | 'paused' | 'active' | 'completed' | 'expired' | 'cancelled';
  createdAt?: string;
  dateCreated?: string;
  updatedAt?: string;
  backersCount?: number;
  location?: string;
  evidenceReviewed?: boolean;
  evidenceUntil?: string;
  tags?: string | string[];
}

export interface User {
  _id?: string;
  name: string;
  email?: string;
  phone?: string;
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

export interface Contribution {
  thanks?: string;
  anonymous?: boolean;
  _id: string;
  transactionId: string;
  amount: number;
  createdAt: string;
  campaign: { _id: string; title: string; category: string } | null;
}

export interface AuthResponse {
  user: User;
  message?: string;
}

export interface SignInOptions {
  liveSms?: boolean;
  liveEmail?: boolean;
  demo: boolean;
  channels: ('email'|'sms')[];
  googleClientId: string;
}
export type IdentityResult = User | { ticket: string };
export interface CodeRequest { challenge: string; preview?: string; expiresIn: number; retryAfter: number }

export async function identity<T>(path: string, body?: object): Promise<T> {
  const response=await request(API_BASE_URL+'/identity/'+path, body ? {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  } : undefined);
  if (!response.ok) {
    const details=await response.json().catch(()=>null);
    const messages: Record<number,string>={
      400:'Check the details and try again.',
      401:'Verification failed or expired. Check your code or start again.',
      403:path==='link/google'?'Use the Gmail or Workspace account matching your profile.':details?.reason==='use_google'?'Sign in with Google for this account.':details?.reason==='use_email'?'Use an email code for this Google address.':'Use your password to sign in to this account.',
      409:path==='send'||path==='link/send'?'Delivery settings changed. No code was sent. Refresh the page and try again.':'This contact is already in use. Sign in with the original method.',
      429:'Too many attempts. Please wait before trying again.',
      503:'This method is unavailable. Try another sign-in option.'
    };
    throw new Error(messages[response.status] || 'Unable to sign in. Please try again.');
  }
  return response.json();
}

class ApiService {
  // User Authentication
  private async authenticate(action: string, data?: object): Promise<User> {
    const response = await request(API_BASE_URL + '/users/' + action, data ? {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    } : undefined);
    if (!response.ok) throw new Error('Authentication failed');
    return response.json();
  }

  login(email: string, password: string, remember = false) {
    return this.authenticate('login', { email, password, remember });
  }

  register(name: string, email: string, password: string, role: 'donor' | 'creator') {
    return this.authenticate('register', { name, email, password, role });
  }

  currentUser() {
    return this.authenticate('me');
  }

  async logout() {
    const response = await request(API_BASE_URL + '/users/logout', { method: 'POST' });
    if (!response.ok) throw new Error('Logout failed');
  }

  async submissions(admin: boolean): Promise<Campaign[]> {
    const response = await request(API_BASE_URL + '/campaigns/' + (admin ? 'queue' : 'mine'));
    if (!response.ok) throw new Error('Unable to load submissions');
    return response.json();
  }

  async decide(id: string, decision: 'approve' | 'reject', note: string, review:{revision:string;snapshot:string;acknowledged:boolean}) {
    const response = await request(API_BASE_URL + '/campaigns/' + id + '/review', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, note, ...review })
    });
    if (!response.ok) throw new Error('Review failed');
  }

  async getCampaigns() {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      
      const campaigns:Campaign[]=[];
      try{
        for(let page=1; ;page++){
          const response=await request(API_BASE_URL+'/campaigns?page='+page,{signal:controller.signal});
          if(!response.ok)throw new Error('Failed to fetch campaigns');
          const batch=await response.json();
          if(Array.isArray(batch)){campaigns.push(...batch);break;}
          campaigns.push(...batch.rows);
          if(!batch.more)break;
        }
      }finally{clearTimeout(timeoutId);}
      // Transform MongoDB data to match frontend expectations
      const transformedCampaigns = campaigns.map((campaign: any) => ({
        id: campaign._id,
        video:campaign.video,
        title: campaign.title,
        shortDescription: campaign.shortDescription || campaign.description,
        fullDescription: campaign.description,
        goalAmount: campaign.goalAmount || campaign.goal,
        currentAmount: Math.max(campaign.currentAmount || 0, campaign.raised || 0),
        category: campaign.category,
        endDate: campaign.endDate,
        images: campaign.images?.length ? campaign.images.map(mediaUrl) : [campaign.image || campaign.imageUrl || defaultImage],
        location: campaign.location, evidenceReviewed: campaign.evidenceReviewed,
        creatorPublic: campaign.creatorPublic === true,
        creatorVerified: campaign.creatorVerified === true,
        creatorName: campaign.creatorName || campaign.creator,
        creatorId: campaign.creator,
        backersCount: campaign.backersCount || 0,
        createdAt: campaign.createdAt || campaign.dateCreated,
        status: campaign.status,
        tags: campaign.tags ? (typeof campaign.tags === 'string' ? campaign.tags.split(',') : campaign.tags) : [],
        rewards: campaign.rewards || [],
        updatesCount: 0
      }));
      
      return transformedCampaigns;
    } catch (error) {
      console.error('Error fetching campaigns:', error);
      throw error;
    }
  }

  async getCampaign(id: string): Promise<Campaign> {
    const response = await request(`${API_BASE_URL}/campaigns/${id}`);
    if (!response.ok) throw new Error('Failed to fetch campaign');
    return response.json();
  }

  async createCampaign(campaign: Omit<Campaign, '_id' | 'raised' | 'createdAt' | 'updatedAt'>): Promise<Campaign> {
    const response = await request(`${API_BASE_URL}/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(campaign)
    });
    if (!response.ok) throw new Error('Failed to create campaign');
    return response.json();
  }

  async updateCampaign(id: string, updates: Partial<Campaign>): Promise<Campaign> {
    const response = await request(`${API_BASE_URL}/campaigns/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    if (!response.ok) throw new Error('Failed to update campaign');
    return response.json();
  }

  async deleteCampaign(id: string): Promise<void> {
    const response = await request(`${API_BASE_URL}/campaigns/${id}`, {
      method: 'DELETE'
    });
    if (!response.ok) throw new Error('Failed to delete campaign');
  }

  async saveName(id: string, name: string): Promise<User> {
    const response = await request(API_BASE_URL + '/users/' + id, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name })
    });
    if (!response.ok) throw new Error('Profile update failed');
    return response.json();
  }

  async contributions(): Promise<Contribution[]> {
    const response = await request(API_BASE_URL + '/users/me/donations');
    if (!response.ok) throw new Error('Could not load donation history');
    return response.json();
  }

  async donateToCampaign(campaignId: string, amount: number, transactionId: string, anonymous: boolean, message: string): Promise<Campaign> {
    try {
      const response = await request(`${API_BASE_URL}/campaigns/${campaignId}/donate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, transactionId, anonymous, message })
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

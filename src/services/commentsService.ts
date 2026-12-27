export interface Comment {
  id: string;
  campaignId: string;
  userId: string;
  userName: string;
  content: string;
  createdAt: string;
  likes: number;
}

export interface CampaignUpdate {
  id: string;
  campaignId: string;
  title: string;
  content: string;
  createdAt: string;
  likesCount: number;
}

export const addComment = (campaignId: string, userId: string, userName: string, content: string): string => {
  const comment: Comment = {
    id: `COMMENT_${Date.now()}`,
    campaignId,
    userId,
    userName,
    content,
    createdAt: new Date().toISOString(),
    likes: 0
  };
  
  const comments = JSON.parse(localStorage.getItem('comments') || '[]');
  comments.unshift(comment);
  localStorage.setItem('comments', JSON.stringify(comments));
  
  return comment.id;
};

export const getCampaignComments = (campaignId: string): Comment[] => {
  const comments = JSON.parse(localStorage.getItem('comments') || '[]');
  return comments.filter((c: Comment) => c.campaignId === campaignId);
};

export const addCampaignUpdate = (campaignId: string, title: string, content: string): string => {
  const update: CampaignUpdate = {
    id: `UPDATE_${Date.now()}`,
    campaignId,
    title,
    content,
    createdAt: new Date().toISOString(),
    likesCount: 0
  };
  
  const updates = JSON.parse(localStorage.getItem('campaign_updates') || '[]');
  updates.unshift(update);
  localStorage.setItem('campaign_updates', JSON.stringify(updates));
  
  return update.id;
};

export const getCampaignUpdates = (campaignId: string): CampaignUpdate[] => {
  const updates = JSON.parse(localStorage.getItem('campaign_updates') || '[]');
  return updates.filter((u: CampaignUpdate) => u.campaignId === campaignId);
};
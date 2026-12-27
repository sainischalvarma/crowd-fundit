// Notification Service for email and push notifications
export interface Notification {
  id: string;
  userId: string;
  type: 'donation' | 'milestone' | 'goal_reached' | 'campaign_update' | 'verification' | 'system';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  actionUrl?: string;
  metadata?: Record<string, any>;
}

export interface EmailTemplate {
  subject: string;
  body: string;
  type: 'donation_received' | 'milestone_reached' | 'goal_completed' | 'campaign_approved';
}

// Mock notification storage
const getNotifications = (): Notification[] => {
  return JSON.parse(localStorage.getItem('notifications') || '[]');
};

const saveNotifications = (notifications: Notification[]) => {
  localStorage.setItem('notifications', JSON.stringify(notifications));
};

// Create notification
export const createNotification = (
  userId: string,
  type: Notification['type'],
  title: string,
  message: string,
  actionUrl?: string,
  metadata?: Record<string, any>
): string => {
  const notification: Notification = {
    id: `NOTIF_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    userId,
    type,
    title,
    message,
    read: false,
    createdAt: new Date().toISOString(),
    actionUrl,
    metadata
  };
  
  const notifications = getNotifications();
  notifications.unshift(notification);
  saveNotifications(notifications);
  
  return notification.id;
};

// Get user notifications
export const getUserNotifications = (userId: string): Notification[] => {
  const notifications = getNotifications();
  return notifications.filter(n => n.userId === userId);
};

// Mark notification as read
export const markAsRead = (notificationId: string): void => {
  const notifications = getNotifications();
  const updated = notifications.map(n => 
    n.id === notificationId ? { ...n, read: true } : n
  );
  saveNotifications(updated);
};

// Send donation notification
export const sendDonationNotification = (creatorId: string, donorName: string, amount: number, campaignTitle: string) => {
  createNotification(
    creatorId,
    'donation',
    'New Donation Received!',
    `${donorName} donated ₹${amount} to your campaign "${campaignTitle}"`,
    '/creator-dashboard',
    { amount, campaignTitle, donorName }
  );
};

// Send milestone notification
export const sendMilestoneNotification = (creatorId: string, campaignTitle: string, percentage: number) => {
  createNotification(
    creatorId,
    'milestone',
    'Milestone Reached!',
    `Your campaign "${campaignTitle}" has reached ${percentage}% of its goal!`,
    '/creator-dashboard',
    { campaignTitle, percentage }
  );
};

// Send goal completion notification
export const sendGoalCompletedNotification = (creatorId: string, campaignTitle: string) => {
  createNotification(
    creatorId,
    'goal_reached',
    'Goal Completed! 🎉',
    `Congratulations! Your campaign "${campaignTitle}" has reached its funding goal!`,
    '/creator-dashboard',
    { campaignTitle }
  );
};

// Mock email service
export const sendEmail = async (to: string, template: EmailTemplate): Promise<boolean> => {
  // Simulate email sending delay
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  console.log(`Email sent to ${to}: ${template.subject}`);
  return true;
};
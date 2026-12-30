// Payment Service for handling UPI, Razorpay, and Stripe integrations
export interface PaymentMethod {
  id: string;
  name: string;
  type: 'upi' | 'razorpay' | 'stripe' | 'card';
  icon: string;
}

export interface PaymentRequest {
  amount: number;
  campaignId: string;
  donorId: string;
  method: PaymentMethod;
  currency?: string;
}

export interface PaymentResponse {
  success: boolean;
  transactionId?: string;
  error?: string;
  receipt?: string;
}

export const paymentMethods: PaymentMethod[] = [
  { id: 'upi', name: 'UPI Payment', type: 'upi', icon: '📱' },
  { id: 'razorpay', name: 'Razorpay', type: 'razorpay', icon: '💳' },
  { id: 'stripe', name: 'Stripe', type: 'stripe', icon: '💰' },
  { id: 'card', name: 'Credit/Debit Card', type: 'card', icon: '💳' }
];

// Mock payment processing - replace with actual payment gateway integration
export const processPayment = async (request: PaymentRequest): Promise<PaymentResponse> => {
  // Simulate payment processing delay
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  return {
    success: true,
    transactionId: 'DEMO-' + crypto.randomUUID(),
    receipt: 'Demo contribution of ₹' + request.amount
  };
};

// Generate payment receipt
export const generateReceipt = (transactionId: string, amount: number, campaignTitle: string) => {
  return {
    id: transactionId,
    amount,
    campaignTitle,
    timestamp: new Date().toISOString(),
    status: 'completed'
  };
};
import { useState } from 'react';
import { X, CreditCard, Smartphone, DollarSign } from 'lucide-react';
import { processPayment, paymentMethods, PaymentMethod } from '../services/paymentService';
import { useCampaigns } from '../contexts/CampaignContext';
import { useAuth } from '../contexts/AuthContext';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  campaignId: string;
  campaignTitle: string;
}

const PaymentModal = ({ isOpen, onClose, campaignId, campaignTitle }: PaymentModalProps) => {
  const [amount, setAmount] = useState('');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(paymentMethods[0]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [transactionId, setTransactionId] = useState('');
  
  const { donateToCampaign } = useCampaigns();
  const { user } = useAuth();

  const handlePayment = async () => {
    if (!amount || !user) return;
    
    setIsProcessing(true);
    
    try {
      const response = await processPayment({
        amount: parseInt(amount),
        campaignId,
        donorId: user.id,
        method: selectedMethod
      });
      
      if (response.success && response.transactionId) {
        await donateToCampaign(campaignId, parseInt(amount), user.id);
        setTransactionId(response.transactionId);
        setShowSuccess(true);
      }
    } catch (error) {
      console.error('Payment failed:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const resetModal = () => {
    setAmount('');
    setShowSuccess(false);
    setTransactionId('');
    setIsProcessing(false);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-semibold">Support This Campaign</h3>
          <button onClick={resetModal} className="text-gray-500 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {showSuccess ? (
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <DollarSign className="w-8 h-8 text-green-600" />
            </div>
            <h4 className="text-lg font-semibold text-green-600 mb-2">Payment Successful!</h4>
            <p className="text-gray-600 mb-4">Thank you for supporting {campaignTitle}</p>
            <p className="text-sm text-gray-500 mb-6">Transaction ID: {transactionId}</p>
            <button onClick={resetModal} className="btn-hero">
              Continue
            </button>
          </div>
        ) : (
          <>
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">Donation Amount (₹)</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Enter amount"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="1"
              />
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium mb-3">Payment Method</label>
              <div className="space-y-2">
                {paymentMethods.map((method) => (
                  <button
                    key={method.id}
                    onClick={() => setSelectedMethod(method)}
                    className={`w-full p-3 border rounded-lg flex items-center space-x-3 transition-colors ${
                      selectedMethod.id === method.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-300 hover:border-gray-400'
                    }`}
                  >
                    <span className="text-xl">{method.icon}</span>
                    <span className="font-medium">{method.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex space-x-3">
              <button
                onClick={resetModal}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                disabled={isProcessing}
              >
                Cancel
              </button>
              <button
                onClick={handlePayment}
                disabled={!amount || isProcessing}
                className="flex-1 btn-hero disabled:opacity-50"
              >
                {isProcessing ? 'Processing...' : `Donate ₹${amount || '0'}`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default PaymentModal;
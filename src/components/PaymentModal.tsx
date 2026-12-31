import { usePlatform } from '../services/operations';
import { useEffect, useRef, useState } from 'react';
import { X, Check, Info } from 'lucide-react';
import { processPayment, paymentMethods, PaymentMethod } from '../services/paymentService';
import { useCampaigns } from '../contexts/CampaignContext';
import { useRecords } from '../services/operations';
import { useAuth } from '../contexts/AuthContext';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  campaignId: string;
  campaignTitle: string;
  campaignImage: string;
}

const PaymentModal = ({ isOpen, onClose, campaignId, campaignTitle, campaignImage }: PaymentModalProps) => {
  const minimum=usePlatform()?.minimum??1;
  const defaults=useRecords<{anonymous:boolean}>('/profile/preferences',isOpen);
  const [choice,setAnonymous] = useState<boolean>();
  const anonymous=choice??defaults.data?.anonymous??true;
  const [message,setMessage] = useState('');
  const [amount, setAmount] = useState('');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(paymentMethods[0]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [transactionId, setTransactionId] = useState('');
  
  const { donateToCampaign } = useCampaigns();
  const { user } = useAuth();

  const [errorMessage, setErrorMessage] = useState('');
  const handlePayment = async () => {
    if (!user || isProcessing) return;
    setErrorMessage('');
    if (!Number.isSafeInteger(Number(amount)) || Number(amount) < minimum) {
      setErrorMessage('Enter a whole number at or above the minimum.');
      return;
    }
    
    setIsProcessing(true);
    
    try {
      const response = await processPayment({
        amount: Number(amount),
        campaignId,
        donorId: user.id,
        method: selectedMethod
      });
      
      if (response.success && response.transactionId) {
        await donateToCampaign(campaignId, Number(amount), response.transactionId, anonymous, message);
        setTransactionId(response.transactionId);
        setShowSuccess(true);
      } else {
        setErrorMessage("Simulation failed. No contribution recorded.");
      }
    } catch {
      setErrorMessage('Unable to confirm. Refresh the campaign before trying again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const resetModal = () => {
    setErrorMessage('');
    setSelectedMethod(paymentMethods[0]);
    setAmount('');setAnonymous(undefined);setMessage('');
    setShowSuccess(false);
    setTransactionId('');
    setIsProcessing(false);
    onClose();
  };

  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    setAnonymous(undefined);
    const node=dialog.current;
    node?.showModal();
    return () => node?.close();
  },[isOpen,user?.id]);
  const done = useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if(showSuccess) {
      done.current?.focus();
      dialog.current?.scrollTo(0,0);
    }
  },[showSuccess]);
  if (!isOpen) return null;
  const valid = Number.isSafeInteger(Number(amount)) && Number(amount)>=minimum;
  const formatted = valid ? '₹'+Number(amount).toLocaleString('en-IN') : '—';
  return (
    <dialog className="payment checkout" ref={dialog} aria-labelledby="payment-title"
      onCancel={event=>{event.preventDefault();if(!isProcessing)resetModal();}}>
      <div className="flex justify-between items-center mb-3">
        <div className="eyebrow">Practice checkout</div>
        <button className="icon-btn" aria-label="Close" disabled={isProcessing} onClick={resetModal}><X size={19}/></button>
      </div>
      <h2 id="payment-title">{showSuccess?'Contribution recorded':'Support this campaign'}</h2>
      <div className="checkout-campaign">
        <img src={campaignImage} alt="" onError={e=>{e.currentTarget.hidden=true;}}/>
        <strong>{campaignTitle}</strong>
      </div>
      <div className="notice"><Info size={17}/>Demo only. No money will be transferred.</div>
      {showSuccess ? (
        <div className="text-center" role="status">
          <div className="success-check"><Check size={35}/></div>
          <strong className="text-3xl">{formatted}</strong>
          <p className="mt-2">Thank you for supporting this campaign.</p>
          <p className="my-5 text-xs break-all text-muted-foreground">Reference · {transactionId}</p>
          <button className="btn-hero w-full" ref={done} onClick={resetModal}>Done</button>
        </div>
      ) : (
        <form onSubmit={e=>{e.preventDefault();void handlePayment();}}>
          <fieldset disabled={isProcessing}>
            <legend>Choose an amount · Minimum ₹{minimum}</legend>
            <div className="preset">
              {[100,500,1000,2500].filter(n=>n>=minimum).map(n=><button type="button" aria-pressed={Number(amount)===n}
                key={n} onClick={()=>{setAmount(String(n));setErrorMessage('');}}>₹{n.toLocaleString('en-IN')}</button>)}
            </div>
            <label>Amount in rupees
              <input type="number" min={minimum} required step="1" inputMode="numeric" placeholder="Custom amount"
                value={amount} onChange={e=>setAmount(e.target.value)}/>
            </label>
            <label>Simulated method
              <select value={selectedMethod.id} onChange={e=>setSelectedMethod(paymentMethods.find(m=>m.id===e.target.value) || paymentMethods[0])}>
                {paymentMethods.map(method=><option value={method.id} key={method.id}>{method.name}</option>)}
              </select>
            </label>
            <label>Message for the creator (optional)
              <input type="text" placeholder="Write a note of encouragement" maxLength={300} value={message} onChange={e=>setMessage(e.target.value)}/>
            </label>
            <label className="checkout-privacy"><input type="checkbox" disabled={defaults.isLoading} checked={anonymous} onChange={e=>setAnonymous(e.target.checked)}/> Hide my name from the creator</label>
          </fieldset>
          {errorMessage && <p className="text-destructive my-4" role="alert">{errorMessage}</p>}
          <div className="checkout-total" aria-live="polite">
            <span>Demo contribution</span><strong>{formatted}</strong>
          </div>
          <button className="w-full btn-hero" disabled={isProcessing || !valid}>
            {isProcessing?'Recording…':'Confirm demo contribution'}
          </button>
        </form>
      )}
    </dialog>
  );
};
export default PaymentModal;

import { usePlatform } from '../services/operations';
import { EvidenceFields } from '../components/CampaignEvidence';
import { uploadEvidence, validateEvidence } from '../services/evidence';
import './creation.css';
import {Story} from '../components/Story';
import StoryCoach from '../components/StoryCoach';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, ArrowRight, Upload, X, Plus, Eye, Save } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCampaigns } from '../contexts/CampaignContext';

interface Reward {
  id: string;
  title: string;
  description: string;
  amount: string;
  estimatedDelivery: string;
  limitedQuantity: boolean;
  quantity: string;
  claimedCount?: number;
}

interface FormData {
  title: string;
  shortDescription: string;
  fullDescription: string;
  category: string;
  goalAmount: string;
  endDate: string;
  video?:string;
  images: File[];
  tags: string[];
  rewards: Reward[];
}

const CreateCampaign: React.FC = () => {
  const navigate = useNavigate();
  const evidence = React.useRef<HTMLFormElement>(null);
  const { user } = useAuth();
  const { addCampaign } = useCampaigns();
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newTag, setNewTag] = useState('');
  
  const [formData, setFormData] = useState<FormData>({
    title: '',
    shortDescription: '',
    fullDescription: '',
    category: '',
    goalAmount: '',
    endDate: '',
    images: [],
    tags: [],
    rewards: []
  });

  const draftKey = 'campaign-draft-' + user?.id;
  const [draftNotice, setDraftNotice] = useState('');
  const [hasDraft, setHasDraft] = useState(() => {
    try { return !!localStorage.getItem(draftKey); } catch { return false; }
  });
  const [protectedDraft,setProtectedDraft]=useState(hasDraft);
  const finished=React.useRef(false);
  const [previewStory,setPreviewStory]=useState(false);
  const [previews,setPreviews]=useState<string[]>([]);
  React.useEffect(()=>{
    const urls=formData.images.map(file=>URL.createObjectURL(file));
    setPreviews(urls);
    return ()=>urls.forEach(url=>URL.revokeObjectURL(url));
  },[formData.images]);
  React.useEffect(()=>{
    if(!user||protectedDraft||finished.current||isSubmitting||!(formData.title||formData.shortDescription||formData.fullDescription||formData.rewards.length))return;
    const persist=()=>{
      if(finished.current)return;
      try{
        localStorage.setItem(draftKey,JSON.stringify({...formData,images:[]}));
        setHasDraft(true);
        setDraftNotice('Autosaved on this device · Photos and private files excluded');
      }catch{setDraftNotice('Browser storage unavailable. Your draft was not saved.');}
    };
    const timer=window.setTimeout(persist,650);
    window.addEventListener('pagehide',persist);
    return ()=>{clearTimeout(timer);window.removeEventListener('pagehide',persist);};
  },[formData,protectedDraft,draftKey,user,isSubmitting]);
  function saveDraft() {
    if(protectedDraft&&!window.confirm('Replace the previous draft on this device?'))return;
    setProtectedDraft(false);
    try {
      localStorage.setItem(draftKey, JSON.stringify({...formData, images:[]}));
      setHasDraft(true);
      setDraftNotice('Draft saved on this device. Reattach photos when you resume.');
    } catch { setDraftNotice('Browser storage unavailable. Your draft was not saved.'); }
  }
  function resumeDraft() {
    try {
      const draft = JSON.parse(localStorage.getItem(draftKey) || 'null');
      if (!draft || !Array.isArray(draft.rewards) || !Array.isArray(draft.tags)) throw new Error();
      setProtectedDraft(false);
      setFormData({...draft, images:[]});
      changeStep(1);
      setDraftNotice('Draft loaded. Reattach your photos before submitting.');
    } catch { setDraftNotice('Could not load the saved draft.'); }
  }

  const steps = [
    { number: 1, title: 'Basics', description: 'Set your goal' },
    { number: 2, title: 'Story', description: 'Add photos and details' },
    { number: 3, title: 'Rewards', description: 'Optional thank-you gifts' },
    { number: 4, title: 'Review', description: 'Check and submit' }
  ];

  const site=usePlatform();
  const categories = site?.categories ?? [
    'Education', 'Health', 'Environment', 'Community', 'Technology', 'Arts', 'Film', 'Music', 'Games', 'Publishing',
    'Food', 'Crafts', 'Fashion', 'Theater', 'Comics', 'Dance',
    'Photography', 'Journalism', 'Design', 'Architecture'
  ];

  const [problem, setProblem] = useState('');
  const report = (message: string) => {
    setProblem(message);
    requestAnimationFrame(()=>document.getElementById('campaign-error')?.focus());
  };
  function changeStep(step: number) {
    setProblem('');
    setCurrentStep(step);
    requestAnimationFrame(()=>document.getElementById('step-title')?.focus({preventScroll:true}));
    window.scrollTo(0,0);
  }
  const nextStep = () => {
    const {title,shortDescription,fullDescription,category,endDate,goalAmount,images,rewards}=formData;
    const validAmount=(value:string)=>Number.isSafeInteger(Number(value)) && Number(value)>0;
    if (currentStep===1) {
      if (!title.trim() || title.length>160) return report('Enter a title of up to 160 characters.');
      if (!shortDescription.trim()) return report('Add a short description.');
      if(site?.maintenance) return report('Campaign submissions are paused during maintenance.');
      if(site && Date.parse(endDate)>Date.now()+site.maxDays*86400000) return report('Choose a deadline within '+site.maxDays+' days.');
      if (!category) return report('Choose a campaign category.');
      if (!validAmount(goalAmount)) return report('Enter a positive goal in whole rupees.');
      if (!(new Date(endDate)>new Date())) return report('Choose a future date for the campaign deadline.');
    }
    if (currentStep===2) {
      if(formData.video&&!/^https:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)[\w-]{11}$/.test(formData.video))return report('Use a YouTube watch or youtu.be link without extra parameters.');
      if (!fullDescription.trim() || fullDescription.length>20000) return report('Describe your campaign in up to 20,000 characters.');
      if (images.reduce((sum,file)=>sum+file.size,0)>2*1024*1024 ||
          images.some(file=>!['image/jpeg','image/png','image/webp'].includes(file.type))) {
        return report('Use JPEG, PNG or WebP images up to 2 MB in total.');
      }
    }
    if (currentStep===3 && rewards.some(r=>!r.title.trim() || !r.description.trim() ||
      !validAmount(r.amount) || !r.estimatedDelivery || (r.limitedQuantity && !validAmount(r.quantity)))) {
      return report('Complete each reward, including its amount and delivery date, or remove unused rewards.');
    }
    changeStep(Math.min(currentStep+1,4));
  };
  const prevStep = () => changeStep(Math.max(currentStep-1,1));

  const updateFormData = (field: keyof FormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value='';
    if(formData.images.length+files.length>8)return report('Choose up to eight images.');
    updateFormData('images', [...formData.images, ...files]);
  };

  const removeImage = (index: number) => {
    const newImages = formData.images.filter((_, i) => i !== index);
    updateFormData('images', newImages);
  };

  const addTag = () => {
    if (newTag.trim() && !formData.tags.includes(newTag.trim())) {
      updateFormData('tags', [...formData.tags, newTag.trim()]);
      setNewTag('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    updateFormData('tags', formData.tags.filter(tag => tag !== tagToRemove));
  };

  const addReward = () => {
    const newReward: Reward = {
      id: Date.now().toString(),
      title: '',
      description: '',
      amount: '',
      estimatedDelivery: '',
      limitedQuantity: false,
      quantity: '',
      claimedCount: 0
    };
    updateFormData('rewards', [...formData.rewards, newReward]);
  };

  const updateReward = (id: string, field: keyof Reward, value: any) => {
    const updatedRewards = formData.rewards.map(reward =>
      reward.id === id ? { ...reward, [field]: value } : reward
    );
    updateFormData('rewards', updatedRewards);
  };

  const removeReward = (id: string) => {
    updateFormData('rewards', formData.rewards.filter(reward => reward.id !== id));
  };

  const readImage = (file: File) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

  const handleSubmit = async () => {
    if(isSubmitting || !evidence.current?.reportValidity()) return;
    if(protectedDraft)return report('Load the previous draft or save this one before submitting.');
    const files = new FormData(evidence.current);
    const invalid = validateEvidence(files);
    if(invalid) return report(invalid);
    if (formData.images.reduce((sum, image) => sum + image.size, 0) > 2 * 1024 * 1024 ||
        formData.images.some(image => !['image/jpeg', 'image/png', 'image/webp'].includes(image.type))) {
      report('Choose JPEG, PNG or WebP images up to 2 MB in total.');
      return;
    }
    if (!Number.isSafeInteger(Number(formData.goalAmount)) || Number(formData.goalAmount) <= 0 ||
        !(new Date(formData.endDate) > new Date())) {
      report('Enter a positive whole-rupee goal and a future deadline.');
      return;
    }
    setIsSubmitting(true);
    try {
      // Convert form data to proper types for campaign creation
      const campaignData = {
        video:formData.video,
        title: formData.title,
        shortDescription: formData.shortDescription,
        fullDescription: formData.fullDescription,
        category: formData.category,
        goalAmount: Number(formData.goalAmount),
        endDate: formData.endDate,
        images: formData.images.length > 0 ? await Promise.all(formData.images.map(readImage)) : ['https://images.unsplash.com/photo-1518709268805-4e9042af2176?w=500&h=300&fit=crop'],
        tags: formData.tags,
        rewards: formData.rewards.map(reward => ({
          ...reward,
          amount: Number(reward.amount) || 0,
          quantity: reward.limitedQuantity ? Number(reward.quantity) || 0 : undefined,
          claimedCount: 0
        })),
        creatorId: user?.id || Date.now().toString(),
        creatorName: user?.name || user?.email?.split('@')[0] || 'Anonymous Creator',
        status: 'active' as const
      };
      
      const campaignId = await addCampaign(campaignData);
      try {
        await uploadEvidence(campaignId,files);
      } catch(error) {
        navigate('/creator-dashboard?tab=campaigns',{state:{evidenceError:(error as Error).message}});
        return;
      }
      
      finished.current=true;
      try { localStorage.removeItem(draftKey); } catch { /* Submission already succeeded. */ }
      navigate('/creator-dashboard?tab=campaigns', { state: { submitted: true } });
    } catch (error) {
      console.error('Error creating campaign:', error);
      report('Could not submit the campaign. Review the details and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Campaign Title *
              </label>
              <input
                type="text"
                aria-label="Campaign title" value={formData.title}
                onChange={(e) => updateFormData('title', e.target.value)}
                className="w-full px-4 py-3 border rounded-lg bg-background text-foreground border-input focus:border-primary focus:ring-2 focus:ring-primary/20"
                placeholder="Give your campaign a compelling title"
                maxLength={100}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Short Description *
              </label>
              <textarea
                aria-label="Short description" value={formData.shortDescription}
                onChange={(e) => updateFormData('shortDescription', e.target.value)}
                className="w-full px-4 py-3 border rounded-lg bg-background text-foreground border-input focus:border-primary focus:ring-2 focus:ring-primary/20"
                rows={3}
                placeholder="Briefly describe your campaign in 1-2 sentences"
                maxLength={200}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">
                  Category *
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => updateFormData('category', e.target.value)}
                  aria-label="Select campaign category"
                  title="Select campaign category"
                  className="w-full px-4 py-3 border rounded-lg bg-background text-foreground border-input focus:border-primary focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">Select a category</option>
                  {categories.map(category => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-2">
                  Funding Goal (₹) *
                </label>
                <input
                  type="number"
                  value={formData.goalAmount}
                  onChange={(e) => updateFormData('goalAmount', e.target.value)}
                  aria-label="Funding goal"
                  placeholder="10000"
                  className="w-full px-4 py-3 border rounded-lg bg-background text-foreground border-input focus:border-primary focus:ring-2 focus:ring-primary/20"
                  min="1"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Campaign End Date *
              </label>
                <input
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => updateFormData('endDate', e.target.value)}
                  aria-label="Campaign end date"
                  title="Campaign end date"
                  className="w-full px-4 py-3 border rounded-lg bg-background text-foreground border-input focus:border-primary focus:ring-2 focus:ring-primary/20"
                  min={new Date().toISOString().split('T')[0]}
                />
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Campaign Images
              </label>
              <div className="border-2 border-dashed border-input rounded-lg p-6 text-center">
                <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-muted-foreground mb-2">Upload up to 8 JPEG, PNG or WebP images (2 MB total)</p>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageUpload}
                  className="hidden"
                  id="image-upload"
                  aria-label="Upload campaign images"
                />
                <label
                  htmlFor="image-upload"
                  className="inline-block px-4 py-2 bg-primary text-primary-foreground rounded-lg cursor-pointer hover:bg-primary/90"
                >
                  Choose Files
                </label>
              </div>
              
              {formData.images.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-4">
                  {formData.images.map((image, index) => (
                    <div key={index} className="relative">
                      <img
                        src={previews[index]}
                        alt={`Upload ${index + 1}`}
                        className="w-full h-32 object-cover rounded-lg"
                      />
                      <button
                        onClick={() => removeImage(index)}
                        className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                        aria-label={`Remove image ${index + 1}`}
                        title={`Remove image ${index + 1}`}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Full Description *
              </label>
              <div className="flex flex-wrap gap-3 text-primary mb-2">
                {['## Our goal','## How we will use the funds','## Timeline','## Measuring impact'].map(title=>
                  <button key={title} type="button" onClick={()=>{setPreviewStory(false);updateFormData('fullDescription',formData.fullDescription.trimEnd()+'\n\n'+title+'\n');}}>+ {title.slice(3)}</button>)}
                <button type="button" onClick={()=>setPreviewStory(!previewStory)}>{previewStory?'Edit story':'Preview story'}</button>
              </div>
              {previewStory?<Story text={formData.fullDescription}/>:<textarea
                aria-label="Campaign story" maxLength={20000} value={formData.fullDescription}
                onChange={(e) => updateFormData('fullDescription', e.target.value)}
                className="w-full px-4 py-3 border rounded-lg bg-background text-foreground border-input focus:border-primary focus:ring-2 focus:ring-primary/20"
                rows={8}
                placeholder="Provide a detailed description of your campaign, including goals, timeline, and how funds will be used..."
              />}
              <p className="text-sm text-muted-foreground">{formData.fullDescription.length.toLocaleString()} / 20,000 characters</p>
              <label className="block mt-4">YouTube video link (optional)
                <input className="block w-full p-3 rounded-lg border bg-background" type="url" placeholder="https://youtu.be/…" maxLength={160}
                  value={formData.video||''} onChange={e=>updateFormData('video',e.target.value.trim())}/>
              </label>
              <StoryCoach data={formData} apply={patch=>setFormData(prev=>({...prev,...patch}))}/>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Tags
              </label>
              <div className="flex space-x-2 mb-2">
                <input
                  type="text"
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && addTag()}
                  aria-label="Add tag"
                  placeholder="Add a tag"
                  className="flex-1 px-3 py-2 border rounded-lg bg-background text-foreground border-input focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
                <button
                  onClick={addTag}
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
                >
                  Add
                </button>
              </div>
              
              {formData.tags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {formData.tags.map((tag, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center px-3 py-1 bg-muted text-foreground rounded-full text-sm"
                    >
                      {tag}
                      <button
                        onClick={() => removeTag(tag)}
                        className="ml-2 text-muted-foreground hover:text-foreground"
                        aria-label={`Remove tag ${tag}`}
                        title={`Remove tag ${tag}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold text-foreground">Reward Tiers</h3>
              <button
                onClick={addReward}
                className="flex items-center space-x-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
                aria-label="Add reward"
                title="Add reward"
              >
                <Plus className="w-4 h-4" />
                <span>Add Reward</span>
              </button>
            </div>

            <div className="space-y-4">
              {formData.rewards.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No rewards created yet. Add your first reward tier to get started.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {formData.rewards.map((reward) => (
                    <div key={reward.id} className="border border-input rounded-lg p-6">
                      <div className="flex justify-between items-start mb-4">
                        <h4 className="font-medium text-foreground">Reward Tier</h4>
                        <button
                          onClick={() => removeReward(reward.id)}
                          className="text-red-500 hover:text-red-700"
                          aria-label={`Remove reward`}
                          title={`Remove reward`}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-foreground mb-1">
                            Reward Title
                          </label>
                          <input
                            type="text"
                            value={reward.title}
                            onChange={(e) => updateReward(reward.id, 'title', e.target.value)}
                            aria-label="Reward title"
                            placeholder="e.g., Early Bird Special"
                            className="w-full px-3 py-2 border rounded-lg bg-background text-foreground border-input focus:border-primary focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-foreground mb-1">
                            Minimum Amount (₹)
                          </label>
                          <input
                            type="number"
                            value={reward.amount}
                            onChange={(e) => updateReward(reward.id, 'amount', e.target.value)}
                            aria-label="Reward minimum amount"
                            placeholder="25"
                            min="1"
                            className="w-full px-3 py-2 border rounded-lg bg-background text-foreground border-input focus:border-primary focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                      </div>
                      
                      <div className="mt-4">
                        <label className="block text-sm font-medium text-foreground mb-1">
                          Description
                        </label>
                        <textarea
                          value={reward.description}
                          onChange={(e) => updateReward(reward.id, 'description', e.target.value)}
                          className="w-full px-3 py-2 border rounded-lg bg-background text-foreground border-input focus:border-primary focus:ring-2 focus:ring-primary/20"
                          rows={3}
                          placeholder="Describe what backers will receive"
                        />
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                        <div>
                          <label className="block text-sm font-medium text-foreground mb-1">
                            Estimated Delivery
                          </label>
                          <input
                            type="date"
                            value={reward.estimatedDelivery}
                            onChange={(e) => updateReward(reward.id, 'estimatedDelivery', e.target.value)}
                            aria-label="Estimated delivery date"
                            min={new Date().toISOString().split('T')[0]}
                            className="w-full px-3 py-2 border rounded-lg bg-background text-foreground border-input focus:border-primary focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                        
                        <div>
                          <label className="flex items-center space-x-2 mt-6">
                            <input
                              type="checkbox"
                              checked={reward.limitedQuantity}
                              onChange={(e) => updateReward(reward.id, 'limitedQuantity', e.target.checked)}
                              className="w-4 h-4 text-primary border-input rounded focus:ring-2 focus:ring-primary/20"
                              aria-label="Limited quantity"
                            />
                            <span className="text-sm text-foreground">Limited quantity</span>
                          </label>
                          {reward.limitedQuantity && (
                            <input
                              type="number"
                              value={reward.quantity}
                              onChange={(e) => updateReward(reward.id, 'quantity', e.target.value)}
                              min="1"
                              aria-label="Available quantity"
                              placeholder="Available quantity"
                              className="w-full px-3 py-2 border rounded-lg bg-background text-foreground border-input focus:border-primary focus:ring-2 focus:ring-primary/20 mt-2"
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            <div className="bg-muted/50 p-6 rounded-lg">
              <h3 className="text-lg font-semibold text-foreground mb-4">Campaign Summary</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="font-medium text-foreground mb-2">Basic Information</h4>
                  <div className="space-y-2 text-sm">
                    <p><span className="text-muted-foreground">Title:</span> {formData.title}</p>
                    <p><span className="text-muted-foreground">Category:</span> {formData.category}</p>
                    <p><span className="text-muted-foreground">Goal:</span> ₹{formData.goalAmount}</p>
                    <p><span className="text-muted-foreground">End Date:</span> {formData.endDate}</p>
                  </div>
                </div>
                
                <div>
                  <h4 className="font-medium text-foreground mb-2">Media & Content</h4>
                  <div className="space-y-2 text-sm">
                    <p><span className="text-muted-foreground">Images:</span> {formData.images.length} uploaded</p>
                    <p><span className="text-muted-foreground">Tags:</span> {formData.tags.length} added</p>
                    <p><span className="text-muted-foreground">Rewards:</span> {formData.rewards.length} created</p>
                  </div>
                </div>
              </div>
              
              <div className="mt-4">
                <h4 className="font-medium text-foreground mb-2">Short Description</h4>
                <p className="text-sm text-muted-foreground">{formData.shortDescription}</p>
                <Story text={formData.fullDescription}/>
                {formData.video&&<p className="break-all">{formData.video}</p>}
              </div>
            </div>
            
            <form ref={evidence} onSubmit={event=>event.preventDefault()}><EvidenceFields/></form>
            <div className="bg-blue-50 dark:bg-blue-950/20 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
              <div className="flex items-center space-x-2">
                <Eye className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <h4 className="font-medium text-blue-900 dark:text-blue-100">Ready for review</h4>
              </div>
              <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                Your campaign stays private until a reviewer approves it. Check your dashboard for feedback.
              </p>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="creator-form creation">
      <div className="wrap">
        <header className="creation-head">
          <button type="button" onClick={()=>navigate(-1)} aria-label="Go back"><ArrowLeft size={17}/>Back</button>
          <button type="button" disabled={isSubmitting} onClick={saveDraft}><Save size={16}/>Save draft on this device</button>
          {hasDraft && <button type="button" disabled={isSubmitting} onClick={resumeDraft}>Load saved draft</button>}
        </header>
        {protectedDraft&&<p className="draft-status">A saved draft is available. Load it or save a new draft to resume autosaving.</p>}
        {draftNotice && <p role="status" className="draft-status">{draftNotice}</p>}
        <div className="creation-layout">
          <aside>
            <div className="eyebrow">Creator workspace</div>
            <h1>Create a campaign</h1>
            <ol aria-label="Campaign progress">
              {steps.map(step=><li key={step.number} aria-current={step.number===currentStep?'step':undefined}>
                <button type="button" disabled={step.number>=currentStep || isSubmitting} onClick={()=>changeStep(step.number)}>
                  <span>{step.number<currentStep?<Check size={17}/>:step.number}</span>
                  <strong>{step.title}<small>{step.description}</small></strong>
                </button>
              </li>)}
            </ol>
            <p>Creator documents must be approved before publication.</p>
          </aside>
          <div className="card-elegant creation-body">
            <div className="eyebrow">Step {currentStep} of 4</div>
            <h2 tabIndex={-1} id="step-title">{['Campaign basics','Tell your story','Thank your supporters','Review your campaign'][currentStep-1]}</h2>
            <p className="step-guide">{[
              'Introduce your cause and choose a realistic funding target.',
              'Photos are public. Keep identity documents and private details out of your story.',
              'Rewards are optional. You can continue without adding a tier.',
              'Check your public details and attach the evidence required for private review.'
            ][currentStep-1]}</p>
            {renderStepContent()}
          {problem && <p className="form-error" role="alert" id="campaign-error" tabIndex={-1}>{problem}</p>}

          {/* Navigation Buttons */}
          <div className="step-actions flex justify-between mt-8 pt-6 border-t border-border">
            <button
              onClick={prevStep}
              disabled={currentStep === 1 || isSubmitting}
              className="px-6 py-2 border border-input rounded-lg text-foreground hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>

            {currentStep < 4 ? (
              <button
                onClick={nextStep}
                className="px-6 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
              >
                Next <ArrowRight size={16}/>
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="flex items-center space-x-2 px-6 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                    <span>Submitting campaign…</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Submit for review</span>
                  </>
                )}
              </button>
            )}
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateCampaign;
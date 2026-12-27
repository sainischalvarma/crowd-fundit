import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Upload, X, Plus, Eye, Save } from 'lucide-react';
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
  images: File[];
  tags: string[];
  rewards: Reward[];
}

const CreateCampaign: React.FC = () => {
  const navigate = useNavigate();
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

  const steps = [
    { number: 1, title: 'Basic Info', description: 'Campaign details' },
    { number: 2, title: 'Content', description: 'Media & description' },
    { number: 3, title: 'Rewards', description: 'Backer incentives' },
    { number: 4, title: 'Review', description: 'Final check' }
  ];

  const categories = [
    'Technology', 'Arts', 'Film', 'Music', 'Games', 'Publishing',
    'Food', 'Crafts', 'Fashion', 'Theater', 'Comics', 'Dance',
    'Photography', 'Journalism', 'Design', 'Architecture'
  ];

  const nextStep = () => setCurrentStep(prev => Math.min(prev + 1, 4));
  const prevStep = () => setCurrentStep(prev => Math.max(prev - 1, 1));

  const updateFormData = (field: keyof FormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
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

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      // Convert form data to proper types for campaign creation
      const campaignData = {
        title: formData.title,
        shortDescription: formData.shortDescription,
        fullDescription: formData.fullDescription,
        category: formData.category,
        goalAmount: parseInt(formData.goalAmount) || 0,
        endDate: formData.endDate,
        images: formData.images.length > 0 ? formData.images.map(file => URL.createObjectURL(file)) : ['https://images.unsplash.com/photo-1518709268805-4e9042af2176?w=500&h=300&fit=crop'],
        tags: formData.tags,
        rewards: formData.rewards.map(reward => ({
          ...reward,
          amount: parseInt(reward.amount) || 0,
          quantity: reward.limitedQuantity ? parseInt(reward.quantity) || 0 : undefined,
          claimedCount: 0
        })),
        creatorId: user?.id || Date.now().toString(),
        creatorName: user?.name || user?.email?.split('@')[0] || 'Anonymous Creator',
        status: 'active' as const
      };
      
      // Add campaign to context immediately - no API delay
      const campaignId = addCampaign(campaignData);
      console.log('✅ Campaign created with ID:', campaignId);
      
      alert('✅ Campaign created successfully!');
      navigate('/explore');
    } catch (error) {
      console.error('Error creating campaign:', error);
      alert('❌ Error creating campaign. Please try again.');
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
                value={formData.title}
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
                value={formData.shortDescription}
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
                  Funding Goal ($) *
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
                <p className="text-muted-foreground mb-2">Upload campaign images</p>
                <input
                  type="file"
                  multiple
                  accept="image/*"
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
                        src={URL.createObjectURL(image)}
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
              <textarea
                value={formData.fullDescription}
                onChange={(e) => updateFormData('fullDescription', e.target.value)}
                className="w-full px-4 py-3 border rounded-lg bg-background text-foreground border-input focus:border-primary focus:ring-2 focus:ring-primary/20"
                rows={8}
                placeholder="Provide a detailed description of your campaign, including goals, timeline, and how funds will be used..."
              />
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
                            Minimum Amount ($)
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
                    <p><span className="text-muted-foreground">Goal:</span> ${formData.goalAmount}</p>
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
              </div>
            </div>
            
            <div className="bg-blue-50 dark:bg-blue-950/20 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
              <div className="flex items-center space-x-2">
                <Eye className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <h4 className="font-medium text-blue-900 dark:text-blue-100">Ready to Launch</h4>
              </div>
              <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                Your campaign is ready to go live. Once published, it will be visible to all users and start accepting donations.
              </p>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center space-x-4 mb-8">
          <button
            onClick={() => navigate(-1)}
            className="p-2 rounded-lg bg-white border border-gray-300 hover:bg-gray-50 transition-colors"
            aria-label="Go back"
            title="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Create New Campaign</h1>
            <p className="text-gray-600">Share your vision and start raising funds</p>
          </div>
        </div>

        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.number} className="flex items-center">
                <div className={`flex flex-col items-center ${index < steps.length - 1 ? 'flex-1' : ''}`}>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium ${
                    currentStep >= step.number
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-200 text-gray-600'
                  }`}>
                    {step.number}
                  </div>
                  <div className="text-center mt-2">
                    <p className="text-sm font-medium text-gray-900">{step.title}</p>
                    <p className="text-xs text-gray-600">{step.description}</p>
                  </div>
                </div>
                {index < steps.length - 1 && (
                  <div className={`flex-1 h-px mx-4 ${
                    currentStep > step.number ? 'bg-blue-600' : 'bg-gray-300'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Form Content */}
        <div className="bg-white rounded-lg shadow-lg p-8">
          {renderStepContent()}

          {/* Navigation Buttons */}
          <div className="flex justify-between mt-8 pt-6 border-t border-border">
            <button
              onClick={prevStep}
              disabled={currentStep === 1}
              className="px-6 py-2 border border-input rounded-lg text-foreground hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>

            {currentStep < 4 ? (
              <button
                onClick={nextStep}
                className="px-6 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
              >
                Next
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
                    <span>Creating Campaign...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Publish Campaign</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateCampaign;
// Verification Service for campaign authenticity
export interface VerificationDocument {
  id: string;
  type: 'id_proof' | 'address_proof' | 'organization_cert' | 'other';
  fileName: string;
  fileUrl: string;
  uploadedAt: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface VerificationRequest {
  campaignId: string;
  creatorId: string;
  documents: VerificationDocument[];
  additionalInfo?: string;
  submittedAt: string;
  status: 'pending' | 'under_review' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewedAt?: string;
  comments?: string;
}

// Mock verification service
export const submitVerification = async (
  campaignId: string, 
  creatorId: string, 
  documents: File[], 
  additionalInfo?: string
): Promise<string> => {
  // Simulate file upload and processing
  await new Promise(resolve => setTimeout(resolve, 1500));
  
  const verificationId = `VER_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  const verificationRequest: VerificationRequest = {
    campaignId,
    creatorId,
    documents: documents.map((file, index) => ({
      id: `DOC_${Date.now()}_${index}`,
      type: 'id_proof',
      fileName: file.name,
      fileUrl: URL.createObjectURL(file),
      uploadedAt: new Date().toISOString(),
      status: 'pending'
    })),
    additionalInfo,
    submittedAt: new Date().toISOString(),
    status: 'pending'
  };
  
  // Store verification request
  const verifications = JSON.parse(localStorage.getItem('verifications') || '[]');
  verifications.push({ id: verificationId, ...verificationRequest });
  localStorage.setItem('verifications', JSON.stringify(verifications));
  
  return verificationId;
};

export const getVerificationStatus = (campaignId: string): VerificationRequest | null => {
  const verifications = JSON.parse(localStorage.getItem('verifications') || '[]');
  return verifications.find((v: any) => v.campaignId === campaignId) || null;
};

export const getAllPendingVerifications = (): VerificationRequest[] => {
  const verifications = JSON.parse(localStorage.getItem('verifications') || '[]');
  return verifications.filter((v: VerificationRequest) => v.status === 'pending' || v.status === 'under_review');
};
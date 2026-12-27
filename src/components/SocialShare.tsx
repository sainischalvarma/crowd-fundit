import { memo } from 'react';
import { Share2, Facebook, Twitter, Linkedin, Copy } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface SocialShareProps {
  title: string;
  url: string;
  description?: string;
}

const SocialShare = memo(({ title, url, description }: SocialShareProps) => {
  const { toast } = useToast();

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Link copied!", description: "Campaign link copied to clipboard" });
    } catch {
      toast({ title: "Failed to copy", variant: "destructive" });
    }
  };

  const shareUrls = {
    facebook: `https://facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`,
    linkedin: `https://linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`
  };

  return (
    <div className="flex items-center space-x-2">
      <Share2 className="w-4 h-4 text-muted-foreground" />
      <span className="text-sm text-muted-foreground">Share:</span>
      
      <button
        onClick={() => window.open(shareUrls.facebook, '_blank')}
        className="p-2 rounded-lg hover:bg-muted transition-colors"
        title="Share on Facebook"
      >
        <Facebook className="w-4 h-4 text-blue-600" />
      </button>
      
      <button
        onClick={() => window.open(shareUrls.twitter, '_blank')}
        className="p-2 rounded-lg hover:bg-muted transition-colors"
        title="Share on Twitter"
      >
        <Twitter className="w-4 h-4 text-sky-500" />
      </button>
      
      <button
        onClick={() => window.open(shareUrls.linkedin, '_blank')}
        className="p-2 rounded-lg hover:bg-muted transition-colors"
        title="Share on LinkedIn"
      >
        <Linkedin className="w-4 h-4 text-blue-700" />
      </button>
      
      <button
        onClick={copyToClipboard}
        className="p-2 rounded-lg hover:bg-muted transition-colors"
        title="Copy link"
      >
        <Copy className="w-4 h-4 text-gray-600" />
      </button>
    </div>
  );
});

export default SocialShare;
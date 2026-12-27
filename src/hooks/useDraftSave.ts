import { useEffect, useCallback } from 'react';

interface DraftData {
  [key: string]: any;
}

export const useDraftSave = (key: string, data: DraftData, delay: number = 2000) => {
  const saveDraft = useCallback(() => {
    localStorage.setItem(`draft_${key}`, JSON.stringify(data));
  }, [key, data]);

  const loadDraft = useCallback((): DraftData | null => {
    const saved = localStorage.getItem(`draft_${key}`);
    return saved ? JSON.parse(saved) : null;
  }, [key]);

  const clearDraft = useCallback(() => {
    localStorage.removeItem(`draft_${key}`);
  }, [key]);

  useEffect(() => {
    const timer = setTimeout(saveDraft, delay);
    return () => clearTimeout(timer);
  }, [saveDraft, delay]);

  return { loadDraft, clearDraft };
};
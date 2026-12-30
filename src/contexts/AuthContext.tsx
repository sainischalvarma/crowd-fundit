import { createContext, useContext } from 'react';

export interface User {
  id: string;
  email?: string;
  phone?: string;
  name: string;
  role: 'donor' | 'creator' | 'admin';
}

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string, remember?: boolean) => Promise<boolean>;
  signup: (email: string, password: string, name: string, role: 'donor' | 'creator') => Promise<boolean>;
  startVerifiedSession: (user: User) => void;
  logout: () => void;
  saveName: (name: string) => Promise<void>;
  isLoading: boolean;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
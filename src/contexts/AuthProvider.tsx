import React, { useState, useEffect } from 'react';
import { apiService } from '../services/api';
import { AuthContext, type User } from './AuthContext';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (import.meta.env.MODE==='showcase') { setIsLoading(false); return; }
    let active = true;
    apiService.currentUser().then(({ _id, name, role, email, phone }) => {
      if (active && _id) setUser({ id: _id, name, role, email, phone });
    }).catch(() => {
      if (active) setUser(null);
    }).finally(() => {
      if (active) setIsLoading(false);
    });
    return () => { active = false; };
  }, []);

  const login = async (email: string, password: string, remember = false): Promise<boolean> => {
    setIsLoading(true);
    try {
      const userData = await apiService.login(email, password, remember);

      if (!userData._id) throw new Error("Missing account ID");
      const newUser: User = {
        id: userData._id,
        email: userData.email,
        phone: userData.phone,
        name: userData.name,
        role: userData.role
      };

      setUser(newUser);
      return true;
    } catch (error) {
      console.error('Login error:', error);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const signup = async (email: string, password: string, name: string, role: 'donor' | 'creator'): Promise<boolean> => {
    setIsLoading(true);
    try {
      const userData = await apiService.register(name, email, password, role);

      if (!userData._id) throw new Error("Missing account ID");
      const newUser: User = {
        id: userData._id,
        email: userData.email,
        phone: userData.phone,
        name: userData.name,
        role: userData.role
      };

      setUser(newUser);
      setIsLoading(false);
      return true;
    } catch (error) {
      console.error('Signup error:', error);
      setIsLoading(false);
      return false;
    }
  };

  const saveName = async (name: string) => {
    if (!user || !name.trim()) throw new Error('Missing profile details');
    const saved = await apiService.saveName(user.id, name.trim());
    setUser(previous => previous?.id === saved._id && previous ? { ...previous, name: saved.name } : previous);
  };

  const logout = () => {
    setUser(null);
    void apiService.logout().catch(() => window.alert('Could not confirm logout. Check your connection and retry.'));
  };

  return (
    <AuthContext.Provider value={{ user, login, signup, logout, isLoading, saveName, startVerifiedSession: setUser }}>
      {children}
    </AuthContext.Provider>
  );
};

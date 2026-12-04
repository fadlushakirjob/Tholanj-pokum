import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, {
  AUTH_EXPIRED_EVENT,
  getStoredTokens,
  setStoredTokens,
  TOKEN_STORAGE_KEY,
} from '../services/api';
import { FinancialProfile, User } from '../types';
import { useTheme } from './ThemeContext';

interface AuthContextValue {
  user: User | null;
  financialProfile: FinancialProfile | null;
  loading: boolean;
  connectionIssue: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    confirm_password: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [financialProfile, setFinancialProfile] = useState<FinancialProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [connectionIssue, setConnectionIssue] = useState(false);
  const { setTheme } = useTheme();

  const refreshUser = useCallback(async () => {
    const tokens = getStoredTokens();
    if (!tokens?.access) {
      setUser(null);
      setFinancialProfile(null);
      setConnectionIssue(false);
      setLoading(false);
      return;
    }

    setConnectionIssue(false);
    try {
      const [userResp, profResp] = await Promise.all([
        api.get<User>('/auth/profile/'),
        api.get<FinancialProfile>('/finance/profile/'),
      ]);
      setUser(userResp.data);
      setFinancialProfile(profResp.data);
      if (profResp.data.theme_preference) {
        setTheme(profResp.data.theme_preference);
      }
    } catch {
      // Only log the user out if the API interceptor invalidated/cleared the refresh token
      const stillHasTokens = Boolean(getStoredTokens()?.refresh);
      if (!stillHasTokens) {
        setUser(null);
        setFinancialProfile(null);
      } else {
        // Server might be waking up or temporarily unreachable — preserve session tokens!
        setConnectionIssue(true);
      }
    } finally {
      setLoading(false);
    }
  }, [setTheme]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Proactively refresh user session when returning to an idle tab
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && getStoredTokens()?.refresh) {
        refreshUser();
      }
    };
    const handleAuthExpired = () => {
      setUser(null);
      setFinancialProfile(null);
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === TOKEN_STORAGE_KEY) {
        refreshUser();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    window.addEventListener('storage', handleStorage);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
      window.removeEventListener('storage', handleStorage);
    };
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const resp = await api.post('/auth/login/', { email, password });
    setStoredTokens(resp.data.tokens);
    setUser(resp.data.user);
    await refreshUser();
    return resp.data.user as User;
  };

  const register = async (payload: {
    full_name: string;
    email: string;
    password: string;
    confirm_password: string;
  }) => {
    const resp = await api.post('/auth/register/', payload);
    setStoredTokens(resp.data.tokens);
    setUser(resp.data.user);
    await refreshUser();
    return resp.data.user as User;
  };

  const logout = async () => {
    const tokens = getStoredTokens();
    const currentUserId = user?.id;
    try {
      if (tokens?.refresh) {
        await api.post('/auth/logout/', { refresh: tokens.refresh });
      }
    } catch {
      // Ignore blacklist errors on logout
    } finally {
      if (currentUserId) {
        sessionStorage.removeItem(`tp_checkin_skipped_${currentUserId}`);
      }
      setStoredTokens(null);
      setUser(null);
      setFinancialProfile(null);
      setConnectionIssue(false);
      setTheme('light');
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, financialProfile, loading, connectionIssue, login, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

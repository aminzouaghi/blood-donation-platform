import { createContext, useContext, useState, useEffect, type FC, type ReactNode } from 'react';
import { User, AuthResponse } from '../types/auth';
import { apiFetch, setForceLogoutHandler, type ForceLogoutNotice } from '../lib/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  logoutNotice: ForceLogoutNotice | null;
  login: (email: string, password: string) => Promise<User>;
  registerDonor: (data: any) => Promise<User>;
  logout: () => void;
  forceLogout: (notice: ForceLogoutNotice) => void;
  clearLogoutNotice: () => void;
  updateDonorProfile: (data: any) => Promise<void>;
  deleteDonorAccount: () => Promise<{ permanentDeleteAt: string; recoveryDays: number }>;
  restoreAccount: (email: string, password: string) => Promise<User>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const formatUser = (rawUser: any): User => {
  if (!rawUser) return rawUser;
  return {
    ...rawUser,
    donor: rawUser.donor || rawUser.donorProfile || null,
  };
};

export const AuthProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem('blood_network_token')
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [logoutNotice, setLogoutNotice] = useState<ForceLogoutNotice | null>(null);

  const forceLogout = (notice: ForceLogoutNotice) => {
    localStorage.removeItem('blood_network_token');
    setLogoutNotice(notice);
    setToken(null);
    setUser(null);
    setIsLoading(false);
  };

  const clearLogoutNotice = () => {
    setLogoutNotice(null);
  };

  // Register centralized force logout handler with apiFetch
  useEffect(() => {
    setForceLogoutHandler(forceLogout);
    return () => setForceLogoutHandler(null);
  }, []);

  // Restore user session on app load
  useEffect(() => {
    async function restoreSession() {
      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        const res = await apiFetch<{ user: any }>('/auth/me');
        setUser(formatUser(res.user));
      } catch (err: any) {
        if (!err?.handled) {
          console.warn('Session expired or invalid, logging out:', err);
          localStorage.removeItem('blood_network_token');
          setToken(null);
          setUser(null);
        }
      } finally {
        setIsLoading(false);
      }
    }

    restoreSession();
  }, [token]);

  const login = async (email: string, password: string): Promise<User> => {
    const res = await apiFetch<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    const formattedUser = formatUser(res.user);
    setLogoutNotice(null);
    localStorage.setItem('blood_network_token', res.token);
    setToken(res.token);
    setUser(formattedUser);
    return formattedUser;
  };

  const registerDonor = async (formData: any): Promise<User> => {
    const res = await apiFetch<AuthResponse>('/auth/register-donor', {
      method: 'POST',
      body: JSON.stringify(formData),
    });

    const formattedUser = formatUser(res.user);
    setLogoutNotice(null);
    localStorage.setItem('blood_network_token', res.token);
    setToken(res.token);
    setUser(formattedUser);
    return formattedUser;
  };

  const logout = () => {
    setLogoutNotice(null);
    localStorage.removeItem('blood_network_token');
    setToken(null);
    setUser(null);
  };

  const deleteDonorAccount = async () => {
    const res = await apiFetch<{
      permanentDeleteAt: string;
      recoveryDays: number;
    }>('/auth/me', {
      method: 'DELETE',
    });

    setLogoutNotice(null);
    localStorage.removeItem('blood_network_token');
    setToken(null);
    setUser(null);
    return res;
  };

  const restoreAccount = async (email: string, password: string): Promise<User> => {
    const res = await apiFetch<AuthResponse>('/auth/restore-account', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    const formattedUser = formatUser(res.user);
    setLogoutNotice(null);
    localStorage.setItem('blood_network_token', res.token);
    setToken(res.token);
    setUser(formattedUser);
    return formattedUser;
  };

  const updateDonorProfile = async (data: any) => {
    const res = await apiFetch<{ donor: any }>('/auth/donor-profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });

    const currentDonor = user?.donor || (user as any)?.donorProfile;
    if (user && currentDonor) {
      setUser({
        ...user,
        donor: { ...currentDonor, ...res.donor },
      });
    }
  };

  const refreshUser = async () => {
    if (!token) return;
    const res = await apiFetch<{ user: any }>('/auth/me');
    setUser(formatUser(res.user));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        logoutNotice,
        login,
        registerDonor,
        logout,
        forceLogout,
        clearLogoutNotice,
        updateDonorProfile,
        deleteDonorAccount,
        restoreAccount,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

import { createContext, useContext, useState, useEffect, type FC, type ReactNode } from 'react';
import { User, AuthResponse } from '../types/auth';
import { apiFetch } from '../lib/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  registerDonor: (data: any) => Promise<User>;
  logout: () => void;
  updateDonorProfile: (data: any) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem('blood_network_token')
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Restore user session on app load
  useEffect(() => {
    async function restoreSession() {
      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        const res = await apiFetch<{ user: User }>('/auth/me');
        setUser(res.user);
      } catch (err) {
        console.warn('Session expired or invalid, logging out:', err);
        localStorage.removeItem('blood_network_token');
        setToken(null);
        setUser(null);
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

    localStorage.setItem('blood_network_token', res.token);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const registerDonor = async (formData: any): Promise<User> => {
    const res = await apiFetch<AuthResponse>('/auth/register-donor', {
      method: 'POST',
      body: JSON.stringify(formData),
    });

    localStorage.setItem('blood_network_token', res.token);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const logout = () => {
    localStorage.removeItem('blood_network_token');
    setToken(null);
    setUser(null);
  };

  const updateDonorProfile = async (data: any) => {
    const res = await apiFetch<{ donor: any }>('/auth/donor-profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });

    if (user && user.donor) {
      setUser({
        ...user,
        donor: { ...user.donor, ...res.donor },
      });
    }
  };

  const refreshUser = async () => {
    if (!token) return;
    const res = await apiFetch<{ user: User }>('/auth/me');
    setUser(res.user);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        login,
        registerDonor,
        logout,
        updateDonorProfile,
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

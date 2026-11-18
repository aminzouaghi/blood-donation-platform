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

    const formattedUser = formatUser(res.user);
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
    localStorage.setItem('blood_network_token', res.token);
    setToken(res.token);
    setUser(formattedUser);
    return formattedUser;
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

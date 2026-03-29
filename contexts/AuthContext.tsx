import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, getDetailsUser, loginUser, logoutUser as apiLogout, LoginData, loginGoogle, GoogleLoginPayload } from '../services/UserService';
import { tokenStorage } from '../services/api';
import { jwtDecode } from 'jwt-decode';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (data: LoginData) => Promise<void>;
  loginWithGoogle: (tokenData: GoogleLoginPayload) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check if user is logged in on mount
  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const token = await tokenStorage.getAccessToken();
      if (token) {
        try {
          const decoded: any = jwtDecode(token);
          const tokenExpired = decoded?.exp ? Date.now() >= decoded.exp * 1000 : false;
          if (tokenExpired) {
            await tokenStorage.clearAll();
            setUser(null);
            return;
          }
          if (decoded?.id) {
            await loadUser(decoded.id);
          } else {
            await tokenStorage.clearAll();
            setUser(null);
          }
        } catch (error) {
          console.error('Error decoding token:', error);
          await tokenStorage.clearAll();
          setUser(null);
        }
      } else {
        setUser(null);
      }
    } catch (error) {
      console.error('Error checking auth:', error);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  const loadUser = async (userId: string) => {
    try {
      const response = await getDetailsUser(userId);
      if (response.status === 'OK' && response.data) {
        setUser(response.data);
      } else {
        console.error('Load user failed:', response);
      }
    } catch (error) {
      console.error('Error loading user:', error);
      // Nếu lỗi do thiếu token, clear token để tránh loop
      const message = ((error as any)?.message || '').toLowerCase();
      const status = (error as any)?.status;
      if (message.includes('token') || status === 'ERR' || status === 'ERROR') {
        await tokenStorage.clearAll();
      }
      setUser(null);
    }
  };

  const handleLoginSuccess = async (result: any) => {
    if (result?.access_token) {
      const decoded: any = jwtDecode(result.access_token);
      if (decoded?.id) {
        await loadUser(decoded.id);
        return;
      }
    }
    if (result?.data) {
      setUser(result.data);
    }
  };

  const login = async (data: LoginData) => {
    try {
      const response = await loginUser(data);
      if (response.status === 'OK') {
        await handleLoginSuccess(response);
      } else {
        throw new Error(response.message || 'Đăng nhập thất bại');
      }
    } catch (error: any) {
      throw error;
    }
  };

  const loginWithGoogle = async (tokenData: GoogleLoginPayload) => {
    try {
      console.log('[AuthContext] Starting Google login with token');
      const response = await loginGoogle(tokenData);
      console.log('[AuthContext] Google login response:', response);

      if (response.status === 'OK') {
        console.log('[AuthContext] Login successful, loading user data...');
        await handleLoginSuccess(response);
        console.log('[AuthContext] User data loaded successfully');
      } else {
        console.error('[AuthContext] Login failed with status:', response.status);
        throw new Error(response.message || 'Đăng nhập Google thất bại');
      }
    } catch (error: any) {
      console.error('[AuthContext] Google login error:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await apiLogout();
    } catch (error) {
      console.error('Error logging out:', error);
    } finally {
      await tokenStorage.clearAll();
      setUser(null);
    }
  };

  const refreshUser = async () => {
    if (user?._id) {
      await loadUser(user._id);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        loginWithGoogle,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};


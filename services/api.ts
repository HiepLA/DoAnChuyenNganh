import axios, { AxiosInstance, AxiosError } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, API_ENDPOINTS } from '../config/api';

// Create axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // Tăng timeout lên 30 giây để test
  headers: {
    'Content-Type': 'application/json',
  },
});

// Log API base URL for debugging
console.log('🔗 API Base URL:', API_BASE_URL);

// Token storage keys
const ACCESS_TOKEN_KEY = '@walkzy_access_token';
const REFRESH_TOKEN_KEY = '@walkzy_refresh_token';

// Token management
export const tokenStorage = {
  async getAccessToken(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
    } catch (error) {
      console.error('Error getting access token:', error);
      return null;
    }
  },

  async setAccessToken(token: string): Promise<void> {
    try {
      await AsyncStorage.setItem(ACCESS_TOKEN_KEY, token);
    } catch (error) {
      console.error('Error setting access token:', error);
    }
  },

  async removeAccessToken(): Promise<void> {
    try {
      await AsyncStorage.removeItem(ACCESS_TOKEN_KEY);
    } catch (error) {
      console.error('Error removing access token:', error);
    }
  },

  async getRefreshToken(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
    } catch (error) {
      console.error('Error getting refresh token:', error);
      return null;
    }
  },

  async setRefreshToken(token: string): Promise<void> {
    try {
      await AsyncStorage.setItem(REFRESH_TOKEN_KEY, token);
    } catch (error) {
      console.error('Error setting refresh token:', error);
    }
  },

  async removeRefreshToken(): Promise<void> {
    try {
      await AsyncStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch (error) {
      console.error('Error removing refresh token:', error);
    }
  },

  async clearAll(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY]);
    } catch (error) {
      console.error('Error clearing tokens:', error);
    }
  },
};

// Request interceptor - Add token to headers
apiClient.interceptors.request.use(
  async (config) => {
    const token = await tokenStorage.getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
      config.headers.token = `Bearer ${token}`;
    }
    // Log request for debugging
    console.log('📤 API Request:', config.method?.toUpperCase(), config.url);
    return config;
  },
  (error) => {
    console.error('❌ Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor - Handle token refresh
apiClient.interceptors.response.use(
  (response) => {
    // Log successful response
    console.log('✅ API Response:', response.config.method?.toUpperCase(), response.config.url, response.status);
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as any;

    // Log error for debugging
    if (error.code === 'ECONNABORTED') {
      console.error('⏱️ Request timeout:', error.config?.url);
      console.error('💡 Kiểm tra:');
      console.error('   1. IP trong config/api.ts có đúng không?');
      console.error('   2. Backend có đang chạy không?');
      console.error('   3. Máy tính và điện thoại có cùng mạng Wi-Fi không?');
      console.error('   4. Firewall có chặn port 3001 không?');
    } else if (error.code === 'ERR_NETWORK' || error.message?.includes('Network')) {
      console.error('🌐 Network error:', error.config?.url);
      console.error('💡 Không thể kết nối đến server. Kiểm tra IP và kết nối mạng.');
    } else {
      console.error('❌ API Error:', error.config?.method?.toUpperCase(), error.config?.url, error.response?.status || error.message);
    }

    // Skip refresh if request has flag skipAuthRefresh
    if (originalRequest?.skipAuthRefresh) {
      return Promise.reject(error);
    }

    // Handle 401 Unauthorized
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = await tokenStorage.getRefreshToken();
        if (!refreshToken) {
          await tokenStorage.clearAll();
          return Promise.reject(error);
        }

        // Try to refresh token (gửi trực tiếp refreshToken trong body cho mobile)
        const refreshResponse = await axios.post(
          `${API_BASE_URL}${API_ENDPOINTS.USER_REFRESH_TOKEN}`,
          { refreshToken },
          {
            headers: {
              'Content-Type': 'application/json',
              'x-refresh-token': refreshToken,
            },
          }
        );

        const newAccessToken = refreshResponse.data?.access_token;
        if (newAccessToken) {
          await tokenStorage.setAccessToken(newAccessToken);
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          originalRequest.headers.token = `Bearer ${newAccessToken}`;
          return apiClient(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, clear tokens and redirect to login
        await tokenStorage.clearAll();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;

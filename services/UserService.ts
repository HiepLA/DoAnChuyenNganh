import apiClient from './api';
import { API_ENDPOINTS } from '../config/api';
import { tokenStorage } from './api';

export interface LoginData {
  email: string;
  password: string;
}

export interface SignupData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone?: string;
}

export interface GoogleLoginPayload {
  token: string; // Google ID token
}

export interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  avatar?: string;
  role?: string;
  isAdmin?: boolean;
  city?: string;
  province?: string;
  district?: string;
  ward?: string;
}

export interface LoginResponse {
  status: string;
  message: string;
  access_token?: string;
  refresh_token?: string;
  data?: User;
}

export const loginUser = async (data: LoginData): Promise<LoginResponse> => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.USER_LOGIN, data);
    const result = response.data;

    // Save token if available
    if (result.access_token) {
      await tokenStorage.setAccessToken(result.access_token);
    }
    if (result.refresh_token) {
      await tokenStorage.setRefreshToken(result.refresh_token);
    }

    return result;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const signupUser = async (data: SignupData): Promise<LoginResponse> => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.USER_SIGNUP, data);
    const result = response.data;

    // Save token if available
    if (result.access_token) {
      await tokenStorage.setAccessToken(result.access_token);
    }
    if (result.refresh_token) {
      await tokenStorage.setRefreshToken(result.refresh_token);
    }

    return result;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const loginGoogle = async (tokenData: GoogleLoginPayload): Promise<LoginResponse> => {
  try {
    const response = await apiClient.post('/user/login-google', tokenData, {
      // skipAuthRefresh không cần vì là endpoint public
    });
    const result = response.data;

    if (result.access_token) {
      await tokenStorage.setAccessToken(result.access_token);
    }

    return result;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const logoutUser = async (): Promise<void> => {
  try {
    await apiClient.post(API_ENDPOINTS.USER_LOGOUT);
    await tokenStorage.clearAll();
  } catch (error: any) {
    // Clear tokens even if API call fails
    await tokenStorage.clearAll();
    throw error.response?.data || error;
  }
};

export const getDetailsUser = async (id: string): Promise<{ status: string; data: User }> => {
  try {
    const response = await apiClient.get(API_ENDPOINTS.USER_GET_DETAILS(id));
    return response.data as { status: string; data: User };
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const updateUser = async (id: string, data: Partial<User>): Promise<{ status: string; data: User }> => {
  try {
    const response = await apiClient.put(API_ENDPOINTS.USER_UPDATE(id), data);
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const confirmQr = async (qrToken: string) => {
  try {
    const response = await apiClient.post('/qr/confirm', { qrToken });
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

import apiClient from './api';
import { API_ENDPOINTS } from '../config/api';

export interface PaymentMethod {
    key: string;
    label: string;
}

export interface PublicSettings {
    paymentMethods: string[];
    // Add other fields if needed for other features
}

export interface SettingsResponse {
    status: string;
    message: string;
    data: PublicSettings;
}

export const getPublicSettings = async (): Promise<SettingsResponse> => {
    try {
        const response = await apiClient.get(API_ENDPOINTS.SETTINGS_PUBLIC);
        return response.data;
    } catch (error: any) {
        throw error.response?.data || error;
    }
};

export const PAYMENT_METHOD_MAP: Record<string, string> = {
    cod: 'Thanh toán khi nhận hàng',
    momo: 'Thanh toán qua ví MoMo',
    vnpay: 'Thanh toán qua VNPAY',
    bank: 'Chuyển khoản ngân hàng',
    paypal: 'Thanh toán qua PayPal',
};

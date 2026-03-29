import apiClient from './api';
import { API_ENDPOINTS } from '../config/api';

export interface ShippingRate {
    _id: string;
    shippingMethod: string;
    fixedPrice: number;
    freeShippingThreshold?: number;
    estimatedDeliveryDays?: number;
    applicableRegions: string[];
    priority?: number;
    shippingFee?: number;
    isFree?: boolean;
    provider?: {
        _id: string;
        name: string;
        logo?: string;
    };
}

export const getAvailableShippingRates = async (orderValue: number, city?: string): Promise<{ status: string; data: ShippingRate[] }> => {
    try {
        const url = city
            ? `/shipping/available-rates?orderValue=${orderValue}&city=${encodeURIComponent(city)}`
            : `/shipping/available-rates?orderValue=${orderValue}`;
        const response = await apiClient.get(url);
        return response.data;
    } catch (error: any) {
        throw error.response?.data || error;
    }
};

export const calculateShippingFee = async (rateId: string, orderValue: number): Promise<{ status: string; data: number }> => {
    try {
        const response = await apiClient.post('/shipping/calculate-fee', { rateId, orderValue });
        return response.data;
    } catch (error: any) {
        throw error.response?.data || error;
    }
};

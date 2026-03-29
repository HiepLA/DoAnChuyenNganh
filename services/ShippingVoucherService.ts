import apiClient from './api';

export interface ShippingVoucher {
    _id: string;
    code: string;
    name: string;
    description?: string;
    type: 'percentage' | 'fixed';
    value: number;
    minOrderValue: number;
    maxDiscount?: number;
    startDate: string;
    endDate: string;
    isActive: boolean;
    shippingProviders: any[];
}

export interface ValidateShippingVoucherResponse {
    status: string;
    message: string;
    data: {
        discountAmount: number;
        voucher: any;
    };
}

export const validateShippingVoucher = async (
    code: string,
    shippingProviderId: string,
    orderTotal: number,
    userId?: string
): Promise<ValidateShippingVoucherResponse> => {
    try {
        const response = await apiClient.post('/shipping-voucher/validate', {
            code,
            shippingProviderId,
            orderTotal,
            userId,
        });
        return response.data;
    } catch (error: any) {
        throw error.response?.data || error;
    }
};

export const getAllShippingVouchers = async (): Promise<{ status: string; data: ShippingVoucher[] }> => {
    try {
        const response = await apiClient.get('/shipping-voucher/get-all');
        return response.data;
    } catch (error: any) {
        throw error.response?.data || error;
    }
};
export const getActiveShippingVouchers = async (): Promise<{ status: string; data: ShippingVoucher[] }> => {
    try {
        const response = await apiClient.get('/shipping-voucher/get-active');
        return response.data;
    } catch (error: any) {
        throw error.response?.data || error;
    }
};

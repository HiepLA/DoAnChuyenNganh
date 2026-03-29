import apiClient from './api';

export interface Voucher {
    _id: string;
    code: string;
    name: string;
    description?: string;
    type: 'percentage' | 'fixed' | 'voucher_shop_wide' | 'voucher_new_user';
    discountType?: 'percentage' | 'fixed'; // Legacy
    value: number;
    discountValue?: number; // Legacy
    minPurchase: number;
    minOrderValue?: number; // Legacy
    maxDiscount?: number;
    discountAmount?: number;
    startDate: string;
    endDate: string;
    isActive: boolean;
    isShopWide: boolean;
    promotion?: any;
    promotionId?: string;
}

export interface ValidateVoucherResponse {
    status: string;
    message: string;
    data: {
        discountAmount: number;
        promotion: any;
        promotionId?: string;
    };
}

export const validateVoucher = async (
    code: string,
    orderItems: any[],
    totalPrice: number
): Promise<ValidateVoucherResponse> => {
    try {
        const response = await apiClient.post('/voucher/validate', {
            code,
            orderItems,
            totalPrice,
        });
        return response.data;
    } catch (error: any) {
        throw error.response?.data || error;
    }
};

export const getActiveVouchers = async (): Promise<{ status: string; data: Voucher[] }> => {
    try {
        const response = await apiClient.get('/promotion/get-active');
        return response.data;
    } catch (error: any) {
        throw error.response?.data || error;
    }
};

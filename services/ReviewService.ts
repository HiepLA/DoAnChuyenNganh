import apiClient from './api';
import { API_BASE_URL } from '../config/api';

export const API_ENDPOINTS_REVIEW = {
    CREATE_REVIEW: '/review/create',
    GET_PRODUCT_REVIEWS: (id: string) => `/review/product/${id}`,
    CAN_REVIEW_ORDER: (id: string) => `/review/can-review/${id}`,
};

export interface Review {
    _id: string;
    user: {
        _id: string;
        name: string;
        avatar?: string;
    };
    product: string;
    order: string;
    rating: number;
    content: string;
    images?: string[];
    video?: string;
    tags?: string[];
    variation?: {
        size?: string;
        color?: string;
        material?: string;
    };
    isActive: boolean;
    createdAt: string;
}

export interface ReviewResponse {
    status: string;
    message: string;
    data: {
        reviews: Review[];
        pagination: {
            page: number;
            limit: number;
            total: number;
            pages: number;
        };
        ratingStats: any[];
    };
}

export const createReview = async (data: any) => {
    try {
        const response = await apiClient.post(API_ENDPOINTS_REVIEW.CREATE_REVIEW, data);
        return response.data;
    } catch (error: any) {
        throw error.response?.data || error;
    }
};

export const getProductReviews = async (productId: string): Promise<ReviewResponse> => {
    try {
        const response = await apiClient.get(API_ENDPOINTS_REVIEW.GET_PRODUCT_REVIEWS(productId));
        return response.data;
    } catch (error: any) {
        throw error.response?.data || error;
    }
};

export const canReviewOrder = async (orderId: string) => {
    try {
        const response = await apiClient.get(API_ENDPOINTS_REVIEW.CAN_REVIEW_ORDER(orderId));
        return response.data;
    } catch (error: any) {
        throw error.response?.data || error;
    }
};

import apiClient from './api';
import { API_ENDPOINTS } from '../config/api';

export interface OrderItem {
  name: string;
  amount: number;
  image: string;
  price: number;
  product: string;
  discount?: number;
  variation?: {
    size?: string;
    color?: string;
    material?: string;
    sku?: string;
  };
}

export interface Order {
  _id: string;
  orderItems: OrderItem[];
  shippingAddress: {
    fullName: string;
    address: string;
    city: string;
    phone: string;
  };
  paymentMethod: string;
  itemsPrice: number;
  shippingPrice: number;
  totalPrice: number;
  user: string;
  isPaid: boolean;
  paidAt?: string;
  isDelivered: boolean;
  deliveredAt?: string;
  status: string;
  shippingMethod?: string;
  shippingCompany?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
  allItemsReviewed?: boolean;
  statusHistory?: {
    status: string;
    changedAt: string;
    note?: string;
    location?: string;
  }[];
  shippingStatus?: string;
  shippingOrder?: {
    status: string;
    trackingNumber?: string;
    statusHistory?: {
      status: string;
      changedAt: string;
      note?: string;
      location?: string;
    }[];
    provider?: {
      name: string;
      logo?: string;
    };
  };
}

export interface OrderListResponse {
  status: string;
  message: string;
  data: Order[];
  total?: number;
}

export interface OrderDetailsResponse {
  status: string;
  message: string;
  data: Order;
}

export interface CreateOrderData {
  orderItems: OrderItem[];
  paymentMethod: string;
  itemsPrice: number;
  shippingPrice: number;
  totalPrice: number;
  fullName: string;
  address: string;
  city: string;
  province?: string;
  district?: string;
  ward?: string;
  phone: string;
  user: string;
  email?: string;
  isPaid?: boolean;
  paidAt?: string;
  shippingMethod?: 'standard' | 'fast' | 'express' | 'custom';
  note?: string;
  voucherDiscount?: number;
  voucherCode?: string;
  promotionId?: string;
  shippingVoucherId?: string;
  freeshipCode?: string;
  freeshipDiscount?: number;
}

export const createOrder = async (data: CreateOrderData): Promise<OrderDetailsResponse> => {
  try {
    const payload = {
      ...data,
      shippingMethod: data.shippingMethod || 'standard',
    };
    const response = await apiClient.post(API_ENDPOINTS.ORDER_CREATE, payload);
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const getOrderByUserId = async (userId: string): Promise<OrderListResponse> => {
  if (!userId) {
    throw new Error('User ID is required');
  }
  try {
    const response = await apiClient.get(API_ENDPOINTS.ORDER_GET_ALL_BY_USER(userId));
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const getDetailsOrder = async (orderId: string): Promise<OrderDetailsResponse> => {
  if (!orderId) {
    throw new Error('Order ID is required');
  }
  try {
    const response = await apiClient.get(API_ENDPOINTS.ORDER_GET_DETAILS(orderId));
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const cancelOrder = async (
  orderId: string,
  orderItems: string[],
  cancelReason?: string
): Promise<OrderDetailsResponse> => {
  try {
    const response = await apiClient.delete(API_ENDPOINTS.ORDER_CANCEL(orderId), {
      data: {
        orderItems,
        cancelReason: cancelReason || '',
      },
    });
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

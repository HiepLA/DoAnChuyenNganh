import apiClient from './api';
import { API_ENDPOINTS } from '../config/api';

export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
    isError?: boolean;
    products?: any[]; // For product recommendations
    orders?: any[];   // For order tracking
    promotions?: any[]; // For promotion info
}

export const sendChatMessage = async (
    message: string,
    conversationHistory: any[] = [],
    token: string | null = null,
    attachments: any[] = []
): Promise<any> => {
    try {
        const config = token ? {
            headers: {
                token: `Bearer ${token}`
            }
        } : {};

        const response = await apiClient.post(API_ENDPOINTS.CHAT_MESSAGE, {
            message,
            conversationHistory,
            attachments
        }, config);

        return response.data;
    } catch (error: any) {
        throw error.response?.data || error;
    }
};

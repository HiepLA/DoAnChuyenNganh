import apiClient from './api';

export const CartService = {
    syncCart: async (cartItems: any[]) => {
        try {
            const response = await apiClient.post('/cart/sync-cart', { cartItems });
            return response.data;
        } catch (error) {
            console.error('Sync cart error:', error);
            throw error;
        }
    },

    addToCart: async (orderItem: any) => {
        try {
            const response = await apiClient.post('/cart/add-to-cart', { orderItem });
            return response.data;
        } catch (error) {
            console.error('Add to cart error:', error);
            throw error;
        }
    },

    updateCartItem: async (product: string, variation: any, amount: number) => {
        try {
            const response = await apiClient.post('/cart/update-cart-item', {
                product,
                variation,
                amount
            });
            return response.data;
        } catch (error) {
            console.error('Update cart item error:', error);
            throw error;
        }
    },

    deleteCartItem: async (product: string, variation: any) => {
        try {
            const response = await apiClient.post('/cart/delete-cart-item', {
                product,
                variation
            });
            return response.data;
        } catch (error) {
            console.error('Delete cart item error:', error);
            throw error;
        }
    }
};

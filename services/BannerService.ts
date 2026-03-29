import api from './api';

export interface Banner {
    _id: string;
    image: string;
    type: string;
    link?: string;
    isActive: boolean;
}

export const getAllBanners = async (type?: string): Promise<Banner[]> => {
    try {
        const url = type ? `/banner/get-all?type=${type}` : '/banner/get-all';
        const response = await api.get(url);
        if (response.data?.status === 'OK') {
            return response.data.data;
        }
        return [];
    } catch (error) {
        console.error('Error fetching banners:', error);
        return [];
    }
};

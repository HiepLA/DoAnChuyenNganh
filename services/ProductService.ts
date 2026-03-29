import apiClient from './api';
import { API_ENDPOINTS } from '../config/api';

export interface ProductVariation {
  _id?: string;
  size?: string;
  color?: string;
  material?: string;
  sku?: string;
  stock?: number;
  price?: number;
  image?: string;
  isActive?: boolean;
}

type ReferenceField =
  | string
  | {
    _id: string;
    name?: string;
    slug?: string;
    logo?: string;
  };

export interface Product {
  _id: string;
  name: string;
  image: string;
  images?: string[];
  type: string;
  price: number;
  originalPrice?: number;
  countInStock: number;
  rating: number;
  description: string;
  shortDescription?: string;
  discount?: number;
  selled?: number;
  brand?: ReferenceField;
  category?: ReferenceField;
  hasVariations?: boolean;
  variations?: ProductVariation[];
  baseSKU?: string;
}

export interface ProductListResponse {
  status: string;
  message: string;
  data: Product[];
  total?: number;
  pageCurrent?: number;
  totalPage?: number;
}

export interface ProductDetailsResponse {
  status: string;
  message: string;
  data: Product;
}

export const getAllProduct = async (
  search?: string,
  limit?: number,
  page?: number
): Promise<ProductListResponse> => {
  try {
    const params: any = {};
    if (limit) params.limit = limit;
    if (page) params.page = page;
    if (search) {
      params.filter = ['name', search];
    }

    const queryString = new URLSearchParams();
    if (limit) queryString.append('limit', limit.toString());
    if (page) queryString.append('page', page.toString());
    if (search) {
      queryString.append('filter', 'name');
      queryString.append('filter', search);
    }

    const url = queryString.toString()
      ? `${API_ENDPOINTS.PRODUCT_GET_ALL}?${queryString.toString()}`
      : API_ENDPOINTS.PRODUCT_GET_ALL;

    const response = await apiClient.get(url);
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const getDetailsProduct = async (id: string): Promise<ProductDetailsResponse> => {
  try {
    const response = await apiClient.get(API_ENDPOINTS.PRODUCT_GET_DETAILS(id));
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const searchProducts = async (
  keyword: string,
  limit: number = 20
): Promise<ProductListResponse> => {
  try {
    const response = await apiClient.get(
      `${API_ENDPOINTS.PRODUCT_SEARCH}?keyword=${encodeURIComponent(keyword)}&limit=${limit}`
    );
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const getFeaturedProducts = async (limit: number = 10): Promise<ProductListResponse> => {
  try {
    const response = await apiClient.get(`${API_ENDPOINTS.PRODUCT_FEATURED}?limit=${limit}`);
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const getNewProducts = async (limit: number = 10): Promise<ProductListResponse> => {
  try {
    const response = await apiClient.get(`${API_ENDPOINTS.PRODUCT_NEW}?limit=${limit}`);
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const getBestSellingProducts = async (limit: number = 10): Promise<ProductListResponse> => {
  try {
    const response = await apiClient.get(`${API_ENDPOINTS.PRODUCT_BEST_SELLING}?limit=${limit}`);
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const getMostFavoriteProducts = async (limit: number = 10): Promise<ProductListResponse> => {
  try {
    const response = await apiClient.get(`${API_ENDPOINTS.PRODUCT_MOST_FAVORITE}?limit=${limit}`);
    return response.data;

  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const getMyFavoriteProducts = async (limit: number = 20): Promise<ProductListResponse> => {
  try {
    const response = await apiClient.get(`${API_ENDPOINTS.PRODUCT_FAVORITE_ME}?limit=${limit}`);
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const getRelatedProducts = async (type: string, limit: number = 10): Promise<ProductListResponse> => {
  try {
    const queryString = new URLSearchParams();
    if (limit) queryString.append('limit', limit.toString());
    if (type) {
      queryString.append('filter', 'type');
      queryString.append('filter', type);
    }
    const url = `${API_ENDPOINTS.PRODUCT_GET_ALL}?${queryString.toString()}`;
    const response = await apiClient.get(url);
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const addFavorite = async (id: string): Promise<any> => {
  try {
    // Note: Assuming endpoint is /product/:id/favorite. PRODUCT_GET_ALL is /product/get-all, so we need base /product
    // However, based on Frontend service: `${process.env.REACT_APP_API_URL}/product/${id}/favorite`
    // API_ENDPOINTS.PRODUCT_GET_ALL is '/product/get-all'.
    // We should construct the url manually or add to config.
    // Let's use string literal with base path since we don't have PRODUCT_BASE. 
    // Actually, looking at config/api.ts, we don't have a simple BASE product path.
    // Using '/product/' + id + '/favorite' is safe assumption if backend routes match frontend service.
    const response = await apiClient.post(`/product/${id}/favorite`);
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const removeFavorite = async (id: string): Promise<any> => {
  try {
    const response = await apiClient.delete(`/product/${id}/favorite`);
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export const getAllCategory = async (): Promise<{ status: string; message: string; data: any[] }> => {
  try {
    const response = await apiClient.get(`${API_ENDPOINTS.PRODUCT_GET_ALL_TYPE}`);
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

export interface ImageSearchResponse {
  status: string;
  message: string;
  imageDescription?: string;
  searchText?: string;
  data: Product[];
  total: number;
}

export const searchByImage = async (imageUri: string, type: string = 'image/jpeg'): Promise<ImageSearchResponse> => {
  try {
    const formData = new FormData();
    formData.append('image', {
      uri: imageUri,
      type: type,
      name: 'upload.jpg',
    } as any);

    const response = await apiClient.post('/product/search-by-image', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  } catch (error: any) {
    throw error.response?.data || error;
  }
};

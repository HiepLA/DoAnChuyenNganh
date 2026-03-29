// API Configuration
// Thay đổi URL này theo địa chỉ backend của bạn
// Ví dụ: 'http://localhost:3001/api' hoặc 'http://192.168.1.100:3001/api' (cho mobile device)
// Để tìm IP local: ipconfig (Windows) hoặc ifconfig (Mac/Linux)

// Lưu ý: Khi chạy trên thiết bị thật, không dùng localhost
// Phải dùng IP của máy tính chạy backend
// Ví dụ: http://192.168.1.5:3001/api

export const API_BASE_URL = __DEV__
  ? 'http://172.26.87.96:3001/api' // IP ZeroTier của máy Backend
  : 'https://api.walkzy.vn/api';   // Production (để sau)


export const API_ENDPOINTS = {
  // User
  USER_LOGIN: '/user/sign-in',
  USER_SIGNUP: '/user/sign-up',
  USER_LOGOUT: '/user/log-out',
  USER_REFRESH_TOKEN: '/user/refresh-token',
  USER_GET_DETAILS: (id: string) => `/user/get-details/${id}`,
  USER_UPDATE: (id: string) => `/user/update-user/${id}`,

  // Product
  PRODUCT_GET_ALL: '/product/get-all',
  PRODUCT_GET_ALL_TYPE: '/product/get-all-type',
  PRODUCT_GET_DETAILS: (id: string) => `/product/get-details/${id}`,
  PRODUCT_SEARCH: '/product/search',
  PRODUCT_FEATURED: '/product/featured',
  PRODUCT_NEW: '/product/new',
  PRODUCT_BEST_SELLING: '/product/best-selling',
  PRODUCT_MOST_FAVORITE: '/product/most-favorite',
  PRODUCT_FAVORITE_ME: '/product/favorite/me',

  // Order
  ORDER_CREATE: '/order/create',
  ORDER_GET_ALL_BY_USER: (id: string) => `/order/get-all-order/${id}`,
  ORDER_GET_DETAILS: (id: string) => `/order/get-details-order/${id}`,
  ORDER_CANCEL: (id: string) => `/order/cancel-order/${id}`,

  // Settings
  SETTINGS_PUBLIC: '/settings/public',

  // Chat
  CHAT_MESSAGE: '/chat/message',

};



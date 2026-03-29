// Cấu hình Google OAuth (thay bằng client id thật của bạn)
// Hướng dẫn lấy client id:
// - Vào Google Cloud Console → Credentials → Create OAuth Client ID
// - Tạo 3 client id: Web, iOS, Android (khuyên dùng)
// - Trong Expo, redirectUri sẽ được expo-auth-session tự động xử lý

export const GOOGLE_CLIENT_IDS = {
  expo: '113955710962-r36koap4ll7q1m27t4i79ve1r83mso5d.apps.googleusercontent.com',
  ios: '113955710962-r36koap4ll7q1m27t4i79ve1r83mso5d.apps.googleusercontent.com',
  android: '113955710962-r36koap4ll7q1m27t4i79ve1r83mso5d.apps.googleusercontent.com',
  web: '113955710962-r36koap4ll7q1m27t4i79ve1r83mso5d.apps.googleusercontent.com',
};

// Scopes mặc định cho profile + email
export const GOOGLE_SCOPES = ['openid', 'profile', 'email'];

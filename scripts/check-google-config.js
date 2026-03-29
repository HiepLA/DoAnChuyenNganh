/**
 * Google OAuth Configuration Checker
 * Chạy file này để kiểm tra cấu hình Google OAuth
 * 
 * Sử dụng: node scripts/check-google-config.js
 */

const GOOGLE_CLIENT_IDS = {
  expo: '113955710962-r36koap4ll7q1m27t4t79ve1r83ms05d.apps.googleusercontent.com',
  ios: '113955710962-r36koap4ll7q1m27t4t79ve1r83ms05d.apps.googleusercontent.com',
  android: '113955710962-r36koap4ll7q1m27t4t79ve1r83ms05d.apps.googleusercontent.com',
  web: '113955710962-r36koap4ll7q1m27t4t79ve1r83ms05d.apps.googleusercontent.com',
};

console.log('\n🔍 Google OAuth Configuration Check\n');
console.log('=' .repeat(60));

// Check if all client IDs are the same
const allSame = Object.values(GOOGLE_CLIENT_IDS).every(
  id => id === GOOGLE_CLIENT_IDS.expo
);

console.log('\n📱 Client IDs:');
console.log('  Expo:', GOOGLE_CLIENT_IDS.expo);
console.log('  iOS:', GOOGLE_CLIENT_IDS.ios);
console.log('  Android:', GOOGLE_CLIENT_IDS.android);
console.log('  Web:', GOOGLE_CLIENT_IDS.web);

if (allSame) {
  console.log('\n⚠️  WARNING: All Client IDs are the same!');
  console.log('  This is OK for Expo Go development.');
  console.log('  For production, you need separate IDs for each platform.');
}

// Check client ID format
const clientIdPattern = /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/;
const isValidFormat = clientIdPattern.test(GOOGLE_CLIENT_IDS.web);

console.log('\n✓ Client ID Format:');
if (isValidFormat) {
  console.log('  ✅ Valid Google Client ID format');
} else {
  console.log('  ❌ Invalid format! Should be: PROJECT_ID-RANDOM.apps.googleusercontent.com');
}

// Instructions
console.log('\n📋 Next Steps:');
console.log('  1. Verify Client ID on Google Cloud Console:');
console.log('     https://console.cloud.google.com/apis/credentials');
console.log('\n  2. Check Authorized Redirect URIs:');
console.log('     - https://auth.expo.io/@YOUR_USERNAME/MobileApp');
console.log('     - http://localhost:19006');
console.log('\n  3. Test Google login and check console logs');

console.log('\n' + '='.repeat(60));

// Check if running on dev server
console.log('\n🌐 Environment:');
console.log('  Current platform: Node.js script');
console.log('  Expected platform: React Native/Expo');
console.log('\n  To check in app, look for logs starting with:');
console.log('    - "=== Starting Google Login ==="');
console.log('    - "[AuthContext] Starting Google login with token"');

console.log('\n✅ Configuration check complete!\n');

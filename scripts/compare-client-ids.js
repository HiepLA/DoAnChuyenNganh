/**
 * So sánh Client ID giữa Web và Mobile
 */

const WEB_CLIENT_ID = '113955710962-r36koap4ll7q1m27t4i79ve1r83mso5d.apps.googleusercontent.com';
const MOBILE_CLIENT_ID = '113955710962-r36koap4ll7q1m27t4t79ve1r83ms05d.apps.googleusercontent.com';

console.log('\n🔍 So sánh Google Client IDs\n');
console.log('='.repeat(80));

console.log('\n📱 Web Frontend Client ID:');
console.log('  ', WEB_CLIENT_ID);

console.log('\n📱 Mobile App Client ID:');
console.log('  ', MOBILE_CLIENT_ID);

console.log('\n🔍 Phân tích sự khác biệt:');

// Tìm vị trí khác nhau
for (let i = 0; i < Math.max(WEB_CLIENT_ID.length, MOBILE_CLIENT_ID.length); i++) {
  if (WEB_CLIENT_ID[i] !== MOBILE_CLIENT_ID[i]) {
    console.log(`  ❌ Khác nhau tại vị trí ${i}:`);
    console.log(`     Web:    '${WEB_CLIENT_ID[i]}'`);
    console.log(`     Mobile: '${MOBILE_CLIENT_ID[i]}'`);
    
    const context = 10;
    const start = Math.max(0, i - context);
    const end = Math.min(WEB_CLIENT_ID.length, i + context);
    
    console.log(`\n  📝 Context:`);
    console.log(`     Web:    ...${WEB_CLIENT_ID.substring(start, end)}...`);
    console.log(`     Mobile: ...${MOBILE_CLIENT_ID.substring(start, end)}...`);
    break;
  }
}

console.log('\n⚠️  CẢNH BÁO:');
console.log('  Có 2 Client ID khác nhau!');
console.log('  Web đăng nhập được → Web Client ID hợp lệ');
console.log('  Mobile không đăng nhập được → Mobile Client ID có thể SAI');

console.log('\n✅ KHUYẾN NGHỊ:');
console.log('  1. Thử dùng Web Client ID cho Mobile App');
console.log('  2. Hoặc kiểm tra lại Google Console');
console.log('  3. Có thể cả 2 đều đúng nhưng Mobile Client chưa config redirect URI');

console.log('\n📝 Cách sửa:');
console.log('  Mở file: config/auth.ts');
console.log('  Thay tất cả Client ID thành:', WEB_CLIENT_ID);

console.log('\n' + '='.repeat(80) + '\n');

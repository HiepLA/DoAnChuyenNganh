import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { AuthProvider } from '@/contexts/AuthContext';
import { CartProvider } from '@/contexts/CartContext';

export const unstable_settings = {
  anchor: '(tabs)',
};

import { View } from 'react-native';
import ChatWidget from '@/components/ChatWidget';

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <AuthProvider>
      <CartProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <View style={{ flex: 1 }}>
            <Stack>
              <Stack.Screen name="login" options={{ headerShown: false }} />
              <Stack.Screen name="signup" options={{ title: 'Đăng ký', headerShown: true }} />
              <Stack.Screen name="test-api" options={{ title: 'Test API', headerShown: true }} />
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="product/[id]" options={{ title: 'Chi tiết sản phẩm' }} />
              <Stack.Screen name="cart/index" options={{ headerShown: false }} />
              <Stack.Screen name="cart/checkout" options={{ headerShown: false }} />
              <Stack.Screen name="cart/success" options={{ headerShown: false }} />
              <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
            </Stack>
            <ChatWidget />
          </View>
          <StatusBar style="auto" />
        </ThemeProvider>
      </CartProvider>
    </AuthProvider>
  );
}

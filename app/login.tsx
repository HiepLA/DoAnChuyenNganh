import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { makeRedirectUri } from 'expo-auth-session';
import * as Linking from 'expo-linking';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/contexts/AuthContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { GOOGLE_CLIENT_IDS, GOOGLE_SCOPES } from '@/config/auth';

WebBrowser.maybeCompleteAuthSession();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN_LENGTH = 6;

const getEmailError = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return 'Nhập email của bạn.';
  if (!EMAIL_REGEX.test(trimmed)) return 'Email chưa đúng định dạng.';
  return '';
};

const getPasswordError = (value: string) => {
  if (!value) return 'Nhập mật khẩu.';
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Mật khẩu tối thiểu ${PASSWORD_MIN_LENGTH} ký tự.`;
  }
  return '';
};

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });

  const router = useRouter();
  const { login, loginWithGoogle } = useAuth();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  // Cấu hình chuẩn cho thiết bị thật, tự động chọn URI an toàn nhất
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: GOOGLE_CLIENT_IDS.web, // Đây là Client ID quan trọng nhất
    webClientId: GOOGLE_CLIENT_IDS.web,
    scopes: GOOGLE_SCOPES,
  } as any);

  const emailError = useMemo(() => getEmailError(email), [email]);
  const passwordError = useMemo(() => getPasswordError(password), [password]);
  const canSubmit = !emailError && !passwordError && !isLoading;

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const translateAnim = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 350, useNativeDriver: true }),
      Animated.timing(translateAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start();
  }, [fadeAnim, translateAnim]);

  const handleLogin = async () => {
    if (!canSubmit) {
      setTouched({ email: true, password: true });
      return;
    }

    setIsLoading(true);
    const credential = email.trim();
    try {
      await login({ email: credential, password });
      router.replace('/(tabs)');
    } catch (err: any) {
      Alert.alert(
        'Đăng nhập thất bại',
        err?.message || err?.response?.data?.message || 'Vui lòng thử lại.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    console.log('=== Starting Google Login ===');
    console.log('Request ready:', request ? 'Yes' : 'No');

    if (!request) {
      Alert.alert('Lỗi', 'Google OAuth chưa sẵn sàng. Vui lòng thử lại sau.');
      return;
    }

    try {
      setIsGoogleLoading(true);
      console.log('--- ĐANG MỞ GOOGLE LOGIN ---');
      // Đảm bảo dùng Proxy để có link https://auth.expo.io
      const result = await promptAsync({
        useProxy: true,
      } as any);
      console.log('Kết quả prompt:', result.type);
    } catch (error: any) {
      console.error('Google login catch error:', error);
      Alert.alert('Đăng nhập Google thất bại', error?.message || 'Vui lòng thử lại.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  useEffect(() => {
    console.log('Google OAuth Response:', response);

    if (response?.type === 'success') {
      const idToken = response.authentication?.idToken;
      console.log('ID Token received:', idToken ? 'Yes' : 'No');

      if (!idToken) {
        console.error('No ID token in response');
        Alert.alert('Lỗi', 'Không nhận được token từ Google');
        return;
      }

      (async () => {
        try {
          setIsGoogleLoading(true);
          console.log('Sending token to backend...');
          await loginWithGoogle({ token: idToken });
          console.log('Login successful, redirecting...');
          router.replace('/(tabs)');
        } catch (err: any) {
          console.error('Google login error:', err);
          const errorMessage = err?.message || err?.response?.data?.message || 'Vui lòng thử lại.';
          Alert.alert('Đăng nhập Google thất bại', errorMessage);
        } finally {
          setIsGoogleLoading(false);
        }
      })();
    } else if (response?.type === 'error') {
      console.error('Google OAuth error:', response.error);
      Alert.alert('Lỗi xác thực', response.error?.message || 'Không thể kết nối với Google');
    } else if (response?.type === 'cancel') {
      console.log('User cancelled Google login');
    }
  }, [response, loginWithGoogle, router]);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.backgroundLight }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: colors.cardBackground,
              opacity: fadeAnim,
              transform: [{ translateY: translateAnim }],
            },
          ]}
        >
          <ThemedText style={[styles.title, { color: colors.text }]}>Đăng nhập</ThemedText>

          <View style={styles.inputGroup}>
            <ThemedText style={[styles.label, { color: colors.text }]}>Email</ThemedText>
            <View
              style={[
                styles.inputWrapper,
                touched.email && emailError && styles.inputError,
              ]}
            >
              <Ionicons name="mail-outline" size={18} color={colors.icon} />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="vidu@walkzy.com"
                placeholderTextColor={colors.text + '60'}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                onBlur={() => setTouched((p) => ({ ...p, email: true }))}
              />
            </View>
            {touched.email && emailError && (
              <ThemedText style={styles.errorText}>{emailError}</ThemedText>
            )}
          </View>

          <View style={styles.inputGroup}>
            <ThemedText style={[styles.label, { color: colors.text }]}>Mật khẩu</ThemedText>
            <View
              style={[
                styles.inputWrapper,
                touched.password && passwordError && styles.inputError,
              ]}
            >
              <Ionicons name="lock-closed-outline" size={18} color={colors.icon} />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Nhập mật khẩu"
                placeholderTextColor={colors.text + '60'}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                autoCapitalize="none"
                onBlur={() => setTouched((p) => ({ ...p, password: true }))}
              />
              <TouchableOpacity onPress={() => setShowPassword((p) => !p)}>
                <Ionicons
                  name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                  size={20}
                  color={colors.icon}
                />
              </TouchableOpacity>
            </View>
            {touched.password && passwordError && (
              <ThemedText style={styles.errorText}>{passwordError}</ThemedText>
            )}
          </View>

          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: colors.tint, opacity: canSubmit ? 1 : 0.6 }]}
            onPress={handleLogin}
            disabled={!canSubmit}
            activeOpacity={0.9}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <ThemedText style={styles.buttonText}>Đăng nhập</ThemedText>
            )}
          </TouchableOpacity>

          <View style={styles.quickLoginHeader}>
            <View style={styles.dividerLine} />
            <ThemedText style={styles.quickLoginText}>Đăng nhập nhanh</ThemedText>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity
            style={[
              styles.secondaryButton,
              { borderColor: colors.border },
              (isGoogleLoading || !request) && styles.buttonDisabled,
            ]}
            onPress={handleGoogleLogin}
            disabled={isGoogleLoading || !request}
            activeOpacity={0.9}
          >
            {isGoogleLoading ? (
              <ActivityIndicator color={colors.text} />
            ) : (
              <>
                <Ionicons name="logo-google" size={18} color={colors.text} />
                <ThemedText style={[styles.secondaryText, { color: colors.text }]}>Google</ThemedText>
              </>
            )}
          </TouchableOpacity>

          <View style={styles.switchRow}>
            <ThemedText style={styles.switchText}>Chưa có tài khoản?</ThemedText>
            <TouchableOpacity onPress={() => router.push('/signup')}>
              <ThemedText style={[styles.linkText, { color: colors.tint }]}>Đăng ký</ThemedText>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.guestButton}
            onPress={() => router.replace('/(tabs)')}
          >
            <ThemedText style={[styles.guestText, { color: colors.text + '80' }]}>Khám phá ứng dụng không cần đăng nhập</ThemedText>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  card: {
    borderRadius: 12,
    padding: 24,
    gap: 16,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 8,
  },
  title: { fontSize: 24, fontWeight: '700', fontFamily: 'Inter' },
  inputGroup: { gap: 8 },
  label: { fontSize: 14, fontFamily: 'Inter' },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 12,
    minHeight: 48,
  },
  inputError: { borderColor: '#FF6B6B' },
  input: { flex: 1, fontSize: 16, fontFamily: 'Inter' },
  errorText: { color: '#FF6B6B', fontSize: 12, fontFamily: 'Inter' },
  primaryButton: { borderRadius: 12, height: 48, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600', fontFamily: 'Inter' },
  quickLoginHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  quickLoginText: { fontSize: 14, fontFamily: 'Inter', color: '#8A94A6' },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: '#DCE2F1' },
  secondaryButton: {
    borderRadius: 12,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  buttonDisabled: { opacity: 0.6 },
  secondaryText: { fontSize: 15, fontFamily: 'Inter', fontWeight: '600' },
  switchRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 16 },
  switchText: { fontSize: 14, color: '#8A94A6', fontFamily: 'Inter' },
  linkText: { fontSize: 14, fontFamily: 'Inter' },
  guestButton: {
    marginTop: 8,
    alignItems: 'center',
    paddingVertical: 10,
  },
  guestText: {
    fontSize: 14,
    fontFamily: 'Inter',
    textDecorationLine: 'underline',
  },
});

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
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/themed-text';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { signupUser } from '@/services/UserService';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getNameError = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return 'Nhập họ và tên.';
  if (trimmed.length < 3) return 'Họ tên tối thiểu 3 ký tự.';
  return '';
};

const getEmailError = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return 'Nhập email đăng ký.';
  if (!EMAIL_REGEX.test(trimmed)) return 'Email chưa đúng định dạng.';
  return '';
};

const getPasswordError = (value: string) => {
  if (!value) return 'Nhập mật khẩu.';
  if (value.length < 8) return 'Mật khẩu tối thiểu 8 ký tự.';
  return '';
};

const getConfirmError = (password: string, confirm: string) => {
  if (!confirm) return 'Nhập lại mật khẩu.';
  if (password !== confirm) return 'Mật khẩu không trùng khớp.';
  return '';
};

export default function SignupScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [touched, setTouched] = useState({
    name: false,
    email: false,
    password: false,
    confirm: false,
    terms: false,
  });

  const nameError = useMemo(() => getNameError(name), [name]);
  const emailError = useMemo(() => getEmailError(email), [email]);
  const passwordError = useMemo(() => getPasswordError(password), [password]);
  const confirmError = useMemo(() => getConfirmError(password, confirmPassword), [password, confirmPassword]);

  const canSubmit =
    !nameError &&
    !emailError &&
    !passwordError &&
    !confirmError &&
    acceptTerms &&
    !isLoading;

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const translateAnim = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 350, useNativeDriver: true }),
      Animated.timing(translateAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start();
  }, [fadeAnim, translateAnim]);

  const handleSignup = async () => {
    if (!canSubmit) {
      setTouched({ name: true, email: true, password: true, confirm: true, terms: true });
      return;
    }

    setIsLoading(true);
    try {
      const response = await signupUser({
        name: name.trim(),
        email: email.trim(),
        password,
        confirmPassword,
      });

      if (response?.status === 'OK') {
        Alert.alert('Thành công', 'Đăng ký tài khoản thành công!', [
          { text: 'Đăng nhập', onPress: () => router.replace('/login') },
        ]);
      } else {
        Alert.alert('Đăng ký thất bại', response?.message || 'Vui lòng thử lại.');
      }
    } catch (err: any) {
      Alert.alert('Đăng ký thất bại', err?.message || err?.response?.data?.message || 'Vui lòng thử lại.');
    } finally {
      setIsLoading(false);
    }
  };

const renderInput = (
  field: keyof typeof touched,
  label: string,
  value: string,
  onChange: (text: string) => void,
  icon: keyof typeof Ionicons.glyphMap,
  options: {
    placeholder: string;
    secureTextEntry?: boolean;
    showToggle?: boolean;
    onToggle?: () => void;
    keyboardType?: 'default' | 'email-address';
    autoCapitalize?: 'none' | 'sentences' | 'words';
    touched?: boolean;
    error?: string;
  }
) => (
    <View style={styles.inputGroup}>
      <ThemedText style={[styles.label, { color: colors.text }]}>{label}</ThemedText>
      <View
        style={[
          styles.inputWrapper,
          options.touched && options.error && styles.inputError,
        ]}
      >
        <Ionicons name={icon} size={18} color={colors.icon} />
        <TextInput
          style={[styles.input, { color: colors.text }]}
          value={value}
          onChangeText={onChange}
          placeholder={options.placeholder}
          placeholderTextColor={colors.text + '60'}
          secureTextEntry={options.secureTextEntry}
          keyboardType={options.keyboardType}
          autoCapitalize={options.autoCapitalize ?? 'none'}
          autoCorrect={false}
          onBlur={() => {
            setTouched((prev) => ({ ...prev, [field]: true }));
          }}
        />
        {options.showToggle && options.onToggle && (
          <TouchableOpacity onPress={options.onToggle}>
            <Ionicons
              name={options.secureTextEntry ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={colors.icon}
            />
          </TouchableOpacity>
        )}
      </View>
      {options.touched && options.error && (
        <ThemedText style={styles.errorText}>{options.error}</ThemedText>
      )}
    </View>
  );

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
              shadowColor: colors.shadow,
              opacity: fadeAnim,
              transform: [{ translateY: translateAnim }],
            },
          ]}
        >
          <ThemedText style={[styles.title, { color: colors.text }]}>Tạo tài khoản</ThemedText>

          {renderInput('name', 'Họ và tên', name, setName, 'person-outline', {
            placeholder: 'Nguyễn Văn A',
            autoCapitalize: 'words',
            touched: touched.name,
            error: nameError,
          })}

        {renderInput('email', 'Email', email, setEmail, 'mail-outline', {
          placeholder: 'ban@walkzy.com',
          keyboardType: 'email-address',
          touched: touched.email,
          error: emailError,
        })}

          {renderInput('password', 'Mật khẩu', password, setPassword, 'lock-closed-outline', {
            placeholder: 'Ít nhất 8 ký tự',
            secureTextEntry: !showPassword,
            showToggle: true,
            onToggle: () => setShowPassword((prev) => !prev),
            touched: touched.password,
            error: passwordError,
          })}

          {renderInput('confirm', 'Nhập lại mật khẩu', confirmPassword, setConfirmPassword, 'repeat-outline', {
            placeholder: 'Nhập lại mật khẩu',
            secureTextEntry: !showConfirm,
            showToggle: true,
            onToggle: () => setShowConfirm((prev) => !prev),
            touched: touched.confirm,
            error: confirmError,
          })}

          <TouchableOpacity
            style={styles.termsRow}
            onPress={() => {
              setAcceptTerms((prev) => !prev);
              setTouched((prev) => ({ ...prev, terms: true }));
            }}
            activeOpacity={0.8}
          >
            <View
              style={[
                styles.checkbox,
                acceptTerms && styles.checkboxActive,
                !acceptTerms && touched.terms && styles.checkboxError,
              ]}
            >
              {acceptTerms && <Ionicons name="checkmark" size={14} color="#fff" />}
            </View>
            <ThemedText style={[styles.termsText, { color: colors.text }]}>Tôi đồng ý với điều khoản sử dụng.</ThemedText>
          </TouchableOpacity>
          {touched.terms && !acceptTerms && (
            <ThemedText style={styles.errorText}>Vui lòng đồng ý để tiếp tục.</ThemedText>
          )}

          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: colors.tint, opacity: canSubmit ? 1 : 0.6 }]}
            onPress={handleSignup}
            disabled={!canSubmit}
            activeOpacity={0.9}
          >
            {isLoading ? <ActivityIndicator color="#fff" /> : <ThemedText style={styles.buttonText}>Đăng ký</ThemedText>}
          </TouchableOpacity>

          <View style={styles.switchRow}>
            <ThemedText style={styles.switchText}>Đã có tài khoản?</ThemedText>
            <TouchableOpacity onPress={() => router.replace('/login')}>
              <ThemedText style={[styles.linkText, { color: colors.tint }]}>Đăng nhập</ThemedText>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center',
  },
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
  termsRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#C8D0E4',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  checkboxActive: { backgroundColor: '#22C55E', borderColor: '#22C55E' },
  checkboxError: { borderColor: '#FF6B6B' },
  termsText: { flex: 1, fontSize: 13, fontFamily: 'Inter' },
  primaryButton: { borderRadius: 12, height: 48, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600', fontFamily: 'Inter' },
  switchRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8 },
  switchText: { fontSize: 14, color: '#8A94A6', fontFamily: 'Inter' },
  linkText: { fontSize: 14, fontFamily: 'Inter' },
});

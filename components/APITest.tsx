import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';
import { API_BASE_URL } from '../config/api';
import { getAllProduct } from '../services/ProductService';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';

export function APITest() {
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<string>('');
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const testConnection = async () => {
    setIsTesting(true);
    setTestResult('Đang kiểm tra kết nối...\n');

    try {
      // Test 1: Check API URL
      setTestResult((prev) => prev + `\n📋 API Base URL: ${API_BASE_URL}\n`);

      // Test 2: Try to fetch products
      setTestResult((prev) => prev + `\n🔄 Đang gọi API: ${API_BASE_URL}/product/get-all\n`);
      
      const startTime = Date.now();
      const response = await getAllProduct(undefined, 5); // Chỉ lấy 5 sản phẩm để test nhanh
      const duration = Date.now() - startTime;

      if (response.status === 'OK') {
        setTestResult(
          (prev) =>
            prev +
            `\n✅ Kết nối thành công!\n` +
            `⏱️ Thời gian: ${duration}ms\n` +
            `📦 Số sản phẩm: ${response.data?.length || 0}\n` +
            `📊 Tổng số: ${response.total || 0}\n`
        );
        Alert.alert('Thành công', `Kết nối API thành công!\nThời gian: ${duration}ms\nSố sản phẩm: ${response.data?.length || 0}`);
      } else {
        setTestResult((prev) => prev + `\n⚠️ API trả về: ${response.status}\n`);
        Alert.alert('Cảnh báo', `API trả về status: ${response.status}`);
      }
    } catch (error: any) {
      let errorMsg = 'Lỗi không xác định';
      
      if (error.code === 'ECONNABORTED') {
        errorMsg = 'Timeout - Không thể kết nối đến server';
      } else if (error.code === 'ERR_NETWORK' || error.message?.includes('Network')) {
        errorMsg = 'Lỗi mạng - Kiểm tra kết nối Wi-Fi';
      } else if (error.response) {
        errorMsg = `Lỗi ${error.response.status}: ${error.response.data?.message || error.message}`;
      } else {
        errorMsg = error.message || 'Lỗi không xác định';
      }

      setTestResult(
        (prev) =>
          prev +
          `\n❌ Lỗi: ${errorMsg}\n\n` +
          `💡 Hướng dẫn:\n` +
          `1. Kiểm tra IP trong config/api.ts có đúng không?\n` +
          `2. Backend có đang chạy không? (cd Backend && npm start)\n` +
          `3. Máy tính và điện thoại có cùng mạng Wi-Fi không?\n` +
          `4. Thử mở ${API_BASE_URL}/product/get-all trên trình duyệt máy tính\n` +
          `5. Kiểm tra firewall có chặn port 3001 không?\n`
      );
      
      Alert.alert('Lỗi kết nối', errorMsg);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <ThemedText type="title" style={styles.title}>
        Kiểm tra kết nối API
      </ThemedText>

      <View style={styles.infoBlock}>
        <ThemedText style={styles.info}>API URL hiện tại:</ThemedText>
        <ThemedText style={styles.url}>{API_BASE_URL}</ThemedText>
      </View>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: colors.tint }, isTesting && styles.buttonDisabled]}
        onPress={testConnection}
        disabled={isTesting}
      >
        <ThemedText style={styles.buttonText}>
          {isTesting ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}
        </ThemedText>
      </TouchableOpacity>

      {testResult ? (
        <ScrollView style={styles.resultContainer}>
          <ThemedText style={styles.resultText}>{testResult}</ThemedText>
        </ScrollView>
      ) : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    paddingTop: 60,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  info: {
    fontSize: 14,
    lineHeight: 20,
  },
  infoBlock: {
    marginBottom: 20,
    gap: 6,
  },
  url: {
    fontFamily: 'monospace',
    backgroundColor: '#f0f0f0',
    padding: 8,
    borderRadius: 4,
    marginTop: 8,
  },
  button: {
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 20,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  resultContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    maxHeight: 400,
  },
  resultText: {
    fontSize: 12,
    fontFamily: 'monospace',
    lineHeight: 18,
  },
});


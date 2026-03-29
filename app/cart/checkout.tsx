import React, { useMemo, useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image,
  Dimensions,
  Modal,
  SafeAreaView,
  FlatList,
  ActivityIndicator
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { createOrder } from '@/services/OrderService';
import { updateUser as apiUpdateUser } from '@/services/UserService';
import { AddressService, Province, District, Ward } from '@/services/AddressService';
import * as ShippingService from '@/services/ShippingService';
import * as VoucherService from '@/services/VoucherService';
import * as ShippingVoucherService from '@/services/ShippingVoucherService';
import * as SettingsService from '@/services/SettingsService';
import { ShippingRate } from '@/services/ShippingService';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

const { width, height } = Dimensions.get('window');
const PRIMARY_COLOR = '#0066FF';

const SHIPPING_METHODS = [
  { key: 'standard', label: 'Giao tiết kiệm', eta: '3-5 ngày', fee: 25000 },
  { key: 'fast', label: 'Giao nhanh', eta: '1-2 ngày', fee: 40000 },
];

const PAYMENT_METHODS_DEFAULT = [
  { key: 'later_money', label: 'Thanh toán khi nhận hàng' },
  { key: 'bank', label: 'Chuyển khoản ngân hàng' },
];

const formatCurrency = (value: number) => `${value.toLocaleString('vi-VN')}đ`;

export default function CheckoutScreen() {
  const { selectedItems, selectedSubtotal, removeSelectedItems } = useCart();
  const { user, refreshUser } = useAuth();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  // State for Order Info
  const [fullName, setFullName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');

  // Address State (Final values for display/submission)
  const [city, setCity] = useState(user?.city ?? '');
  const [district, setDistrict] = useState(user?.district ?? '');
  const [ward, setWard] = useState(user?.ward ?? '');
  const [specificAddress, setSpecificAddress] = useState(user?.address ?? '');

  // Address Selection Logic State (for the Modal)
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);

  // Selected Objects (for logic tracking)
  const [selectedProvince, setSelectedProvince] = useState<Province | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<District | null>(null);
  const [selectedWard, setSelectedWard] = useState<Ward | null>(null);

  // Shipping & Voucher State
  const [availableRates, setAvailableRates] = useState<ShippingRate[]>([]);
  const [selectedRate, setSelectedRate] = useState<ShippingRate | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<string>('later_money');
  const [availablePaymentMethods, setAvailablePaymentMethods] = useState<SettingsService.PaymentMethod[]>(PAYMENT_METHODS_DEFAULT);

  const [voucherCode, setVoucherCode] = useState('');
  const [voucherDiscount, setVoucherDiscount] = useState(0);
  const [appliedVoucher, setAppliedVoucher] = useState<any>(null);

  const [allVouchers, setAllVouchers] = useState<VoucherService.Voucher[]>([]);
  const [isVoucherModalVisible, setIsVoucherModalVisible] = useState(false);
  const [loadingVouchers, setLoadingVouchers] = useState(false);
  const [voucherTab, setVoucherTab] = useState<'shop' | 'shipping'>('shop');

  const [allShippingVouchers, setAllShippingVouchers] = useState<ShippingVoucherService.ShippingVoucher[]>([]);
  const [loadingShippingVouchers, setLoadingShippingVouchers] = useState(false);

  const [shippingVoucherCode, setShippingVoucherCode] = useState('');
  const [shippingVoucherDiscount, setShippingVoucherDiscount] = useState(0);
  const [appliedShippingVoucher, setAppliedShippingVoucher] = useState<any>(null);
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Address Edit Modal State
  const [isAddressModalVisible, setIsAddressModalVisible] = useState(false);

  // Picker UI State (Now nested inside Address Modal)
  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const [pickerTitle, setPickerTitle] = useState('');
  const [pickerData, setPickerData] = useState<any[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerType, setPickerType] = useState<'province' | 'district' | 'ward'>('province');

  // Voucher Inputs (UI Only)
  const [productVoucher, setProductVoucher] = useState('');
  const [shippingVoucher, setShippingVoucher] = useState('');

  // Initial Data Fetching
  useEffect(() => {
    loadProvinces();
    loadPublicSettings();
  }, []);

  const loadPublicSettings = async () => {
    try {
      const response = await SettingsService.getPublicSettings();
      if (response.status === 'OK' && response.data.paymentMethods) {
        const methods = response.data.paymentMethods.map(key => ({
          key,
          label: SettingsService.PAYMENT_METHOD_MAP[key] || key
        }));
        if (methods.length > 0) {
          setAvailablePaymentMethods(methods);
          // Set default if current is not in list
          if (!methods.some(m => m.key === paymentMethod)) {
            setPaymentMethod(methods[0].key);
          }
        }
      }
    } catch (error) {
      console.error('Error loading public settings:', error);
    }
  };

  // Sync state if user data changes (e.g., after initial load or refresh)
  useEffect(() => {
    if (user) {
      if (!fullName) setFullName(user.name ?? '');
      if (!phone) setPhone(user.phone ?? '');
      if (!city) setCity(user.city ?? '');
      if (!district) setDistrict(user.district ?? '');
      if (!ward) setWard(user.ward ?? '');
      if (!specificAddress) setSpecificAddress(user.address ?? '');
    }
  }, [user]);

  const loadProvinces = async () => {
    const data = await AddressService.getProvinces();
    setProvinces(data);
  };

  // Fetch available shipping rates when order items or city changes
  useEffect(() => {
    const fetchRates = async () => {
      try {
        const response = await ShippingService.getAvailableShippingRates(selectedSubtotal, city || undefined);
        if (response.status === 'OK') {
          setAvailableRates(response.data);
          if (response.data.length > 0) {
            // Auto select the first rate if none selected or current no longer available
            setSelectedRate(response.data[0]);
          }
        }
      } catch (error) {
        console.error('Error fetching shipping rates:', error);
      }
    };

    fetchRates();
  }, [selectedSubtotal, city]);

  const handleOpenPicker = async (type: 'province' | 'district' | 'ward') => {
    setPickerType(type);
    setIsPickerVisible(true);
    setPickerLoading(true);

    if (type === 'province') {
      setPickerTitle('Chọn Tỉnh/Thành phố');
      setPickerData(provinces);
      if (provinces.length === 0) {
        const data = await AddressService.getProvinces();
        setProvinces(data);
        setPickerData(data);
      }
    } else if (type === 'district') {
      setPickerTitle('Chọn Quận/Huyện');
      if (selectedProvince) {
        const data = await AddressService.getDistricts(selectedProvince.code);
        setDistricts(data);
        setPickerData(data);
      } else {
        setPickerData([]);
        Alert.alert('Nhắc nhở', 'Vui lòng chọn Tỉnh/Thành phố trước.');
        setIsPickerVisible(false);
      }
    } else if (type === 'ward') {
      setPickerTitle('Chọn Phường/Xã');
      if (selectedDistrict) {
        const data = await AddressService.getWards(selectedDistrict.code);
        setWards(data);
        setPickerData(data);
      } else {
        setPickerData([]);
        Alert.alert('Nhắc nhở', 'Vui lòng chọn Quận/Huyện trước.');
        setIsPickerVisible(false);
      }
    }
    setPickerLoading(false);
  };

  const handleSelectPickerItem = async (item: any) => {
    setIsPickerVisible(false);
    if (pickerType === 'province') {
      if (selectedProvince?.code !== item.code) {
        setSelectedProvince(item);
        setCity(item.name);
        // Reset dependent fields
        setSelectedDistrict(null);
        setDistrict('');
        setSelectedWard(null);
        setWard('');
        setDistricts([]);
        setWards([]);
      }
    } else if (pickerType === 'district') {
      if (selectedDistrict?.code !== item.code) {
        setSelectedDistrict(item);
        setDistrict(item.name);
        // Reset dependent field
        setSelectedWard(null);
        setWard('');
        setWards([]);
      }
    } else if (pickerType === 'ward') {
      setSelectedWard(item);
      setWard(item.name);
    }
  };

  const handleFinishAddress = async () => {
    const safeFullName = String(fullName || '').trim();
    const safePhone = String(phone || '').trim();
    const safeSpecificAddress = String(specificAddress || '').trim();

    if (!safeFullName || !safePhone || !city || !district || !ward || !safeSpecificAddress) {
      Alert.alert('Thiếu thông tin', 'Vui lòng điền đầy đủ các thông tin bắt buộc.');
      return;
    }

    // Prepare data for backend sync
    const updateData = {
      name: safeFullName,
      phone: safePhone,
      address: safeSpecificAddress,
      city: city.trim(),
      province: city.trim(),
      district: district.trim(),
      ward: ward.trim(),
    };

    try {
      setIsSubmitting(true);
      if (user?._id) {
        const response = await apiUpdateUser(user._id, updateData);
        if (response.status === 'OK') {
          // Update global auth state so FE (Web) and Mobile reflect the change
          await refreshUser();
          console.log('✅ User address synced to database');
        }
      }
      setIsAddressModalVisible(false);
    } catch (error) {
      console.error('Error syncing address:', error);
      Alert.alert('Lưu thất bại', 'Không thể lưu địa chỉ vào hệ thống, nhưng bạn vẫn có thể tiếp tục đặt đơn này.');
      setIsAddressModalVisible(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const shippingFee = useMemo(() => {
    return selectedRate?.shippingFee ?? 0;
  }, [selectedRate]);

  // Actual shipping fee after discount
  const finalShippingFee = Math.max(0, shippingFee - shippingVoucherDiscount);
  const total = useMemo(() => selectedSubtotal + finalShippingFee - voucherDiscount, [selectedSubtotal, finalShippingFee, voucherDiscount]);

  const fetchVouchers = async () => {
    try {
      setLoadingVouchers(true);
      const [shopRes, shipRes] = await Promise.all([
        VoucherService.getActiveVouchers(),
        ShippingVoucherService.getActiveShippingVouchers()
      ]);
      if (shopRes.status === 'OK') setAllVouchers(shopRes.data);
      if (shipRes.status === 'OK') setAllShippingVouchers(shipRes.data);
    } catch (error) {
      console.error('Error fetching vouchers:', error);
    } finally {
      setLoadingVouchers(false);
    }
  };

  const handleRemoveVoucher = () => {
    setAppliedVoucher(null);
    setVoucherDiscount(0);
    setVoucherCode('');
  };

  const handleRemoveShippingVoucher = () => {
    setAppliedShippingVoucher(null);
    setShippingVoucherDiscount(0);
    setShippingVoucherCode('');
  };

  const handleApplyVoucher = async (code?: string) => {
    const targetCode = code || voucherCode;
    if (!targetCode.trim()) return;
    try {
      const orderItems = selectedItems.map(item => ({
        product: item.productId,
        amount: item.quantity,
        price: item.price,
        variation: item.variation
      }));
      const response = await VoucherService.validateVoucher(targetCode, orderItems, selectedSubtotal);
      if (response.status === 'OK') {
        setVoucherDiscount(response.data.discountAmount);
        setAppliedVoucher(response.data.promotion);
        setVoucherCode(targetCode);
        setIsVoucherModalVisible(false);
        Alert.alert('Thành công', `Đã áp dụng mã giảm giá ${formatCurrency(response.data.discountAmount)}`);
      } else {
        Alert.alert('Thông báo', response.message);
      }
    } catch (error: any) {
      Alert.alert('Lỗi', error.message || 'Không thể áp dụng voucher');
    }
  };

  const isVoucherValid = (voucher: VoucherService.Voucher) => {
    const now = new Date();
    if (now < new Date(voucher.startDate) || now > new Date(voucher.endDate)) return false;
    if (voucher.minPurchase && selectedSubtotal < voucher.minPurchase) return false;
    return true;
  };

  const handleApplyShippingVoucher = async (code?: string) => {
    const targetCode = code || shippingVoucherCode;
    if (!targetCode.trim()) return;
    if (!selectedRate) {
      Alert.alert('Thông báo', 'Vui lòng chọn đơn vị vận chuyển trước.');
      return;
    }
    try {
      const response = await ShippingVoucherService.validateShippingVoucher(
        targetCode,
        selectedRate.provider?._id || '',
        selectedSubtotal,
        user?._id
      );
      if (response.status === 'OK') {
        setShippingVoucherDiscount(response.data.discountAmount);
        setAppliedShippingVoucher(response.data.voucher);
        setShippingVoucherCode(targetCode);
        setIsVoucherModalVisible(false);
        Alert.alert('Thành công', `Đã áp dụng mã giảm phí ship ${formatCurrency(response.data.discountAmount)}`);
      } else {
        Alert.alert('Thông báo', response.message);
      }
    } catch (error: any) {
      Alert.alert('Lỗi', error.message || 'Không thể áp dụng voucher vận chuyển');
    }
  };

  const isShippingVoucherValid = (voucher: ShippingVoucherService.ShippingVoucher) => {
    const now = new Date();
    if (now < new Date(voucher.startDate) || now > new Date(voucher.endDate)) return false;
    if (voucher.minOrderValue && selectedSubtotal < voucher.minOrderValue) return false;
    if (!voucher.isActive) return false;
    // Check provider if applicable
    if (voucher.shippingProviders?.length > 0 && selectedRate) {
      const isProviderSupported = voucher.shippingProviders.some(p => p._id === selectedRate.provider?._id);
      if (!isProviderSupported) return false;
    }
    return true;
  };

  if (!selectedItems.length) {
    return (
      <ThemedView style={styles.centerContainer}>
        <Ionicons name="cart-outline" size={64} color={colors.icon} />
        <ThemedText style={styles.emptyText}>Chưa có sản phẩm nào để thanh toán</ThemedText>
        <TouchableOpacity style={[styles.primaryButton, { backgroundColor: colors.tint, marginTop: 20, width: 200 }]} onPress={() => router.replace('/cart')}>
          <ThemedText style={styles.primaryButtonText}>Quay lại giỏ hàng</ThemedText>
        </TouchableOpacity>
      </ThemedView>
    );
  }

  const validateForm = () => {
    const sName = String(fullName || '').trim();
    const sPhone = String(phone || '').trim();
    const sCity = String(city || '').trim();
    const sDistrict = String(district || '').trim();
    const sWard = String(ward || '').trim();
    const sAddress = String(specificAddress || '').trim();

    if (!sName || !sPhone || !sCity || !sDistrict || !sWard || !sAddress) {
      Alert.alert('Thiếu thông tin', 'Vui lòng điền đầy đủ thông tin giao hàng.');
      return false;
    }
    if (sPhone.length < 8) {
      Alert.alert('Số điện thoại', 'Số điện thoại không hợp lệ.');
      return false;
    }
    return true;
  };

  const handlePlaceOrder = async () => {
    if (!validateForm()) {
      if (!city || !district || !ward) {
        setIsAddressModalVisible(true);
      }
      return;
    }

    if (!user?._id) {
      Alert.alert('Lỗi', 'Không tìm thấy thông tin người dùng.');
      return;
    }

    setIsSubmitting(true);
    try {
      const orderItems = selectedItems.map((item) => ({
        name: item.productName,
        amount: item.quantity,
        image: item.image || '',
        price: item.price,
        discount: item.discount,
        product: item.productId,
        variation: item.variation,
      }));

      const fullAddress = `${specificAddress}, ${ward}, ${district}`;

      const payload: any = {
        orderItems,
        paymentMethod,
        itemsPrice: selectedSubtotal,
        shippingPrice: finalShippingFee,
        totalPrice: total,
        fullName: String(fullName || '').trim(),
        address: fullAddress,
        city: String(city || '').trim(),
        province: String(city || '').trim(),
        district: String(district || '').trim(),
        ward: String(ward || '').trim(),
        phone: String(phone || '').trim(),
        user: user._id,
        email: user.email,
        isPaid: paymentMethod !== 'later_money',
        note: String(note || '').trim(),
        shippingMethod: selectedRate?.shippingMethod || 'standard',
        shippingRate: selectedRate?._id,
      };

      if (appliedVoucher) {
        payload.voucherCode = voucherCode;
        payload.voucherDiscount = voucherDiscount;
        payload.promotionId = appliedVoucher._id;
      }

      const response = await createOrder(payload);
      if (response.status === 'OK') {
        removeSelectedItems();
        router.replace({
          pathname: '/cart/success',
          params: {
            orderId: response.data?._id || 'N/A',
            totalPrice: total,
            paymentMethod,
            estimatedDeliveryDays: selectedRate?.estimatedDeliveryDays || 3
          }
        });
      } else {
        Alert.alert('Lỗi', response.message || 'Không thể tạo đơn hàng.');
      }
    } catch (error: any) {
      console.error('Checkout error:', error);
      const message = error?.message || error?.response?.data?.message || 'Không thể tạo đơn hàng.';
      Alert.alert('Lỗi', message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderAirmailLine = () => (
    <View style={styles.airmailContainer}>
      {Array.from({ length: 20 }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.airmailDash,
            { backgroundColor: i % 2 === 0 ? colors.tint : '#A0C4FF' }
          ]}
        />
      ))}
    </View>
  );

  const renderAddressSection = () => {
    const isFullAddress = city && district && ward && specificAddress;

    return (
      <TouchableOpacity
        style={styles.sectionContainer}
        onPress={() => setIsAddressModalVisible(true)}
        activeOpacity={0.8}
      >
        {renderAirmailLine()}
        <View style={styles.addressContent}>
          <View style={styles.addressHeaderRow}>
            <Ionicons name="location-sharp" size={18} color={colors.tint} />
            <ThemedText style={styles.addressTitle}>Địa chỉ nhận hàng</ThemedText>
          </View>

          <View style={styles.addressInfoRow}>
            <View style={{ flex: 1 }}>
              <ThemedText style={styles.addressNamePhone}>
                {fullName || 'Chưa có tên'} | {phone || 'Chưa có SĐT'}
              </ThemedText>

              {isFullAddress ? (
                <>
                  <ThemedText style={styles.addressText} numberOfLines={2}>
                    {specificAddress}
                  </ThemedText>
                  <ThemedText style={styles.addressSubText} numberOfLines={2}>
                    {ward}, {district}, {city}
                  </ThemedText>
                </>
              ) : (
                <ThemedText style={styles.placeholderAddress}>
                  {specificAddress || 'Vui lòng nhấn để thêm địa chỉ giao hàng'}
                  {!isFullAddress && specificAddress && ' (Vui lòng chọn thêm Phường/Quận/Tỉnh)'}
                </ThemedText>
              )}
            </View>
            <Ionicons name="chevron-forward" size={20} color="#999" />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#F0F2F5' }}>
      <Stack.Screen options={{ headerShown: false }} />
      {/* Custom Header */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={{ padding: 4 }}>
            <Ionicons name="arrow-back" size={24} color="#1E293B" />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Thanh toán</ThemedText>
          <View style={{ width: 32 }} />
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.select({ ios: 'padding', android: undefined })}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {renderAddressSection()}

          {/* Order Items */}
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <Ionicons name="gift-outline" size={18} color={colors.tint} />
              <ThemedText style={styles.sectionHeaderText}>Sản phẩm được chọn</ThemedText>
            </View>
            {selectedItems.map((item) => (
              <View key={item.id} style={styles.productRow}>
                <Image source={{ uri: item.image }} style={styles.productImage} resizeMode="cover" />
                <View style={styles.productInfo}>
                  <ThemedText style={styles.productName} numberOfLines={1}>{item.productName}</ThemedText>
                  {!!item.variation && (
                    <ThemedText style={styles.productVariant}>
                      Phân loại: {[item.variation.size, item.variation.color, item.variation.material].filter(Boolean).join(', ')}
                    </ThemedText>
                  )}
                  <View style={styles.priceRow}>
                    <ThemedText style={[styles.productPrice, { color: colors.tint }]}>{formatCurrency(item.price)}</ThemedText>
                    <ThemedText style={styles.productQuantity}>x{item.quantity}</ThemedText>
                  </View>
                </View>
              </View>
            ))}
            <View style={styles.noteContainer}>
              <ThemedText style={styles.noteLabel}>Tin nhắn:</ThemedText>
              <TextInput
                placeholder="Lưu ý cho người bán..."
                value={note}
                onChangeText={setNote}
                style={styles.noteInput}
                textAlign="right"
                placeholderTextColor="#999"
              />
            </View>
          </View>

          {/* Voucher Section */}
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <Ionicons name="ticket-outline" size={18} color={colors.tint} />
              <ThemedText style={styles.sectionHeaderText}>Voucher & Freeship</ThemedText>
            </View>

            <View style={{ paddingBottom: 10 }}>
              {appliedVoucher && (
                <View style={styles.appliedVoucherRow}>
                  <View style={styles.voucherInfoShort}>
                    <Ionicons name="pricetag-outline" size={16} color={colors.tint} />
                    <ThemedText style={styles.appliedVoucherCodeText}>{appliedVoucher.code}</ThemedText>
                    <ThemedText style={styles.appliedVoucherDetailText}>- Giảm {formatCurrency(voucherDiscount)}</ThemedText>
                  </View>
                  <TouchableOpacity onPress={handleRemoveVoucher}>
                    <Ionicons name="close-circle" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              )}

              {appliedShippingVoucher && (
                <View style={[styles.appliedVoucherRow, { marginTop: appliedVoucher ? 8 : 0 }]}>
                  <View style={styles.voucherInfoShort}>
                    <Ionicons name="bicycle-outline" size={16} color="#10B981" />
                    <ThemedText style={[styles.appliedVoucherCodeText, { color: '#10B981' }]}>{appliedShippingVoucher.code}</ThemedText>
                    <ThemedText style={[styles.appliedVoucherDetailText, { color: '#10B981' }]}>
                      - Freeship {shippingVoucherDiscount > 0 ? formatCurrency(shippingVoucherDiscount) : 'Miễn phí'}
                    </ThemedText>
                  </View>
                  <TouchableOpacity onPress={handleRemoveShippingVoucher}>
                    <Ionicons name="close-circle" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              )}

              <TouchableOpacity
                style={[styles.voucherSelectionTrigger, { marginTop: (appliedVoucher || appliedShippingVoucher) ? 12 : 0 }]}
                onPress={() => {
                  fetchVouchers();
                  setIsVoucherModalVisible(true);
                }}
                activeOpacity={0.7}
              >
                <ThemedText style={styles.selectVoucherPlaceholder}>
                  {!appliedVoucher && !appliedShippingVoucher ? 'Chọn hoặc nhập mã giảm giá' : 'Chọn voucher khác'}
                </ThemedText>
                <Ionicons name="chevron-forward" size={16} color="#ccc" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Shipping Method */}
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <Ionicons name="bicycle-outline" size={18} color={colors.tint} />
              <ThemedText style={styles.sectionHeaderText}>Phương thức vận chuyển</ThemedText>
            </View>
            {availableRates.length > 0 ? (
              availableRates.map((rate) => {
                const isActive = rate._id === selectedRate?._id;
                return (
                  <TouchableOpacity
                    key={rate._id}
                    style={[styles.methodRow, isActive && { backgroundColor: `${colors.tint}10` }]}
                    onPress={() => setSelectedRate(rate)}
                  >
                    <View style={styles.methodInfo}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <ThemedText style={styles.methodName}>{rate.shippingMethod}</ThemedText>
                        {!!rate.provider?.name && (
                          <ThemedText style={{ fontSize: 11, color: '#999' }}>({rate.provider.name})</ThemedText>
                        )}
                      </View>
                      <ThemedText style={styles.methodEta}>
                        Nhận hàng sau {rate.estimatedDeliveryDays || 3} ngày
                      </ThemedText>
                    </View>
                    <View style={styles.methodRight}>
                      <ThemedText style={[styles.methodPrice, rate.isFree ? { textDecorationLine: 'line-through', color: '#999' } : undefined]}>
                        {formatCurrency(rate.fixedPrice)}
                      </ThemedText>
                      {!!rate.isFree && (
                        <ThemedText style={[styles.methodPrice, { color: '#00bfa5', marginLeft: 4 }]}>Miễn phí</ThemedText>
                      )}
                      {isActive && <Ionicons name="checkmark-circle" size={20} color={colors.tint} />}
                    </View>
                  </TouchableOpacity>
                );
              })
            ) : (
              <View style={{ padding: 15 }}>
                <ThemedText style={{ color: '#999', fontSize: 13, fontStyle: 'italic' }}>
                  {city ? 'Không có đơn vị vận chuyển nào hỗ trợ khu vực này.' : 'Vui lòng chọn địa chỉ để xem phí ship.'}
                </ThemedText>
              </View>
            )}
          </View>



          {/* Payment Method */}
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <Ionicons name="card-outline" size={18} color={colors.tint} />
              <ThemedText style={styles.sectionHeaderText}>Phương thức thanh toán</ThemedText>
            </View>
            {availablePaymentMethods.map((method) => {
              const isActive = method.key === paymentMethod;
              const isReady = method.key === 'later_money' || method.key === 'cod';

              return (
                <TouchableOpacity
                  key={method.key}
                  style={[
                    styles.methodRow,
                    isActive && { backgroundColor: `${colors.tint}10` },
                    !isReady && { opacity: 0.5 }
                  ]}
                  onPress={() => {
                    if (!isReady) {
                      Alert.alert('Thông báo', 'Tính năng đang phát triển, vui lòng sử dụng phương thức thanh toán khác.');
                      return;
                    }
                    setPaymentMethod(method.key);
                  }}
                >
                  <ThemedText style={styles.methodName}>{method.label}</ThemedText>
                  {isActive && <Ionicons name="checkmark-circle" size={20} color={colors.tint} />}
                  {!isReady && (
                    <ThemedText style={{ fontSize: 10, color: colors.tint, fontStyle: 'italic' }}>
                      (Đang phát triển)
                    </ThemedText>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Final Summary (Details) */}
          <View style={styles.sectionContainer}>
            <View style={styles.billRow}>
              <ThemedText style={styles.billLabel}>Tổng tiền hàng</ThemedText>
              <ThemedText style={styles.billValue}>{formatCurrency(selectedSubtotal)}</ThemedText>
            </View>
            <View style={styles.billRow}>
              <ThemedText style={styles.billLabel}>Tổng tiền phí vận chuyển</ThemedText>
              <ThemedText style={styles.billValue}>{formatCurrency(shippingFee)}</ThemedText>
            </View>
            {voucherDiscount > 0 && (
              <View style={styles.billRow}>
                <ThemedText style={styles.billLabel}>Giảm giá Voucher</ThemedText>
                <ThemedText style={[styles.billValue, { color: '#ff4d4f' }]}>-{formatCurrency(voucherDiscount)}</ThemedText>
              </View>
            )}

            <View style={[styles.billRow, { marginTop: 12 }]}>
              <ThemedText style={styles.billTotalLabel}>Tổng thanh toán</ThemedText>
              <ThemedText style={[styles.billTotalValue, { color: colors.tint }]}>{formatCurrency(total)}</ThemedText>
            </View>
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Bottom Action Bar */}
      <View style={[styles.bottomBar, { paddingBottom: Platform.OS === 'ios' ? 24 : 16 }]}>
        <View style={styles.bottomTotalInfo}>
          <ThemedText style={styles.bottomTotalLabel}>Tổng thanh toán</ThemedText>
          <ThemedText style={[styles.bottomTotalValue, { color: colors.tint }]}>{formatCurrency(total)}</ThemedText>
        </View>
        <TouchableOpacity
          style={[styles.placeOrderButton, { backgroundColor: colors.tint }, isSubmitting && { opacity: 0.7 }]}
          onPress={handlePlaceOrder}
          disabled={isSubmitting}
        >
          <ThemedText style={styles.placeOrderText}>
            {isSubmitting ? 'Đang xử lý...' : 'Đặt hàng'}
          </ThemedText>
        </TouchableOpacity>
      </View>

      {/* Voucher Selector Modal */}
      <Modal
        visible={isVoucherModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsVoucherModalVisible(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>Chọn Voucher</ThemedText>
              <TouchableOpacity onPress={() => setIsVoucherModalVisible(false)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalSubHeader}>
              <TouchableOpacity
                style={[styles.modalTab, voucherTab === 'shop' && styles.modalTabActive]}
                onPress={() => setVoucherTab('shop')}
              >
                <ThemedText style={[styles.modalTabText, voucherTab === 'shop' && styles.modalTabTextActive]}>Shop Voucher</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalTab, voucherTab === 'shipping' && styles.modalTabActive]}
                onPress={() => setVoucherTab('shipping')}
              >
                <ThemedText style={[styles.modalTabText, voucherTab === 'shipping' && styles.modalTabTextActive]}>Voucher Vận Chuyển</ThemedText>
              </TouchableOpacity>
            </View>

            <View style={{ flex: 1, backgroundColor: '#f5f5f5' }}>
              {/* Manual Input Row inside Modal */}
              <View style={styles.modalInputRow}>
                <TextInput
                  placeholder={voucherTab === 'shop' ? "Nhập mã voucher shop" : "Nhập mã freeship"}
                  value={voucherTab === 'shop' ? voucherCode : shippingVoucherCode}
                  onChangeText={voucherTab === 'shop' ? setVoucherCode : setShippingVoucherCode}
                  style={styles.modalVoucherInput}
                  autoCapitalize="characters"
                />
                <TouchableOpacity
                  style={[styles.modalApplyBtn, (voucherTab === 'shop' ? !voucherCode.trim() : !shippingVoucherCode.trim()) && { backgroundColor: '#ccc' }]}
                  onPress={() => voucherTab === 'shop' ? handleApplyVoucher() : handleApplyShippingVoucher()}
                  disabled={voucherTab === 'shop' ? !voucherCode.trim() : !shippingVoucherCode.trim()}
                >
                  <ThemedText style={styles.modalApplyBtnText}>Áp dụng</ThemedText>
                </TouchableOpacity>
              </View>

              {loadingVouchers ? (
                <View style={styles.centerContainer}>
                  <ActivityIndicator size="large" color={colors.tint} />
                </View>
              ) : (
                <FlatList
                  data={(voucherTab === 'shop' ? allVouchers : allShippingVouchers) as any[]}
                  keyExtractor={(item) => item._id}
                  contentContainerStyle={{ padding: 12 }}
                  renderItem={({ item }) => {
                    const isValid = voucherTab === 'shop' ? isVoucherValid(item as any) : isShippingVoucherValid(item as any);
                    const isSelected = voucherTab === 'shop' ? appliedVoucher?._id === item._id : appliedShippingVoucher?._id === item._id;

                    return (
                      <TouchableOpacity
                        style={[styles.voucherCard, !isValid && { opacity: 0.6 }]}
                        onPress={() => isValid && (voucherTab === 'shop' ? handleApplyVoucher(item.code) : handleApplyShippingVoucher(item.code))}
                        disabled={!isValid}
                      >
                        <View style={[styles.voucherCardLeft, { backgroundColor: voucherTab === 'shop' ? colors.tint : '#10B981' }]}>
                          <Ionicons name={voucherTab === 'shop' ? 'ticket' : 'bicycle'} size={32} color="#fff" />
                          <ThemedText style={styles.voucherCardType}>{voucherTab === 'shop' ? 'SHOP' : 'SHIP'}</ThemedText>
                          <View style={styles.circleCutoutTop} />
                          <View style={styles.circleCutoutBottom} />
                        </View>
                        <View style={styles.voucherCardRight}>
                          <ThemedText style={styles.voucherCardName} numberOfLines={1}>{item.name}</ThemedText>
                          <ThemedText style={styles.voucherCardCode}>Mã: {item.code}</ThemedText>
                          <ThemedText style={styles.voucherCardDesc}>
                            {item.description || `Giảm ${item.type === 'percentage' ? `${item.value}%` : formatCurrency(item.value)}`}
                          </ThemedText>
                          <View style={styles.voucherCardFooter}>
                            <ThemedText style={styles.voucherCardMeta}>
                              HSD: {new Date(item.endDate).toLocaleDateString('vi-VN')}
                            </ThemedText>
                            {!isValid && (
                              <ThemedText style={styles.voucherInvalidText}>
                                {voucherTab === 'shop'
                                  ? (selectedSubtotal < (item as any).minPurchase ? `Tối thiểu ${formatCurrency((item as any).minPurchase)}` : 'Không hợp lệ')
                                  : (selectedSubtotal < (item as any).minOrderValue ? `Tối thiểu ${formatCurrency((item as any).minOrderValue)}` : 'Không hỗ trợ ĐVVC này')
                                }
                              </ThemedText>
                            )}
                          </View>
                        </View>
                        {isSelected && (
                          <View style={styles.voucherSelectedBadge}>
                            <Ionicons name="checkmark-circle" size={24} color={voucherTab === 'shop' ? colors.tint : '#10B981'} />
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  }}
                  ListEmptyComponent={
                    <View style={{ alignItems: 'center', marginTop: 50 }}>
                      <ThemedText style={{ color: '#999' }}>Không có voucher khả dụng</ThemedText>
                    </View>
                  }
                />
              )}
            </View>
          </View>
        </SafeAreaView>
      </Modal>



      {/* Address Edit Modal */}
      <Modal
        visible={isAddressModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsAddressModalVisible(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>Địa chỉ nhận hàng</ThemedText>
              <TouchableOpacity onPress={() => setIsAddressModalVisible(false)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>

            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
              style={{ flex: 1 }}
              keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 40}
            >
              <ScrollView
                style={styles.modalBody}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 60 }}
              >
                {/* Contact Section */}
                <View style={styles.formSection}>
                  <ThemedText style={styles.formSectionTitle}>Liên hệ</ThemedText>
                  <View style={styles.formRow}>
                    <ThemedText style={styles.formLabel}>Họ và tên</ThemedText>
                    <TextInput
                      placeholder="Nhập họ và tên"
                      value={fullName}
                      onChangeText={setFullName}
                      style={styles.formInput}
                      placeholderTextColor="#ccc"
                    />
                  </View>
                  <View style={styles.formRow}>
                    <ThemedText style={styles.formLabel}>Số điện thoại</ThemedText>
                    <TextInput
                      placeholder="Nhập số điện thoại"
                      value={phone}
                      onChangeText={setPhone}
                      keyboardType="phone-pad"
                      style={styles.formInput}
                      placeholderTextColor="#ccc"
                    />
                  </View>
                </View>

                {/* Address Section */}
                <View style={styles.formSection}>
                  <ThemedText style={styles.formSectionTitle}>Địa chỉ</ThemedText>

                  {/* Province Selection */}
                  <TouchableOpacity style={styles.formRow} onPress={() => handleOpenPicker('province')}>
                    <ThemedText style={styles.formLabel}>Tỉnh/Thành phố</ThemedText>
                    <View style={styles.formValueContainer}>
                      <ThemedText style={city ? styles.formValue : styles.formPlaceholder}>
                        {city || 'Chọn Tỉnh/Thành phố'}
                      </ThemedText>
                      <Ionicons name="chevron-forward" size={16} color="#999" />
                    </View>
                  </TouchableOpacity>

                  {/* District Selection */}
                  <TouchableOpacity
                    style={[styles.formRow, !city && { opacity: 0.5 }]}
                    onPress={() => city && handleOpenPicker('district')}
                    disabled={!city}
                  >
                    <ThemedText style={styles.formLabel}>Quận/Huyện</ThemedText>
                    <View style={styles.formValueContainer}>
                      <ThemedText style={district ? styles.formValue : styles.formPlaceholder}>
                        {district || 'Chọn Quận/Huyện'}
                      </ThemedText>
                      <Ionicons name="chevron-forward" size={16} color="#999" />
                    </View>
                  </TouchableOpacity>

                  {/* Ward Selection */}
                  <TouchableOpacity
                    style={[styles.formRow, !district && { opacity: 0.5 }]}
                    onPress={() => district && handleOpenPicker('ward')}
                    disabled={!district}
                  >
                    <ThemedText style={styles.formLabel}>Phường/Xã</ThemedText>
                    <View style={styles.formValueContainer}>
                      <ThemedText style={ward ? styles.formValue : styles.formPlaceholder}>
                        {ward || 'Chọn Phường/Xã'}
                      </ThemedText>
                      <Ionicons name="chevron-forward" size={16} color="#999" />
                    </View>
                  </TouchableOpacity>

                  {/* Detailed Address */}
                  <View style={[styles.formRow, { alignItems: 'flex-start', borderBottomWidth: 0, paddingTop: 16 }]}>
                    <ThemedText style={[styles.formLabel, { marginTop: 4 }]}>Địa chỉ cụ thể</ThemedText>
                    <TextInput
                      placeholder="Số nhà, Tên tòa nhà, Tên đường..."
                      value={specificAddress}
                      onChangeText={setSpecificAddress}
                      style={[styles.formInput, { minHeight: 80, textAlignVertical: 'top' }]}
                      placeholderTextColor="#ccc"
                      multiline
                      blurOnSubmit={true}
                    />
                  </View>
                </View>

                <View style={{ marginTop: 10, paddingHorizontal: 4 }}>
                  <ThemedText style={{ fontSize: 12, color: '#888', fontStyle: 'italic' }}>
                    * Vui lòng nhập chi tiết Số nhà, Tòa nhà, Số ngõ để shipper dễ dàng tìm kiếm.
                  </ThemedText>
                </View>
              </ScrollView>
            </KeyboardAvoidingView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.modalButton, { backgroundColor: colors.tint }]}
                onPress={handleFinishAddress}
              >
                <ThemedText style={styles.modalButtonText}>Hoàn thành</ThemedText>
              </TouchableOpacity>
            </View>

            {/* NESTED Picker View (Absolute Overlay) */}
            {isPickerVisible && (
              <View style={styles.pickerOverlay}>
                <View style={styles.modalHeader}>
                  <TouchableOpacity onPress={() => setIsPickerVisible(false)}>
                    <Ionicons name="arrow-back" size={24} color="#333" />
                  </TouchableOpacity>
                  <ThemedText style={[styles.modalTitle, { marginLeft: 16 }]}>{pickerTitle}</ThemedText>
                </View>

                {pickerLoading ? (
                  <View style={styles.centerContainer}>
                    <ActivityIndicator size="large" color={colors.tint} />
                  </View>
                ) : (
                  <FlatList
                    data={pickerData}
                    keyExtractor={(item) => item.code.toString()}
                    style={{ flex: 1 }}
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        style={styles.pickerItem}
                        onPress={() => handleSelectPickerItem(item)}
                      >
                        <ThemedText style={styles.pickerItemText}>{item.name}</ThemedText>
                        {((pickerType === 'province' && selectedProvince?.code === item.code) ||
                          (pickerType === 'district' && selectedDistrict?.code === item.code) ||
                          (pickerType === 'ward' && selectedWard?.code === item.code)) && (
                            <Ionicons name="checkmark" size={20} color={colors.tint} />
                          )}
                      </TouchableOpacity>
                    )}
                  />
                )}
              </View>
            )}

          </View>
        </SafeAreaView>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  emptyText: {
    marginTop: 16,
    fontSize: 16,
    color: '#555',
  },
  scrollContent: {
    paddingBottom: 20,
  },
  header: {
    backgroundColor: '#fff',
    paddingTop: 48,
    paddingBottom: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1E293B',
  },
  sectionContainer: {
    backgroundColor: '#fff',
    marginBottom: 10,
    paddingBottom: 10,
  },
  airmailContainer: {
    flexDirection: 'row',
    overflow: 'hidden',
    height: 4,
  },
  airmailDash: {
    width: 24,
    height: 4,
    marginRight: 6,
    transform: [{ skewX: '-20deg' }],
  },
  addressContent: {
    padding: 15,
  },
  addressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  addressTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  addressInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  addressNamePhone: {
    fontSize: 15,
    fontWeight: '700',
    color: '#333',
    marginBottom: 4,
  },
  addressText: {
    fontSize: 14,
    color: '#555',
  },
  addressSubText: {
    fontSize: 13,
    color: '#777',
    marginTop: 2,
  },
  placeholderAddress: {
    fontSize: 14,
    color: '#EE4D2D',
  },

  // Modal Styles
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    height: '80%',
    width: '100%',
    marginBottom: 0,
    overflow: 'hidden', // Ensure overlay respects radius
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  modalBody: {
    flex: 1,
    padding: 20,
  },
  formSection: {
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 10,
  },
  formSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#999',
    marginBottom: 10,
    textTransform: 'uppercase',
  },
  formRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  formLabel: {
    width: 110,
    fontSize: 15,
    color: '#333',
  },
  formInput: {
    flex: 1,
    fontSize: 15,
    color: '#333',
    padding: 0,
  },
  formValueContainer: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  formValue: {
    fontSize: 15,
    color: '#333',
  },
  formPlaceholder: {
    fontSize: 15,
    color: '#ccc',
  },
  pickerValue: {
    fontSize: 15,
    color: '#333',
  },
  pickerPlaceholder: {
    fontSize: 15,
    color: '#999',
  },
  disabledInput: {
    opacity: 0.5,
  },
  pickerItem: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pickerItemText: {
    fontSize: 15,
    color: '#333',
  },
  modalFooter: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  modalButton: {
    paddingVertical: 14,
    borderRadius: 4,
    alignItems: 'center',
  },
  modalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },

  // Picker Overlay Styles
  pickerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#fff',
    zIndex: 10,
  },


  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
    gap: 8,
  },
  sectionHeaderText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },
  productRow: {
    flexDirection: 'row',
    padding: 15,
    backgroundColor: '#fafafa',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  productImage: {
    width: 70,
    height: 70,
    borderRadius: 4,
    backgroundColor: '#eee',
  },
  productInfo: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'space-between',
  },
  productName: {
    fontSize: 14,
    color: '#333',
    marginBottom: 4,
    lineHeight: 20,
  },
  productVariant: {
    fontSize: 12,
    color: '#888',
    marginBottom: 4,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  productPrice: {
    fontSize: 14,
    fontWeight: '600',
  },
  productQuantity: {
    fontSize: 14,
    color: '#888',
  },
  noteContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
    backgroundColor: '#fff',
  },
  noteLabel: {
    fontSize: 14,
    color: '#333',
    width: 80,
  },
  noteInput: {
    flex: 1,
    fontSize: 14,
    color: '#333',
    padding: 0,
  },
  voucherInputRow: {
    flexDirection: 'row',
    padding: 15,
    gap: 10,
    alignItems: 'center',
  },
  voucherCodeInput: {
    flex: 1,
    height: 40,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 4,
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#333',
  },
  applyButton: {
    height: 40,
    paddingHorizontal: 15,
    justifyContent: 'center',
    borderRadius: 4,
  },
  applyButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  appliedVoucherBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingBottom: 15,
    gap: 4,
  },
  appliedVoucherLabel: {
    fontSize: 13,
    color: '#00bfa5',
    fontWeight: '600',
  },
  separator: {
    height: 1,
    backgroundColor: '#f5f5f5',
    marginHorizontal: 15,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    padding: 15,
    gap: 8,
  },
  totalLabel: {
    fontSize: 14,
    color: '#333',
  },
  totalValueHighlight: {
    fontSize: 16,
    fontWeight: '700',
  },
  voucherCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 4,
    marginBottom: 12,
    height: 100,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  voucherCardLeft: {
    width: 100,
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: '#f0f0f0',
    borderStyle: 'dashed',
    position: 'relative',
  },
  circleCutoutTop: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#f5f5f5',
    zIndex: 1,
  },
  circleCutoutBottom: {
    position: 'absolute',
    bottom: -6,
    right: -6,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#f5f5f5',
    zIndex: 1,
  },
  voucherCardType: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 4,
  },
  voucherCardRight: {
    flex: 1,
    padding: 12,
    justifyContent: 'space-between',
  },
  voucherCardName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  voucherCardCode: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  voucherCardDesc: {
    fontSize: 12,
    color: '#EE4D2D',
    fontWeight: '500',
    marginTop: 4,
  },
  voucherCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  voucherCardMeta: {
    fontSize: 11,
    color: '#999',
  },
  voucherInvalidText: {
    fontSize: 11,
    color: '#ff4d4f',
    fontStyle: 'italic',
  },
  voucherSelectedBadge: {
    position: 'absolute',
    top: -1,
    right: -1,
    padding: 8,
  },
  voucherSectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
  },
  voucherSectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  voucherSectionTitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#333',
  },
  voucherSectionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectVoucherPlaceholder: {
    fontSize: 14,
    color: '#999',
  },
  appliedVoucherTag: {
    backgroundColor: 'rgba(238, 77, 45, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: '#EE4D2D',
  },
  appliedVoucherTagText: {
    fontSize: 12,
    color: '#EE4D2D',
    fontWeight: '600',
  },
  modalInputRow: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#fff',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalVoucherInput: {
    flex: 1,
    height: 40,
    backgroundColor: '#f8f8f8',
    borderRadius: 4,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  modalApplyBtn: {
    width: 80,
    height: 40,
    backgroundColor: '#EE4D2D',
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalApplyBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  methodRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  methodInfo: {
    flex: 1,
  },
  methodName: {
    fontSize: 14,
    color: '#333',
    marginBottom: 2,
  },
  methodEta: {
    fontSize: 12,
    color: '#888',
  },
  methodRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  methodPrice: {
    fontSize: 14,
    color: '#333',
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    marginBottom: 8,
  },
  billLabel: {
    fontSize: 13,
    color: '#666',
  },
  billValue: {
    fontSize: 13,
    color: '#333',
  },
  billTotalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  billTotalValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  bottomTotalInfo: {
    marginRight: 16,
    alignItems: 'flex-end',
  },
  bottomTotalLabel: {
    fontSize: 12,
    color: '#666',
  },
  bottomTotalValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  placeOrderButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 4,
    minWidth: 120,
    alignItems: 'center',
  },
  placeOrderText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  primaryButton: {
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  appliedVoucherRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 15,
    paddingVertical: 8,
  },
  voucherInfoShort: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  appliedVoucherCodeText: {
    fontSize: 14,
    fontWeight: '700',
    color: PRIMARY_COLOR,
  },
  appliedVoucherDetailText: {
    fontSize: 13,
    color: '#666',
  },
  voucherSelectionTrigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#f5f5f5',
  },
  modalSubHeader: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  modalTabActive: {
    borderBottomColor: PRIMARY_COLOR,
  },
  modalTabText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  modalTabTextActive: {
    color: PRIMARY_COLOR,
    fontWeight: '700',
  },
});

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  Platform,
  KeyboardAvoidingView,
  FlatList,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAuth } from '@/contexts/AuthContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { updateUser } from '@/services/UserService';
import { AddressService, Province, District, Ward } from '@/services/AddressService';

export default function ProfileScreen() {
  const { user, isAuthenticated, logout, isLoading, refreshUser } = useAuth();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);

  // Address logic state
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);
  const [selectedProvince, setSelectedProvince] = useState<Province | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<District | null>(null);
  const [selectedWard, setSelectedWard] = useState<Ward | null>(null);

  // Picker UI state
  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const [pickerTitle, setPickerTitle] = useState('');
  const [pickerData, setPickerData] = useState<any[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerType, setPickerType] = useState<'province' | 'district' | 'ward'>('province');

  // Edit form state
  const [editData, setEditData] = useState({
    name: '',
    phone: '',
    address: '',
    avatar: '',
    city: '',
    province: '',
    district: '',
    ward: '',
  });
  const [isUpdating, setIsUpdating] = useState(false);

  // Ref for Base64 image data to prevent re-render lag
  const avatarBase64Ref = useRef<string | null>(null);

  useEffect(() => {
    // Load provinces on mount
    loadProvinces();
  }, []);

  useEffect(() => {
    if (isEditModalVisible && provinces.length === 0) {
      loadProvinces();
    }
  }, [isEditModalVisible]);

  useEffect(() => {
    if (user) {
      avatarBase64Ref.current = null;
      setEditData({
        name: user.name || '',
        phone: user.phone ? String(user.phone) : '',
        address: user.address || '',
        avatar: user.avatar || '',
        city: user.city || '',
        province: user.province || '',
        district: user.district || '',
        ward: user.ward || '',
      });
    }
  }, [user]);

  const loadProvinces = async (forceRefresh = false) => {
    try {
      const data = await AddressService.getProvinces(forceRefresh);
      setProvinces(data || []);
    } catch (error) {
      console.error('Error loading provinces:', error);
    }
  };

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== 'granted') {
      Alert.alert('Quyền truy cập', 'Vui lòng cho phép truy cập thư viện ảnh để đổi ảnh đại diện.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled && result.assets[0].uri) {
      // Store base64 in ref to prevent re-render lag
      if (result.assets[0].base64) {
        avatarBase64Ref.current = `data:image/jpeg;base64,${result.assets[0].base64}`;
      }
      // Only store URI for display
      setEditData({ ...editData, avatar: result.assets[0].uri });
    }
  };

  const handleOpenPicker = async (type: 'province' | 'district' | 'ward') => {
    setPickerType(type);
    setPickerLoading(true);
    setIsPickerVisible(true);

    try {
      if (type === 'province') {
        setPickerTitle('Chọn Tỉnh/Thành phố');
        let data = provinces;
        // Always reload if empty
        if (!data || data.length === 0) {
          data = await AddressService.getProvinces(true);
          setProvinces(data || []);
        }

        if (!data || data.length === 0) {
          Alert.alert('Thông báo', 'Không tải được dữ liệu Tỉnh/Thành phố. Vui lòng thử lại.');
          setIsPickerVisible(false);
          return;
        }
        setPickerData(data || []);
      } else if (type === 'district') {
        setPickerTitle('Chọn Quận/Huyện');
        let p = selectedProvince;
        if (!p && editData.province) {
          p = provinces.find(item => item.name === editData.province) || null;
        }

        if (p) {
          const data = await AddressService.getDistricts(p.code);
          setDistricts(data);
          if (!data || data.length === 0) {
            Alert.alert('Thông báo', 'Không tải được dữ liệu Quận/Huyện. Vui lòng thử lại.');
            setIsPickerVisible(false);
            return;
          }
          setPickerData(data || []);
        } else {
          setPickerData([]);
          Alert.alert('Nhắc nhở', 'Vui lòng chọn Tỉnh/Thành phố trước.');
          setIsPickerVisible(false);
        }
      } else if (type === 'ward') {
        setPickerTitle('Chọn Phường/Xã');
        let d = selectedDistrict;
        if (!d && editData.district) {
          d = districts.find(item => item.name === editData.district) || null;
          if (!d && editData.province) {
            const p = provinces.find(item => item.name === editData.province);
            if (p) {
              const tempDistricts = await AddressService.getDistricts(p.code);
              setDistricts(tempDistricts);
              d = tempDistricts.find(item => item.name === editData.district) || null;
            }
          }
        }

        if (d) {
          const data = await AddressService.getWards(d.code);
          setWards(data);
          if (!data || data.length === 0) {
            Alert.alert('Thông báo', 'Không tải được dữ liệu Phường/Xã. Vui lòng thử lại.');
            setIsPickerVisible(false);
            return;
          }
          setPickerData(data || []);
        } else {
          setPickerData([]);
          Alert.alert('Nhắc nhở', 'Vui lòng chọn Quận/Huyện trước.');
          setIsPickerVisible(false);
        }
      }
    } catch (error) {
      console.error('Picker error:', error);
      Alert.alert('Lỗi', 'Không thể tải dữ liệu địa chỉ.');
      setIsPickerVisible(false);
    } finally {
      setPickerLoading(false);
    }
  };

  const handleSelectPickerItem = (item: any) => {
    if (pickerType === 'province') {
      setSelectedProvince(item);
      setEditData({
        ...editData,
        province: item.name,
        city: item.name,
        district: '',
        ward: '',
      });
      setSelectedDistrict(null);
      setSelectedWard(null);
    } else if (pickerType === 'district') {
      setSelectedDistrict(item);
      setEditData({
        ...editData,
        district: item.name,
        ward: '',
      });
      setSelectedWard(null);
    } else if (pickerType === 'ward') {
      setSelectedWard(item);
      setEditData({
        ...editData,
        ward: item.name,
      });
    }
    setIsPickerVisible(false);
  };

  const handleLogout = async () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc chắn muốn đăng xuất?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: async () => {
          setIsLoggingOut(true);
          try {
            await logout();
            router.replace('/login');
          } catch (error) {
            Alert.alert('Lỗi', 'Không thể đăng xuất. Vui lòng thử lại.');
          } finally {
            setIsLoggingOut(false);
          }
        },
      },
    ]);
  };

  const handleUpdateProfile = async () => {
    if (!user?._id) return;

    setIsUpdating(true);
    try {
      const updateData = {
        ...editData,
        avatar: avatarBase64Ref.current || editData.avatar,
      };

      const response = await updateUser(user._id, updateData) as any;

      setIsUpdating(false);

      if (response?.status === 'OK') {
        setIsEditModalVisible(false);
        setIsPickerVisible(false);

        refreshUser().catch(err => console.error('Refresh error:', err));

        setTimeout(() => {
          Alert.alert('Thành công', 'Cập nhật thông tin cá nhân thành công!');
        }, 300);
      } else {
        Alert.alert('Lỗi', 'Cập nhật thất bại: ' + (response?.message || 'Vui lòng thử lại.'));
      }
    } catch (error: any) {
      setIsUpdating(false);
      Alert.alert('Lỗi', error.message || 'Có lỗi xảy ra khi cập nhật.');
    }
  };

  if (isLoading) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </ThemedView>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <ThemedView style={styles.centerContainer}>
        <View style={styles.emptyIconContainer}>
          <Ionicons name="person-circle-outline" size={100} color={colors.primaryLight} />
        </View>
        <ThemedText type="title" style={styles.title}>Bạn chưa đăng nhập</ThemedText>
        <ThemedText style={styles.subtitle}>Đăng nhập để xem thông tin và quản lý đơn hàng của bạn</ThemedText>
        <TouchableOpacity
          style={[styles.loginButton, { backgroundColor: colors.primary }]}
          onPress={() => router.push('/login')}
        >
          <ThemedText style={styles.loginButtonText}>Đăng nhập ngay</ThemedText>
        </TouchableOpacity>
      </ThemedView>
    );
  }

  const orderStatuses = [
    { label: 'Chờ x.nhận', icon: 'wallet-outline', status: 'pending' },
    { label: 'Vận chuyển', icon: 'cube-outline', status: 'processing' },
    { label: 'Đang giao', icon: 'bicycle-outline', status: 'shipped' },
    { label: 'Đánh giá', icon: 'star-outline', status: 'delivered' },
    { label: 'Trả hàng', icon: 'refresh-circle-outline', status: 'returned' },
  ];

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={[styles.container, { backgroundColor: '#f8f9fa' }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <LinearGradient
            colors={[colors.primaryDark, colors.primary]}
            style={styles.headerGradient}
          >
            <View style={styles.headerTopRow}>
              <View style={styles.userInfoRow}>
                {user.avatar ? (
                  <Image source={{ uri: user.avatar }} style={styles.largeAvatar} />
                ) : (
                  <View style={[styles.largeAvatar, styles.avatarPlaceholder]}>
                    <ThemedText style={styles.avatarInitial}>
                      {user.name?.charAt(0).toUpperCase() || 'U'}
                    </ThemedText>
                  </View>
                )}
                <View style={styles.userNameSection}>
                  <ThemedText style={styles.headerName}>{user.name}</ThemedText>
                  <View style={styles.membershipBadge}>
                    <ThemedText style={styles.membershipText}>Thành viên Walkzy</ThemedText>
                  </View>
                </View>
              </View>
            </View>
          </LinearGradient>

          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <ThemedText style={styles.sectionTitle}>Đơn hàng của tôi</ThemedText>
              <TouchableOpacity onPress={() => router.push('/orders')}>
                <View style={styles.viewMoreRow}>
                  <ThemedText style={styles.viewMoreText}>Xem lịch sử đơn hàng</ThemedText>
                  <Ionicons name="chevron-forward" size={14} color="#999" />
                </View>
              </TouchableOpacity>
            </View>
            <View style={styles.orderStatusContainer}>
              {orderStatuses.map((item, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.statusItem}
                  onPress={() => router.push({
                    pathname: '/orders',
                    params: { status: item.status }
                  })}
                >
                  <Ionicons name={item.icon as any} size={26} color="#444" />
                  <ThemedText style={styles.statusLabel}>{item.label}</ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.sectionCard}>
            <ThemedText style={styles.sectionTitle}>Tài khoản</ThemedText>
            <ProfileMenuItem
              icon="person-outline"
              label="Chỉnh sửa thông tin"
              onPress={() => setIsEditModalVisible(true)}
            />
            {/* Added dedicated address book link as an alternative */}
            <ProfileMenuItem
              icon="map-outline"
              label="Sổ địa chỉ"
              onPress={() => router.push('/address')}
            />
            <ProfileMenuItem
              icon="lock-closed-outline"
              label="Đổi mật khẩu"
              onPress={() => Alert.alert('Thông báo', 'Tính năng đang phát triển')}
            />
            <ProfileMenuItem
              icon="shield-checkmark-outline"
              label="Quyền riêng tư"
              onPress={() => Alert.alert('Thông báo', 'Tính năng đang phát triển')}
            />
          </View>

          <View style={styles.sectionCard}>
            <ThemedText style={styles.sectionTitle}>Hỗ trợ</ThemedText>
            <ProfileMenuItem
              icon="help-circle-outline"
              label="Trung tâm trợ giúp"
              onPress={() => { }}
            />
            <ProfileMenuItem
              icon="shield-checkmark-outline"
              label="Chính sách & Quy định"
              onPress={() => { }}
            />
            <ProfileMenuItem
              icon="information-circle-outline"
              label="Giới thiệu về Walkzy"
              onPress={() => { }}
            />
          </View>

          <TouchableOpacity
            style={styles.logoutButtonFull}
            onPress={handleLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? (
              <ActivityIndicator color="#FF3B30" />
            ) : (
              <ThemedText style={styles.logoutButtonTextFull}>Đăng xuất</ThemedText>
            )}
          </TouchableOpacity>

          <View style={styles.versionContainer}>
            <ThemedText style={styles.versionText}>Phiên bản 2.3.0</ThemedText>
          </View>
        </View>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal
        visible={isEditModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsEditModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setIsEditModalVisible(false)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
              <ThemedText style={styles.modalTitle}>Chỉnh sửa thông tin</ThemedText>
              <TouchableOpacity onPress={handleUpdateProfile} disabled={isUpdating}>
                {isUpdating ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <ThemedText style={[styles.saveText, { color: colors.primary }]}>Lưu</ThemedText>
                )}
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalForm} showsVerticalScrollIndicator={false}>
              <View style={styles.inputGroup}>
                <ThemedText style={styles.inputLabel}>Họ và tên</ThemedText>
                <TextInput
                  style={styles.textInput}
                  value={editData.name}
                  onChangeText={(text) => setEditData({ ...editData, name: text })}
                  placeholder="Nhập tên của bạn"
                />
              </View>

              <View style={styles.inputGroup}>
                <ThemedText style={styles.inputLabel}>Số điện thoại</ThemedText>
                <TextInput
                  style={styles.textInput}
                  value={editData.phone}
                  onChangeText={(text) => setEditData({ ...editData, phone: text })}
                  placeholder="Nhập số điện thoại"
                  keyboardType="phone-pad"
                />
              </View>

              <View style={styles.inputGroup}>
                <ThemedText style={styles.inputLabel}>Tỉnh/Thành phố</ThemedText>
                <TouchableOpacity
                  style={styles.selectInput}
                  onPress={() => handleOpenPicker('province')}
                >
                  <ThemedText style={[styles.selectText, !editData.province && { color: '#999' }]}>
                    {editData.province || 'Chọn Tỉnh/Thành phố'}
                  </ThemedText>
                  <Ionicons name="chevron-down" size={20} color="#666" />
                </TouchableOpacity>
              </View>

              <View style={styles.rowInputs}>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <ThemedText style={styles.inputLabel}>Quận/Huyện</ThemedText>
                  <TouchableOpacity
                    style={styles.selectInput}
                    onPress={() => handleOpenPicker('district')}
                  >
                    <ThemedText style={[styles.selectText, !editData.district && { color: '#999' }]}>
                      {editData.district || 'Chọn Quận...'}
                    </ThemedText>
                    <Ionicons name="chevron-down" size={20} color="#666" />
                  </TouchableOpacity>
                </View>
                <View style={[styles.inputGroup, { flex: 1, marginLeft: 10 }]}>
                  <ThemedText style={styles.inputLabel}>Phường/Xã</ThemedText>
                  <TouchableOpacity
                    style={styles.selectInput}
                    onPress={() => handleOpenPicker('ward')}
                  >
                    <ThemedText style={[styles.selectText, !editData.ward && { color: '#999' }]}>
                      {editData.ward || 'Chọn Phường...'}
                    </ThemedText>
                    <Ionicons name="chevron-down" size={20} color="#666" />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.inputGroup}>
                <ThemedText style={styles.inputLabel}>Địa chỉ nhà/đường</ThemedText>
                <TextInput
                  style={[styles.textInput, styles.textArea]}
                  value={editData.address}
                  onChangeText={(text) => setEditData({ ...editData, address: text })}
                  placeholder="Số nhà, tên đường..."
                  multiline={true}
                  numberOfLines={2}
                />
              </View>

              <View style={styles.inputGroup}>
                <ThemedText style={styles.inputLabel}>Ảnh đại diện</ThemedText>
                <View style={styles.avatarPickerContainer}>
                  {editData.avatar ? (
                    <Image
                      source={{ uri: editData.avatar }}
                      style={styles.avatarPreview}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={styles.avatarPreviewPlaceholder}>
                      <Ionicons name="images-outline" size={30} color="#999" />
                    </View>
                  )}
                  <View style={styles.avatarButtons}>
                    <TouchableOpacity style={styles.imagePickerButton} onPress={pickImage}>
                      <Ionicons name="camera-outline" size={20} color="#fff" />
                      <ThemedText style={styles.imagePickerButtonText}>Chọn từ máy</ThemedText>
                    </TouchableOpacity>
                    <TextInput
                      style={[styles.textInput, { flex: 1, height: 45, marginTop: 10 }]}
                      value={editData.avatar?.startsWith('data:') ? 'Ảnh đã chọn từ thiết bị' : editData.avatar}
                      onChangeText={(text) => setEditData({ ...editData, avatar: text })}
                      placeholder="Hoặc dán link ảnh URL"
                      autoCapitalize="none"
                    />
                  </View>
                </View>
              </View>

              <View style={{ height: 100 }} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Picker Modal */}
      <Modal
        visible={isPickerVisible}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setIsPickerVisible(false)}
      >
        <TouchableOpacity
          style={styles.pickerOverlay}
          activeOpacity={1}
          onPress={() => setIsPickerVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
            style={styles.pickerContent}
          >
            <View style={styles.pickerHeader}>
              <ThemedText style={styles.pickerTitle}>{pickerTitle}</ThemedText>
              <TouchableOpacity onPress={() => setIsPickerVisible(false)} style={{ padding: 8 }}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>

            {pickerLoading ? (
              <ActivityIndicator size="large" color={colors.primary} style={{ margin: 40 }} />
            ) : pickerData.length === 0 ? (
              <View style={{ padding: 40, alignItems: 'center' }}>
                <ThemedText style={{ color: '#999' }}>Không có dữ liệu</ThemedText>
              </View>
            ) : (
              <FlatList
                data={pickerData}
                keyExtractor={(item) => (item.code || item.name).toString()}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.pickerItem}
                    onPress={() => {
                      handleSelectPickerItem(item);
                    }}
                    activeOpacity={0.7}
                  >
                    <ThemedText style={styles.pickerItemText}>{item.name}</ThemedText>
                    {((pickerType === 'province' && editData.province === item.name) ||
                      (pickerType === 'district' && editData.district === item.name) ||
                      (pickerType === 'ward' && editData.ward === item.name)) && (
                        <Ionicons name="checkmark" size={20} color={colors.primary} />
                      )}
                  </TouchableOpacity>
                )}
                contentContainerStyle={{ paddingBottom: 40 }}
                keyboardShouldPersistTaps="handled"
              />
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

function ProfileMenuItem({
  icon,
  label,
  onPress,
  value
}: {
  icon: string;
  label: string;
  onPress: () => void;
  value?: string;
}) {
  return (
    <TouchableOpacity style={styles.menuItem} onPress={onPress}>
      <View style={styles.menuItemLeft}>
        <Ionicons name={icon as any} size={22} color="#666" />
        <ThemedText style={styles.menuItemLabel}>{label}</ThemedText>
      </View>
      <View style={styles.menuItemRight}>
        {!!value && <ThemedText style={styles.menuItemValue} numberOfLines={1}>{value}</ThemedText>}
        <Ionicons name="chevron-forward" size={18} color="#ccc" />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
    backgroundColor: '#fff',
  },
  emptyIconContainer: {
    marginBottom: 20,
    opacity: 0.8,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 10,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 22,
  },
  loginButton: {
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 30,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  content: {
    flex: 1,
  },
  headerGradient: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 30,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  userInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  largeAvatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  avatarPlaceholder: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    fontSize: 30,
    fontWeight: '800',
    color: '#fff',
  },
  userNameSection: {
    gap: 4,
  },
  headerName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  membershipBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  membershipText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  settingsIcon: {
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
  },
  sectionCard: {
    backgroundColor: '#fff',
    marginTop: 15,
    paddingVertical: 15,
    paddingHorizontal: 15,
    borderRadius: 16,
    marginHorizontal: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    paddingBottom: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: '#f0f0f0',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
    color: '#333',
  },
  viewMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  viewMoreText: {
    fontSize: 12,
    color: '#999',
  },
  orderStatusContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 5,
  },
  statusItem: {
    alignItems: 'center',
    gap: 5,
    width: '19%',
  },
  statusLabel: {
    fontSize: 11,
    color: '#666',
    textAlign: 'center',
  },
  logoutButtonFull: {
    marginHorizontal: 12,
    marginTop: 20,
    backgroundColor: '#ffebeb',
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#ffcaca',
  },
  logoutButtonTextFull: {
    color: '#FF3B30',
    fontWeight: '600',
    fontSize: 16,
  },
  versionContainer: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  versionText: {
    color: '#aaa',
    fontSize: 12,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuItemLabel: {
    fontSize: 15,
    color: '#333',
  },
  menuItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  menuItemValue: {
    fontSize: 14,
    color: '#999',
    maxWidth: 150,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '92%',
    paddingTop: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  saveText: {
    fontSize: 16,
    fontWeight: '600',
  },
  modalForm: {
    padding: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  rowInputs: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
    fontWeight: '500',
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    color: '#333',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  selectInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectText: {
    fontSize: 16,
    color: '#333',
  },
  avatarPickerContainer: {
    alignItems: 'center',
    marginBottom: 10,
  },
  avatarPreview: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginBottom: 15,
  },
  avatarPreviewPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },
  avatarButtons: {
    width: '100%',
    gap: 10,
  },
  imagePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#555',
    padding: 10,
    borderRadius: 8,
    gap: 8,
  },
  imagePickerButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  // Picker Modal Styles
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  pickerContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
    minHeight: 400,
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  pickerTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  pickerItem: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f9f9f9',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pickerItemText: {
    fontSize: 16,
    color: '#333',
  },
});

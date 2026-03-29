import React, { useState, useEffect } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Alert,
    ActivityIndicator,
    Modal,
    TextInput,
    KeyboardAvoidingView,
    Platform,
    FlatList,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAuth } from '@/contexts/AuthContext';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { updateUser } from '@/services/UserService';
import { AddressService, Province, District, Ward } from '@/services/AddressService';

export default function AddressScreen() {
    const { user, refreshUser } = useAuth();
    const router = useRouter();
    const colorScheme = useColorScheme();
    const colors = Colors[colorScheme ?? 'light'];

    const [isLoading, setIsLoading] = useState(false);
    const [addressData, setAddressData] = useState({
        address: '',
        province: '',
        district: '',
        ward: '',
    });

    // Location Data
    const [provinces, setProvinces] = useState<Province[]>([]);
    const [districts, setDistricts] = useState<District[]>([]);
    const [wards, setWards] = useState<Ward[]>([]);

    // Selection Logic
    const [selectedProvince, setSelectedProvince] = useState<Province | null>(null);
    const [selectedDistrict, setSelectedDistrict] = useState<District | null>(null);
    const [selectedWard, setSelectedWard] = useState<Ward | null>(null);

    // Picker Modal State
    const [isPickerVisible, setIsPickerVisible] = useState(false);
    const [pickerType, setPickerType] = useState<'province' | 'district' | 'ward'>('province');
    const [pickerData, setPickerData] = useState<any[]>([]);
    const [pickerLoading, setPickerLoading] = useState(false);
    const [pickerTitle, setPickerTitle] = useState('');

    useEffect(() => {
        if (user) {
            setAddressData({
                address: user.address || '',
                province: user.province || '',
                district: user.district || '',
                ward: user.ward || '',
            });
            loadProvinces();
        }
    }, [user]);

    const loadProvinces = async () => {
        try {
            const data = await AddressService.getProvinces();
            setProvinces(data || []);

            // Try to re-hydrate selection objects if user has existing data
            if (user?.province && data) {
                const p = data.find(opt => opt.name === user.province);
                if (p) {
                    setSelectedProvince(p);
                    loadDistricts(p.code, user.district);
                }
            }
        } catch (error) {
            console.error('Error loading provinces:', error);
        }
    };

    const loadDistricts = async (provinceCode: number, currentDistrictName?: string) => {
        const data = await AddressService.getDistricts(provinceCode);
        setDistricts(data || []);
        if (currentDistrictName && data) {
            const d = data.find(opt => opt.name === currentDistrictName);
            if (d) {
                setSelectedDistrict(d);
                loadWards(d.code, user?.ward);
            }
        }
    };

    const loadWards = async (districtCode: number, currentWardName?: string) => {
        const data = await AddressService.getWards(districtCode);
        setWards(data || []);
        if (currentWardName && data) {
            const w = data.find(opt => opt.name === currentWardName);
            if (w) setSelectedWard(w);
        }
    };

    const handleOpenPicker = async (type: 'province' | 'district' | 'ward') => {
        setPickerType(type);
        setIsPickerVisible(true);
        setPickerLoading(true);

        try {
            if (type === 'province') {
                setPickerTitle('Chọn Tỉnh/Thành phố');
                let data = provinces;
                if (!data.length) data = await AddressService.getProvinces();
                setPickerData(data || []);
            } else if (type === 'district') {
                setPickerTitle('Chọn Quận/Huyện');
                if (!selectedProvince) {
                    Alert.alert('Nhắc nhở', 'Vui lòng chọn Tỉnh/Thành phố trước');
                    setIsPickerVisible(false);
                    return;
                }
                let data = districts;
                // Reload if empty or mismatch context (simplified here, assuming reactive updates)
                if (!data.length || (data[0] && data[0].province_code !== selectedProvince.code)) {
                    data = await AddressService.getDistricts(selectedProvince.code);
                    setDistricts(data);
                }
                setPickerData(data || []);
            } else if (type === 'ward') {
                setPickerTitle('Chọn Phường/Xã');
                if (!selectedDistrict) {
                    Alert.alert('Nhắc nhở', 'Vui lòng chọn Quận/Huyện trước');
                    setIsPickerVisible(false);
                    return;
                }
                let data = wards;
                if (!data.length || (data[0] && data[0].district_code !== selectedDistrict.code)) {
                    data = await AddressService.getWards(selectedDistrict.code);
                    setWards(data);
                }
                setPickerData(data || []);
            }
        } catch (error) {
            Alert.alert('Lỗi', 'Không thể tải dữ liệu');
        } finally {
            setPickerLoading(false);
        }
    };

    const handleSelectPickerItem = async (item: any) => {
        setIsPickerVisible(false);
        if (pickerType === 'province') {
            if (selectedProvince?.code !== item.code) {
                setSelectedProvince(item);
                setAddressData(prev => ({ ...prev, province: item.name, city: item.name, district: '', ward: '' }));
                setSelectedDistrict(null);
                setSelectedWard(null);
                setDistricts([]);
                setWards([]);
                // Pre-fetch districts
                const d = await AddressService.getDistricts(item.code);
                setDistricts(d);
            }
        } else if (pickerType === 'district') {
            if (selectedDistrict?.code !== item.code) {
                setSelectedDistrict(item);
                setAddressData(prev => ({ ...prev, district: item.name, ward: '' }));
                setSelectedWard(null);
                setWards([]);
                // Pre-fetch wards
                const w = await AddressService.getWards(item.code);
                setWards(w);
            }
        } else if (pickerType === 'ward') {
            setSelectedWard(item);
            setAddressData(prev => ({ ...prev, ward: item.name }));
        }
    };

    const handleSave = async () => {
        if (!user?._id) return;
        setIsLoading(true);
        try {
            const updatePayload = {
                ...user, // Keep existing fields
                ...addressData
            };
            // Clean up undefined fields in payload if necessary, but Partial<User> handles it
            const response = await updateUser(user._id, addressData);
            if (response?.status === 'OK') {
                await refreshUser();
                Alert.alert('Thành công', 'Cập nhật địa chỉ thành công', [
                    { text: 'OK', onPress: () => router.back() }
                ]);
            } else {
                Alert.alert('Lỗi', 'Cập nhật thất bại');
            }
        } catch (e: any) {
            Alert.alert('Lỗi', e.message || 'Có lỗi xảy ra');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: '#f8f9fa' }]}>
            <View style={[styles.header, { backgroundColor: colors.background }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <ThemedText style={styles.headerTitle}>Địa chỉ của tôi</ThemedText>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView style={styles.content}>
                <View style={styles.formCard}>
                    <View style={styles.inputGroup}>
                        <ThemedText style={styles.inputLabel}>Tỉnh/Thành phố</ThemedText>
                        <TouchableOpacity style={styles.selectInput} onPress={() => handleOpenPicker('province')}>
                            <ThemedText style={[styles.selectText, !addressData.province && styles.placeholderText]}>
                                {addressData.province || 'Chọn Tỉnh/Thành phố'}
                            </ThemedText>
                            <Ionicons name="chevron-down" size={20} color="#666" />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.inputGroup}>
                        <ThemedText style={styles.inputLabel}>Quận/Huyện</ThemedText>
                        <TouchableOpacity style={styles.selectInput} onPress={() => handleOpenPicker('district')}>
                            <ThemedText style={[styles.selectText, !addressData.district && styles.placeholderText]}>
                                {addressData.district || 'Chọn Quận/Huyện'}
                            </ThemedText>
                            <Ionicons name="chevron-down" size={20} color="#666" />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.inputGroup}>
                        <ThemedText style={styles.inputLabel}>Phường/Xã</ThemedText>
                        <TouchableOpacity style={styles.selectInput} onPress={() => handleOpenPicker('ward')}>
                            <ThemedText style={[styles.selectText, !addressData.ward && styles.placeholderText]}>
                                {addressData.ward || 'Chọn Phường/Xã'}
                            </ThemedText>
                            <Ionicons name="chevron-down" size={20} color="#666" />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.inputGroup}>
                        <ThemedText style={styles.inputLabel}>Số nhà, tên đường</ThemedText>
                        <TextInput
                            style={styles.textInput}
                            value={addressData.address}
                            onChangeText={(text) => setAddressData({ ...addressData, address: text })}
                            placeholder="Nhập địa chỉ cụ thể"
                        />
                    </View>
                </View>
            </ScrollView>

            <View style={styles.footer}>
                <TouchableOpacity style={[styles.saveButton, { backgroundColor: colors.primary }]} onPress={handleSave} disabled={isLoading}>
                    {isLoading ? <ActivityIndicator color="#fff" /> : <ThemedText style={styles.saveButtonText}>Lưu Địa Chỉ</ThemedText>}
                </TouchableOpacity>
            </View>

            {/* Picker Modal */}
            <Modal visible={isPickerVisible} transparent animationType="fade" onRequestClose={() => setIsPickerVisible(false)}>
                <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setIsPickerVisible(false)}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <ThemedText style={styles.modalTitle}>{pickerTitle}</ThemedText>
                            <TouchableOpacity onPress={() => setIsPickerVisible(false)}>
                                <Ionicons name="close" size={24} color="#333" />
                            </TouchableOpacity>
                        </View>
                        {pickerLoading ? (
                            <ActivityIndicator size="large" color={colors.primary} style={{ margin: 20 }} />
                        ) : (
                            <FlatList
                                data={pickerData}
                                keyExtractor={(item) => item.code.toString()}
                                renderItem={({ item }) => (
                                    <TouchableOpacity style={styles.pickerItem} onPress={() => handleSelectPickerItem(item)}>
                                        <ThemedText>{item.name}</ThemedText>
                                        {((pickerType === 'province' && addressData.province === item.name) ||
                                            (pickerType === 'district' && addressData.district === item.name) ||
                                            (pickerType === 'ward' && addressData.ward === item.name)) && (
                                                <Ionicons name="checkmark" size={20} color={colors.primary} />
                                            )}
                                    </TouchableOpacity>
                                )}
                            />
                        )}
                    </View>
                </TouchableOpacity>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: Platform.OS === 'ios' ? 50 : 20,
        paddingBottom: 15,
        paddingHorizontal: 15,
        backgroundColor: '#fff',
        elevation: 2,
        zIndex: 10,
    },
    backButton: { padding: 5 },
    headerTitle: { fontSize: 18, fontWeight: 'bold' },
    content: { flex: 1, padding: 15 },
    formCard: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 20,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 5,
        elevation: 2,
    },
    inputGroup: { marginBottom: 20 },
    inputLabel: { marginBottom: 8, fontSize: 14, color: '#666', fontWeight: '500' },
    textInput: {
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        padding: 12,
        fontSize: 16,
        backgroundColor: '#fff',
    },
    selectInput: {
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        padding: 12,
        backgroundColor: '#fff',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    selectText: { fontSize: 16, color: '#000' },
    placeholderText: { color: '#999' },
    footer: {
        padding: 15,
        backgroundColor: '#fff',
        borderTopWidth: 1,
        borderTopColor: '#eee',
    },
    saveButton: {
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
    },
    saveButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        padding: 20,
    },
    modalContent: {
        backgroundColor: '#fff',
        borderRadius: 12,
        maxHeight: '80%',
        paddingBottom: 20,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    modalTitle: { fontSize: 16, fontWeight: 'bold' },
    pickerItem: {
        padding: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
});

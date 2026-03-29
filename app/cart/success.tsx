import React from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Image } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/themed-text';
import { Colors } from '@/constants/theme';
import { formatCurrency } from '@/utils/currency';

const PRIMARY_COLOR = '#0066FF';

export default function OrderSuccessScreen() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const {
        orderId,
        totalPrice,
        paymentMethod,
        estimatedDeliveryDays
    } = params;

    const today = new Date();
    const deliveryDate = new Date();
    deliveryDate.setDate(today.getDate() + Number(estimatedDeliveryDays || 3));

    const formattedDeliveryDate = deliveryDate.toLocaleDateString('vi-VN', {
        weekday: 'long',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric'
    });

    return (
        <View style={styles.container}>
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                {/* Success Header */}
                <View style={styles.headerContainer}>
                    <View style={styles.iconWrapper}>
                        <Ionicons name="checkmark-sharp" size={48} color="#fff" />
                    </View>
                    <ThemedText style={styles.title}>Đặt hàng thành công!</ThemedText>
                    <ThemedText style={styles.subtitle}>
                        Cảm ơn bạn đã đặt hàng. Đơn hàng của bạn sẽ sớm được xử lý.
                    </ThemedText>
                </View>

                {/* Order Info Card */}
                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <Ionicons name="receipt-outline" size={20} color={PRIMARY_COLOR} />
                        <ThemedText style={styles.cardTitle}>Thông tin đơn hàng</ThemedText>
                    </View>

                    <View style={styles.infoRow}>
                        <ThemedText style={styles.infoLabel}>Mã đơn hàng</ThemedText>
                        <ThemedText style={styles.infoValue}>{orderId}</ThemedText>
                    </View>

                    <View style={styles.divider} />

                    <View style={styles.infoRow}>
                        <ThemedText style={styles.infoLabel}>Phương thức thanh toán</ThemedText>
                        <ThemedText style={styles.infoValue}>
                            {paymentMethod === 'cod' ? 'Thanh toán khi nhận hàng' : 'Đã thanh toán online'}
                        </ThemedText>
                    </View>

                    <View style={styles.divider} />

                    <View style={styles.infoRow}>
                        <ThemedText style={styles.infoLabel}>Tổng thanh toán</ThemedText>
                        <ThemedText style={[styles.infoValue, { color: PRIMARY_COLOR, fontWeight: '700' }]}>
                            {formatCurrency(Number(totalPrice || 0))}
                        </ThemedText>
                    </View>
                </View>

                {/* Expected Delivery Card */}
                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <Ionicons name="time-outline" size={20} color="#10B981" />
                        <ThemedText style={styles.cardTitle}>Dự kiến giao hàng</ThemedText>
                    </View>
                    <View style={styles.deliveryContent}>
                        <ThemedText style={styles.deliveryDate}>{formattedDeliveryDate}</ThemedText>
                        <ThemedText style={styles.deliveryNote}>
                            Đơn vị vận chuyển sẽ liên hệ với bạn trước khi giao hàng.
                        </ThemedText>
                    </View>
                </View>

            </ScrollView>

            {/* Bottom Actions */}
            <View style={styles.bottomActions}>
                <TouchableOpacity
                    style={[styles.button, styles.secondaryButton]}
                    onPress={() => router.replace('/(tabs)/orders')}
                >
                    <ThemedText style={styles.secondaryButtonText}>Xem đơn hàng</ThemedText>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.button, styles.primaryButton]}
                    onPress={() => router.replace('/(tabs)')}
                >
                    <ThemedText style={styles.primaryButtonText}>Về trang chủ</ThemedText>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8F9FA'
    },
    scrollContent: {
        paddingBottom: 100
    },
    headerContainer: {
        alignItems: 'center',
        paddingVertical: 40,
        backgroundColor: '#fff',
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 12,
        elevation: 5,
        marginBottom: 20
    },
    iconWrapper: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#10B981',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
        shadowColor: "#10B981",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 16,
        elevation: 10
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        color: '#1E293B',
        marginBottom: 8
    },
    subtitle: {
        fontSize: 14,
        color: '#64748B',
        textAlign: 'center',
        paddingHorizontal: 40,
        lineHeight: 20
    },
    card: {
        backgroundColor: '#fff',
        marginHorizontal: 16,
        marginBottom: 16,
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: '#E2E8F0'
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
        gap: 8
    },
    cardTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#1E293B'
    },
    infoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 4
    },
    infoLabel: {
        fontSize: 14,
        color: '#64748B'
    },
    infoValue: {
        fontSize: 14,
        color: '#1E293B',
        fontWeight: '500'
    },
    divider: {
        height: 1,
        backgroundColor: '#F1F5F9',
        marginVertical: 12
    },
    deliveryContent: {
        paddingLeft: 28
    },
    deliveryDate: {
        fontSize: 16,
        fontWeight: '600',
        color: '#10B981',
        marginBottom: 4
    },
    deliveryNote: {
        fontSize: 13,
        color: '#94A3B8',
        fontStyle: 'italic'
    },
    bottomActions: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: '#fff',
        padding: 16,
        paddingBottom: 32,
        flexDirection: 'row',
        gap: 12,
        borderTopWidth: 1,
        borderTopColor: '#E2E8F0'
    },
    button: {
        flex: 1,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center'
    },
    primaryButton: {
        backgroundColor: PRIMARY_COLOR,
        shadowColor: PRIMARY_COLOR,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 4
    },
    primaryButtonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600'
    },
    secondaryButton: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#E2E8F0'
    },
    secondaryButtonText: {
        color: '#64748B',
        fontSize: 15,
        fontWeight: '600'
    }
});

import React, { useEffect, useState } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    Dimensions,
    FlatList,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getDetailsOrder, Order } from '@/services/OrderService';
import { getBestSellingProducts, Product } from '@/services/ProductService';
import { canReviewOrder } from '@/services/ReviewService';
import { ReviewModal } from '@/components/ReviewModal';

const { width } = Dimensions.get('window');

const formatCurrency = (value: number) => `${value.toLocaleString('vi-VN')}đ`;

const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
        case 'pending': return '#FF9500';
        case 'confirmed': return '#FF9500';
        case 'processing': return '#0066FF';
        case 'shipped': return '#5856D6';
        case 'delivered': return '#34C759';
        case 'completed': return '#34C759';
        case 'cancelled': return '#FF3B30';
        case 'refunded': return '#FF3B30';
        case 'returned': return '#FF3B30';
        default: return '#64748B';
    }
};

const getStatusLabel = (status: string) => {
    switch (status?.toLowerCase()) {
        case 'pending': return 'Đơn hàng đã đặt';
        case 'confirmed': return 'Đã xác nhận đơn hàng';
        case 'processing': return 'Đang chuẩn bị hàng';
        case 'shipped': return 'Đang giao hàng';
        case 'delivered': return 'Đã giao thành công';
        case 'completed': return 'Đơn hàng hoàn thành';
        case 'cancelled': return 'Đơn hàng đã hủy';
        case 'refunded': return 'Đã hoàn tiền';
        case 'returned': return 'Đã trả hàng';
        // Shipping specific statuses
        case 'waiting_pickup': return 'Đang chờ lấy hàng';
        case 'ready_to_pick': return 'Đang chờ lấy hàng';
        case 'picked_up': return 'Đã lấy hàng';
        case 'in_transit': return 'Đang vận chuyển';
        case 'out_for_delivery': return 'Đang giao hàng';
        default: return status;
    }
};

export default function OrderDetailsScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const router = useRouter();
    const colorScheme = useColorScheme();
    const colors = Colors.light; // Force light theme for white mode as requested

    const [order, setOrder] = useState<Order | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
    const [canReview, setCanReview] = useState(false);
    const [reviewModalVisible, setReviewModalVisible] = useState(false);
    const [selectedItem, setSelectedItem] = useState<any>(null);

    useEffect(() => {
        loadData();
    }, [id]);

    const loadData = async () => {
        if (!id) return;
        setIsLoading(true);
        try {
            const [orderRes, relatedRes] = await Promise.all([
                getDetailsOrder(id),
                getBestSellingProducts(6)
            ]);

            if (orderRes.status === 'OK' && orderRes.data) {
                setOrder(orderRes.data);
                // Check review eligibility only if delivered
                if (orderRes.data.status === 'delivered') {
                    try {
                        const reviewRes = await canReviewOrder(id);
                        if (reviewRes.status === 'OK') setCanReview(reviewRes.data);
                    } catch (e) {
                        console.log('Check review error', e);
                    }
                }
            }

            if (relatedRes.status === 'OK' && relatedRes.data) {
                setRelatedProducts(relatedRes.data);
            }

        } catch (error: any) {
            Alert.alert('Lỗi', error.message || 'Không thể tải chi tiết đơn hàng');
            router.back();
        } finally {
            setIsLoading(false);
        }
    };

    const handleProductPress = (productId: string) => {
        router.push({
            pathname: '/product/[id]',
            params: { id: productId },
        });
    };

    if (isLoading || !order) {
        return (
            <View style={[styles.container, { backgroundColor: '#F8FAFC', justifyContent: 'center' }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    const renderRelatedItem = ({ item }: { item: Product }) => (
        <TouchableOpacity
            style={styles.relatedItem}
            onPress={() => handleProductPress(item._id)}
            activeOpacity={0.8}
        >
            <Image source={{ uri: item.image }} style={styles.relatedImage} contentFit="cover" />
            <View style={styles.relatedInfo}>
                <ThemedText style={styles.relatedName} numberOfLines={1}>{item.name}</ThemedText>
                <ThemedText style={styles.relatedPrice}>{formatCurrency(item.price)}</ThemedText>
            </View>
        </TouchableOpacity>
    );

    return (
        <View style={[styles.container, { backgroundColor: '#F1F5F9' }]}>
            <Stack.Screen options={{ headerShown: false }} />

            {/* Custom Header */}
            <View style={[styles.header, { backgroundColor: '#fff' }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color="#1E293B" />
                </TouchableOpacity>
                <ThemedText style={styles.headerTitle}>Chi tiết đơn hàng</ThemedText>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

                {/* Shipping Progress Timeline (Shopee-like) */}
                <View style={styles.card}>
                    <View style={styles.sectionHeader}>
                        <Ionicons name="bus-outline" size={20} color={colors.primary} />
                        <ThemedText style={styles.sectionTitle}>Thông tin vận chuyển</ThemedText>
                    </View>

                    {!!order.trackingNumber && (
                        <View style={styles.shippingSummary}>
                            <ThemedText style={styles.carrierText}>
                                {order.shippingCompany || 'Đơn vị vận chuyển'}
                            </ThemedText>
                            <ThemedText style={styles.trackingNumberText}>
                                Mã vận đơn: {order.trackingNumber}
                            </ThemedText>
                        </View>
                    )}

                    {(() => {
                        const history = [...(order.statusHistory || [])];
                        // Add shipping history if available
                        if (order.shippingOrder?.statusHistory) {
                            order.shippingOrder.statusHistory.forEach(h => {
                                if (!history.find(sh => sh.status === h.status && sh.changedAt === h.changedAt)) {
                                    history.push(h);
                                }
                            });
                        }

                        const sortedHistory = history.sort((a, b) => new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime());

                        if (sortedHistory.length > 0) {
                            return (
                                <View style={styles.timelineContainer}>
                                    {sortedHistory.map((item, index) => (
                                        <View key={index} style={styles.timelineItem}>
                                            <View style={styles.timelineLeft}>
                                                <View style={[
                                                    styles.timelineDot,
                                                    index === 0 ? styles.timelineDotActive : styles.timelineDotInactive
                                                ]} />
                                                {index !== sortedHistory.length - 1 && (
                                                    <View style={styles.timelineLine} />
                                                )}
                                            </View>
                                            <View style={styles.timelineContent}>
                                                <ThemedText style={[
                                                    styles.timelineStatus,
                                                    index === 0 && { color: colors.primary, fontWeight: '700' }
                                                ]}>
                                                    {getStatusLabel(item.status)}
                                                </ThemedText>
                                                {!!item.note && (
                                                    <ThemedText style={styles.timelineNote}>{item.note}</ThemedText>
                                                )}
                                                {!!item.location && (
                                                    <ThemedText style={styles.timelineLocation}>📍 {item.location}</ThemedText>
                                                )}
                                                <ThemedText style={styles.timelineDate}>
                                                    {new Date(item.changedAt).toLocaleString('vi-VN', {
                                                        day: '2-digit',
                                                        month: '2-digit',
                                                        year: 'numeric',
                                                        hour: '2-digit',
                                                        minute: '2-digit'
                                                    })}
                                                </ThemedText>
                                            </View>
                                        </View>
                                    ))}
                                </View>
                            );
                        }

                        return <ThemedText style={styles.noTrackingText}>Đang cập nhật thông tin vận chuyển...</ThemedText>;
                    })()}
                </View>

                {/* Status Section */}
                <View style={styles.card}>
                    <View style={styles.statusRow}>
                        <View>
                            <ThemedText style={styles.label}>Mã đơn hàng</ThemedText>
                            <ThemedText style={styles.orderId}>#{order._id.slice(-8).toUpperCase()}</ThemedText>
                        </View>
                        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(order.status) + '15' }]}>
                            <ThemedText style={[styles.statusText, { color: getStatusColor(order.status) }]}>
                                {getStatusLabel(order.status)}
                            </ThemedText>
                        </View>
                    </View>
                    <ThemedText style={styles.date}>
                        Đặt ngày {new Date(order.createdAt).toLocaleDateString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                    </ThemedText>
                </View>

                {/* Address Section */}
                <View style={styles.card}>
                    <View style={styles.sectionHeader}>
                        <Ionicons name="location-outline" size={20} color={colors.primary} />
                        <ThemedText style={styles.sectionTitle}>Địa chỉ nhận hàng</ThemedText>
                    </View>
                    <View style={styles.addressContent}>
                        <ThemedText style={styles.customerName}>{order.shippingAddress.fullName}</ThemedText>
                        <ThemedText style={styles.customerPhone}>{order.shippingAddress.phone}</ThemedText>
                        <ThemedText style={styles.addressText}>
                            {order.shippingAddress.address}, {order.shippingAddress.city}
                        </ThemedText>
                    </View>
                </View>

                {/* Products Section */}
                <View style={styles.card}>
                    <View style={styles.sectionHeader}>
                        <Ionicons name="bag-handle-outline" size={20} color={colors.primary} />
                        <ThemedText style={styles.sectionTitle}>Sản phẩm</ThemedText>
                    </View>
                    {order.orderItems.map((item, index) => (
                        <TouchableOpacity
                            key={index}
                            style={[styles.productItem, index !== order.orderItems.length - 1 && styles.borderBottom]}
                            onPress={() => handleProductPress(item.product)}
                        >
                            <Image source={{ uri: item.image }} style={styles.productImage} />
                            <View style={styles.productInfo}>
                                <ThemedText style={styles.productName} numberOfLines={2}>{item.name}</ThemedText>
                                {item.variation && (
                                    <ThemedText style={styles.variantText}>
                                        {[item.variation.size, item.variation.color].filter(Boolean).join(' • ')}
                                    </ThemedText>
                                )}
                                <View style={styles.priceRow}>
                                    <ThemedText style={styles.price}>{formatCurrency(item.price)}</ThemedText>
                                    <ThemedText style={styles.quantity}>x{item.amount}</ThemedText>
                                </View>
                            </View>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Payment Section */}
                <View style={styles.card}>
                    <View style={styles.row}>
                        <ThemedText style={styles.rowLabel}>Tạm tính</ThemedText>
                        <ThemedText style={styles.rowValue}>{formatCurrency(order.itemsPrice)}</ThemedText>
                    </View>
                    <View style={styles.row}>
                        <ThemedText style={styles.rowLabel}>Phí vận chuyển</ThemedText>
                        <ThemedText style={styles.rowValue}>{formatCurrency(order.shippingPrice)}</ThemedText>
                    </View>
                    <View style={[styles.divider, { backgroundColor: '#E2E8F0' }]} />
                    <View style={styles.row}>
                        <ThemedText style={styles.totalLabel}>Tổng cộng</ThemedText>
                        <ThemedText style={[styles.totalValue, { color: colors.primary }]}>{formatCurrency(order.totalPrice)}</ThemedText>
                    </View>
                    <View style={[styles.methodBadge, { backgroundColor: '#F1F5F9' }]}>
                        <ThemedText style={styles.methodText}>
                            Thanh toán: {order.paymentMethod === 'cod' ? 'Tiền mặt khi nhận hàng (COD)' : 'Chuyển khoản'}
                        </ThemedText>
                    </View>
                </View>

                {/* Action Buttons */}
                {canReview && (
                    <TouchableOpacity
                        style={[styles.primaryButton, { backgroundColor: colors.primary }]}
                        onPress={() => {
                            if (order.orderItems && order.orderItems.length > 0) {
                                setSelectedItem(order.orderItems[0]);
                                setReviewModalVisible(true);
                            }
                        }}
                    >
                        <ThemedText style={styles.primaryButtonText}>Đánh giá sản phẩm</ThemedText>
                    </TouchableOpacity>
                )}

                {/* Related Products */}
                <View style={styles.relatedSection}>
                    <ThemedText style={styles.relatedTitle}>Có thể bạn cũng thích</ThemedText>
                    <FlatList
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        data={relatedProducts}
                        renderItem={renderRelatedItem}
                        keyExtractor={item => item._id}
                        contentContainerStyle={styles.relatedList}
                    />
                </View>
                <View style={{ height: 40 }} />
            </ScrollView>

            {order && selectedItem && (
                <ReviewModal
                    visible={reviewModalVisible}
                    onClose={() => setReviewModalVisible(false)}
                    orderItem={selectedItem}
                    orderId={order._id}
                    onSuccess={loadData}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        paddingTop: 40,
        paddingBottom: 12,
        paddingHorizontal: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 2,
        zIndex: 10,
    },
    backButton: { padding: 8, marginLeft: -8 },
    headerTitle: { fontSize: 18, fontWeight: '700', color: '#1E293B' },
    scrollContent: { padding: 16, gap: 16 },

    card: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.03,
        shadowRadius: 4,
        elevation: 2,
    },

    // Status
    statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    label: { fontSize: 13, color: '#64748B' },
    orderId: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginTop: 2 },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
    statusText: { fontSize: 12, fontWeight: '700' },
    date: { fontSize: 12, color: '#94A3B8', marginTop: 8 },

    // Address
    sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
    sectionTitle: { fontSize: 15, fontWeight: '600', color: '#1E293B' },
    addressContent: { paddingLeft: 28 },
    customerName: { fontSize: 14, fontWeight: '600', color: '#1E293B' },
    customerPhone: { fontSize: 13, color: '#64748B', marginVertical: 2 },
    addressText: { fontSize: 13, color: '#64748B', lineHeight: 18 },

    // Products
    productItem: { flexDirection: 'row', paddingVertical: 12, gap: 12 },
    borderBottom: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
    productImage: { width: 70, height: 70, borderRadius: 8, backgroundColor: '#F8FAFC' },
    productInfo: { flex: 1, justifyContent: 'center' },
    productName: { fontSize: 14, color: '#1E293B', marginBottom: 4 },
    variantText: { fontSize: 12, color: '#94A3B8', marginBottom: 4 },
    priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    price: { fontSize: 14, fontWeight: '600', color: '#1E293B' },
    quantity: { fontSize: 13, color: '#64748B' },

    // Payment
    row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    rowLabel: { fontSize: 14, color: '#64748B' },
    rowValue: { fontSize: 14, color: '#1E293B' },
    divider: { height: 1, marginVertical: 10 },
    totalLabel: { fontSize: 16, fontWeight: '600', color: '#1E293B' },
    totalValue: { fontSize: 18, fontWeight: '700' },
    methodBadge: { marginTop: 12, padding: 10, borderRadius: 8, alignItems: 'center' },
    methodText: { fontSize: 13, color: '#475569', fontWeight: '500' },

    // Button
    primaryButton: { padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 8 },
    primaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },

    // Related
    relatedSection: { marginTop: 8 },
    relatedTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 12 },
    relatedList: { paddingRight: 16, gap: 12 },
    relatedItem: { width: 140, backgroundColor: '#fff', borderRadius: 8, padding: 8 },
    relatedImage: { width: '100%', height: 120, borderRadius: 6, marginBottom: 8 },
    relatedInfo: { gap: 4 },
    relatedName: { fontSize: 13, color: '#1E293B' },
    relatedPrice: { fontSize: 13, fontWeight: '700', color: '#0066FF' },

    // Timeline styles
    timelineContainer: {
        marginTop: 8,
        paddingLeft: 4,
    },
    timelineItem: {
        flexDirection: 'row',
        minHeight: 60,
    },
    timelineLeft: {
        width: 20,
        alignItems: 'center',
    },
    timelineDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        zIndex: 2,
        marginTop: 6,
    },
    timelineDotActive: {
        backgroundColor: '#0066FF',
        shadowColor: '#0066FF',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 4,
        elevation: 3,
        width: 12,
        height: 12,
        borderRadius: 6,
        marginLeft: -1,
    },
    timelineDotInactive: {
        backgroundColor: '#CBD5E1',
    },
    timelineLine: {
        position: 'absolute',
        top: 15,
        bottom: -15,
        width: 1,
        backgroundColor: '#E2E8F0',
    },
    timelineContent: {
        flex: 1,
        paddingLeft: 12,
        paddingBottom: 20,
    },
    timelineStatus: {
        fontSize: 14,
        color: '#475569',
        fontWeight: '500',
    },
    timelineNote: {
        fontSize: 12,
        color: '#64748B',
        marginTop: 2,
    },
    timelineDate: {
        fontSize: 11,
        color: '#94A3B8',
        marginTop: 4,
    },
    noTrackingText: {
        fontSize: 13,
        color: '#94A3B8',
        fontStyle: 'italic',
        marginTop: 8,
    },
    shippingSummary: {
        marginBottom: 16,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
    },
    carrierText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#1E293B',
    },
    trackingNumberText: {
        fontSize: 13,
        color: '#64748B',
        marginTop: 2,
    },
    timelineLocation: {
        fontSize: 11,
        color: '#64748B',
        marginTop: 2,
    },
});

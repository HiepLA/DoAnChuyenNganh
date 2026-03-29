import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    RefreshControl,
    ActivityIndicator,
    SafeAreaView,
    Platform,
    StatusBar
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { getOrderByUserId, Order } from '@/services/OrderService';
import { useRouter } from 'expo-router';

interface Notification {
    id: string;
    title: string;
    message: string;
    time: string;
    read: boolean;
    type: 'order' | 'promo' | 'system';
    dateObj: Date;
    data?: any; // To store order ID etc.
}

const MOCK_PROMOS: Notification[] = [
    {
        id: 'p1',
        title: 'Siêu Deal cuối tuần',
        message: 'Giảm giá lên đến 50% cho toàn bộ sản phẩm giày thể thao.',
        time: '2 giờ trước',
        read: true,
        type: 'promo',
        dateObj: new Date(Date.now() - 2 * 60 * 60 * 1000)
    },
    {
        id: 'p2',
        title: 'Voucher dành riêng cho bạn',
        message: 'Tặng bạn mã giảm giá 20k cho đơn hàng từ 100k.',
        time: '1 ngày trước',
        read: false,
        type: 'promo',
        dateObj: new Date(Date.now() - 24 * 60 * 60 * 1000)
    },
];

const SYSTEM_NOTIFS: Notification[] = [
    {
        id: 's1',
        title: 'Chào mừng bạn đến với Walkzy',
        message: 'Cảm ơn bạn đã lựa chọn tin tưởng và mua sắm tại cửa hàng của chúng tôi.',
        time: '3 ngày trước',
        read: true,
        type: 'system',
        dateObj: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)
    }
];

type TabType = 'activity' | 'promo';

export default function NotificationsScreen() {
    const { user, isAuthenticated } = useAuth();
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<TabType>('activity');
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const colorScheme = useColorScheme();
    const colors = Colors[colorScheme ?? 'light'];
    const PRIMARY_COLOR = '#0066FF';

    const fetchNotifications = useCallback(async () => {
        setLoading(true);
        try {
            let orderNotifs: Notification[] = [];

            if (user?._id) {
                const res = await getOrderByUserId(user._id);
                if (res.status === 'OK' && Array.isArray(res.data)) {
                    orderNotifs = res.data.map(order => {
                        let title = 'Cập nhật đơn hàng';
                        let message = `Đơn hàng #${order._id.slice(-6).toUpperCase()} của bạn đã được cập nhật.`;
                        let type: 'order' = 'order';
                        let time = new Date(order.updatedAt).toLocaleDateString('vi-VN');

                        // Customize message based on status
                        switch (order.status) {
                            case 'pending':
                                title = 'Đơn hàng đã đặt thành công';
                                message = `Đơn hàng #${order._id.slice(-6).toUpperCase()} đang chờ xác nhận.`;
                                break;
                            case 'shipping':
                                title = 'Đơn hàng đang vận chuyển';
                                message = `Đơn hàng #${order._id.slice(-6).toUpperCase()} đã được giao cho đơn vị vận chuyển.`;
                                break;
                            case 'delivered':
                                title = 'Giao hàng thành công';
                                message = `Đơn hàng #${order._id.slice(-6).toUpperCase()} đã giao thành công. Hãy đánh giá ngay!`;
                                break;
                            case 'cancelled':
                                title = 'Đơn hàng đã hủy';
                                message = `Đơn hàng #${order._id.slice(-6).toUpperCase()} đã bị hủy thành công.`;
                                break;
                        }

                        // Calculate relative time roughly
                        const diff = Date.now() - new Date(order.updatedAt).getTime();
                        if (diff < 60 * 60 * 1000) time = `${Math.floor(diff / 60000)} phút trước`;
                        else if (diff < 24 * 60 * 60 * 1000) time = `${Math.floor(diff / 3600000)} giờ trước`;

                        return {
                            id: `order_${order._id}`,
                            title,
                            message,
                            time,
                            read: false, // In a real app, track this state
                            type,
                            dateObj: new Date(order.updatedAt),
                            data: { orderId: order._id }
                        };
                    });
                }
            }

            // Merge with static promos/system
            const allNotifs = [...orderNotifs, ...MOCK_PROMOS, ...SYSTEM_NOTIFS];

            // Sort by date desc
            allNotifs.sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());

            setNotifications(allNotifs);

        } catch (error) {
            console.error('Error fetching notifications:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [user]);

    useEffect(() => {
        fetchNotifications();
    }, [fetchNotifications]);

    const onRefresh = () => {
        setRefreshing(true);
        fetchNotifications();
    };

    const getIcon = (type: string) => {
        switch (type) {
            case 'order': return 'cube-outline';
            case 'promo': return 'pricetag-outline';
            case 'system': return 'information-circle-outline';
            default: return 'notifications-outline';
        }
    };

    const getIconColor = (type: string) => {
        switch (type) {
            case 'order': return '#0066FF';
            case 'promo': return '#F59E0B'; // Amber
            case 'system': return '#10B981'; // Emerald
            default: return '#64748B';
        }
    };

    const handlePress = (item: Notification) => {
        if (item.type === 'order' && item.data?.orderId) {
            // Navigate to order details if we had that route set up to accept ID
            // Currently assume we go to Order tab or specific detail mock
            // router.push(`/order/${item.data.orderId}`); // Example
            // For now, no specific detail action defined in context
        }
    };

    const filteredNotifications = notifications.filter(n => {
        if (activeTab === 'activity') return n.type === 'order' || n.type === 'system';
        if (activeTab === 'promo') return n.type === 'promo';
        return true;
    });

    const renderItem = ({ item }: { item: Notification }) => {
        const iconColor = getIconColor(item.type);

        return (
            <TouchableOpacity
                style={[styles.notificationItem, !item.read && styles.unreadItem]}
                activeOpacity={0.7}
                onPress={() => handlePress(item)}
            >
                <View style={[styles.iconContainer, { backgroundColor: `${iconColor}15` }]}>
                    <Ionicons name={getIcon(item.type) as any} size={24} color={iconColor} />
                </View>
                <View style={styles.content}>
                    <View style={styles.headerRow}>
                        <ThemedText style={[styles.title, !item.read && styles.unreadTitle]}>{item.title}</ThemedText>
                        <ThemedText style={styles.time}>{item.time}</ThemedText>
                    </View>
                    <ThemedText style={styles.message} numberOfLines={2}>{item.message}</ThemedText>
                </View>
                {!item.read && <View style={styles.unreadDot} />}
            </TouchableOpacity>
        );
    };

    return (
        <ThemedView style={styles.container}>
            <View style={[styles.header, { backgroundColor: '#fff', }]} >
                <SafeAreaView />
                <View style={styles.headerContent}>
                    <ThemedText style={styles.headerTitle}>Thông báo</ThemedText>
                    {/* Header Actions if needed */}
                </View>

                {/* Tabs */}
                <View style={styles.tabContainer}>
                    <TouchableOpacity
                        style={[styles.tabButton, activeTab === 'activity' && styles.activeTab]}
                        onPress={() => setActiveTab('activity')}
                    >
                        <ThemedText style={[styles.tabText, activeTab === 'activity' && styles.activeTabText]}>Hoạt động</ThemedText>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tabButton, activeTab === 'promo' && styles.activeTab]}
                        onPress={() => setActiveTab('promo')}
                    >
                        <ThemedText style={[styles.tabText, activeTab === 'promo' && styles.activeTabText]}>Khuyến mãi</ThemedText>
                    </TouchableOpacity>
                </View>
            </View>

            {loading && !refreshing ? (
                <View style={styles.centerLoading}>
                    <ActivityIndicator size="large" color={PRIMARY_COLOR} />
                </View>
            ) : !isAuthenticated ? (
                <View style={styles.centerContainer}>
                    <Ionicons name="notifications-circle-outline" size={100} color="#E2E8F0" />
                    <ThemedText style={[styles.emptyText, { textAlign: 'center', paddingHorizontal: 40 }]}>
                        Vui lòng đăng nhập để nhận thông báo mới nhất về đơn hàng và ưu đãi
                    </ThemedText>
                    <TouchableOpacity
                        style={[styles.loginButton, { backgroundColor: PRIMARY_COLOR }]}
                        onPress={() => router.push('/login')}
                    >
                        <ThemedText style={styles.loginButtonText}>Đăng nhập ngay</ThemedText>
                    </TouchableOpacity>
                </View>
            ) : (
                <FlatList
                    data={filteredNotifications}
                    renderItem={renderItem}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.listContent}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY_COLOR} />
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <View style={styles.emptyIconBg}>
                                <Ionicons name={activeTab === 'promo' ? "pricetags-outline" : "notifications-off-outline"} size={40} color="#94A3B8" />
                            </View>
                            <ThemedText style={styles.emptyText}>
                                {activeTab === 'promo' ? 'Chưa có khuyến mãi nào' : 'Chưa có thông báo mới'}
                            </ThemedText>
                        </View>
                    }
                />
            )}
        </ThemedView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8F9FA',
    },
    centerLoading: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingTop: 50
    },
    header: {
        paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        zIndex: 10,
    },
    headerContent: {
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 4,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center'
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1E293B',
    },
    tabContainer: {
        flexDirection: 'row',
        marginTop: 12,
    },
    tabButton: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
    },
    activeTab: {
        borderBottomColor: '#0066FF',
    },
    tabText: {
        fontSize: 14,
        fontWeight: '500',
        color: '#64748B',
    },
    activeTabText: {
        color: '#0066FF',
        fontWeight: '700',
    },
    listContent: {
        padding: 0,
    },
    notificationItem: {
        flexDirection: 'row',
        padding: 16,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
        alignItems: 'flex-start'
    },
    unreadItem: {
        backgroundColor: '#F0F7FF', // Light blue tint
    },
    iconContainer: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    content: {
        flex: 1,
    },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4,
    },
    title: {
        fontSize: 15,
        fontWeight: '500',
        color: '#1E293B',
        flex: 1,
        marginRight: 8,
    },
    unreadTitle: {
        fontWeight: '700',
        color: '#000',
    },
    message: {
        fontSize: 13,
        color: '#64748B',
        lineHeight: 18,
    },
    time: {
        fontSize: 11,
        color: '#94A3B8',
    },
    unreadDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#EE4D2D',
        marginTop: 6,
        marginLeft: 4,
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: 100,
        gap: 16,
    },
    emptyIconBg: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#E2E8F0',
        alignItems: 'center',
        justifyContent: 'center',
    },
    emptyText: {
        fontSize: 15,
        color: '#64748B',
        fontWeight: '500',
    },
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    loginButton: {
        marginTop: 20,
        paddingHorizontal: 30,
        paddingVertical: 12,
        borderRadius: 25,
    },
    loginButtonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    }
});

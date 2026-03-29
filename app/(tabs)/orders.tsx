import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAuth } from '@/contexts/AuthContext';
import { getOrderByUserId, Order } from '@/services/OrderService';
import { ReviewModal } from '@/components/ReviewModal';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';

const formatCurrency = (value: number) => `${value.toLocaleString('vi-VN')}đ`;

const getStatusColor = (status: string, colors: any) => {
  const brandBlue = '#0066FF';
  switch (status?.toLowerCase()) {
    case 'pending':
    case 'confirmed':
      return '#FF9500'; // Orange for waiting
    case 'processing':
      return brandBlue;
    case 'shipped':
      return '#5856D6'; // Purple for shipping
    case 'delivered':
    case 'completed':
      return '#34C759'; // Green for Done
    case 'cancelled':
    case 'refunded':
    case 'returned':
      return '#FF3B30'; // Red for Cancelled/Returned
    default:
      return colors.text;
  }
};

const getStatusIcon = (status: string) => {
  switch (status?.toLowerCase()) {
    case 'pending':
      return 'time-outline';
    case 'processing':
      return 'refresh-outline';
    case 'shipped':
      return 'airplane-outline';
    case 'delivered':
      return 'checkmark-circle-outline';
    case 'cancelled':
      return 'close-circle-outline';
    default:
      return 'help-circle-outline';
  }
};

const getStatusText = (status: string) => {
  switch (status?.toLowerCase()) {
    case 'pending':
      return 'Chờ xác nhận';
    case 'confirmed':
      return 'Đã xác nhận';
    case 'processing':
      return 'Đang xử lý';
    case 'shipped':
      return 'Đang giao hàng';
    case 'delivered':
      return 'Đã giao hàng';
    case 'completed':
      return 'Đã hoàn thành';
    case 'cancelled':
      return 'Đã hủy';
    case 'refunded':
    case 'returned':
      return 'Đã trả hàng';
    default:
      return status || 'Không xác định';
  }
};

const TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'pending', label: 'Chờ thanh toán' },
  { key: 'processing', label: 'Vận chuyển' },
  { key: 'shipped', label: 'Đang giao' },
  { key: 'delivered', label: 'Hoàn thành' },
  { key: 'cancelled', label: 'Đã hủy' },
  { key: 'returned', label: 'Trả hàng' },
];

export default function OrdersScreen() {
  const params = useLocalSearchParams();
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeTab, setActiveTab] = useState('all');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (params.status) {
      setActiveTab(params.status as string);
    }
  }, [params.status]);

  // Review Modal State
  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const { user, isAuthenticated } = useAuth();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  useEffect(() => {
    if (isAuthenticated && user?._id) {
      loadOrders();
    } else {
      setIsLoading(false);
    }
  }, [isAuthenticated, user]);

  const loadOrders = async () => {
    if (!user?._id) return;

    try {
      const response = await getOrderByUserId(user._id);
      if (response.status === 'OK' && response.data) {
        // Sort orders by newest first
        const sortedOrders = [...response.data].sort((a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setOrders(sortedOrders);
      }
    } catch (error: any) {
      Alert.alert('Lỗi', 'Không thể tải đơn hàng. Vui lòng thử lại.');
      console.error('Error loading orders:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  const filteredOrders = useMemo(() => {
    if (activeTab === 'all') return orders;
    return orders.filter(order => {
      const status = order.status?.toLowerCase();
      switch (activeTab) {
        case 'pending':
          return status === 'pending';
        case 'processing':
          return status === 'confirmed' || status === 'processing';
        case 'shipped':
          return status === 'shipped';
        case 'delivered':
          return status === 'delivered' || status === 'completed';
        case 'cancelled':
          return status === 'cancelled';
        case 'returned':
          return status === 'refunded' || status === 'returned';
        default:
          return status === activeTab;
      }
    });
  }, [orders, activeTab]);

  const onRefresh = () => {
    setRefreshing(true);
    loadOrders();
  };

  const handleOrderPress = (order: Order) => {
    router.push({
      pathname: '/order/[id]',
      params: { id: order._id },
    });
  };

  const handleReorder = (order: Order) => {
    const firstItem = order.orderItems?.[0];
    if (firstItem?.product) {
      router.push(`/product/${firstItem.product}`);
    }
  };

  const handleReview = (order: Order) => {
    if (order.orderItems && order.orderItems.length > 0) {
      // For now, we review the first item or let them choose. 
      // Simplified: Review the first unreviewed item
      setSelectedOrder(order);
      setSelectedItem(order.orderItems[0]);
      setReviewModalVisible(true);
    }
  };

  const renderOrderItem = ({ item }: { item: Order }) => {
    const firstItem = item.orderItems?.[0];
    const otherItemsCount = (item.orderItems?.length || 0) - 1;
    const brandColor = '#0066FF'; // Modern Blue

    return (
      <TouchableOpacity
        style={styles.orderCard}
        onPress={() => handleOrderPress(item)}
        activeOpacity={0.9}
      >
        <View style={styles.cardHeader}>
          <View style={styles.shopInfo}>
            <Ionicons name="storefront-outline" size={16} color="#333" />
            <ThemedText style={styles.shopName}>Walkzy Official Store</ThemedText>
            <Ionicons name="chevron-forward" size={14} color="#999" />
          </View>
          <ThemedText style={[styles.statusText, { color: getStatusColor(item.status, colors) }]}>
            {getStatusText(item.status)}
          </ThemedText>
        </View>

        <View style={styles.itemContainer}>
          <Image
            source={{ uri: firstItem?.image || 'https://via.placeholder.com/100' }}
            style={styles.itemImage}
          />
          <View style={styles.itemDetails}>
            <ThemedText style={styles.itemName} numberOfLines={2}>
              {firstItem?.name}
            </ThemedText>
            <View style={styles.itemMeta}>
              <ThemedText style={styles.itemVariation}>
                Phân loại: {firstItem?.variation?.color}, {firstItem?.variation?.size}
              </ThemedText>
              <ThemedText style={styles.itemQuantity}>x{firstItem?.amount}</ThemedText>
            </View>
            <ThemedText style={styles.itemPrice}>
              {formatCurrency(firstItem?.price || 0)}
            </ThemedText>
          </View>
        </View>

        {otherItemsCount > 0 && (
          <View style={styles.moreItemsRow}>
            <ThemedText style={styles.moreItemsText}>Xem thêm {otherItemsCount} sản phẩm</ThemedText>
          </View>
        )}

        {/* Tracking Info Section */}
        {item.trackingNumber && (
          <View style={styles.trackingSection}>
            <Ionicons name="bus-outline" size={16} color="#00bfa5" />
            <ThemedText style={styles.trackingText} numberOfLines={1}>
              Mã vận đơn: {item.trackingNumber}
            </ThemedText>
          </View>
        )}

        <View style={styles.cardFooter}>
          <View style={styles.totalRow}>
            <ThemedText style={styles.itemCountText}>{item.orderItems?.length} sản phẩm</ThemedText>
            <View style={styles.totalPriceContainer}>
              <ThemedText style={styles.totalLabelText}>Thành tiền:</ThemedText>
              <ThemedText style={styles.totalPriceText}>
                {formatCurrency(item.totalPrice)}
              </ThemedText>
            </View>
          </View>

          <View style={styles.actionButtons}>
            {/* Show different buttons based on status */}
            {(item.status === 'pending' || item.status === 'confirmed' || item.status === 'processing') && (
              <TouchableOpacity
                style={styles.secondaryActionButton}
                onPress={() => {
                  Alert.alert('Xác nhận', 'Bạn có chắc chắn muốn hủy đơn hàng này?', [
                    { text: 'Quay lại', style: 'cancel' },
                    { text: 'Xác nhận hủy', style: 'destructive', onPress: () => { } }
                  ]);
                }}
              >
                <ThemedText style={styles.secondaryActionText}>Hủy đơn hàng</ThemedText>
              </TouchableOpacity>
            )}

            {item.status === 'shipped' && (
              <TouchableOpacity
                style={[styles.primaryActionButton, { backgroundColor: brandColor }]}
                onPress={() => handleOrderPress(item)}
              >
                <ThemedText style={styles.primaryActionText}>Theo dõi đơn hàng</ThemedText>
              </TouchableOpacity>
            )}

            {item.status === 'delivered' && (
              (() => {
                // Calculate if order is too old for return (7 days)
                const deliveredDate = new Date(item.updatedAt);
                const now = new Date();
                const diffDays = Math.floor((now.getTime() - deliveredDate.getTime()) / (1000 * 60 * 60 * 24));
                const isTooOldToReturn = diffDays >= 7;

                if (isTooOldToReturn) {
                  return (
                    <>
                      {!item.allItemsReviewed && (
                        <TouchableOpacity
                          style={styles.secondaryActionButton}
                          onPress={() => handleReview(item)}
                        >
                          <ThemedText style={styles.secondaryActionText}>Đánh giá</ThemedText>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={[styles.primaryActionButton, { backgroundColor: brandColor }]}
                        onPress={() => handleReorder(item)}
                      >
                        <ThemedText style={styles.primaryActionText}>Mua lại</ThemedText>
                      </TouchableOpacity>
                    </>
                  );
                }

                return (
                  <>
                    <TouchableOpacity style={styles.secondaryActionButton}>
                      <ThemedText style={styles.secondaryActionText}>Trả hàng</ThemedText>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.primaryActionButton, { backgroundColor: brandColor }]}>
                      <ThemedText style={styles.primaryActionText}>Đã nhận hàng</ThemedText>
                    </TouchableOpacity>
                  </>
                );
              })()
            )}

            {item.status === 'completed' && (
              <>
                {!item.allItemsReviewed && (
                  <TouchableOpacity
                    style={styles.secondaryActionButton}
                    onPress={() => handleReview(item)}
                  >
                    <ThemedText style={styles.secondaryActionText}>Đánh giá</ThemedText>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.primaryActionButton, { backgroundColor: brandColor }]}
                  onPress={() => handleReorder(item)}
                >
                  <ThemedText style={styles.primaryActionText}>Mua lại</ThemedText>
                </TouchableOpacity>
              </>
            )}

            {(item.status === 'cancelled' || item.status === 'refunded' || item.status === 'returned') && (
              <TouchableOpacity
                style={[styles.primaryActionButton, { backgroundColor: brandColor }]}
                onPress={() => handleReorder(item)}
              >
                <ThemedText style={styles.primaryActionText}>Mua lại</ThemedText>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (!isAuthenticated || !user) {
    return (
      <ThemedView style={styles.centerContainer}>
        <Ionicons name="person-circle-outline" size={80} color="#ddd" />
        <ThemedText style={styles.emptyText}>Vui lòng đăng nhập để xem đơn hàng</ThemedText>
        <TouchableOpacity
          style={[styles.loginButton, { backgroundColor: '#0066FF' }]}
          onPress={() => router.push('/login')}
        >
          <ThemedText style={styles.loginButtonText}>Đăng nhập</ThemedText>
        </TouchableOpacity>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      {/* Header */}
      <View style={styles.screenHeader}>
        <ThemedText style={styles.screenTitle}>Đơn mua</ThemedText>
        <TouchableOpacity style={styles.searchBtn}>
          <Ionicons name="search-outline" size={22} color="#0066FF" />
        </TouchableOpacity>
      </View>

      {/* Custom Tabs */}
      <View style={styles.tabBarContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBar}
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tabItem, isActive && styles.tabItemActive]}
                onPress={() => setActiveTab(tab.key)}
              >
                <ThemedText style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                  {tab.label}
                </ThemedText>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0066FF" />
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          renderItem={renderOrderItem}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#0066FF" />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Image
                source={{ uri: 'https://deo.shopeemobile.com/shopee/shopee-pcmall-live-sg/assets/5fafbb923393a712b96488592e8f7ebb.png' }}
                style={styles.emptyImage}
              />
              <ThemedText style={styles.emptyText}>Chưa có đơn hàng nào</ThemedText>
            </View>
          }
        />
      )}

      {selectedOrder && selectedItem && (
        <ReviewModal
          visible={reviewModalVisible}
          onClose={() => setReviewModalVisible(false)}
          orderItem={selectedItem}
          orderId={selectedOrder._id}
          onSuccess={loadOrders}
        />
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  screenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: 15,
    paddingHorizontal: 15,
    position: 'relative',
  },
  screenTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  searchBtn: {
    position: 'absolute',
    right: 15,
    bottom: 15,
  },
  tabBarContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  tabBar: {
    paddingHorizontal: 5,
  },
  tabItem: {
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomColor: '#0066FF',
  },
  tabLabel: {
    fontSize: 14,
    color: '#666',
  },
  tabLabelActive: {
    color: '#0066FF',
    fontWeight: '500',
  },
  listContent: {
    paddingBottom: 20,
  },
  orderCard: {
    backgroundColor: '#fff',
    marginTop: 10,
    paddingHorizontal: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#f0f0f0',
  },
  shopInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  shopName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  statusText: {
    fontSize: 13,
    fontWeight: '500',
  },
  itemContainer: {
    flexDirection: 'row',
    paddingVertical: 12,
    gap: 12,
  },
  itemImage: {
    width: 80,
    height: 80,
    borderRadius: 2,
    backgroundColor: '#f8f8f8',
  },
  itemDetails: {
    flex: 1,
    justifyContent: 'space-between',
  },
  itemName: {
    fontSize: 14,
    color: '#333',
    lineHeight: 18,
  },
  itemMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemVariation: {
    fontSize: 12,
    color: '#999',
  },
  itemQuantity: {
    fontSize: 13,
    color: '#333',
  },
  itemPrice: {
    fontSize: 14,
    color: '#333',
    textAlign: 'right',
  },
  trackingSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#f6ffed',
    borderTopWidth: 0.5,
    borderTopColor: '#f0f0f0',
  },
  trackingText: {
    fontSize: 12,
    color: '#00bfa5',
    flex: 1,
  },
  moreItemsRow: {
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 0.5,
    borderTopColor: '#f0f0f0',
  },
  moreItemsText: {
    fontSize: 12,
    color: '#999',
  },
  cardFooter: {
    borderTopWidth: 0.5,
    borderTopColor: '#f0f0f0',
    paddingVertical: 12,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  itemCountText: {
    fontSize: 12,
    color: '#999',
  },
  totalPriceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  totalLabelText: {
    fontSize: 13,
    color: '#333',
  },
  totalPriceText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0066FF',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  primaryActionButton: {
    backgroundColor: '#0066FF',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 2,
  },
  primaryActionText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '500',
  },
  secondaryActionButton: {
    borderWidth: 0.5,
    borderColor: '#ccc',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 2,
  },
  secondaryActionText: {
    color: '#666',
    fontSize: 13,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
  },
  emptyImage: {
    width: 120,
    height: 120,
    marginBottom: 15,
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
  },
  loginButton: {
    paddingHorizontal: 40,
    paddingVertical: 12,
    borderRadius: 2,
    marginTop: 20,
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
});


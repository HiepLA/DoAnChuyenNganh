import React, { useEffect, useState, useCallback } from 'react';
import {
    StyleSheet,
    View,
    FlatList,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl,
    Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Alert } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { getMyFavoriteProducts, removeFavorite, Product } from '@/services/ProductService';
import { useAuth } from '@/contexts/AuthContext';
import { useFocusEffect } from 'expo-router';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { ProductCard } from '@/components/ProductCard';

const { width } = Dimensions.get('window');
const SPACING = 8;
const CARD_WIDTH = (width - SPACING * 3) / 2;

const formatCurrency = (value: number) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);

const formatSold = (value: number) => {
    if (value >= 1000) {
        return `${(value / 1000).toFixed(1)}k`;
    }
    return value.toString();
};

export default function FavoritesScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const colorScheme = useColorScheme();
    const [products, setProducts] = useState<Product[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const { user } = useAuth();
    const THEME_COLOR = '#0066FF';

    const loadData = useCallback(async () => {
        if (!user) {
            setProducts([]);
            setIsLoading(false);
            setRefreshing(false);
            return;
        }

        try {
            // Get user's favorites
            const response = await getMyFavoriteProducts(50);
            if (response && response.status === 'OK' && Array.isArray(response.data)) {
                setProducts(response.data);
            } else {
                setProducts([]);
            }
        } catch (error) {
            console.error('Error loading favorite products:', error);
            setProducts([]);
        } finally {
            setIsLoading(false);
            setRefreshing(false);
        }
    }, [user]);

    // Reload when screen comes into focus (sync with other actions)
    useFocusEffect(
        useCallback(() => {
            loadData();
        }, [loadData])
    );

    const onRefresh = () => {
        setRefreshing(true);
        loadData();
    };

    const handleProductPress = (product: Product) => {
        router.push({
            pathname: '/product/[id]',
            params: { id: product._id },
        });
    };

    const handleLongPress = (product: Product) => {
        Alert.alert(
            'Xóa yêu thích',
            'Bạn có chắc chắn muốn xóa sản phẩm này khỏi danh sách yêu thích?',
            [
                { text: 'Hủy', style: 'cancel' },
                {
                    text: 'Xóa',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            setIsLoading(true);
                            await removeFavorite(product._id);
                            loadData(); // Refresh list
                        } catch (error) {
                            Alert.alert('Lỗi', 'Không thể xóa sản phẩm khỏi yêu thích');
                            console.error(error);
                        } finally {
                            setIsLoading(false);
                        }
                    }
                }
            ]
        );
    };

    const renderProductCard = ({ item }: { item: Product }) => {
        // In favorites screen, item is definitely a favorite (visually).
        return (
            <ProductCard
                item={item}
                onPress={handleProductPress}
                onLongPress={handleLongPress}
                isFavorite={true}
            // No toggle favorite here? User asked for long press to delete.
            // If we want toggle button, we can add onToggleFavorite.
            // But typically in Wishlist screen, you might have a remove button or just long press.
            // The prompt was "nhấn giữ sản phẩm yêu thích nào thì hiển thị xóa".
            // So long press handling is correct. 
            // However, ProductCard shows filled heart if isFavorite=true and !onToggleFavorite.
            // This matches the design.
            />
        );
    };

    return (
        <ThemedView style={[styles.container, { paddingTop: insets.top }]}>


            {isLoading ? (
                <View style={styles.centerContainer}>
                    <ActivityIndicator size="large" color={THEME_COLOR} />
                </View>
            ) : (
                <FlatList
                    data={products}
                    renderItem={renderProductCard}
                    keyExtractor={(item) => item._id}
                    numColumns={2}
                    contentContainerStyle={styles.listContent}
                    columnWrapperStyle={styles.columnWrapper}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={THEME_COLOR} />
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <Ionicons name="heart-dislike-outline" size={64} color="#ccc" />
                            <ThemedText style={styles.emptyText}>Chưa có sản phẩm yêu thích nào</ThemedText>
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
        backgroundColor: '#F0F2F5',
    },
    header: {
        paddingHorizontal: 16,
        paddingBottom: 12,
        paddingTop: 8,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
        marginBottom: 8,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '700',
    },
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    listContent: {
        padding: SPACING,
        paddingBottom: 100, // Safe area for tab bar
    },
    columnWrapper: {
        justifyContent: 'space-between',
    },

    // Card
    productCard: {
        width: CARD_WIDTH,
        backgroundColor: '#fff',
        marginBottom: SPACING,
        borderRadius: 8,
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2,
    },
    imageContainer: {
        width: '100%',
        aspectRatio: 1,
        backgroundColor: '#f9f9f9',
        position: 'relative',
    },
    productImage: {
        width: '100%',
        height: '100%',
    },
    discountBadge: {
        position: 'absolute',
        top: 6,
        right: 6,
        backgroundColor: '#FF3B30',
        paddingHorizontal: 6,
        paddingVertical: 4,
        borderRadius: 4,
        alignItems: 'center',
    },
    discountText: {
        fontSize: 10,
        fontWeight: '900',
        color: '#fff',
    },
    discountLabel: {
        fontSize: 7,
        color: '#fff',
        fontWeight: 'bold',
    },
    heartBadge: {
        position: 'absolute',
        bottom: 6,
        right: 6,
        backgroundColor: 'rgba(255,255,255,0.8)',
        borderRadius: 12,
        width: 24,
        height: 24,
        justifyContent: 'center',
        alignItems: 'center',
    },
    productInfo: {
        padding: 8,
    },
    productName: {
        fontSize: 13,
        fontWeight: '400',
        color: '#333',
        lineHeight: 18,
        height: 36, // 2 lines
        marginBottom: 4,
    },
    priceContainer: {},
    priceRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
    },
    currencySymbol: {
        fontSize: 12,
        fontWeight: '600',
        marginRight: 1,
    },
    discountPrice: {
        fontSize: 16,
        fontWeight: '700',
    },
    bottomRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 4,
    },
    originalPrice: {
        fontSize: 11,
        color: '#999',
        textDecorationLine: 'line-through',
    },
    soldText: {
        fontSize: 10,
        color: '#888',
    },
    emptyContainer: {
        alignItems: 'center',
        marginTop: 100,
    },
    emptyText: {
        marginTop: 16,
        fontSize: 16,
        color: '#888',
    },
});

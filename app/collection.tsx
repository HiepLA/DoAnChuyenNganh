import React, { useEffect, useState } from 'react';
import {
    View,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    ActivityIndicator,
    TextInput,
    Dimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { getAllProduct, getNewProducts, getBestSellingProducts, Product, searchProducts } from '@/services/ProductService';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');
const SPACING = 8;
const CARD_WIDTH = (width - SPACING * 3) / 2;
const THEME_COLOR = '#0066FF';

export default function CollectionScreen() {
    const { type, title, query } = useLocalSearchParams<{ type: string; title: string; query?: string }>();
    const router = useRouter();
    const colorScheme = useColorScheme();
    const colors = Colors[colorScheme ?? 'light'];
    const insets = useSafeAreaInsets();

    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadData();
    }, [type, query]);

    const loadData = async () => {
        setLoading(true);
        try {
            let response;
            if (type === 'search' && query) {
                response = await searchProducts(query as string, 50);
            } else if (type === 'new') {
                response = await getNewProducts(50);
            } else if (type === 'best-selling') {
                response = await getBestSellingProducts(50);
            } else if (type === 'flash-sale') {
                // Mock logic for flash sale from all products
                const res = await getAllProduct(undefined, 50);
                if (res.status === 'OK') {
                    res.data = res.data.filter(p => (p.discount || 0) > 10);
                }
                response = res;
            } else if (type === 'category') {
                // Assuming filter by category name passed in 'query' or 'title' if strictly mapped
                // For now fetching all and filtering client side or using specific API if available
                // Since we don't have getByCategory API ready in previous context, we use getAll with filter if supported
                // or just getAll and filter. relying on getAllProduct's flexible filter might be tricky without explicit backend support.
                // We will just fetch all for now or interpret 'type' as the category itself if logic permits.
                // Let's assume getAllProduct supports basic filtering or we filter manually.
                const res = await getAllProduct(undefined, 100);
                if (res.status === 'OK' && title) {
                    res.data = res.data.filter(p =>
                        (p.type && p.type.toLowerCase() === title.toLowerCase()) ||
                        (typeof p.category === 'string' && p.category.toLowerCase() === title.toLowerCase())
                    );
                }
                response = res;
            } else {
                response = await getAllProduct(undefined, 50);
            }

            if (response && (response.status === 'OK' || Array.isArray(response.data))) {
                setProducts(response.data || []);
            }
        } catch (error) {
            console.error('Error loading collection:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleProductPress = (product: Product) => {
        router.push({
            pathname: '/product/[id]',
            params: { id: product._id },
        });
    };

    const formatCurrency = (value: number) => {
        return value.toLocaleString('vi-VN') + 'đ';
    };

    const formatSold = (value: number) => {
        if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
        return value.toString();
    };

    const renderProductCard = ({ item }: { item: Product }) => {
        const discountPrice = item.discount
            ? item.price - (item.price * item.discount) / 100
            : item.price;
        const soldCount = item.selled ?? 0;

        return (
            <TouchableOpacity
                style={styles.productCard}
                onPress={() => handleProductPress(item)}
                activeOpacity={0.9}
            >
                <View style={styles.imageContainer}>
                    <Image
                        source={{ uri: item.image }}
                        style={styles.productImage}
                        contentFit="cover"
                        transition={200}
                    />
                    {item.discount && (
                        <View style={styles.discountBadge}>
                            <ThemedText style={styles.discountText}>{item.discount}%</ThemedText>
                            <ThemedText style={styles.discountLabel}>GIẢM</ThemedText>
                        </View>
                    )}
                </View>

                <View style={styles.productInfo}>
                    <ThemedText style={styles.productName} numberOfLines={2}>
                        {item.name}
                    </ThemedText>

                    <View style={styles.priceContainer}>
                        <View style={styles.priceRow}>
                            <ThemedText style={[styles.currencySymbol, { color: THEME_COLOR }]}>₫</ThemedText>
                            <ThemedText style={[styles.discountPrice, { color: THEME_COLOR }]}>
                                {discountPrice.toLocaleString('vi-VN')}
                            </ThemedText>
                        </View>
                        <View style={styles.bottomRow}>
                            {item.discount ? (
                                <ThemedText style={styles.originalPrice}>
                                    {formatCurrency(item.price)}
                                </ThemedText>
                            ) : <View />}

                            <ThemedText style={styles.soldText}>Đã bán {formatSold(soldCount)}</ThemedText>
                        </View>
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: '#F0F2F5' }]}>
            <Stack.Screen
                options={{
                    headerTitle: title || 'Danh sách sản phẩm',
                    headerTintColor: '#fff',
                    headerStyle: { backgroundColor: THEME_COLOR },
                }}
            />

            {loading ? (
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
                    columnWrapperStyle={{ justifyContent: 'space-between', paddingHorizontal: SPACING }}
                    ListEmptyComponent={
                        <View style={styles.centerContainer}>
                            <ThemedText style={{ color: '#999', marginTop: 50 }}>Không có sản phẩm nào</ThemedText>
                        </View>
                    }
                />
            )}
        </View>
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
    },
    listContent: {
        paddingVertical: SPACING,
    },
    productCard: {
        width: CARD_WIDTH,
        backgroundColor: '#fff',
        marginBottom: SPACING,
        borderRadius: 8,
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 4,
        elevation: 3,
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
        fontSize: 11,
        fontWeight: '900',
        color: '#fff',
    },
    discountLabel: {
        fontSize: 7,
        color: '#fff',
        fontWeight: 'bold',
    },
    productInfo: {
        padding: 8,
    },
    productName: {
        fontSize: 12,
        color: '#333',
        lineHeight: 16,
        height: 32,
        marginBottom: 4,
    },
    priceContainer: {
        marginVertical: 4,
        minHeight: 32,
        justifyContent: 'flex-end',
    },
    priceRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
    },
    currencySymbol: {
        fontSize: 10,
        marginRight: 1,
        fontWeight: '600',
    },
    discountPrice: {
        fontSize: 15,
        fontWeight: '700',
    },
    bottomRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 6,
    },
    originalPrice: {
        fontSize: 11,
        color: '#A0A0A0',
        textDecorationLine: 'line-through',
    },
    soldText: {
        fontSize: 10,
        color: '#888',
    },
});

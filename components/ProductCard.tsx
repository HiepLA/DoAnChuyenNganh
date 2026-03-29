import React, { useState, useRef, useEffect } from 'react';
import { View, TouchableOpacity, StyleSheet, Dimensions, Animated, Easing } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/themed-text';
import { Product } from '@/services/ProductService';
import { Colors } from '@/constants/theme';

const { width } = Dimensions.get('window');
const SPACING = 8;
const CARD_WIDTH = (width - SPACING * 3) / 2;
const THEME_COLOR = '#0066FF';

const formatCurrency = (value: number) => `${value.toLocaleString('vi-VN')}đ`;
const formatSold = (value: number) => {
    if (value >= 1000) {
        return `${(value / 1000).toFixed(1)}k`;
    }
    return value.toString();
};

interface ProductCardProps {
    item: Product;
    onPress: (item: Product) => void;
    onToggleFavorite?: (item: Product) => void;
    onLongPress?: (item: Product) => void;
    isFavorite?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({
    item,
    onPress,
    onToggleFavorite,
    onLongPress,
    isFavorite = false
}) => {
    const [currentImageIndex, setCurrentImageIndex] = useState(0);
    const heartScale = useRef(new Animated.Value(1)).current;

    const startHeartAnimation = () => {
        heartScale.setValue(1);
        Animated.sequence([
            Animated.timing(heartScale, {
                toValue: 1.3,
                duration: 100,
                easing: Easing.linear,
                useNativeDriver: true,
            }),
            Animated.spring(heartScale, {
                toValue: 1,
                friction: 3,
                useNativeDriver: true,
            }),
        ]).start();
    };

    useEffect(() => {
        if (isFavorite) {
            startHeartAnimation();
        }
    }, [isFavorite]);

    const discountPrice = item.discount
        ? item.price - (item.price * item.discount) / 100
        : item.price;
    const soldCount = item.selled ?? 0;

    // Prepare images list: product.images is primary, product.image is fallback or first
    const images = (item.images && item.images.length > 0) ? item.images : [item.image];
    // Ensure product.image (thumbnail) is included if not present in images for some reason, 
    // or just trust the images array if present.
    // Actually usually `image` is the thumbnail. Let's start with that.
    // If `images` exists, use it. If not, use `image`.
    // Wait, usually `image` is the cover. `images` are gallery. 
    // Let's combine them or use `images` if it contains everything.
    // A safe bet is: use `item.images` if available.
    // If `item.images` is missing or empty, use `[item.image]`.

    const displayImages = (item.images && item.images.length > 0) ? item.images : [item.image];
    // Make sure the main `image` is in the list if we want to show it.
    // Often `image` is just a string, `images` is array. 
    // Let's assume `displayImages` is the list to cycle through.

    const handleImagePress = () => {
        if (displayImages.length > 1) {
            setCurrentImageIndex((prev) => (prev + 1) % displayImages.length);
        } else {
            // If only one image, treat as card press
            onPress(item);
        }
    };

    const currentImage = displayImages[currentImageIndex] || item.image;

    return (
        <TouchableOpacity
            style={styles.productCard}
            onPress={() => onPress(item)}
            onLongPress={() => onLongPress && onLongPress(item)}
            activeOpacity={0.9}
        >
            <View style={styles.imageContainer}>
                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={handleImagePress}
                    style={{ width: '100%', height: '100%' }}
                >
                    <Image
                        source={{ uri: currentImage }}
                        style={styles.productImage}
                        contentFit="cover"
                        transition={200}
                    />
                </TouchableOpacity>

                {item.discount && (
                    <View style={styles.discountBadge}>
                        <ThemedText style={styles.discountText}>{item.discount}%</ThemedText>
                        <ThemedText style={styles.discountLabel}>GIẢM</ThemedText>
                    </View>
                )}

                {onToggleFavorite && (
                    <TouchableOpacity
                        style={styles.favoriteButton}
                        onPress={(e) => {
                            e.stopPropagation();
                            if (!isFavorite) {
                                startHeartAnimation();
                            }
                            onToggleFavorite(item);
                        }}
                    >
                        <Animated.View style={{ transform: [{ scale: heartScale }] }}>
                            <Ionicons
                                name={isFavorite ? "heart" : "heart-outline"}
                                size={18}
                                color={isFavorite ? "#FF3B30" : "#666"}
                            />
                        </Animated.View>
                    </TouchableOpacity>
                )}
                {/* If no toggle handler but we want to show the icon status (e.g. in favorites screen where we might just show it or handle differently) */}
                {!onToggleFavorite && isFavorite && (
                    <View style={styles.favoriteBadge}>
                        <Ionicons name="heart" size={16} color="#FF3B30" />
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

const styles = StyleSheet.create({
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
        zIndex: 1,
        pointerEvents: 'none', // Allow clicks pass through to image if needed, but badge is small.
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
    favoriteButton: {
        position: 'absolute',
        bottom: 6,
        right: 6,
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
        borderRadius: 15,
        width: 28,
        height: 28,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2,
        zIndex: 2,
    },
    favoriteBadge: {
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

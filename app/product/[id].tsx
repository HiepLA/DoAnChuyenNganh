import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Dimensions,
  StatusBar,
  Animated,
  Text,
  Share,
  Modal,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getDetailsProduct, getRelatedProducts, Product, ProductVariation, addFavorite, removeFavorite } from '@/services/ProductService';
import * as ReviewService from '@/services/ReviewService';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';

const { width, height } = Dimensions.get('window');
const HERO_HEIGHT = width;
const PRIMARY_COLOR = '#0066FF';
const STAR_COLOR = '#FFD211';
const SHOPEE_ORANGE = '#EE4D2D';

const formatCurrency = (value: number) => `${value.toLocaleString('vi-VN')}đ`;

const buildOptions = (key: keyof ProductVariation, variations?: ProductVariation[]) => {
  if (!variations || variations.length === 0) return [];
  const values = variations
    .map((variation) => variation[key])
    .filter((value): value is string => Boolean(value));
  return Array.from(new Set(values));
};

export default function ProductDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { user, refreshUser } = useAuth();
  const { addItem, selectOnly, totalQuantity, buyNow } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<ReviewService.Review[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);

  // Selection State
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState<string | undefined>();
  const [selectedColor, setSelectedColor] = useState<string | undefined>();
  const [selectedMaterial, setSelectedMaterial] = useState<string | undefined>();

  // UI State
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const scrollY = useRef(new Animated.Value(0)).current;
  const [isSheetVisible, setIsSheetVisible] = useState(false);
  const [sheetAction, setSheetAction] = useState<'cart' | 'buy' | 'view'>('view');
  const [reviewFilter, setReviewFilter] = useState('all');
  const slideAnim = useRef(new Animated.Value(height)).current;
  const [toastVisible, setToastVisible] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Header opacity
  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 200],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const loadProduct = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const response = await getDetailsProduct(id as string);
      if (response.status === 'OK') {
        setProduct(response.data);
        // Check if favorited
        if (user && response.data) {
          const favorites = (user as any).favorites || [];
          setIsFavorite(favorites.includes(response.data._id));
        }
      } else {
        Alert.alert('Thông báo', response.message || 'Không thể tải sản phẩm.');
      }
    } catch (error) {
      console.error('Error loading product:', error);
      Alert.alert('Lỗi', 'Không thể tải sản phẩm. Vui lòng thử lại.');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  const loadReviews = useCallback(async () => {
    if (!id) return;
    try {
      const response = await ReviewService.getProductReviews(id as string);
      if (response.status === 'OK' && response.data && Array.isArray(response.data.reviews)) {
        setReviews(response.data.reviews);
      } else {
        setReviews([]);
      }
    } catch (error) {
      console.error('Error loading reviews:', error);
      setReviews([]);
    }
  }, [id]);

  useEffect(() => {
    loadProduct();
    loadReviews();
  }, [loadProduct, loadReviews]);

  useEffect(() => {
    if (product?.type) {
      getRelatedProducts(product.type).then(res => {
        if (res.status === 'OK' && Array.isArray(res.data)) {
          // Filter out current product
          setRelatedProducts(res.data.filter(p => p._id !== product._id));
        }
      }).catch(err => console.log('Error loading related products', err));
    }
  }, [product]);

  const variationOptions = useMemo(() => {
    if (!product?.hasVariations) {
      return {
        sizes: [] as string[],
        colors: [] as string[],
        materials: [] as string[],
      };
    }
    return {
      sizes: buildOptions('size', product.variations),
      colors: buildOptions('color', product.variations),
      materials: buildOptions('material', product.variations),
    };
  }, [product]);

  // Initial selection logic (optional: can leave unselected initially if desired, but good for UX to have default)
  useEffect(() => {
    if (!product?.hasVariations) {
      setSelectedSize(undefined);
      setSelectedColor(undefined);
      setSelectedMaterial(undefined);
      return;
    }
    // Note: We can choose to NOT auto-select if we want to force user to choose
    const { sizes, colors, materials } = variationOptions;
    if (sizes.length && !selectedSize) setSelectedSize(sizes[0]);
    if (colors.length && !selectedColor) setSelectedColor(colors[0]);
    if (materials.length && !selectedMaterial) setSelectedMaterial(materials[0]);
  }, [product, variationOptions]);

  const matchingVariation = useMemo(() => {
    if (!product?.hasVariations || !product.variations?.length) return undefined;
    return product.variations.find((variation) => {
      const sizeMatch = !variationOptions.sizes.length || !selectedSize || variation.size === selectedSize;
      const colorMatch = !variationOptions.colors.length || !selectedColor || variation.color === selectedColor;
      const materialMatch =
        !variationOptions.materials.length || !selectedMaterial || variation.material === selectedMaterial;
      return sizeMatch && colorMatch && materialMatch;
    });
  }, [product, selectedSize, selectedColor, selectedMaterial, variationOptions]);

  const availableStock = matchingVariation?.stock ?? product?.countInStock ?? 0;
  const priceToDisplay = matchingVariation?.price ?? product?.price ?? 0;
  const discount = product?.discount ?? 0;
  const inferredOriginalPrice = discount && product?.price ? Math.round(product.price / (1 - discount / 100)) : undefined;
  const originalPrice = product?.originalPrice || inferredOriginalPrice;

  useEffect(() => {
    setQuantity((prev) => {
      if (availableStock <= 0) return 1;
      return Math.min(prev, availableStock);
    });
  }, [availableStock]);

  // --- Bottom Sheet Logic ---
  const openSheet = (action: 'cart' | 'buy' | 'view') => {
    setSheetAction(action);
    setIsSheetVisible(true);
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      damping: 20,
      stiffness: 90,
    }).start();
  };

  const closeSheet = () => {
    Animated.timing(slideAnim, {
      toValue: height,
      duration: 300,
      useNativeDriver: true,
    }).start(() => setIsSheetVisible(false));
  };

  const showToast = () => {
    setToastVisible(true);
    Animated.sequence([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.delay(2000),
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => setToastVisible(false));
  };

  const handleConfirmAction = () => {
    if (!product) return;
    if (availableStock <= 0) {
      Alert.alert('Hết hàng', 'Sản phẩm này tạm thời hết hàng.');
      return;
    }

    if (sheetAction === 'cart' || sheetAction === 'view') {
      const result = addItem(product, quantity, matchingVariation);
      if (result.success) {
        closeSheet();
        setTimeout(() => showToast(), 350); // Show toast after closing
      } else {
        Alert.alert('Thông báo', result.reason === 'max_quantity' ? 'Đã đạt giới hạn số lượng.' : 'Không thể thêm vào giỏ.');
      }
    } else if (sheetAction === 'buy') {
      buyNow(product, quantity, matchingVariation);
      closeSheet();
      router.push('/cart/checkout');
    }
  };

  const handleIncrease = () => {
    if (availableStock <= 0) return;
    setQuantity((prev) => Math.min(prev + 1, availableStock));
  };

  const handleDecrease = () => {
    setQuantity((prev) => Math.max(1, prev - 1));
  };

  const handleToggleFavorite = async () => {
    if (!product) return;
    if (!user) {
      Alert.alert('Thông báo', 'Vui lòng đăng nhập để yêu thích sản phẩm', [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Đăng nhập', onPress: () => router.push('/login') }
      ]);
      return;
    }

    try {
      if (isFavorite) {
        await removeFavorite(product._id);
        setIsFavorite(false);
      } else {
        await addFavorite(product._id);
        setIsFavorite(true);
      }
      await refreshUser();
    } catch (error) {
      console.error('Error toggling favorite:', error);
      Alert.alert('Lỗi', 'Không thể cập nhật yêu thích');
    }
  };

  const handleShare = async () => {
    if (!product) return;
    try {
      await Share.share({
        message: `Check out ${product.name} on Walkzy!`,
        url: product.image, // fallback
      });
    } catch (error) {
      console.log(error);
    }
  };

  const productImages = useMemo(() => {
    if (!product) return [];
    const images = product.images && product.images.length > 0 ? [...product.images] : [];
    if (!images.includes(product.image)) {
      images.unshift(product.image);
    }
    return images.filter(Boolean);
  }, [product]);

  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    { useNativeDriver: false }
  );

  const onImageScroll = (event: any) => {
    const slideSize = event.nativeEvent.layoutMeasurement.width;
    const index = event.nativeEvent.contentOffset.x / slideSize;
    const roundIndex = Math.round(index);
    setActiveImageIndex(roundIndex);
  };

  // Helper renderers
  const renderOptionGroup = (
    label: string,
    options: string[],
    selected?: string,
    onSelect?: (value: string) => void
  ) => {
    if (!options.length || !onSelect) return null;
    return (
      <View style={styles.optionSection}>
        <View style={styles.optionHeader}>
          <ThemedText style={styles.optionLabel}>{label}</ThemedText>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.optionRow}>
          {options.map((value) => {
            const isActive = selected === value;
            return (
              <TouchableOpacity
                key={value}
                style={[
                  styles.optionChip,
                  {
                    backgroundColor: isActive ? 'rgba(0, 102, 255, 0.08)' : '#fff',
                    borderColor: isActive ? PRIMARY_COLOR : '#E2E8F0',
                  },
                ]}
                onPress={() => onSelect(value)}
              >
                <ThemedText
                  style={[
                    styles.optionChipText,
                    { color: isActive ? PRIMARY_COLOR : '#1E293B' },
                  ]}
                >
                  {value}
                </ThemedText>
                {isActive && (
                  <View style={styles.activeCheckCorner}>
                    <Ionicons name="checkmark" size={10} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  const renderStars = (rating: number) => {
    return (
      <View style={{ flexDirection: 'row', gap: 2 }}>
        {[1, 2, 3, 4, 5].map((s) => (
          <Ionicons
            key={s}
            name={s <= rating ? "star" : "star-outline"}
            size={12}
            color={s <= rating ? STAR_COLOR : '#CBD5E1'}
          />
        ))}
      </View>
    );
  };

  const renderReviews = () => {
    if (!Array.isArray(reviews) || reviews.length === 0) {
      return (
        <View style={styles.emptyReviews}>
          <ThemedText style={styles.emptyReviewsText}>Chưa có đánh giá nào cho sản phẩm này.</ThemedText>
        </View>
      );
    }

    const filteredReviews = reviews.filter((r) => {
      if (reviewFilter === 'all') return true;
      if (reviewFilter === 'image') return r.images && r.images.length > 0;
      return r.rating === parseInt(reviewFilter);
    });

    const avgRating = product?.rating || 5;

    const starCounts = {
      'all': reviews.length,
      'image': reviews.filter(r => r.images && r.images.length > 0).length,
      '5': reviews.filter(r => r.rating === 5).length,
      '4': reviews.filter(r => r.rating === 4).length,
      '3': reviews.filter(r => r.rating === 3).length,
    };

    return (
      <View style={styles.reviewsList}>
        {/* Rating Overview */}
        <View style={styles.ratingOverview}>
          <View style={styles.ratingLeft}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
              <Text style={styles.ratingLarge}>{avgRating.toFixed(1)}</Text>
              <Text style={styles.ratingTotal}>/5</Text>
            </View>
            {renderStars(avgRating)}
            <Text style={styles.ratingCountText}>{reviews.length} đánh giá</Text>
          </View>
          <View style={styles.ratingRight}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
              {[
                { key: 'all', label: 'Tất cả' },
                { key: 'image', label: 'Hình ảnh' },
                { key: '5', label: '5 Sao' },
                { key: '4', label: '4 Sao' },
                { key: '3', label: '3 Sao' },
              ].map((f) => {
                const isActive = reviewFilter === f.key;
                const count = starCounts[f.key as keyof typeof starCounts] || 0;
                return (
                  <TouchableOpacity
                    key={f.key}
                    style={[styles.filterChip, isActive && styles.filterChipActive]}
                    onPress={() => setReviewFilter(f.key)}
                  >
                    <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                      {f.label} ({count})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>


        {filteredReviews.length === 0 && (
          <View style={styles.emptyFilterResults}>
            <Ionicons name="search-outline" size={32} color="#CBD5E1" />
            <ThemedText style={styles.emptyFilterText}>Không có đánh giá nào phù hợp với bộ lọc này.</ThemedText>
          </View>
        )}


        {filteredReviews.slice(0, 5).map((review: any) => (
          <View key={review._id} style={styles.reviewItem}>
            <View style={styles.reviewHeader}>
              <Image
                source={{ uri: review.user?.avatar || 'https://via.placeholder.com/40' }}
                style={styles.reviewerAvatar}
              />
              <View style={styles.reviewerInfo}>
                <ThemedText style={styles.reviewerName}>{review.user?.name || 'Người dùng Walkzy'}</ThemedText>
                {renderStars(review.rating)}

                <View style={styles.reviewMetaRow}>
                  {!!(review.variation?.color || review.variation?.size) && (
                    <ThemedText style={styles.reviewVariation}>
                      Phân loại: {review.variation?.color}{review.variation?.size ? `, ${review.variation.size}` : ''}
                    </ThemedText>
                  )}
                  <View style={styles.dot} />
                  <ThemedText style={styles.reviewDate}>
                    {new Date(review.createdAt).toLocaleDateString('vi-VN')}
                  </ThemedText>
                </View>
              </View>
            </View>

            {!!(review.tags && review.tags.length > 0) && (
              <View style={styles.reviewTagsContainer}>
                {review.tags.map((tag: string, idx: number) => (
                  <View key={idx} style={styles.reviewTag}>
                    <Text style={styles.reviewTagText}>{tag}</Text>
                  </View>
                ))}
              </View>
            )}

            <ThemedText style={styles.reviewContent}>{review.content}</ThemedText>

            {!!(review.images && review.images.length > 0) && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.reviewImages}>
                {review.images.map((img: string, idx: number) => (
                  <Image key={idx} source={{ uri: img }} style={styles.reviewImage} />
                ))}
              </ScrollView>
            )}

            {!!review.adminReply?.content && (
              <View style={styles.shopReply}>
                <ThemedText style={styles.shopReplyTitle}>Phản Hồi Của Người Bán</ThemedText>
                <ThemedText style={styles.shopReplyContent}>{review.adminReply.content}</ThemedText>
              </View>
            )}
          </View>
        ))}
        {filteredReviews.length > 5 && (
          <TouchableOpacity style={styles.viewMoreReviews}>
            <ThemedText style={styles.viewMoreText}>Xem tất cả ({filteredReviews.length})</ThemedText>
            <Ionicons name="chevron-forward" size={16} color={PRIMARY_COLOR} />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderHorizontalItem = ({ item }: { item: Product }) => {
    const discountPrice = item.discount
      ? item.price - (item.price * item.discount) / 100
      : item.price;
    return (
      <TouchableOpacity
        style={styles.horizontalCard}
        onPress={() => router.push({ pathname: '/product/[id]', params: { id: item._id } })}
      >
        <View style={styles.horizontalImageWrap}>
          <Image source={{ uri: item.image }} style={styles.horizontalImage} />
          {!!item.discount && <View style={styles.miniBadge}><ThemedText style={styles.miniBadgeText}>-{item.discount}%</ThemedText></View>}
        </View>
        <ThemedText numberOfLines={1} style={styles.horizontalName}>{item.name}</ThemedText>
        <ThemedText style={[styles.horizontalPrice, { color: PRIMARY_COLOR }]}>{formatCurrency(discountPrice)}</ThemedText>
      </TouchableOpacity>
    )
  };

  const renderRelatedProducts = () => {
    if (relatedProducts.length === 0) return null;
    return (
      <View style={styles.section}>
        <ThemedText style={styles.sectionTitle}>Sản phẩm tương tự</ThemedText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 8 }}>
          {relatedProducts.map(item => (
            <View key={item._id} style={{ marginRight: 10 }}>
              {renderHorizontalItem({ item })}
            </View>
          ))}
        </ScrollView>
      </View>
    );
  };

  if (isLoading) {
    return (
      <ThemedView style={styles.centerContainer}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color={PRIMARY_COLOR} />
      </ThemedView>
    );
  }

  if (!product) {
    return (
      <ThemedView style={styles.centerContainer}>
        <Stack.Screen options={{ headerShown: false }} />
        <Ionicons name="alert-circle-outline" size={42} color={colors.icon} />
        <ThemedText style={styles.emptyText}>Không tìm thấy sản phẩm.</ThemedText>
        <TouchableOpacity style={styles.goBackButton} onPress={() => router.back()}>
          <ThemedText style={{ color: '#fff', fontWeight: '600' }}>Quay lại</ThemedText>
        </TouchableOpacity>
      </ThemedView>
    );
  }

  // Selected variations string
  const selectedVariationsText = [selectedSize, selectedColor, selectedMaterial].filter(Boolean).join(', ') || 'Chưa chọn';

  return (
    <View style={[styles.container, { backgroundColor: '#F8F9FA' }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      {/* Custom Header */}
      <Animated.View style={[styles.headerContainer, { opacity: headerOpacity }]} />
      <View style={styles.headerOverlay}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()}>
          <View style={styles.iconCircle}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </View>
        </TouchableOpacity>
        <View style={styles.headerRight}>
          <TouchableOpacity style={styles.iconButton} onPress={handleToggleFavorite}>
            <View style={styles.iconCircle}>
              <Ionicons
                name={isFavorite ? "heart" : "heart-outline"}
                size={24}
                color={isFavorite ? "#FF3B30" : "#fff"}
              />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.iconButton} onPress={handleShare}>
            <View style={styles.iconCircle}>
              <Ionicons name="share-social-outline" size={24} color="#fff" />
            </View>
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconButton} onPress={() => router.push('/cart')}>
            <View style={styles.iconCircle}>
              <Ionicons name="cart-outline" size={24} color="#fff" />
              {totalQuantity > 0 && (
                <View style={[styles.badgeContainer, { backgroundColor: '#EF4444' }]}>
                  <Text style={styles.badgeText}>{totalQuantity > 99 ? '99+' : totalQuantity}</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* Slider */}
        <View style={styles.sliderContainer}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={onImageScroll}
            scrollEventThrottle={16}
          >
            {productImages.map((img, index) => (
              <Image key={index} source={{ uri: img }} style={styles.heroImage} contentFit="cover" />
            ))}
          </ScrollView>
          <View style={styles.imageCounter}>
            <Text style={styles.imageCounterText}>{activeImageIndex + 1}/{productImages.length}</Text>
          </View>
        </View>

        {/* Info */}
        <View style={styles.section}>
          <View style={styles.priceRow}>
            <Text style={styles.currencySymbol}>₫</Text>
            <Text style={styles.currentPrice}>{priceToDisplay.toLocaleString('vi-VN')}</Text>
            {discount ? (
              <View style={styles.discountTag}>
                <Text style={styles.discountText}>-{discount}%</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.productName}>{product.name}</Text>
          <View style={styles.metaRow}>
            <View style={styles.ratingBox}>
              <Ionicons name="star" size={14} color={STAR_COLOR} />
              <Text style={styles.ratingText}>{product.rating > 0 ? product.rating.toFixed(1) : '5.0'}</Text>
              <View style={styles.verticalDivider} />
              <Text style={styles.soldText}>Đã bán {product.selled ?? 0}</Text>
            </View>
          </View>
        </View>

        {/* Variations Trigger Row */}
        {product.hasVariations && (
          <TouchableOpacity style={[styles.section, styles.rowBetween]} onPress={() => openSheet('view')}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <Text style={styles.rowLabel}>Phân loại</Text>
              <Text style={[styles.rowValue, { fontWeight: '600', color: '#1E293B' }]} numberOfLines={1}>
                {selectedVariationsText}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#94A3B8" />
          </TouchableOpacity>
        )}

        {/* Details & Desc */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>Mô tả sản phẩm</ThemedText>
          <Text style={styles.descriptionText}>
            {product.shortDescription ? product.shortDescription + '\n\n' : ''}
            {product.description}
          </Text>
        </View>

        {/* Reviews Section */}
        <View style={styles.section}>
          <View style={[styles.rowBetween, { marginBottom: 12 }]}>
            <ThemedText style={styles.sectionTitle}>Đánh giá sản phẩm</ThemedText>
            {reviews.length > 0 ? (
              <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <ThemedText style={{ color: PRIMARY_COLOR, fontSize: 13 }}>{product.rating?.toFixed(1) || '5.0'}/5</ThemedText>
                <Ionicons name="chevron-forward" size={16} color={PRIMARY_COLOR} />
              </TouchableOpacity>
            ) : null}
          </View>
          {renderReviews()}
        </View>

        {/* Related Products */}
        {renderRelatedProducts()}
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        <View style={styles.footerLeft}>
          <TouchableOpacity style={styles.chatButton}>
            <Ionicons name="chatbubble-ellipses-outline" size={22} color="#64748B" />
            <Text style={styles.chatLabel}>Chat</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footerRight}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.addToCartBtn]}
            onPress={() => openSheet('cart')}
          >
            <Text style={styles.addToCartText}>Thêm vào giỏ</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.buyNowBtn]}
            onPress={() => openSheet('buy')}
          >
            <Text style={styles.buyNowText}>Mua ngay</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Bottom Sheet Modal */}
      <Modal
        visible={isSheetVisible}
        transparent
        animationType="none"
        onRequestClose={closeSheet}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.backdrop} onPress={closeSheet} activeOpacity={1} />
          <Animated.View style={[styles.bottomSheet, { transform: [{ translateY: slideAnim }] }]}>

            {/* Sheet Header */}
            <View style={styles.sheetHeader}>
              <Image source={{ uri: product.image }} style={styles.sheetImage} />
              <View style={styles.sheetInfo}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
                  <Text style={[styles.currencySymbol, { fontSize: 14, marginBottom: 4 }]}>₫</Text>
                  <Text style={styles.sheetPrice}>{priceToDisplay.toLocaleString('vi-VN')}</Text>
                </View>
                <Text style={styles.sheetStock}>Kho: {availableStock}</Text>
                {product.hasVariations && (
                  <Text style={styles.sheetSelected}>
                    {selectedVariationsText !== 'Chưa chọn' ? `Đã chọn: ${selectedVariationsText}` : 'Vui lòng chọn phân loại'}
                  </Text>
                )}
              </View>
              <TouchableOpacity onPress={closeSheet} style={styles.closeSheetBtn}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Sheet Scroll Content */}
            <ScrollView contentContainerStyle={styles.sheetScroll}>
              {product.hasVariations && (
                <>
                  {renderOptionGroup('Màu sắc', variationOptions.colors, selectedColor, setSelectedColor)}
                  {renderOptionGroup('Kích cỡ', variationOptions.sizes, selectedSize, setSelectedSize)}
                  {renderOptionGroup('Chất liệu', variationOptions.materials, selectedMaterial, setSelectedMaterial)}
                </>
              )}

              <View style={[styles.optionSection, { marginTop: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                <Text style={styles.optionLabel}>Số lượng</Text>
                <View style={styles.quantityControl}>
                  <TouchableOpacity onPress={handleDecrease} style={styles.qtyBtn}>
                    <Ionicons name="remove" size={18} color="#475569" />
                  </TouchableOpacity>
                  <View style={styles.qtyInput}>
                    <Text style={styles.qtyText}>{quantity}</Text>
                  </View>
                  <TouchableOpacity onPress={handleIncrease} style={styles.qtyBtn}>
                    <Ionicons name="add" size={18} color="#475569" />
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>

            {/* Sheet Footer Action */}
            <View style={styles.sheetFooter}>
              <TouchableOpacity
                style={[styles.confirmBtn, { backgroundColor: availableStock > 0 ? PRIMARY_COLOR : '#94A3B8' }]}
                onPress={handleConfirmAction}
                disabled={availableStock <= 0}
              >
                <Text style={styles.confirmBtnText}>
                  {availableStock <= 0
                    ? 'Hết hàng'
                    : sheetAction === 'buy' ? 'Mua ngay' : 'Thêm vào giỏ hàng'}
                </Text>
              </TouchableOpacity>
            </View>

          </Animated.View>
        </View>
      </Modal>

      {/* Toast Notification */}
      {toastVisible && (
        <Animated.View style={[styles.toast, { opacity: fadeAnim }]}>
          <View style={styles.toastIcon}>
            <Ionicons name="checkmark" size={24} color="#fff" />
          </View>
          <Text style={styles.toastText}>Đã thêm vào giỏ hàng</Text>
        </Animated.View>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  emptyText: { fontSize: 16, color: '#64748B' },
  goBackButton: { backgroundColor: PRIMARY_COLOR, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 24 },

  // Header
  headerContainer: { position: 'absolute', top: 0, left: 0, right: 0, height: 90, backgroundColor: '#fff', zIndex: 10 },
  headerOverlay: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 44 },
  iconButton: { alignItems: 'center', justifyContent: 'center' },
  iconCircle: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  headerRight: { flexDirection: 'row', gap: 12 },

  // Slider
  sliderContainer: { backgroundColor: '#fff' },
  heroImage: { width: width, height: HERO_HEIGHT, backgroundColor: '#F1F5F9' },
  imageCounter: { position: 'absolute', bottom: 12, right: 12, backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  imageCounterText: { color: '#fff', fontSize: 12 },

  // Content
  section: { backgroundColor: '#fff', marginBottom: 8, padding: 16 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 8 },
  currencySymbol: { fontSize: 16, color: PRIMARY_COLOR, fontWeight: '500', marginRight: 2 },
  currentPrice: { fontSize: 24, color: PRIMARY_COLOR, fontWeight: '700', marginRight: 8 },
  discountTag: { backgroundColor: 'rgba(0,102,255,0.1)', paddingHorizontal: 4, borderRadius: 4 },
  discountText: { color: PRIMARY_COLOR, fontSize: 12, fontWeight: '700' },
  productName: { fontSize: 16, lineHeight: 24, fontWeight: '400', color: '#1E293B', marginBottom: 8 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between' },
  ratingBox: { flexDirection: 'row', alignItems: 'center' },
  ratingText: { fontSize: 14, marginLeft: 4, color: '#334155' },
  verticalDivider: { width: 1, height: 12, backgroundColor: '#E2E8F0', marginHorizontal: 8 },
  soldText: { fontSize: 14, color: '#64748B' },
  sectionTitle: { fontSize: 15, fontWeight: '600', marginBottom: 12, color: '#334155' },
  rowLabel: { fontSize: 15, color: '#334155', width: 90 },
  rowValue: { fontSize: 15, color: '#1E293B', flex: 1 },
  descriptionText: { fontSize: 14, lineHeight: 22, color: '#475569' },

  // Footer
  footer: { backgroundColor: '#fff', flexDirection: 'row', padding: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  footerLeft: { flexDirection: 'row', alignItems: 'center', paddingRight: 10 },
  chatButton: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  chatLabel: { fontSize: 10, color: '#64748B', marginTop: 2 },
  dividerVertical: { width: 1, height: 24, backgroundColor: '#E2E8F0', marginHorizontal: 4 },
  footerRight: { flex: 1, flexDirection: 'row', gap: 8 },
  actionBtn: { flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  addToCartBtn: { backgroundColor: 'rgba(0,102,255,0.1)', borderWidth: 1, borderColor: PRIMARY_COLOR },
  addToCartText: { color: PRIMARY_COLOR, fontSize: 14, fontWeight: '600' },
  buyNowBtn: { backgroundColor: PRIMARY_COLOR },
  buyNowText: { color: '#fff', fontSize: 14, fontWeight: '600' },

  // Bottom Sheet
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  backdrop: { flex: 1 },
  bottomSheet: { backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: height * 0.8, minHeight: 400 },
  sheetHeader: { flexDirection: 'row', padding: 16, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  sheetImage: { width: 100, height: 100, borderRadius: 8, backgroundColor: '#F1F5F9' },
  sheetInfo: { flex: 1, marginLeft: 12, justifyContent: 'flex-end' },
  sheetPrice: { fontSize: 20, fontWeight: '700', color: PRIMARY_COLOR },
  sheetStock: { fontSize: 14, color: '#64748B', marginTop: 2 },
  sheetSelected: { fontSize: 14, color: '#334155', marginTop: 4 },
  closeSheetBtn: { position: 'absolute', top: 12, right: 12, padding: 4 },
  sheetScroll: { padding: 16 },
  optionSection: { marginBottom: 16 },
  optionHeader: { marginBottom: 8 },
  optionLabel: { fontSize: 14, color: '#64748B' },
  optionRow: { flexDirection: 'row', gap: 12 },
  optionChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, minWidth: 60, alignItems: 'center' },
  optionChipText: { fontSize: 13, fontWeight: '500' },
  activeCheckCorner: { position: 'absolute', bottom: -1, right: -1, backgroundColor: PRIMARY_COLOR, borderTopLeftRadius: 10, borderBottomRightRadius: 20, width: 16, height: 16, alignItems: 'center', justifyContent: 'center' },

  // Horizontal Card Styles
  horizontalCard: { width: 130 },
  horizontalImageWrap: { position: 'relative', width: 130, height: 130, borderRadius: 8, overflow: 'hidden', marginBottom: 6, backgroundColor: '#f9f9f9' },
  horizontalImage: { width: '100%', height: '100%' },
  miniBadge: { position: 'absolute', top: 0, right: 0, backgroundColor: '#FF3B30', paddingHorizontal: 4, paddingVertical: 2, borderBottomLeftRadius: 6 },
  miniBadgeText: { color: '#fff', fontSize: 9, fontWeight: 'bold' },
  horizontalName: { fontSize: 12, color: '#333', marginBottom: 2 },
  horizontalPrice: { fontSize: 14, fontWeight: '700' },

  // Sheet Quantity
  quantityControl: { flexDirection: 'row', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, overflow: 'hidden' },
  qtyBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' },
  qtyInput: { width: 44, height: 32, borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' },
  qtyText: { fontSize: 16, fontWeight: '600', color: '#1E293B' },
  sheetFooter: { padding: 16, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  confirmBtn: { height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  confirmBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  // Toast
  toast: { position: 'absolute', alignSelf: 'center', bottom: '50%', backgroundColor: 'rgba(0,0,0,0.8)', padding: 20, borderRadius: 8, alignItems: 'center', gap: 12, zIndex: 100 },
  toastIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  toastText: { color: '#fff', fontSize: 16, fontWeight: '600' },

  // Badge
  badgeContainer: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#fff'
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },

  // Reviews
  emptyReviews: { paddingVertical: 10 },
  emptyReviewsText: { fontSize: 14, color: '#94A3B8', fontStyle: 'italic' },
  reviewsList: { marginTop: 4 },
  reviewItem: { paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: '#F1F5F9' },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  reviewerAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#F1F5F9' },
  reviewerInfo: { flex: 1, marginLeft: 10 },
  reviewerName: { fontSize: 13, fontWeight: '600', color: '#1E293B', marginBottom: 2 },
  reviewDate: { fontSize: 12, color: '#94A3B8' },
  reviewVariation: { fontSize: 12, color: '#64748B', marginBottom: 4 },
  reviewContent: { fontSize: 14, color: '#334155', lineHeight: 20 },
  reviewImages: { flexDirection: 'row', marginTop: 10 },
  reviewImage: { width: 80, height: 80, borderRadius: 4, marginRight: 8, backgroundColor: '#F8FAFC' },
  viewMoreReviews: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, gap: 4 },
  viewMoreText: { fontSize: 13, color: PRIMARY_COLOR, fontWeight: '500' },

  // Rating Stats Breakdown
  ratingOverview: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  ratingLeft: {
    alignItems: 'center',
    paddingRight: 16,
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
    minWidth: 100,
  },
  ratingLarge: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1E293B',
  },
  ratingTotal: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
    marginLeft: 2,
  },
  ratingCountText: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 4,
  },
  ratingRight: {
    flex: 1,
    paddingLeft: 12,
    justifyContent: 'center',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: {
    borderColor: PRIMARY_COLOR,
    backgroundColor: 'rgba(0, 102, 255, 0.05)',
  },
  filterChipText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  filterChipTextActive: {
    color: PRIMARY_COLOR,
    fontWeight: '600',
  },
  emptyFilterResults: {
    alignItems: 'center',
    paddingVertical: 30,
    gap: 8,
  },
  emptyFilterText: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
  },
  reviewMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#CBD5E1',
    marginHorizontal: 8,
  },
  reviewTagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  reviewTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(0, 102, 255, 0.05)',
    borderWidth: 0.5,
    borderColor: PRIMARY_COLOR,
  },
  reviewTagText: {
    fontSize: 11,
    color: PRIMARY_COLOR,
  },
  shopReply: {
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
    borderLeftWidth: 3,
    borderLeftColor: PRIMARY_COLOR,
  },
  shopReplyTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 4,
  },
  shopReplyContent: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
  },
});

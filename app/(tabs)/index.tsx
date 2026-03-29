import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Dimensions,
  TextInput,
  ScrollView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAuth } from '@/contexts/AuthContext';
import { getAllProduct, getAllCategory, getNewProducts, getBestSellingProducts, Product, searchProducts, addFavorite, removeFavorite, searchByImage } from '@/services/ProductService';
import { getAllBanners, Banner } from '@/services/BannerService';
import * as ImagePicker from 'expo-image-picker';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { useCart } from '@/contexts/CartContext';
import { ProductCard } from '@/components/ProductCard';
import PopupBanner from '@/components/PopupBanner';
import { getCache, saveCache } from '@/utils/storage';
import { Skeleton } from '@/components/Skeleton';

const { width } = Dimensions.get('window');
const SPACING = 8;
const CARD_WIDTH = (width - SPACING * 3) / 2; // 2 columns with spacing

const SEARCH_DEBOUNCE = 200;
const REMOTE_SEARCH_THRESHOLD = 1;

const THEME_COLOR = '#0066FF'; // Modern Blue
const BG_COLOR = '#F0F2F5';

const formatCurrency = (value: number) => `${value.toLocaleString('vi-VN')}đ`;
const formatSold = (value: number) => {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}k`;
  }
  return value.toString();
};

const normalizeText = (value?: string | number | null) => {
  if (value === undefined || value === null) return '';
  return value.toString().toLowerCase();
};

const referenceToText = (value: any) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'name' in value) {
    return String((value as { name?: string }).name || '');
  }
  return '';
};


export default function HomeScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);

  // New Sections State
  const [flashSaleProducts, setFlashSaleProducts] = useState<Product[]>([]);
  const [bestSellingProducts, setBestSellingProducts] = useState<Product[]>([]);
  const [newProducts, setNewProducts] = useState<Product[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [activeFilter, setActiveFilter] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const { user, refreshUser } = useAuth();
  const router = useRouter();
  const { totalQuantity } = useCart();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const insets = useSafeAreaInsets();

  // Mock Countdown for Flash Sale
  const [countdown, setCountdown] = useState({ h: 2, m: 15, s: 30 });

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev.s > 0) return { ...prev, s: prev.s - 1 };
        if (prev.m > 0) return { ...prev, m: prev.m - 1, s: 59 };
        if (prev.h > 0) return { ...prev, h: prev.h - 1, m: 59, s: 59 };
        return { h: 2, m: 0, s: 0 }; // Reset loop
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const applyActiveFilter = useCallback(
    (list: Product[]) => {
      if (!activeFilter) return list;

      // Check if filter is a known category
      if (categories.includes(activeFilter)) {
        return list.filter(p => referenceToText(p.type) === activeFilter);
      }

      switch (activeFilter) {
        case 'sale':
          return list.filter((item) => Boolean(item.discount));
        case 'stock':
          return list.filter((item) => item.countInStock > 0);
        case 'hot':
          return [...list].sort((a, b) => (b.selled ?? 0) - (a.selled ?? 0));
        default:
          return list;
      }
    },
    [activeFilter, categories]
  );

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    // 1. Try to load from cache first for immediate UI
    const cachedData = await getCache('home_data');
    if (cachedData) {
      setProducts(cachedData.products || []);
      setCategories(cachedData.categories || []);
      setFlashSaleProducts(cachedData.flashSale || []);
      setBestSellingProducts(cachedData.bestSelling || []);
      setNewProducts(cachedData.newProducts || []);
      setBanners(cachedData.banners || []);
      setIsLoading(false);
    }

    // 2. Fetch fresh data in background
    loadData();
  };

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed || trimmed.length < REMOTE_SEARCH_THRESHOLD) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const handler = setTimeout(async () => {
      try {
        const response = await searchProducts(trimmed, 15);
        if (response && response.status === 'OK' && Array.isArray(response.data)) {
          setSearchResults(response.data);
        } else {
          // Fallback
          const localResults = products.filter(p =>
            normalizeText(p.name).includes(normalizeText(trimmed))
          ).slice(0, 5);
          setSearchResults(localResults);
        }
      } catch (error) {
        console.warn('Search API failed, using local fallback:', error);
        const localResults = products.filter(p =>
          normalizeText(p.name).includes(normalizeText(trimmed))
        ).slice(0, 5);
        setSearchResults(localResults);
      } finally {
        setIsSearching(false);
      }
    }, SEARCH_DEBOUNCE);

    return () => clearTimeout(handler);
  }, [searchQuery]);

  const loadData = async () => {
    try {
      const [prodRes, catRes, newRes, bestRes, bannerRes] = await Promise.allSettled([
        getAllProduct(undefined, 20),
        getAllCategory(),
        getNewProducts(10),
        getBestSellingProducts(10),
        getAllBanners()
      ]);

      const newData: any = {};

      if (prodRes.status === 'fulfilled' && prodRes.value.status === 'OK' && prodRes.value.data) {
        setProducts(prodRes.value.data);
        newData.products = prodRes.value.data;
        const flash = prodRes.value.data.filter(p => (p.discount || 0) > 10).slice(0, 6);
        const flashData = flash.length ? flash : prodRes.value.data.slice(0, 6);
        setFlashSaleProducts(flashData);
        newData.flashSale = flashData;
      }

      if (catRes.status === 'fulfilled' && catRes.value.status === 'OK' && Array.isArray(catRes.value.data)) {
        setCategories(catRes.value.data);
        newData.categories = catRes.value.data;
      }

      if (newRes.status === 'fulfilled' && newRes.value?.status === 'OK' && newRes.value.data) {
        setNewProducts(newRes.value.data);
        newData.newProducts = newRes.value.data;
      }

      if (bestRes.status === 'fulfilled' && bestRes.value?.status === 'OK' && bestRes.value.data) {
        setBestSellingProducts(bestRes.value.data);
        newData.bestSelling = bestRes.value.data;
      }

      if (bannerRes.status === 'fulfilled' && bannerRes.value && Array.isArray(bannerRes.value)) {
        setBanners(bannerRes.value);
        newData.banners = bannerRes.value;
      }

      // Save to cache
      if (Object.keys(newData).length > 0) {
        saveCache('home_data', newData);
      }

    } catch (error: any) {
      console.error('Error loading data:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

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

  const filteredProducts = useMemo(() => {
    const query = normalizeText(searchQuery.trim());
    let list = products;
    if (query) {
      list = list.filter((product) => {
        const nameMatch = normalizeText(product.name).includes(query);
        const brandMatch = normalizeText(referenceToText(product.brand)).includes(query);
        const categoryMatch = normalizeText(referenceToText(product.category)).includes(query);
        return nameMatch || brandMatch || categoryMatch;
      });
    }
    return applyActiveFilter(list);
  }, [products, searchQuery, applyActiveFilter]);

  const remoteFilteredProducts = useMemo(
    () => applyActiveFilter(searchResults),
    [searchResults, applyActiveFilter]
  );

  const shouldUseRemote = searchQuery.trim().length >= REMOTE_SEARCH_THRESHOLD;
  const displayRemoteResults = shouldUseRemote && (searchResults.length > 0 || !isSearching);
  const productsForList = displayRemoteResults ? remoteFilteredProducts : filteredProducts;
  const cartCount = totalQuantity;

  const handleCartPress = () => {
    router.push('/cart');
  };



  const handleFilterPress = (key: string) => {
    setActiveFilter((prev) => (prev === key ? null : key));
  };

  const handleToggleFavorite = async (product: Product) => {
    if (!user) {
      Alert.alert('Thông báo', 'Vui lòng đăng nhập để yêu thích sản phẩm', [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Đăng nhập', onPress: () => router.push('/login') }
      ]);
      return;
    }

    try {
      // Safe check for favorites
      const favorites = (user as any).favorites || [];
      const isFavorite = favorites.includes(product._id);

      if (isFavorite) {
        await removeFavorite(product._id);
      } else {
        await addFavorite(product._id);
      }
      // Refresh user to update favorites list
      await refreshUser();
    } catch (error) {
      console.error('Error toggling favorite:', error);
      Alert.alert('Lỗi', 'Không thể cập nhật yêu thích');
    }
  };

  const renderProductCard = ({ item }: { item: Product }) => {
    // Check if favorite
    const isFavorite = (user as any)?.favorites?.includes(item._id);

    return (
      <ProductCard
        item={item}
        onPress={handleProductPress}
        onToggleFavorite={handleToggleFavorite}
        isFavorite={isFavorite}
      />
    );
  };

  const handleViewAll = (type: string, title: string) => {
    router.push({
      pathname: '/collection',
      params: { type, title }
    });
  };

  const BANNERS = [
    'https://img.freepik.com/free-vector/modern-sale-banner-template-with-fluid-shapes_1361-1389.jpg',
    'https://img.freepik.com/free-vector/flat-horizontal-sale-banner-template-photo_23-2149000923.jpg',
    'https://img.freepik.com/free-vector/flat-abstract-sale-banner-template_23-2149339322.jpg',
  ];

  const renderBannerSlider = () => {
    return (
      <View style={styles.bannerContainer}>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={styles.bannerScroll}
        >
          {(banners.length > 0 ? banners : BANNERS.map(url => ({ image: url, _id: url }))).map((item, index) => (
            <View key={index} style={styles.bannerItem}>
              <Image source={{ uri: (item as any).image }} style={styles.bannerImage} contentFit="cover" />
            </View>
          ))}
        </ScrollView>
      </View>
    );
  };

  // Horizontal Product Item (Small)
  const renderHorizontalItem = ({ item }: { item: Product }) => {
    const discountPrice = item.discount
      ? item.price - (item.price * item.discount) / 100
      : item.price;
    return (
      <TouchableOpacity
        style={styles.horizontalCard}
        onPress={() => handleProductPress(item)}
      >
        <View style={styles.horizontalImageWrap}>
          <Image source={{ uri: item.image }} style={styles.horizontalImage} />
          {!!item.discount && <View style={styles.miniBadge}><ThemedText style={styles.miniBadgeText}>-{item.discount}%</ThemedText></View>}
        </View>
        <ThemedText numberOfLines={1} style={styles.horizontalName}>{item.name}</ThemedText>
        <ThemedText style={[styles.horizontalPrice, { color: THEME_COLOR }]}>{formatCurrency(discountPrice)}</ThemedText>
      </TouchableOpacity>
    )
  };

  const renderCategoryItem = ({ item }: { item: string }) => {
    const isActive = activeFilter === item;
    return (
      <TouchableOpacity
        style={[styles.categoryChip, isActive && styles.categoryChipActive]}
        onPress={() => handleFilterPress(item)}
      >
        <ThemedText style={[styles.categoryText, isActive && styles.categoryTextActive]}>{item}</ThemedText>
      </TouchableOpacity>
    )
  };

  const renderSection = (title: string, data: Product[], icon: string, color: string, typeKey: string, isFlashSale = false) => {
    const isDataLoading = isLoading && !data.length;

    return (
      <View style={styles.sectionContainer}>
        <View style={styles.sectionHeaderNew}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name={icon as any} size={20} color={color} />
            <ThemedText style={[styles.sectionTitleNew, { color: color }]}>{title}</ThemedText>
            {isFlashSale && !isDataLoading && (
              <View style={styles.timerContainer}>
                <ThemedText style={styles.timerText}>{String(countdown.h).padStart(2, '0')}</ThemedText>
                <ThemedText style={styles.timerColon}>:</ThemedText>
                <ThemedText style={styles.timerText}>{String(countdown.m).padStart(2, '0')}</ThemedText>
                <ThemedText style={styles.timerColon}>:</ThemedText>
                <ThemedText style={styles.timerText}>{String(countdown.s).padStart(2, '0')}</ThemedText>
              </View>
            )}
          </View>
          <TouchableOpacity onPress={() => handleViewAll(typeKey, title)}>
            <ThemedText style={styles.seeMore}>Xem tất cả &gt;</ThemedText>
          </TouchableOpacity>
        </View>

        {isDataLoading ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: SPACING }}>
            {[1, 2, 3].map((i) => (
              <View key={i} style={styles.horizontalCard}>
                <Skeleton width={130} height={130} borderRadius={8} style={{ marginBottom: 6 }} />
                <Skeleton width={100} height={15} style={{ marginBottom: 4 }} />
                <Skeleton width={60} height={15} />
              </View>
            ))}
          </ScrollView>
        ) : data.length > 0 ? (
          <FlatList
            horizontal
            data={data}
            renderItem={renderHorizontalItem}
            keyExtractor={item => item._id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: SPACING }}
          />
        ) : (
          <View style={{ padding: 20, alignItems: 'center' }}>
            <ThemedText style={{ color: '#999' }}>Không có sản phẩm</ThemedText>
          </View>
        )}
      </View>
    )
  };

  const handleImageSearch = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images",
        allowsEditing: true,
        aspect: [4, 3],
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setIsAnalyzingImage(true);
        const asset = result.assets[0];

        try {
          // Call API
          const response = await searchByImage(asset.uri, asset.mimeType || 'image/jpeg');

          if (response.status === 'OK' && response.data) {
            setSearchResults(response.data);
            if (response.searchText) {
              setSearchQuery(response.searchText); // Update search bar text with AI description
            }
            setShowSuggestions(false);
          } else {
            Alert.alert("Không tìm thấy", "Không tìm thấy sản phẩm tương tự.");
          }
        } catch (error: any) {
          console.error("Image search error", error);
          Alert.alert("Lỗi", "Không thể phân tích ảnh");
        } finally {
          setIsAnalyzingImage(false);
        }
      }
    } catch (e) {
      console.log("Picker error", e);
      setIsAnalyzingImage(false);
    }
  };

  if (isAnalyzingImage) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={THEME_COLOR} />
        <ThemedText style={{ marginTop: 10 }}>Đang phân tích hình ảnh...</ThemedText>
      </ThemedView>
    );
  }

  const emptyText = displayRemoteResults
    ? `Không tìm thấy "${searchQuery}"`
    : productsForList.length
      ? ''
      : 'Không có sản phẩm nào';

  return (
    <View style={[styles.container, { backgroundColor: BG_COLOR }]}>
      <StatusBar style="light" />
      <View style={[styles.headerWrapper, { paddingTop: insets.top, backgroundColor: THEME_COLOR }]}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity style={styles.scanButton} onPress={() => router.push('/qr-scanner')}>
            <Ionicons name="qr-code-outline" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={styles.searchInputWrapper}>
            <Ionicons name="search-outline" size={18} color="#666" />
            <TextInput
              value={searchQuery}
              onChangeText={(text) => {
                setSearchQuery(text);
                setShowSuggestions(text.length >= REMOTE_SEARCH_THRESHOLD);
              }}
              onFocus={() => {
                if (searchQuery.length >= REMOTE_SEARCH_THRESHOLD) setShowSuggestions(true);
              }}
              onBlur={() => {
                setTimeout(() => setShowSuggestions(false), 200);
              }}
              placeholder="Tìm sản phẩm, thương hiệu..."
              placeholderTextColor="#999"
              style={styles.searchInput}
              returnKeyType="search"
            />
            {isSearching ? (
              <ActivityIndicator size="small" color={THEME_COLOR} style={styles.searchSpinner} />
            ) : (searchQuery.length > 0 ? (
              <TouchableOpacity onPress={() => { setSearchQuery(''); setShowSuggestions(false); }} style={styles.clearButton}>
                <Ionicons name="close-circle" size={16} color="#999" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={handleImageSearch} style={styles.clearButton}>
                <Ionicons name="camera-outline" size={20} color="#666" />
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={styles.cartButton} onPress={handleCartPress}>
            <Ionicons name="cart-outline" size={26} color="#fff" />
            {cartCount > 0 && (
              <View style={styles.cartButtonBadge}>
                <ThemedText style={styles.cartBadgeText}>
                  {cartCount > 99 ? '99+' : cartCount}
                </ThemedText>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={productsForList}
        renderItem={renderProductCard}
        keyExtractor={(item) => item._id}
        numColumns={2}
        columnWrapperStyle={{ justifyContent: 'space-between', paddingHorizontal: SPACING }}
        contentContainerStyle={{ paddingBottom: 20 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={THEME_COLOR} />
        }
        ListHeaderComponent={
          <View>
            {/* Banner Slider */}
            {renderBannerSlider()}



            {/* SECTIONS */}
            {renderSection('Flash Sale', flashSaleProducts, 'flash-outline', '#FF9900', 'flash-sale', true)}
            {renderSection('Bán Chạy Nhất', bestSellingProducts, 'flame-outline', '#FF3B30', 'best-selling')}
            {renderSection('Sản Phẩm Mới', newProducts, 'ribbon-outline', '#34C759', 'new')}

            <View style={{ height: 10 }} />
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="search" size={50} color="#ccc" />
            <ThemedText style={styles.emptyText}>{emptyText}</ThemedText>
          </View>
        }
      />

      {/* Search Overlay */}
      {showSuggestions && (
        <View style={[styles.searchOverlay, { top: insets.top + 60 }]}>
          <FlatList
            data={searchResults}
            keyExtractor={(item) => item._id}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.suggestionRow}
                onPress={() => {
                  setRecentSearches(prev => [item.name, ...prev.filter(s => s !== item.name)].slice(0, 10));
                  setShowSuggestions(false);
                  handleProductPress(item);
                }}
              >
                <Ionicons name="search-outline" size={16} color="#999" style={styles.suggestionIcon} />
                <ThemedText style={styles.suggestionRowText} numberOfLines={1}>
                  {item.name}
                </ThemedText>
              </TouchableOpacity>
            )}
          />
        </View>
      )}
      <PopupBanner />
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

  // Header
  headerWrapper: {
    paddingBottom: 15,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 10,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 12,
  },
  scanButton: {
    padding: 4,
  },
  searchInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 15,
    backgroundColor: '#fff',
    height: 45,
    borderRadius: 25, // Rounder search bar
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#333',
    height: '100%',
  },
  cartButton: {
    padding: 8,
    position: 'relative',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
  },
  cartButtonBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#FF3B30',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#fff',
    paddingHorizontal: 2,
    zIndex: 10,
  },
  cartBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    textAlign: 'center',
    lineHeight: 12,
  },
  searchSpinner: {
    marginRight: 5
  },
  clearButton: {
    padding: 2
  },

  // Category Styles
  categoryContainer: {
    backgroundColor: 'transparent',
    marginBottom: 0,
    marginTop: -20, // Overlap header slightly
    paddingBottom: 10,
  },

  // Banner
  bannerContainer: {
    marginBottom: 15,
    marginHorizontal: SPACING,
    borderRadius: 12,
    overflow: 'hidden',
    height: 150,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  bannerScroll: {
    width: '100%',
    height: '100%',
  },
  bannerItem: {
    width: width - (SPACING * 2),
    height: 150,
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderRadius: 20,
    marginRight: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  categoryChipActive: {
    backgroundColor: THEME_COLOR,
    borderWidth: 0,
  },
  categoryText: {
    fontSize: 13,
    color: '#333',
    fontWeight: '600',
  },
  categoryTextActive: {
    color: '#fff',
  },

  // Sections
  sectionContainer: {
    marginTop: 15,
    backgroundColor: '#fff',
    paddingBottom: 15,
    borderRadius: 12,
    marginHorizontal: SPACING,
    marginBottom: 5,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  sectionHeaderNew: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
  },
  sectionTitleNew: {
    fontSize: 16,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  seeMore: {
    fontSize: 13,
    color: '#999',
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  timerText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  timerColon: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
    marginHorizontal: 2,
  },

  // Horizontal Cards
  horizontalCard: {
    width: 130,
    marginRight: 10,
  },
  horizontalImageWrap: {
    position: 'relative',
    width: 130,
    height: 130,
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 6,
    backgroundColor: '#f9f9f9',
  },
  horizontalImage: {
    width: '100%',
    height: '100%',
  },
  miniBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#FF3B30',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderBottomLeftRadius: 6,
  },
  miniBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: 'bold',
  },
  horizontalName: {
    fontSize: 12,
    color: '#333',
    marginBottom: 2,
  },
  horizontalPrice: {
    fontSize: 14,
    fontWeight: '700',
  },

  // Product Card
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
  shopeeBadge: { // Legacy removal
    display: 'none',
  },
  shopeeBadgeText: { display: 'none' },
  shopeeBadgeSubtext: { display: 'none' },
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

  // Section Header
  sectionHeader: {
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: THEME_COLOR,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    marginTop: 12,
    fontSize: 14,
    opacity: 0.7,
    textAlign: 'center',
  },
  searchOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -1000,
    backgroundColor: '#fff',
    zIndex: 999,
    paddingTop: 8,
    height: 2000, // Đủ dài để che phủ toàn màn hình
  },
  recentSearchContainer: {
    padding: 16,
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  recentTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  recentTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  recentTag: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  recentTagText: {
    fontSize: 13,
    color: '#475569',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  suggestionIcon: {
    marginRight: 10,
  },
  suggestionRowText: {
    flex: 1,
    fontSize: 14,
    color: '#333438',
  },
  noResultContainer: {
    padding: 20,
    alignItems: 'center',
  },
  noResultText: {
    color: '#64748B',
    textAlign: 'center',
  },
  suggestionLoading: {
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  suggestionText: {
    color: '#EE4D2D',
    fontSize: 12,
  },
});

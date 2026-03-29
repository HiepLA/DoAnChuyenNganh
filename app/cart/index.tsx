import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  StatusBar,
  Dimensions,
  Modal,
  Animated,
  Text,
  ActivityIndicator,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Swipeable, GestureHandlerRootView } from 'react-native-gesture-handler';

import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';
import { CartItem, useCart } from '@/contexts/CartContext';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getDetailsProduct, Product, ProductVariation } from '@/services/ProductService';

const PRIMARY_COLOR = '#0066FF';
const { width, height } = Dimensions.get('window');

const formatCurrency = (value: number) => `${value.toLocaleString('vi-VN')}đ`;

const buildOptions = (key: keyof ProductVariation, variations?: ProductVariation[]) => {
  if (!variations || variations.length === 0) return [];
  const values = variations
    .map((variation) => variation[key])
    .filter((value): value is string => Boolean(value));
  return Array.from(new Set(values));
};

export default function CartScreen() {
  const {
    items,
    selectedSubtotal,
    selectedItems,
    toggleItemSelection,
    selectAll,
    clearSelection,
    updateQuantity,
    removeItem,
    updateItemVariation,
    removeSelectedItems,
  } = useCart();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const router = useRouter();

  const allSelected = items.length > 0 && selectedItems.length === items.length;

  // --- Edit Variation State ---
  const [editingItem, setEditingItem] = useState<CartItem | null>(null);
  const [productDetails, setProductDetails] = useState<Product | null>(null);
  const [isLoadingProduct, setIsLoadingProduct] = useState(false);

  // Sheet State
  const [isSheetVisible, setIsSheetVisible] = useState(false);
  const slideAnim = useRef(new Animated.Value(height)).current;

  // Selection inside Sheet
  const [selectedSize, setSelectedSize] = useState<string | undefined>();
  const [selectedColor, setSelectedColor] = useState<string | undefined>();
  const [selectedMaterial, setSelectedMaterial] = useState<string | undefined>();

  // --- Edit Mode State (Delete Items) ---
  const [isEditing, setIsEditing] = useState(false);

  const handleCheckout = () => {
    if (!selectedItems.length) {
      Alert.alert('Thông báo', 'Vui lòng chọn ít nhất một sản phẩm để thanh toán.');
      return;
    }
    router.push('/cart/checkout');
  };

  const handleDeleteSelected = () => {
    if (!selectedItems.length) return;
    Alert.alert(
      'Xác nhận xóa',
      `Bạn có chắc chắn muốn xóa ${selectedItems.length} sản phẩm đã chọn?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: () => {
            removeSelectedItems();
            if (items.length - selectedItems.length === 0) {
              setIsEditing(false); // Exit edit mode if cart empty
            }
          }
        }
      ]
    );
  };

  const handleSelectAll = () => {
    if (allSelected) {
      clearSelection();
    } else {
      selectAll();
    }
  };

  // --- Variation Edit Logic ---
  const openEditSheet = async (item: CartItem) => {
    setEditingItem(item);
    setIsSheetVisible(true);
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      damping: 20,
      stiffness: 90,
    }).start();

    // Init selection from current item
    if (item.variation) {
      setSelectedSize(item.variation.size);
      setSelectedColor(item.variation.color);
      setSelectedMaterial(item.variation.material);
    } else {
      setSelectedSize(undefined);
      setSelectedColor(undefined);
      setSelectedMaterial(undefined);
    }

    // Load full product DTO
    setIsLoadingProduct(true);
    try {
      const res = await getDetailsProduct(item.productId);
      if (res.status === 'OK') {
        setProductDetails(res.data);
      }
    } catch (error) {
      console.error("Failed to load product details", error);
    } finally {
      setIsLoadingProduct(false);
    }
  };

  const closeSheet = () => {
    Animated.timing(slideAnim, {
      toValue: height,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      setIsSheetVisible(false);
      setEditingItem(null);
      setProductDetails(null);
    });
  };

  const variationOptions = useMemo(() => {
    if (!productDetails?.hasVariations) {
      return { sizes: [], colors: [], materials: [] };
    }
    return {
      sizes: buildOptions('size', productDetails.variations),
      colors: buildOptions('color', productDetails.variations),
      materials: buildOptions('material', productDetails.variations),
    };
  }, [productDetails]);

  const matchingVariation = useMemo(() => {
    if (!productDetails?.hasVariations || !productDetails.variations?.length) return undefined;
    return productDetails.variations.find((variation) => {
      const sizeMatch = !variationOptions.sizes.length || !selectedSize || variation.size === selectedSize;
      const colorMatch = !variationOptions.colors.length || !selectedColor || variation.color === selectedColor;
      const materialMatch = !variationOptions.materials.length || !selectedMaterial || variation.material === selectedMaterial;
      return sizeMatch && colorMatch && materialMatch;
    });
  }, [productDetails, selectedSize, selectedColor, selectedMaterial, variationOptions]);

  const handleConfirmVariation = () => {
    if (!editingItem || !productDetails) return;
    if (!matchingVariation) {
      Alert.alert("Thông báo", "Vui lòng chọn đầy đủ phân loại");
      return;
    }
    if (matchingVariation.stock <= 0) {
      Alert.alert("Thông báo", "Phân loại này đã hết hàng");
      return;
    }

    updateItemVariation(editingItem.id, productDetails, matchingVariation);
    closeSheet();
  };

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

  const renderCartItem = (itemId: string) => {
    const item = items.find((cartItem) => cartItem.id === itemId);
    if (!item) return null;

    const variationText = [
      item.variation?.size,
      item.variation?.color,
      item.variation?.material,
    ]
      .filter(Boolean)
      .join(' - ');

    const increase = () => {
      if (item.quantity >= item.stock) {
        Alert.alert('Thông báo', 'Số lượng bạn chọn đã đạt mức tối đa của sản phẩm này');
        return;
      }
      updateQuantity(item.id, item.quantity + 1);
    };

    const decrease = () => {
      if (item.quantity > 1) {
        updateQuantity(item.id, item.quantity - 1);
      } else {
        Alert.alert(
          'Xác nhận xóa',
          'Bạn có chắc muốn xóa sản phẩm này khỏi giỏ hàng?',
          [
            { text: 'Hủy', style: 'cancel' },
            { text: 'Xóa', style: 'destructive', onPress: () => removeItem(item.id) }
          ]
        );
      }
    };

    const renderRightActions = () => {
      return (
        <TouchableOpacity
          style={styles.swipedDeleteBtn}
          onPress={() => removeItem(item.id)}
        >
          <View style={styles.deleteActionContent}>
            <Ionicons name="trash-outline" size={24} color="#fff" />
            <Text style={styles.deleteActionText}>Xóa</Text>
          </View>
        </TouchableOpacity>
      );
    };

    const innerContent = (
      <View style={styles.cartItem}>
        <View style={styles.itemHeader} />
        <View style={styles.itemBody}>
          {/* Checkbox */}
          <TouchableOpacity
            style={styles.checkboxContainer}
            onPress={() => toggleItemSelection(item.id)}
          >
            <Ionicons
              name={item.selected ? 'checkbox' : 'square-outline'}
              size={22}
              color={item.selected ? PRIMARY_COLOR : '#CBD5E1'}
            />
          </TouchableOpacity>

          {/* Image */}
          <View style={styles.imageWrapper}>
            <Image
              source={{ uri: item.image }}
              style={styles.itemImage}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={200}
            />
          </View>

          {/* Content */}
          <View style={styles.itemContent}>
            <View>
              <ThemedText style={styles.itemName} numberOfLines={2}>{item.productName}</ThemedText>
              {variationText ? (
                <TouchableOpacity style={styles.variationTag} onPress={() => openEditSheet(item)}>
                  <ThemedText style={styles.variationText} numberOfLines={1}>Phân loại: {variationText}</ThemedText>
                  <Ionicons name="chevron-down" size={12} color="#64748B" />
                </TouchableOpacity>
              ) : null}
              <View style={styles.freeshipBadge}>
                <ThemedText style={styles.freeshipText}>Freeship Extra</ThemedText>
              </View>
            </View>

            <View style={styles.itemFooter}>
              <ThemedText style={styles.itemPrice}>{formatCurrency(item.price)}</ThemedText>

              <View style={styles.qtyControl}>
                <TouchableOpacity onPress={decrease} style={styles.qtyBtnLeft}>
                  <Ionicons name="remove" size={14} color="#334155" />
                </TouchableOpacity>
                <View style={styles.qtyInput}>
                  <ThemedText style={styles.qtyValue}>{item.quantity}</ThemedText>
                </View>
                <TouchableOpacity onPress={increase} style={styles.qtyBtnRight}>
                  <Ionicons name="add" size={14} color="#334155" />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Delete (only show if NOT Editing to avoid clutter, or maybe always show? In Shopee individual delete is hidden in Edit mode) */}
          {!isEditing && (
            <TouchableOpacity style={styles.deleteBtn} onPress={() => removeItem(item.id)}>
              <Ionicons name="close" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>
      </View>
    );

    if (isEditing) {
      return <View key={item.id}>{innerContent}</View>;
    }

    return (
      <Swipeable key={item.id} renderRightActions={renderRightActions} overshootRight={false}>
        {innerContent}
      </Swipeable>
    );
  };

  return (
    <GestureHandlerRootView style={[styles.container, { backgroundColor: '#F1F5F9' }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={{ padding: 4 }}>
            <Ionicons name="arrow-back" size={24} color="#1E293B" />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Giỏ hàng ({items.length})</ThemedText>
          <TouchableOpacity onPress={() => setIsEditing(!isEditing)} style={{ padding: 4 }}>
            <ThemedText style={[styles.headerEdit, { color: isEditing ? PRIMARY_COLOR : '#1E293B' }]}>
              {isEditing ? 'Xong' : 'Sửa'}
            </ThemedText>
          </TouchableOpacity>
        </View>
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyState}>
          <Image
            source={{ uri: 'https://cdn-icons-png.flaticon.com/512/11329/11329060.png' }}
            style={{ width: 120, height: 120, opacity: 0.8 }}
          />
          <ThemedText style={styles.emptyText}>Giỏ hàng của bạn còn trống</ThemedText>
          <TouchableOpacity
            style={styles.shopNowBtn}
            onPress={() => router.replace('/(tabs)')}
          >
            <ThemedText style={styles.shopNowText}>Mua ngay</ThemedText>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={{ height: 8 }} />
            {items.map((item) => renderCartItem(item.id))}
          </ScrollView>

          {/* Footer Bar */}
          <View style={styles.footer}>
            <View style={styles.footerRow}>
              <TouchableOpacity style={styles.footerSelectAll} onPress={handleSelectAll}>
                <Ionicons
                  name={allSelected ? 'checkbox' : 'square-outline'}
                  size={22}
                  color={allSelected ? PRIMARY_COLOR : '#CBD5E1'}
                />
                <ThemedText style={styles.footerSelectAllText}>Tất cả</ThemedText>
              </TouchableOpacity>

              {isEditing ? (
                <View style={{ flex: 1 }} /> // Spacer
              ) : (
                <View style={styles.footerTotalInfo}>
                  <View style={{ alignItems: 'flex-end' }}>
                    <ThemedText style={styles.totalValue}>{formatCurrency(selectedSubtotal)}</ThemedText>
                    <ThemedText style={styles.shippingText}>Tổng tiền hàng</ThemedText>
                  </View>
                </View>
              )}

              {isEditing ? (
                <TouchableOpacity
                  style={[styles.checkoutBtn, { backgroundColor: selectedItems.length > 0 ? '#EF4444' : '#94A3B8' }]}
                  onPress={handleDeleteSelected}
                  disabled={selectedItems.length === 0}
                >
                  <ThemedText style={styles.checkoutText}>Xóa ({selectedItems.length})</ThemedText>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.checkoutBtn, { backgroundColor: selectedItems.length > 0 ? PRIMARY_COLOR : '#94A3B8' }]}
                  onPress={handleCheckout}
                  disabled={selectedItems.length === 0}
                >
                  <ThemedText style={styles.checkoutText}>Mua hàng ({selectedItems.length})</ThemedText>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </>
      )}

      {/* Edit Variation Bottom Sheet */}
      <Modal
        visible={isSheetVisible}
        transparent
        animationType="none"
        onRequestClose={closeSheet}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.backdrop} onPress={closeSheet} activeOpacity={1} />
          <Animated.View style={[styles.bottomSheet, { transform: [{ translateY: slideAnim }] }]}>
            {isLoadingProduct ? (
              <View style={{ height: 300, justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size="large" color={PRIMARY_COLOR} />
              </View>
            ) : (
              <>
                <View style={styles.sheetHeader}>
                  <Image
                    source={{ uri: matchingVariation?.image || productDetails?.image }}
                    style={styles.sheetImage}
                    contentFit="contain"
                  />
                  <View style={styles.sheetInfo}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
                      <Text style={[styles.currencySymbol, { fontSize: 14, marginBottom: 4 }]}>₫</Text>
                      <Text style={styles.sheetPrice}>{(matchingVariation?.price || productDetails?.price || 0).toLocaleString('vi-VN')}</Text>
                    </View>
                    <Text style={styles.sheetStock}>Kho: {matchingVariation?.stock ?? productDetails?.countInStock ?? 0}</Text>
                  </View>
                  <TouchableOpacity onPress={closeSheet} style={styles.closeSheetBtn}>
                    <Ionicons name="close" size={24} color="#64748B" />
                  </TouchableOpacity>
                </View>

                <ScrollView contentContainerStyle={styles.sheetScroll}>
                  {productDetails?.hasVariations && (
                    <>
                      {renderOptionGroup('Màu sắc', variationOptions.colors, selectedColor, setSelectedColor)}
                      {renderOptionGroup('Kích cỡ', variationOptions.sizes, selectedSize, setSelectedSize)}
                      {renderOptionGroup('Chất liệu', variationOptions.materials, selectedMaterial, setSelectedMaterial)}
                    </>
                  )}
                </ScrollView>

                <View style={styles.sheetFooter}>
                  <TouchableOpacity
                    style={styles.confirmBtn}
                    onPress={handleConfirmVariation}
                  >
                    <Text style={styles.confirmBtnText}>Xác nhận</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </Animated.View>
        </View>
      </Modal>



    </GestureHandlerRootView >
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  // Header
  header: {
    backgroundColor: '#fff',
    paddingTop: 48,
    paddingBottom: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1E293B',
  },
  headerEdit: {
    fontSize: 16,
    color: '#1E293B',
    fontWeight: '500',
  },

  // Cart Item
  cartItem: {
    backgroundColor: '#fff',
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  itemHeader: {},
  itemBody: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  checkboxContainer: {
    paddingRight: 10,
    paddingTop: 24,
  },
  imageWrapper: {
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 4,
  },
  itemImage: {
    width: 80,
    height: 80,
  },
  itemContent: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'space-between',
    minHeight: 80,
  },
  itemName: {
    fontSize: 14,
    lineHeight: 20,
    color: '#1E293B',
    marginBottom: 4,
  },
  variationTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 6,
    gap: 4,
  },
  variationText: {
    fontSize: 11,
    color: '#64748B',
    maxWidth: 150,
  },
  freeshipBadge: {
    borderWidth: 1,
    borderColor: '#10B981',
    alignSelf: 'flex-start',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 2,
    marginBottom: 4,
  },
  freeshipText: {
    fontSize: 10,
    color: '#10B981',
    fontWeight: '600',
  },

  itemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 8,
  },
  itemPrice: {
    fontSize: 15,
    fontWeight: '700',
    color: PRIMARY_COLOR,
  },

  qtyControl: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 4,
  },
  qtyBtnLeft: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
  },
  qtyBtnRight: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: '#E2E8F0',
  },
  qtyInput: {
    width: 32,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyValue: {
    fontSize: 13,
    fontWeight: '600',
  },
  deleteBtn: {
    padding: 4,
  },
  // Swipe Action
  swipedDeleteBtn: {
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
    width: 80,
    height: '100%',
    marginBottom: 8, // match item margin
  },
  deleteActionContent: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  deleteActionText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },

  // List
  scrollContent: {
    paddingBottom: 100,
  },

  // Empty State
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    marginTop: -40,
  },
  emptyText: {
    fontSize: 16,
    color: '#64748B',
  },
  shopNowBtn: {
    backgroundColor: PRIMARY_COLOR,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 24,
  },
  shopNowText: {
    color: '#fff',
    fontWeight: '700',
  },

  // Footer bar
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingBottom: 24,
    paddingTop: 12,
    paddingHorizontal: 12,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerSelectAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footerSelectAllText: {
    fontSize: 14,
    color: '#64748B',
  },
  footerTotalInfo: {
    flex: 1,
    alignItems: 'flex-end',
    marginRight: 12,
  },
  shippingText: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '700',
    color: PRIMARY_COLOR,
  },
  checkoutBtn: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 24,
  },
  checkoutText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },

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
  currencySymbol: { fontSize: 16, color: PRIMARY_COLOR, fontWeight: '500', marginRight: 2 },
  sheetFooter: { padding: 16, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  confirmBtn: { height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: PRIMARY_COLOR },
  confirmBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});

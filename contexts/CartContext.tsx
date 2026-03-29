import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useRef,
  ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Product, ProductVariation } from '@/services/ProductService';
import { useAuth } from './AuthContext';
import { CartService } from '@/services/CartService';

export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  image?: string;
  price: number;
  quantity: number;
  stock: number;
  discount?: number;
  variation?: ProductVariation;
  selected: boolean;
}

export interface AddItemResult {
  id: string;
  success: boolean;
  reason?: 'out_of_stock' | 'max_quantity';
}

interface CartContextType {
  items: CartItem[];
  subtotal: number;
  selectedSubtotal: number;
  totalQuantity: number;
  selectedItems: CartItem[];
  addItem: (product: Product, quantity: number, variation?: ProductVariation) => AddItemResult;
  updateQuantity: (itemId: string, quantity: number) => void;
  removeItem: (itemId: string) => void;
  toggleItemSelection: (itemId: string) => void;
  selectAll: () => void;
  clearSelection: () => void;
  selectOnly: (itemId: string) => void;
  removeSelectedItems: () => void;
  clearCart: () => void;
  updateItemVariation: (oldItemId: string, product: Product, newVariation: ProductVariation) => void;
  buyNow: (product: Product, quantity: number, variation?: ProductVariation) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_KEY_PREFIX = '@walkzy_cart';

const buildVariationKey = (variation?: ProductVariation) => {
  if (!variation) return 'default';
  return (
    variation._id ||
    variation.sku ||
    `${variation.size || 'no-size'}_${variation.color || 'no-color'}_${variation.material || 'no-material'}`
  );
};

const buildItemId = (productId: string, variation?: ProductVariation) => {
  return `${productId}_${buildVariationKey(variation)}`;
};

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const { user, isLoading: isAuthLoading } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const storageKey = `@walkzy_cart_main`;

  // Ref to track previous user state for logout detection
  const prevUserRef = useRef(user);

  // Sync cart on login / Clear on logout
  useEffect(() => {
    if (!isAuthLoading && prevUserRef.current !== user) {
      if (user) {
        // Login: Sync local items to backend
        const mapItemToBackend = (item: CartItem) => ({
          product: item.productId,
          amount: item.quantity,
          variation: item.variation ? {
            color: item.variation.color,
            size: item.variation.size,
            material: item.variation.material,
            sku: item.variation.sku
          } : undefined,
          name: item.productName,
          image: item.image,
          price: item.price
        });

        const backendItems = items.map(mapItemToBackend);

        CartService.syncCart(backendItems).then(res => {
          if (res.status === 'OK' && res.data?.cartItems) {
            // Replace local items with backend items
            const mappedItems = res.data.cartItems.map((item: any) => {
              const productObj = item.product || {};
              const hasVariations = productObj.hasVariations || (productObj.variations && productObj.variations.length > 0);

              let variationStock = productObj.countInStock || 0;
              if (hasVariations && item.variation) {
                const matchingVariation = productObj.variations?.find((v: any) =>
                  v.color === item.variation.color &&
                  v.size === item.variation.size &&
                  v.material === item.variation.material
                );
                if (matchingVariation) {
                  variationStock = matchingVariation.stock ?? matchingVariation.countInStock ?? 0;
                }
              }

              return {
                id: buildItemId(productObj._id || item.product, item.variation),
                productId: productObj._id || item.product,
                productName: item.name || productObj.name,
                image: item.image || productObj.image,
                price: item.price || productObj.price,
                quantity: item.amount,
                stock: variationStock,
                variation: item.variation,
                selected: true
              };
            });
            setItems(mappedItems);
          }
        }).catch(e => console.error('Sync cart error:', e));
      } else {
        // Logout: Do NOT clear items, allow them to persist as guest cart
        // prevUserRef.current = user; // This is handled below
      }
    }
    prevUserRef.current = user;
  }, [user, isAuthLoading]); // Removed 'items' dependency to avoid loop. We sync CURRENT items on login event only.

  useEffect(() => {
    let isMounted = true;
    setIsHydrated(false);
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(storageKey);
        if (stored && isMounted) {
          const parsed: CartItem[] = JSON.parse(stored);
          const normalized = Array.isArray(parsed)
            ? parsed.map((item) => ({
              ...item,
              selected: item.selected ?? true,
            }))
            : [];
          setItems(normalized);
        } else if (isMounted) {
          setItems([]);
        }
      } catch (error) {
        console.error('Error hydrating cart:', error);
        if (isMounted) {
          setItems([]);
        }
      } finally {
        if (isMounted) {
          setIsHydrated(true);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [storageKey]);

  useEffect(() => {
    if (!isHydrated) return;
    AsyncStorage.setItem(storageKey, JSON.stringify(items)).catch((error) =>
      console.error('Error persisting cart:', error)
    );
  }, [items, storageKey, isHydrated]);

  const addItem = useCallback(
    (product: Product, quantity: number, variation?: ProductVariation): AddItemResult => {
      const itemId = buildItemId(product._id, variation);
      const image = product.image || product.images?.[0] || variation?.image;
      let result: AddItemResult = { id: itemId, success: false };

      if (user) {
        // API Call for Authenticated User
        const orderItem = {
          product: product._id,
          amount: quantity,
          variation: variation ? {
            color: variation.color,
            size: variation.size,
            material: variation.material,
            sku: variation.sku
          } : undefined,
          name: product.name,
          image: image,
          price: variation?.price ?? product.price
        };
        CartService.addToCart(orderItem).catch(e => console.error('API Add Cart Error', e));
      }

      setItems((current) => {
        const availableStock =
          variation?.stock ?? product.countInStock ?? (product.hasVariations ? 0 : quantity);

        if (availableStock <= 0) {
          result = { id: itemId, success: false, reason: 'out_of_stock' };
          return current;
        }

        const existingIndex = current.findIndex((item) => item.id === itemId);
        if (existingIndex >= 0) {
          const existing = current[existingIndex];
          const nextQuantity = Math.min(existing.quantity + quantity, availableStock);
          const limited = nextQuantity === existing.quantity;
          result = { id: itemId, success: !limited, reason: limited ? 'max_quantity' : undefined };

          if (limited) {
            return current;
          }

          const updatedItem: CartItem = {
            ...existing,
            quantity: nextQuantity,
            price: variation?.price ?? product.price,
            stock: availableStock,
            image,
            variation: variation || existing.variation,
            selected: true,
          };

          return [
            ...current.slice(0, existingIndex),
            updatedItem,
            ...current.slice(existingIndex + 1),
          ];
        }

        const safeQuantity = Math.min(quantity, availableStock);
        if (safeQuantity <= 0) {
          result = { id: itemId, success: false, reason: 'max_quantity' };
          return current;
        }

        const newItem: CartItem = {
          id: itemId,
          productId: product._id,
          productName: product.name,
          image,
          price: variation?.price ?? product.price,
          quantity: safeQuantity,
          stock: availableStock,
          discount: product.discount,
          variation,
          selected: true,
        };
        result = {
          id: itemId,
          success: true,
          reason: safeQuantity < quantity ? 'max_quantity' : undefined,
        };
        return [...current, newItem];
      });

      return result;
    },
    [user]
  );

  const updateQuantity = useCallback((itemId: string, quantity: number) => {
    // We need to find the item to get details for API call
    setItems((current) => {
      const mapped = current.map((item) => {
        if (item.id !== itemId) return item;

        if (user) {
          CartService.updateCartItem(item.productId, item.variation ? {
            color: item.variation.color,
            size: item.variation.size,
            material: item.variation.material,
            sku: item.variation.sku
          } : undefined, quantity).catch(e => console.error('API Update Cart Error', e));
        }

        const nextQuantity = Math.max(1, Math.min(quantity, item.stock || quantity));
        return { ...item, quantity: nextQuantity };
      });
      return mapped;
    });
  }, [user]);

  const removeItem = useCallback((itemId: string) => {
    setItems((current) => {
      const itemToRemove = current.find(i => i.id === itemId);
      if (itemToRemove && user) {
        CartService.deleteCartItem(itemToRemove.productId, itemToRemove.variation ? {
          color: itemToRemove.variation.color,
          size: itemToRemove.variation.size,
          material: itemToRemove.variation.material,
          sku: itemToRemove.variation.sku
        } : undefined).catch(e => console.error('API Delete Cart Error', e));
      }
      return current.filter((item) => item.id !== itemId)
    });
  }, [user]);

  const toggleItemSelection = useCallback((itemId: string) => {
    setItems((current) =>
      current.map((item) =>
        item.id === itemId ? { ...item, selected: !item.selected } : item
      )
    );
  }, []);

  const selectOnly = useCallback((itemId: string) => {
    setItems((current) =>
      current.map((item) => ({ ...item, selected: item.id === itemId }))
    );
  }, []);

  const selectAll = useCallback(() => {
    setItems((current) => current.map((item) => ({ ...item, selected: true })));
  }, []);

  const clearSelection = useCallback(() => {
    setItems((current) => current.map((item) => ({ ...item, selected: false })));
  }, []);

  const removeSelectedItems = useCallback(() => {
    setItems((current) => {
      if (user) {
        current.filter(item => item.selected).forEach(item => {
          CartService.deleteCartItem(item.productId, item.variation ? {
            color: item.variation.color,
            size: item.variation.size,
            material: item.variation.material,
            sku: item.variation.sku
          } : undefined).catch(e => console.error('API Delete Cart Error', e));
        });
      }
      return current.filter((item) => !item.selected);
    });
  }, [user]);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const updateItemVariation = useCallback(
    (oldItemId: string, product: Product, newVariation: ProductVariation) => {
      setItems((current) => {
        const oldItem = current.find((i) => i.id === oldItemId);
        if (!oldItem) return current;

        // 1. Remove old item
        const filtered = current.filter((i) => i.id !== oldItemId);

        // 2. Add as new item logic
        const newItemId = buildItemId(product._id, newVariation);
        const existingIndex = filtered.findIndex((i) => i.id === newItemId);

        const image = product.image || product.images?.[0] || newVariation.image;
        const price = newVariation.price ?? product.price; // Fallback to product price
        const stock = newVariation.stock ?? 0;

        if (existingIndex >= 0) {
          // Merge
          const existing = filtered[existingIndex];
          const mergedQty = existing.quantity + oldItem.quantity;
          const finalQty = Math.min(mergedQty, stock);

          const updatedExisting: CartItem = {
            ...existing,
            quantity: finalQty,
            stock,
            price,
            variation: newVariation,
            image,
            selected: true, // Auto select on merge
          };
          const result = [...filtered];
          result[existingIndex] = updatedExisting;
          return result;
        } else {
          // Create new
          const newItem: CartItem = {
            id: newItemId,
            productId: product._id,
            productName: product.name,
            image,
            price,
            quantity: Math.min(oldItem.quantity, stock),
            stock,
            discount: product.discount,
            variation: newVariation,
            selected: true,
          };
          return [...filtered, newItem];
        }
      });
      // TODO: Add API logic for variation update if needed (Delete Old + Add New)
    },
    []
  );

  const buyNow = useCallback(
    (product: Product, quantity: number, variation?: ProductVariation) => {
      const itemId = buildItemId(product._id, variation);
      const image = product.image || product.images?.[0] || variation?.image;

      setItems((current) => {
        const availableStock =
          variation?.stock ?? product.countInStock ?? (product.hasVariations ? 0 : 1);

        if (availableStock <= 0) return current;

        const safeQuantity = Math.min(quantity, availableStock);

        // Find if it exists to update it, while unselecting others
        let exists = false;
        const nextItems = current.map((item) => {
          if (item.id === itemId) {
            exists = true;
            return {
              ...item,
              quantity: safeQuantity, // Set to requested quantity for direct buy
              price: variation?.price ?? product.price,
              stock: availableStock,
              image,
              selected: true,
            };
          }
          return { ...item, selected: false };
        });

        if (!exists) {
          const newItem: CartItem = {
            id: itemId,
            productId: product._id,
            productName: product.name,
            image,
            price: variation?.price ?? product.price,
            quantity: safeQuantity,
            stock: availableStock,
            discount: product.discount,
            variation,
            selected: true,
          };
          return [...nextItems, newItem];
        }

        return nextItems;
      });
    },
    []
  );

  const subtotal = useMemo(
    () => items.reduce((acc, item) => acc + item.price * item.quantity, 0),
    [items]
  );

  const selectedItems = useMemo(
    () => items.filter((item) => item.selected),
    [items]
  );

  const selectedSubtotal = useMemo(
    () => selectedItems.reduce((acc, item) => acc + item.price * item.quantity, 0),
    [selectedItems]
  );

  const totalQuantity = useMemo(
    () => items.reduce((acc, item) => acc + item.quantity, 0),
    [items]
  );

  const value = useMemo<CartContextType>(
    () => ({
      items,
      subtotal,
      selectedSubtotal,
      totalQuantity,
      selectedItems,
      addItem,
      updateQuantity,
      removeItem,
      toggleItemSelection,
      selectAll,
      clearSelection,
      selectOnly,
      removeSelectedItems,
      clearCart,
      updateItemVariation,
      buyNow,
    }),
    [
      items,
      subtotal,
      selectedSubtotal,
      totalQuantity,
      selectedItems,
      addItem,
      updateQuantity,
      removeItem,
      toggleItemSelection,
      selectAll,
      clearSelection,
      selectOnly,
      removeSelectedItems,
      clearCart,
      updateItemVariation,
      buyNow,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};

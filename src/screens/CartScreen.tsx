import React, { useMemo, useCallback, useState } from 'react';
import {
  FlatList,
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { CartItem } from '../components/CartItem';
import {
  COLUMN_GAP,
  listColumnStyle,
  useGridColumns,
} from '../components/ProductListItem';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '../components/EmptyFlatlistComponent';
import { useAppSelector } from '../hooks/hooks';
import { PageHeader } from '../components/PageHeader';
import { useAppDataContext } from '../context/EventContext';
import { CurrencyDisplay } from '../components/CurrencyFormatter';
import { useTheme } from '../context/ThemeContext';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { fetchProductsByIdsFromLocalDb } from '../hooks/useSQLiteDb';
import { CustomButton } from '../assets/components/AppUIComponents';
import { ActionModal } from '../components/LogoutModal.tsx';

interface CartItemEntry {
  productId: string;
  quantity: number;
}
export const CartScreen = () => {
  const navigation = useNavigation<any>();
  const { colors } = useTheme();
  const currentUser = useAppSelector(state => state.user);
  const { handleCartItemToggle, handleClearCart, catalogSyncVersion } =
    useAppDataContext();
  const [clearCartModalVisible, setClearCartModalVisible] = useState(false);
  const [isClearingCart, setIsClearingCart] = useState(false);
  const [focusRefreshKey, setFocusRefreshKey] = useState(0);
  // The footer floats over the list, so the list ends below its real height.
  const [footerHeight, setFooterHeight] = useState(0);

  const confirmClearCart = async () => {
    try {
      setIsClearingCart(true);
      await handleClearCart();
    } finally {
      setIsClearingCart(false);
      setClearCartModalVisible(false);
    }
  };

  const cartData = useMemo<CartItemEntry[]>(() => {
    return currentUser?.cart ?? [];
  }, [currentUser?.cart]);

  const itemCount = cartData.length;
  const productDictionary = useMemo(() => {
    const map = new Map<string, any>();
    if (cartData.length === 0) return map;

    const products = fetchProductsByIdsFromLocalDb(
      cartData.map(item => item.productId),
    );

    products.forEach((item: any) => {
      if (item.productId) {
        map.set(item.productId, item);
      }
    });

    return map;
  }, [cartData, catalogSyncVersion, focusRefreshKey]);

  useFocusEffect(
    useCallback(() => {
      setFocusRefreshKey(previous => previous + 1);
    }, []),
  );

  const { totalPrice, containsInvalidItems } = useMemo(() => {
    let total = 0;
    let missingItemsFlag = false;

    cartData.forEach(item => {
      const product = productDictionary.get(item.productId);
      if (product) {
        const itemPrice = product.price ?? product.priceInPoints ?? 0;
        total += itemPrice * (item.quantity ?? 1);
      } else {
        missingItemsFlag = true;
      }
    });

    return { totalPrice: total, containsInvalidItems: missingItemsFlag };
  }, [cartData, productDictionary]);

  const handleRemoveItem = useCallback(
    (product: any) => {
      handleCartItemToggle(product);
    },
    [handleCartItemToggle],
  );

  // One column on phones, two side by side on wide screens.
  const columns = useGridColumns(1, 2, 380);
  const renderItem = useCallback(
    ({ item }: { item: CartItemEntry }) => {
      const productData = productDictionary.get(item.productId);
      if (!productData) {
        return (
          <View style={{ padding: 16 }}>
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        );
      }

      return (
        <CartItem
          cartEntry={item}
          product={productData}
          columns={columns}
          onRemove={() => handleRemoveItem(productData)}
        />
      );
    },
    [productDictionary, handleRemoveItem, columns],
  );

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <PageHeader
        title="My Cart"
        subtitle={`${itemCount} ${
          itemCount === 1 ? 'item' : 'items'
        } in your cart`}
        showBackButton={true}
        rightElement={
          itemCount > 0 ? (
            <CustomButton
              title="Clear Cart"
              onPress={() => setClearCartModalVisible(true)}
              style={styles.headerBtn}
            />
          ) : undefined
        }
      />

      <FlatList
        data={cartData}
        keyExtractor={item => item.productId}
        renderItem={renderItem}
        numColumns={columns}
        key={`cart-${columns}-columns`}
        columnWrapperStyle={columns > 1 ? styles.columnWrapper : undefined}
        contentContainerStyle={[
          styles.listContent,
          listColumnStyle,
          { paddingBottom: (itemCount > 0 ? footerHeight : 0) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        ListEmptyComponent={
          <EmptyState
            iconName="remove-shopping-cart"
            title="Your cart is empty"
            subtitle="Looks like you haven't added any listings yet."
          />
        }
      />

      {itemCount > 0 && (
        <View
          onLayout={e => setFooterHeight(e.nativeEvent.layout.height)}
          style={[
            styles.footer,
            { backgroundColor: colors.backgroundSecondary },
          ]}
        >
          <View style={[styles.footerInner, listColumnStyle]}>
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { color: colors.text }]}>
              Total Balance
            </Text>
            <CurrencyDisplay value={totalPrice} size="large" />
          </View>
          <CustomButton
            title={
              containsInvalidItems
                ? 'Contains Unavailable Items'
                : 'Proceed to Checkout'
            }
            style={[
              styles.checkoutBtn,
              containsInvalidItems && { opacity: 0.7 },
            ]}
            onPress={() => navigation.navigate('Checkout')}
            disabled={containsInvalidItems}
          />
          </View>
        </View>
      )}
      <ActionModal
        visible={clearCartModalVisible}
        onClose={() => {
          if (!isClearingCart) {
            setClearCartModalVisible(false);
          }
        }}
        onContinue={confirmClearCart}
        title="Clear Cart?"
        subtitle="Are you sure you want to remove all items from your cart? This action cannot be undone."
        continueText="Clear Cart"
        loading={isClearingCart}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerBtn: {
    paddingHorizontal: 8,
    height: 35,
    width: 'auto',
  },
  headerBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  listContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 15,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    padding: 15,
  },
  footerInner: { alignItems: 'center' },
  columnWrapper: { gap: COLUMN_GAP },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
    width: '100%',
  },
  totalLabel: { fontSize: 16, fontWeight: 'bold', flex: 1 },
  checkoutBtn: {
    paddingHorizontal: 15,
    marginTop: 10,
    height: 50,
    width: '100%',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

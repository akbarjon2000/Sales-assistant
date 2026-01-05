import { useBusiness } from '@/contexts/BusinessContext';
import { Product, SaleItem } from '@/types/business';
import { useAuth } from '@/contexts/AuthContext';
import { Calendar, Check, Edit2, Plus, Search, ShoppingCart, Trash2, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface SelectedProductItem {
  product: Product;
  quantity: number;
  unitPrice: number;
}

export default function SalesScreen() {
  const { products, sales, addSale, updateSale, deleteSale, isLoading } = useBusiness();
  const { role } = useAuth();
  const [modalVisible, setModalVisible] = useState(false);
  const [editingSaleId, setEditingSaleId] = useState<string | null>(null);
  const [selectedProducts, setSelectedProducts] = useState<SelectedProductItem[]>([]);
  const [showProductPicker, setShowProductPicker] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [productSearchQuery, setProductSearchQuery] = useState('');

  const filteredSales = useMemo(() => {
    if (!searchQuery.trim()) return sales || [];
    const query = searchQuery.toLowerCase();
    return (sales || []).filter(sale => 
      sale.items?.some(item => 
        item.brandName?.toLowerCase().includes(query) ||
        item.productName?.toLowerCase().includes(query)
      )
    );
  }, [sales, searchQuery]);

  const filteredProductsForModal = useMemo(() => {
    if (!productSearchQuery.trim()) return products || [];
    const query = productSearchQuery.toLowerCase();
    return (products || []).filter(product => 
      product.brandName?.toLowerCase().includes(query) ||
      product.itemName?.toLowerCase().includes(query)
    );
  }, [products, productSearchQuery]);

  const resetForm = () => {
    setSelectedProducts([]);
    setShowProductPicker(true);
    setProductSearchQuery('');
  };

  const openSaleModal = () => {
    if (role !== 'admin') {
      Alert.alert('Access Denied', 'Only admins can record sales');
      return;
    }
    resetForm();
    setEditingSaleId(null);
    setModalVisible(true);
  };

  const openEditModal = (saleId: string) => {
    if (role !== 'admin') {
      Alert.alert('Access Denied', 'Only admins can edit sales');
      return;
    }
    const sale = sales.find(s => s.id === saleId);
    if (!sale) return;

    const selectedItems: SelectedProductItem[] = [];
    const missingProducts: string[] = [];
    
    for (const item of sale.items) {
      const product = products.find(p => p.itemName === item.productName && p.brandName === item.brandName);
      if (product) {
        selectedItems.push({
          product,
          quantity: item.soldQuantity,
          unitPrice: item.unitPrice,
        });
      } else {
        missingProducts.push(`${item.brandName} - ${item.productName}`);
      }
    }
    
    setSelectedProducts(selectedItems);
    setEditingSaleId(saleId);
    setShowProductPicker(false);
    setModalVisible(true);
    
    if (missingProducts.length > 0) {
      setTimeout(() => {
        Alert.alert(
          'Note',
          `Some products are no longer in inventory and were removed:\n${missingProducts.join('\n')}`,
          [{ text: 'OK' }]
        );
      }, 100);
    }
  };

  const addProductToCart = (product: Product) => {
    const alreadySelected = selectedProducts.find(sp => sp.product.id === product.id);
    if (alreadySelected) {
      Alert.alert('Already Added', 'This product is already in the cart');
      return;
    }
    setSelectedProducts([...selectedProducts, {
      product,
      quantity: 1,
      unitPrice: product.unitPrice,
    }]);
  };

  const removeProductFromCart = (productId: string) => {
    setSelectedProducts(selectedProducts.filter(sp => sp.product.id !== productId));
  };

  const updateCartItemQuantity = (productId: string, quantity: string) => {
    const qty = parseInt(quantity) || 0;
    setSelectedProducts(selectedProducts.map(sp => 
      sp.product.id === productId ? { ...sp, quantity: qty } : sp
    ));
  };

  const updateCartItemPrice = (productId: string, price: string) => {
    const priceNum = parseFloat(price) || 0;
    setSelectedProducts(selectedProducts.map(sp => 
      sp.product.id === productId ? { ...sp, unitPrice: priceNum } : sp
    ));
  };

  const handleSubmit = async () => {
    if (selectedProducts.length === 0) {
      Alert.alert('Error', 'Please add at least one product');
      return;
    }

    const errors: string[] = [];

    for (const item of selectedProducts) {
      if (item.quantity <= 0) {
        errors.push(`${item.product.itemName}: Invalid quantity`);
      }
      if (item.unitPrice <= 0) {
        errors.push(`${item.product.itemName}: Invalid price`);
      }

      const availableStock = editingSaleId 
        ? (() => {
            const sale = sales.find(s => s.id === editingSaleId);
            const oldItem = sale?.items.find(i => i.productName === item.product.itemName && i.brandName === item.product.brandName);
            return item.product.quantity + (oldItem?.soldQuantity || 0);
          })()
        : item.product.quantity;

      if (item.quantity > availableStock) {
        errors.push(`${item.product.itemName}: Not enough stock (Available: ${availableStock})`);
      }
    }

    if (errors.length > 0) {
      Alert.alert(
        'Cannot Submit Sale',
        `Please fix the following issues:\n\n${errors.join('\n')}\n\nYou can remove out-of-stock items or adjust quantities.`,
        [{ text: 'OK' }]
      );
      return;
    }

    try {
      const saleItems: SaleItem[] = selectedProducts.map(item => {
        const totalPrice = item.quantity * item.unitPrice;
        const costPrice = item.product.unitPrice * item.quantity;
        const profit = totalPrice - costPrice;

        return {
          brandName: item.product.brandName,
          productName: item.product.itemName,
          soldQuantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice,
          profit,
        };
      });

      if (editingSaleId) {
        await updateSale(editingSaleId, saleItems);
        Alert.alert('Success', 'Sale updated successfully!');
      } else {
        await addSale(saleItems);
        Alert.alert('Success', 'Sale recorded successfully!');
      }

      setModalVisible(false);
      resetForm();
      setEditingSaleId(null);
    } catch (error) {
      console.error('Error saving sale:', error);
      Alert.alert('Error', 'Failed to save sale');
    }
  };

  const handleDeleteSale = (saleId: string) => {
    if (role !== 'admin') {
      Alert.alert('Access Denied', 'Only admins can delete sales');
      return;
    }
    const sale = sales.find(s => s.id === saleId);
    if (!sale) return;

    const itemsText = sale.items.map(item => `${item.brandName} - ${item.productName}`).join('\n');
    Alert.alert(
      'Delete Sale',
      `Are you sure you want to delete this sale?\n\n${itemsText}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSale(saleId);
              Alert.alert('Success', 'Sale deleted successfully!');
            } catch (error) {
              console.error('Error deleting sale:', error);
              Alert.alert('Error', 'Failed to delete sale');
            }
          },
        },
      ]
    );
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0EA5E9" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Sales</Text>
          <Text style={styles.subtitle}>{(sales || []).length} transactions</Text>
        </View>
        <Pressable style={styles.addButton} onPress={openSaleModal} disabled={role !== 'admin'}>
          <Text style={styles.addButtonText}>+ New Sale</Text>
        </Pressable>
      </View>

      <View style={styles.searchContainer}>
        <Search color="#9CA3AF" size={20} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by brand or product..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor="#9CA3AF"
        />
        {searchQuery.length > 0 && (
          <Pressable onPress={() => setSearchQuery('')}>
            <X color="#9CA3AF" size={20} />
          </Pressable>
        )}
      </View>

      {filteredSales.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            {searchQuery ? 'No sales found' : 'No sales yet'}
          </Text>
          <Text style={styles.emptySubtext}>
            {searchQuery ? 'Try a different search term' : 'Record your first sale to get started'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={[...filteredSales].reverse()}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.saleCard}>
              <View style={styles.saleHeader}>
                <View style={styles.dateContainer}>
                  <Calendar color="#6B7280" size={16} />
                  <Text style={styles.dateText}>{formatDate(item.date)}</Text>
                </View>
                <View
                  style={[
                    styles.profitBadge,
                    item.totalProfit >= 0
                      ? styles.profitPositive
                      : styles.profitNegative,
                  ]}
                >
                  <Text style={styles.profitText}>
                    ₩{(item.totalProfit || 0).toLocaleString('ko-KR', { maximumFractionDigits: 0 })} profit
                  </Text>
                </View>
              </View>

              <View style={styles.saleContent}>
                <Text style={styles.itemsCountLabel}>
                  {(item.items || []).length} {(item.items || []).length === 1 ? 'item' : 'items'}
                </Text>
                
                {(item.items || []).map((saleItem, idx) => (
                  <View key={idx} style={styles.saleItem}>
                    <View style={styles.saleItemHeader}>
                      <Text style={styles.brandName}>{saleItem.brandName}</Text>
                      <Text style={styles.itemProfit}>
                        +₩{(saleItem.profit || 0).toLocaleString('ko-KR', { maximumFractionDigits: 0 })}
                      </Text>
                    </View>
                    <Text style={styles.productName}>{saleItem.productName}</Text>
                    <View style={styles.saleItemDetails}>
                      <Text style={styles.saleItemDetail}>
                        {saleItem.soldQuantity || 0} × ₩{(saleItem.unitPrice || 0).toLocaleString('ko-KR', { maximumFractionDigits: 0 })}
                      </Text>
                      <Text style={styles.saleItemTotal}>
                        ₩{(saleItem.totalPrice || 0).toLocaleString('ko-KR', { maximumFractionDigits: 0 })}
                      </Text>
                    </View>
                  </View>
                ))}

                <View style={styles.saleTotalRow}>
                  <Text style={styles.saleTotalLabel}>Total:</Text>
                  <Text style={styles.saleTotalValue}>
                    ₩{(item.totalPrice || 0).toLocaleString('ko-KR', { maximumFractionDigits: 0 })}
                  </Text>
                </View>

                <View style={styles.cardActions}>
                  <Pressable
                    style={[styles.actionButton, styles.editButton, role !== 'admin' && styles.actionButtonDisabled]}
                    onPress={() => openEditModal(item.id)}
                    disabled={role !== 'admin'}
                  >
                    <Edit2 color={role === 'admin' ? '#0EA5E9' : '#9CA3AF'} size={18} />
                    <Text style={[styles.editButtonText, role !== 'admin' && { color: '#9CA3AF' }]}>Edit</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.actionButton, styles.deleteButton, role !== 'admin' && styles.actionButtonDisabled]}
                    onPress={() => handleDeleteSale(item.id)}
                    disabled={role !== 'admin'}
                  >
                    <Trash2 color={role === 'admin' ? '#EF4444' : '#9CA3AF'} size={18} />
                    <Text style={[styles.deleteButtonText, role !== 'admin' && { color: '#9CA3AF' }]}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          )}
        />
      )}

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setModalVisible(false);
          resetForm();
        }}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>{editingSaleId ? 'Edit Sale' : 'Record Sale'}</Text>

              <View>
                {selectedProducts.length > 0 && (
                  <View style={styles.cartSection}>
                    <View style={styles.cartHeader}>
                      <ShoppingCart color="#10B981" size={20} />
                      <Text style={styles.cartTitle}>Cart ({selectedProducts.length})</Text>
                    </View>
                    {selectedProducts.map((item) => {
                      const availableStock = editingSaleId 
                        ? (() => {
                            const sale = sales.find(s => s.id === editingSaleId);
                            const oldItem = sale?.items.find(i => i.productName === item.product.itemName && i.brandName === item.product.brandName);
                            return item.product.quantity + (oldItem?.soldQuantity || 0);
                          })()
                        : item.product.quantity;
                      const isOutOfStock = item.quantity > availableStock;
                      const hasInvalidQty = item.quantity <= 0;
                      const hasInvalidPrice = item.unitPrice <= 0;
                      const hasError = isOutOfStock || hasInvalidQty || hasInvalidPrice;

                      return (
                      <View key={item.product.id} style={[styles.cartItem, hasError && styles.cartItemError]}>
                        <View style={styles.cartItemHeader}>
                          <View style={styles.cartItemInfo}>
                            <Text style={styles.cartItemBrand}>{item.product.brandName}</Text>
                            <Text style={styles.cartItemName}>{item.product.itemName}</Text>
                            <Text style={[styles.cartItemStock, isOutOfStock && styles.cartItemStockError]}>
                              Stock: {availableStock} {isOutOfStock && '⚠️ Not enough!'}
                            </Text>
                          </View>
                          <Pressable onPress={() => removeProductFromCart(item.product.id)}>
                            <Trash2 color="#EF4444" size={20} />
                          </Pressable>
                        </View>
                        <View style={styles.cartItemInputs}>
                          <View style={styles.cartInputGroup}>
                            <Text style={styles.cartInputLabel}>Qty</Text>
                            <TextInput
                              style={styles.cartInput}
                              value={item.quantity.toString()}
                              onChangeText={(text) => updateCartItemQuantity(item.product.id, text)}
                              keyboardType="numeric"
                              placeholderTextColor="#9CA3AF"
                            />
                          </View>
                          <View style={styles.cartInputGroup}>
                            <Text style={styles.cartInputLabel}>Price (₩)</Text>
                            <TextInput
                              style={styles.cartInput}
                              value={item.unitPrice.toString()}
                              onChangeText={(text) => updateCartItemPrice(item.product.id, text)}
                              keyboardType="decimal-pad"
                              placeholderTextColor="#9CA3AF"
                            />
                          </View>
                        </View>
                        <View style={styles.cartItemTotal}>
                          <Text style={styles.cartItemTotalLabel}>Total:</Text>
                          <Text style={styles.cartItemTotalValue}>
                            ₩{((item.quantity || 0) * (item.unitPrice || 0)).toLocaleString('ko-KR', { maximumFractionDigits: 0 })}
                          </Text>
                        </View>
                        {hasError && (
                          <View style={styles.cartItemErrorBanner}>
                            <Text style={styles.cartItemErrorText}>
                              {isOutOfStock && `Not enough stock (${availableStock} available)`}
                              {hasInvalidQty && 'Invalid quantity'}
                              {hasInvalidPrice && 'Invalid price'}
                            </Text>
                          </View>
                        )}
                      </View>
                    );})}
                    <View style={styles.cartTotal}>
                      <Text style={styles.cartTotalLabel}>Grand Total:</Text>
                      <Text style={styles.cartTotalValue}>
                        ₩{selectedProducts.reduce((sum, item) => sum + ((item.quantity || 0) * (item.unitPrice || 0)), 0).toLocaleString('ko-KR', { maximumFractionDigits: 0 })}
                      </Text>
                    </View>
                  </View>
                )}

                <View style={styles.productPickerSection}>
                  <View style={styles.productPickerHeader}>
                    <Text style={styles.sectionTitle}>{editingSaleId ? 'Add More Products' : 'Add Products'}</Text>
                    {selectedProducts.length > 0 && (
                      <Pressable
                        style={styles.toggleButton}
                        onPress={() => setShowProductPicker(!showProductPicker)}
                      >
                        <Text style={styles.toggleButtonText}>
                          {showProductPicker ? 'Hide' : 'Show'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                  {showProductPicker && (
                    <>
                      <View style={styles.productSearchContainer}>
                        <Search color="#9CA3AF" size={20} />
                        <TextInput
                          style={styles.productSearchInput}
                          placeholder="Search products..."
                          value={productSearchQuery}
                          onChangeText={setProductSearchQuery}
                          placeholderTextColor="#9CA3AF"
                        />
                        {productSearchQuery.length > 0 && (
                          <Pressable onPress={() => setProductSearchQuery('')}>
                            <X color="#9CA3AF" size={20} />
                          </Pressable>
                        )}
                      </View>
                      {filteredProductsForModal.length === 0 ? (
                      <View style={styles.noProductsContainer}>
                        <Text style={styles.noProductsText}>
                          {productSearchQuery ? 'No products found' : 'No products available'}
                        </Text>
                        <Text style={styles.noProductsSubtext}>
                          {productSearchQuery ? 'Try a different search term' : 'Add products first to record sales'}
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.productList}>
                        {filteredProductsForModal.map((product) => {
                          const isAdded = selectedProducts.some(sp => sp.product.id === product.id);
                          return (
                            <Pressable
                              key={product.id}
                              style={[styles.productOption, isAdded && styles.productOptionDisabled]}
                              onPress={() => addProductToCart(product)}
                              disabled={isAdded}
                            >
                              <View style={styles.productOptionInfo}>
                                <Text style={styles.productOptionBrand}>
                                  {product.brandName}
                                </Text>
                                <Text style={styles.productOptionName}>
                                  {product.itemName}
                                </Text>
                                <Text style={styles.productOptionStock}>
                                  Stock: {product.quantity || 0} units
                                </Text>
                              </View>
                              <View style={styles.productOptionRight}>
                                <Text style={styles.productOptionPriceText}>
                                  ₩{(product.unitPrice || 0).toLocaleString('ko-KR', { maximumFractionDigits: 0 })}
                                </Text>
                                {isAdded ? (
                                  <Check color="#10B981" size={20} />
                                ) : (
                                  <Plus color="#10B981" size={20} />
                                )}
                              </View>
                            </Pressable>
                          );
                        })}
                        </View>
                      )}
                    </>
                  )}
                </View>

                <View style={styles.modalButtons}>
                  <Pressable
                    style={[styles.modalButton, styles.cancelButton]}
                    onPress={() => {
                      setModalVisible(false);
                      resetForm();
                      setEditingSaleId(null);
                    }}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.modalButton, styles.submitButton, selectedProducts.length === 0 && styles.submitButtonDisabled]}
                    onPress={handleSubmit}
                    disabled={selectedProducts.length === 0}
                  >
                    <Check color="#FFFFFF" size={20} />
                    <Text style={styles.submitButtonText}>{editingSaleId ? 'Update Sale' : 'Record Sale'}</Text>
                  </Pressable>
                </View>
              </View>
            </ScrollView>
          </View>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingBottom: 16,
  },
  title: {
    fontSize: 32,
    fontWeight: '700' as const,
    color: '#111827',
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 2,
  },
  addButton: {
    backgroundColor: '#10B981',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700' as const,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#111827',
    padding: 0,
  },
  listContent: {
    padding: 20,
    paddingTop: 0,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600' as const,
    color: '#6B7280',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
  },
  saleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  saleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateText: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500' as const,
  },
  profitBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  profitPositive: {
    backgroundColor: '#D1FAE5',
  },
  profitNegative: {
    backgroundColor: '#FEE2E2',
  },
  profitText: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: '#065F46',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  actionButtonDisabled: {
    opacity: 0.5,
  },
  editButton: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: '#0EA5E9',
  },
  deleteButton: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  deleteButtonText: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: '#EF4444',
  },
  saleContent: {
    gap: 4,
  },
  itemsCountLabel: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  saleItem: {
    backgroundColor: '#F9FAFB',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  saleItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  brandName: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: '#10B981',
  },
  itemProfit: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: '#059669',
  },
  productName: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#111827',
    marginBottom: 6,
  },
  saleItemDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  saleItemDetail: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500' as const,
  },
  saleItemTotal: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: '#111827',
  },
  saleTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    marginTop: 4,
    borderTopWidth: 2,
    borderTopColor: '#E5E7EB',
  },
  saleTotalLabel: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#6B7280',
  },
  saleTotalValue: {
    fontSize: 20,
    fontWeight: '700' as const,
    color: '#10B981',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '90%',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '700' as const,
    color: '#111827',
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600' as const,
    color: '#111827',
  },
  productList: {
    gap: 12,
  },
  productOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  productOptionDisabled: {
    opacity: 0.5,
  },
  productOptionInfo: {
    flex: 1,
  },
  productOptionBrand: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: '#0EA5E9',
    marginBottom: 2,
  },
  productOptionName: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#111827',
    marginBottom: 4,
  },
  productOptionStock: {
    fontSize: 12,
    color: '#6B7280',
  },
  productOptionRight: {
    alignItems: 'flex-end',
    gap: 8,
  },
  productOptionPriceText: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: '#111827',
  },
  noProductsContainer: {
    padding: 40,
    alignItems: 'center',
  },
  noProductsText: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: '#6B7280',
    marginBottom: 8,
  },
  noProductsSubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  modalButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  cancelButton: {
    backgroundColor: '#F3F4F6',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: '#6B7280',
  },
  submitButton: {
    backgroundColor: '#10B981',
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: '#FFFFFF',
  },
  cartSection: {
    marginBottom: 24,
  },
  cartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  cartTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: '#111827',
  },
  cartItem: {
    backgroundColor: '#F0F9FF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  cartItemError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 2,
  },
  cartItemStockError: {
    color: '#DC2626',
    fontWeight: '700' as const,
  },
  cartItemErrorBanner: {
    backgroundColor: '#FEE2E2',
    padding: 8,
    borderRadius: 6,
    marginTop: 8,
  },
  cartItemErrorText: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: '#DC2626',
    textAlign: 'center',
  },
  cartItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  cartItemInfo: {
    flex: 1,
  },
  cartItemBrand: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: '#0EA5E9',
    marginBottom: 2,
  },
  cartItemName: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#111827',
    marginBottom: 4,
  },
  cartItemStock: {
    fontSize: 12,
    color: '#6B7280',
  },
  cartItemInputs: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  cartInputGroup: {
    flex: 1,
  },
  cartInputLabel: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: '#6B7280',
    marginBottom: 4,
  },
  cartInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    fontWeight: '600' as const,
    color: '#111827',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cartItemTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#BAE6FD',
  },
  cartItemTotalLabel: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: '#6B7280',
  },
  cartItemTotalValue: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#0EA5E9',
  },
  cartTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#10B981',
    padding: 16,
    borderRadius: 12,
    marginTop: 8,
  },
  cartTotalLabel: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#FFFFFF',
  },
  cartTotalValue: {
    fontSize: 20,
    fontWeight: '700' as const,
    color: '#FFFFFF',
  },
  productPickerSection: {
    marginBottom: 24,
  },
  productPickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  toggleButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  toggleButtonText: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: '#6B7280',
  },
  productSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginBottom: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 12,
  },
  productSearchInput: {
    flex: 1,
    fontSize: 16,
    color: '#111827',
    padding: 0,
  },
});

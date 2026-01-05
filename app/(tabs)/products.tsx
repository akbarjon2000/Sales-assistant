import { useBusiness } from '@/contexts/BusinessContext';
import { useExchangeRate } from '@/hooks/useExchangeRate';
import { useAuth } from '@/contexts/AuthContext';
import { Product } from '@/types/business';
import { Edit2, Plus, Search, Trash2, X } from 'lucide-react-native';
import React, { useState } from 'react';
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

export default function ProductsScreen() {
  const { products, addProduct, updateProduct, deleteProduct, isLoading } =
    useBusiness();
  const { rate: exchangeRate } = useExchangeRate();
  const { role } = useAuth();
  const [modalVisible, setModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState({
    brandName: '',
    itemName: '',
    quantity: '',
    unitPrice: '',
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'low' | 'out'>('all');

  const filteredProducts = React.useMemo(() => {
    let filtered = products || [];
    
    if (filter === 'low') {
      filtered = filtered.filter(p => p.quantity > 0 && p.quantity < 10);
    } else if (filter === 'out') {
      filtered = filtered.filter(p => p.quantity === 0);
    }
    
    if (!searchQuery.trim()) return filtered;
    const query = searchQuery.toLowerCase();
    return filtered.filter(product => 
      product.brandName?.toLowerCase().includes(query) ||
      product.itemName?.toLowerCase().includes(query)
    );
  }, [products, searchQuery, filter]);

  const resetForm = () => {
    setFormData({
      brandName: '',
      itemName: '',
      quantity: '',
      unitPrice: '',
    });
    setEditingProduct(null);
  };

  const openAddModal = () => {
    if (role !== 'admin') {
      Alert.alert('Access Denied', 'Only admins can add products');
      return;
    }
    resetForm();
    setModalVisible(true);
  };

  const openEditModal = (product: Product) => {
    if (role !== 'admin') {
      Alert.alert('Access Denied', 'Only admins can edit products');
      return;
    }
    setEditingProduct(product);
    setFormData({
      brandName: product.brandName,
      itemName: product.itemName,
      quantity: product.quantity.toString(),
      unitPrice: product.unitPrice.toString(),
    });
    setModalVisible(true);
  };

  const handleSubmit = async () => {
    if (
      !formData.brandName ||
      !formData.itemName ||
      !formData.quantity ||
      !formData.unitPrice
    ) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }

    const quantity = parseInt(formData.quantity);
    const unitPrice = parseFloat(formData.unitPrice);

    if (isNaN(quantity) || isNaN(unitPrice) || quantity < 0 || unitPrice <= 0) {
      Alert.alert('Error', 'Please enter valid numbers');
      return;
    }

    if (editingProduct) {
      await updateProduct(editingProduct.id, {
        brandName: formData.brandName,
        itemName: formData.itemName,
        quantity,
        unitPrice,
      });
    } else {
      await addProduct({
        brandName: formData.brandName,
        itemName: formData.itemName,
        quantity,
        unitPrice,
      });
    }

    setModalVisible(false);
    resetForm();
  };

  const getStockStatus = (quantity: number) => {
    if (quantity === 0) {
      return { label: 'Out of Stock', color: '#EF4444', bgColor: '#FEE2E2' };
    } else if (quantity < 10) {
      return { label: 'Low Stock', color: '#F59E0B', bgColor: '#FEF3C7' };
    } else {
      return { label: 'In Stock', color: '#10B981', bgColor: '#D1FAE5' };
    }
  };

  const handleDelete = (product: Product) => {
    if (role !== 'admin') {
      Alert.alert('Access Denied', 'Only admins can delete products');
      return;
    }
    Alert.alert(
      'Delete Product',
      `Are you sure you want to delete ${product.itemName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteProduct(product.id),
        },
      ]
    );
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
          <Text style={styles.title}>Products</Text>
          <Text style={styles.subtitle}>{(products || []).length} items</Text>
        </View>
        <Pressable style={styles.addButton} onPress={openAddModal} disabled={role !== 'admin'}>
          <Plus color="#FFFFFF" size={24} />
        </Pressable>
      </View>

      <View style={styles.searchContainer}>
        <Search color="#9CA3AF" size={20} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by brand or item name..."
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

      <View style={styles.filterContainer}>
        <Pressable
          style={[styles.filterButton, filter === 'all' && styles.filterButtonActive]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>All</Text>
        </Pressable>
        <Pressable
          style={[styles.filterButton, filter === 'low' && styles.filterButtonActive]}
          onPress={() => setFilter('low')}
        >
          <Text style={[styles.filterText, filter === 'low' && styles.filterTextActive]}>Low Stock</Text>
        </Pressable>
        <Pressable
          style={[styles.filterButton, filter === 'out' && styles.filterButtonActive]}
          onPress={() => setFilter('out')}
        >
          <Text style={[styles.filterText, filter === 'out' && styles.filterTextActive]}>Out of Stock</Text>
        </Pressable>
      </View>

      {filteredProducts.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            {searchQuery ? 'No products found' : 'No products yet'}
          </Text>
          <Text style={styles.emptySubtext}>
            {searchQuery ? 'Try a different search term' : 'Add your first product to get started'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const stockStatus = getStockStatus(item.quantity);
            return (
            <View style={[styles.productCard, { borderLeftWidth: 4, borderLeftColor: stockStatus.color }]}>
              <View style={styles.productHeader}>
                <View style={styles.productInfo}>
                  <Text style={styles.brandName}>{item.brandName}</Text>
                  <Text style={styles.itemName}>{item.itemName}</Text>
                </View>
                <View style={styles.actions}>
                  <Pressable
                    style={[styles.actionButton, role !== 'admin' && styles.actionButtonDisabled]}
                    onPress={() => openEditModal(item)}
                    disabled={role !== 'admin'}
                  >
                    <Edit2 color={role === 'admin' ? '#0EA5E9' : '#9CA3AF'} size={20} />
                  </Pressable>
                  <Pressable
                    style={[styles.actionButton, role !== 'admin' && styles.actionButtonDisabled]}
                    onPress={() => handleDelete(item)}
                    disabled={role !== 'admin'}
                  >
                    <Trash2 color={role === 'admin' ? '#EF4444' : '#9CA3AF'} size={20} />
                  </Pressable>
                </View>
              </View>

              <View style={styles.productDetails}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Quantity:</Text>
                  <View style={styles.quantityContainer}>
                    <Text style={styles.detailValue}>{item.quantity}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: stockStatus.bgColor }]}>
                      <Text style={[styles.statusText, { color: stockStatus.color }]}>
                        {stockStatus.label}
                      </Text>
                    </View>
                  </View>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Unit Price:</Text>
                  <Text style={styles.detailValue}>
                    ₩{item.unitPrice.toLocaleString('ko-KR', { maximumFractionDigits: 0 })}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Total Price:</Text>
                  <Text style={[styles.detailValue, styles.totalPrice]}>
                    ₩{item.totalPrice.toLocaleString('ko-KR', { maximumFractionDigits: 0 })}
                  </Text>
                </View>
              </View>
            </View>
            );
          }}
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
            <ScrollView>
              <Text style={styles.modalTitle}>
                {editingProduct ? 'Edit Product' : 'Add Product'}
              </Text>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Brand Name</Text>
                <TextInput
                  style={styles.input}
                  value={formData.brandName}
                  onChangeText={(text) =>
                    setFormData({ ...formData, brandName: text })
                  }
                  placeholder="e.g., L'Oréal"
                  placeholderTextColor="#9CA3AF"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Item Name</Text>
                <TextInput
                  style={styles.input}
                  value={formData.itemName}
                  onChangeText={(text) =>
                    setFormData({ ...formData, itemName: text })
                  }
                  placeholder="e.g., Revitalift Cream"
                  placeholderTextColor="#9CA3AF"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Quantity</Text>
                <TextInput
                  style={styles.input}
                  value={formData.quantity}
                  onChangeText={(text) =>
                    setFormData({ ...formData, quantity: text })
                  }
                  placeholder="e.g., 50"
                  keyboardType="numeric"
                  placeholderTextColor="#9CA3AF"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Unit Price (₩)</Text>
                <TextInput
                  style={styles.input}
                  value={formData.unitPrice}
                  onChangeText={(text) =>
                    setFormData({ ...formData, unitPrice: text })
                  }
                  placeholder="e.g., 20000"
                  keyboardType="decimal-pad"
                  placeholderTextColor="#9CA3AF"
                />
                {formData.unitPrice && !isNaN(parseFloat(formData.unitPrice)) && (
                  <Text style={styles.helperText}>
                    ≈ ${(parseFloat(formData.unitPrice) / exchangeRate).toFixed(2)} USD
                  </Text>
                )}
              </View>

              <View style={styles.modalButtons}>
                <Pressable
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={() => {
                    setModalVisible(false);
                    resetForm();
                  }}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.modalButton, styles.submitButton]}
                  onPress={handleSubmit}
                >
                  <Text style={styles.submitButtonText}>
                    {editingProduct ? 'Update' : 'Add'}
                  </Text>
                </Pressable>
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
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 2,
  },
  addButton: {
    backgroundColor: '#0EA5E9',
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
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
  productCard: {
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
  productHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  productInfo: {
    flex: 1,
  },
  brandName: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: '#0EA5E9',
    marginBottom: 4,
  },
  itemName: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: '#111827',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtonDisabled: {
    opacity: 0.5,
  },
  productDetails: {
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 12,
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500' as const,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: '#111827',
  },
  totalPrice: {
    fontSize: 16,
    color: '#0EA5E9',
  },
  quantityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700' as const,
    textTransform: 'uppercase',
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
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#111827',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  helperText: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 6,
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
    backgroundColor: '#0EA5E9',
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: '#FFFFFF',
  },
  filterContainer: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filterButtonActive: {
    backgroundColor: '#0EA5E9',
    borderColor: '#0EA5E9',
  },
  filterText: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: '#6B7280',
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
});

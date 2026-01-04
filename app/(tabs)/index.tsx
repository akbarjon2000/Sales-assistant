import { useBusiness } from '@/contexts/BusinessContext';
import { useExchangeRate } from '@/hooks/useExchangeRate';
import { useAuth } from '@/contexts/AuthContext';
import { Building2, Edit3, Package, ShoppingBag, TrendingUp, Wallet } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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

export default function HomeScreen() {
  const { getStats, updateCash, isLoading } = useBusiness();
  const { role } = useAuth();
  const { rate: exchangeRate, isLoading: isRateLoading } = useExchangeRate();
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editAmount, setEditAmount] = useState('');

  if (isLoading || isRateLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366F1" />
      </View>
    );
  }

  const stats = getStats();
  const safeExchangeRate = exchangeRate || 1300;
  const cashInUSD = (stats.cashInHand || 0) / safeExchangeRate;
  const totalValueInUSD = ((stats.cashInHand || 0) + (stats.totalStockValue || 0)) / safeExchangeRate;
  const monthlyProfitInUSD = (stats.monthlyProfit || 0) / safeExchangeRate;
  const stockValueInUSD = (stats.totalStockValue || 0) / safeExchangeRate;

  const openEditModal = () => {
    if (role !== 'admin') {
      Alert.alert('Access Denied', 'Only admins can edit cash amount');
      return;
    }
    setEditAmount((stats.cashInHand || 0).toString());
    setEditModalVisible(true);
  };

  const handleUpdateCash = async () => {
    const amount = parseFloat(editAmount);
    if (isNaN(amount) || amount < 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }
    await updateCash(amount);
    setEditModalVisible(false);
    Alert.alert('Success', 'Cash amount updated successfully!');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Dashboard</Text>
            <Text style={styles.subtitle}>Cosmetics Wholesale</Text>
          </View>
          {!isRateLoading && (
            <View style={styles.exchangeRateCard}>
              <Text style={styles.exchangeLabel}>USD/KRW</Text>
              <Text style={styles.exchangeValue}>₩{exchangeRate.toFixed(2)}</Text>
            </View>
          )}
        </View>

        <View style={styles.statsGrid}>
          <Pressable 
            style={[styles.statCard, styles.primaryCard]}
            onPress={role === 'admin' ? openEditModal : undefined}
          >
            <View style={styles.cardHeader}>
              <View style={styles.iconCircle}>
                <Wallet color="#6366F1" size={24} />
              </View>
              <Pressable style={styles.editButton} onPress={openEditModal}>
                <Edit3 color="#6366F1" size={16} />
              </Pressable>
            </View>
            <Text style={styles.cardLabel}>Cash in Card</Text>
            <Text style={styles.cardValueLarge}>₩{(stats.cashInHand || 0).toLocaleString('ko-KR', { maximumFractionDigits: 0 })}</Text>
            <Text style={styles.cardSubtext}>${cashInUSD.toFixed(2)} USD</Text>
          </Pressable>

          <View style={styles.statCard}>
            <View style={styles.cardHeader}>
              <View style={[styles.iconCircle, { backgroundColor: '#ECFDF5' }]}>
                <TrendingUp color="#10B981" size={24} />
              </View>
            </View>
            <Text style={styles.cardLabel}>Total Value</Text>
            <Text style={styles.cardValue}>₩{((stats.cashInHand || 0) + (stats.totalStockValue || 0)).toLocaleString('ko-KR', { maximumFractionDigits: 0 })}</Text>
            <Text style={styles.cardSubtext}>${totalValueInUSD.toFixed(2)} USD</Text>
          </View>

          <View style={styles.statCard}>
            <View style={styles.cardHeader}>
              <View style={[styles.iconCircle, { backgroundColor: '#FEF3C7' }]}>
                <ShoppingBag color="#F59E0B" size={24} />
              </View>
            </View>
            <Text style={styles.cardLabel}>Monthly Profit</Text>
            <Text style={styles.cardValue}>₩{(stats.monthlyProfit || 0).toLocaleString('ko-KR', { maximumFractionDigits: 0 })}</Text>
            <Text style={styles.cardSubtext}>${monthlyProfitInUSD.toFixed(2)} USD</Text>
          </View>

          <View style={styles.statCard}>
            <View style={styles.cardHeader}>
              <View style={[styles.iconCircle, { backgroundColor: '#EDE9FE' }]}>
                <Package color="#8B5CF6" size={24} />
              </View>
            </View>
            <Text style={styles.cardLabel}>Inventory</Text>
            <View style={styles.inventoryGrid}>
              <View style={styles.inventoryItem}>
                <Text style={styles.inventoryCount}>{stats.totalBrands || 0}</Text>
                <Text style={styles.inventoryLabel}>Brands</Text>
              </View>
              <View style={styles.inventoryDivider} />
              <View style={styles.inventoryItem}>
                <Text style={styles.inventoryCount}>{stats.totalProducts || 0}</Text>
                <Text style={styles.inventoryLabel}>Products</Text>
              </View>
              <View style={styles.inventoryDivider} />
              <View style={styles.inventoryItem}>
                <Text style={styles.inventoryCount}>{stats.totalQuantity || 0}</Text>
                <Text style={styles.inventoryLabel}>Units</Text>
              </View>
            </View>
          </View>

          <View style={styles.statCard}>
            <View style={styles.cardHeader}>
              <View style={[styles.iconCircle, { backgroundColor: '#DBEAFE' }]}>
                <Building2 color="#3B82F6" size={24} />
              </View>
            </View>
            <Text style={styles.cardLabel}>Stock Value</Text>
            <Text style={styles.cardValue}>₩{(stats.totalStockValue || 0).toLocaleString('ko-KR', { maximumFractionDigits: 0 })}</Text>
            <Text style={styles.cardSubtext}>${stockValueInUSD.toFixed(2)} USD</Text>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={editModalVisible}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setEditModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Update Cash Amount</Text>
            <Text style={styles.modalSubtitle}>Enter the new cash amount in KRW</Text>
            
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Amount (₩)</Text>
              <TextInput
                style={styles.input}
                value={editAmount}
                onChangeText={setEditAmount}
                placeholder="0"
                keyboardType="decimal-pad"
                placeholderTextColor="#9CA3AF"
                autoFocus
              />
              {editAmount && !isNaN(parseFloat(editAmount)) && (
                <Text style={styles.convertedAmount}>
                  ≈ ${(parseFloat(editAmount) / (exchangeRate || 1300)).toFixed(2)} USD
                </Text>
              )}
            </View>

            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setEditModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalButton, styles.submitButton]}
                onPress={handleUpdateCash}
              >
                <Text style={styles.submitButtonText}>Update</Text>
              </Pressable>
            </View>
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
    backgroundColor: '#F8FAFC',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  title: {
    fontSize: 34,
    fontWeight: '700' as const,
    color: '#0F172A',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
    color: '#64748B',
    fontWeight: '500' as const,
  },
  exchangeRateCard: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'flex-end',
  },
  exchangeLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600' as const,
    marginBottom: 2,
  },
  exchangeValue: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: '#0F172A',
  },
  statsGrid: {
    gap: 14,
  },
  statCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  primaryCard: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    borderWidth: 2,
    borderColor: '#E0E7FF',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardLabel: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600' as const,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  cardValueLarge: {
    fontSize: 32,
    fontWeight: '700' as const,
    color: '#0F172A',
    marginBottom: 6,
  },
  cardValue: {
    fontSize: 26,
    fontWeight: '700' as const,
    color: '#0F172A',
    marginBottom: 6,
  },
  cardSubtext: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '500' as const,
  },
  inventoryGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  inventoryItem: {
    flex: 1,
    alignItems: 'center',
  },
  inventoryCount: {
    fontSize: 32,
    fontWeight: '700' as const,
    color: '#0F172A',
    marginBottom: 4,
  },
  inventoryLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600' as const,
  },
  inventoryDivider: {
    width: 1,
    height: 40,
    backgroundColor: '#E2E8F0',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '700' as const,
    color: '#0F172A',
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 24,
  },
  inputContainer: {
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: '#475569',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    fontSize: 18,
    fontWeight: '600' as const,
    color: '#0F172A',
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  convertedAmount: {
    fontSize: 14,
    color: '#6366F1',
    fontWeight: '600' as const,
    marginTop: 8,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#F1F5F9',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: '#64748B',
  },
  submitButton: {
    backgroundColor: '#6366F1',
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: '#FFFFFF',
  },
});

import { useBusiness } from '@/contexts/BusinessContext';
import { useExchangeRate } from '@/hooks/useExchangeRate';
import { useAuth } from '@/contexts/AuthContext';
import { Expense } from '@/types/business';
import { Calendar, DollarSign, Edit2, Plus, Trash2 } from 'lucide-react-native';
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

const CATEGORIES = ['Rent', 'Utilities', 'Salaries', 'Marketing', 'Supplies', 'Transport', 'Other'];

export default function ExpensesScreen() {
  const { expenses, addExpense, updateExpense, deleteExpense, isLoading } = useBusiness();
  const { rate: exchangeRate, isLoading: isRateLoading } = useExchangeRate();
  const { role } = useAuth();
  const [modalVisible, setModalVisible] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [formData, setFormData] = useState({
    description: '',
    amount: '',
    category: 'Other',
  });

  const resetForm = () => {
    setFormData({
      description: '',
      amount: '',
      category: 'Other',
    });
    setEditingExpense(null);
  };

  const openAddModal = () => {
    if (role !== 'admin') {
      Alert.alert('Access Denied', 'Only admins can add expenses');
      return;
    }
    resetForm();
    setModalVisible(true);
  };

  const openEditModal = (expense: Expense) => {
    if (role !== 'admin') {
      Alert.alert('Access Denied', 'Only admins can edit expenses');
      return;
    }
    setEditingExpense(expense);
    setFormData({
      description: expense.description,
      amount: expense.amount.toString(),
      category: expense.category,
    });
    setModalVisible(true);
  };

  const handleSubmit = async () => {
    if (!formData.description || !formData.amount) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }

    const amount = parseFloat(formData.amount);

    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }

    if (editingExpense) {
      await updateExpense(editingExpense.id, {
        description: formData.description,
        amount,
        category: formData.category,
      });
    } else {
      await addExpense({
        description: formData.description,
        amount,
        category: formData.category,
        date: new Date().toISOString(),
      });
    }

    setModalVisible(false);
    resetForm();
  };

  const handleDelete = (expense: Expense) => {
    if (role !== 'admin') {
      Alert.alert('Access Denied', 'Only admins can delete expenses');
      return;
    }
    Alert.alert(
      'Delete Expense',
      `Are you sure you want to delete this expense?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteExpense(expense.id),
        },
      ]
    );
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, { bg: string; text: string }> = {
      Rent: { bg: '#DBEAFE', text: '#1E40AF' },
      Utilities: { bg: '#FEF3C7', text: '#92400E' },
      Salaries: { bg: '#D1FAE5', text: '#065F46' },
      Marketing: { bg: '#FCE7F3', text: '#9F1239' },
      Supplies: { bg: '#E0E7FF', text: '#3730A3' },
      Transport: { bg: '#FED7AA', text: '#9A3412' },
      Other: { bg: '#F3F4F6', text: '#374151' },
    };
    return colors[category] || colors.Other;
  };

  const totalExpenses = expenses.reduce((sum, expense) => sum + (expense.amount || 0), 0);

  if (isLoading || isRateLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#EF4444" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Expenses</Text>
          <Text style={styles.subtitle}>
            Total: ₩{totalExpenses.toLocaleString('ko-KR', { maximumFractionDigits: 0 })}
          </Text>
        </View>
        <Pressable style={styles.addButton} onPress={openAddModal} disabled={role !== 'admin'}>
          <Plus color="#FFFFFF" size={24} />
        </Pressable>
      </View>

      {expenses.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No expenses yet</Text>
          <Text style={styles.emptySubtext}>Add your first expense to start tracking</Text>
        </View>
      ) : (
        <FlatList
          data={expenses}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const categoryColor = getCategoryColor(item.category);
            const date = new Date(item.date);
            return (
              <View style={styles.expenseCard}>
                <View style={styles.expenseHeader}>
                  <View style={styles.expenseInfo}>
                    <View style={styles.categoryBadgeContainer}>
                      <View style={[styles.categoryBadge, { backgroundColor: categoryColor.bg }]}>
                        <Text style={[styles.categoryText, { color: categoryColor.text }]}>
                          {item.category}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.description}>{item.description}</Text>
                    <View style={styles.dateContainer}>
                      <Calendar color="#9CA3AF" size={14} />
                      <Text style={styles.dateText}>
                        {date.toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </Text>
                    </View>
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

                <View style={styles.amountSection}>
                  <View style={styles.amountContainer}>
                    <DollarSign color="#EF4444" size={20} />
                    <Text style={styles.amountKRW}>
                      ₩{(item.amount || 0).toLocaleString('ko-KR', { maximumFractionDigits: 0 })}
                    </Text>
                  </View>
                  <Text style={styles.amountUSD}>
                    ≈ ${((item.amount || 0) / (exchangeRate || 1300)).toFixed(2)} USD
                  </Text>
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
                  {editingExpense ? 'Edit Expense' : 'Add Expense'}
                </Text>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Description *</Text>
                  <TextInput
                    style={styles.input}
                    value={formData.description}
                    onChangeText={(text) =>
                      setFormData({ ...formData, description: text })
                    }
                    placeholder="e.g., Office rent payment"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Amount (₩) *</Text>
                  <TextInput
                    style={styles.input}
                    value={formData.amount}
                    onChangeText={(text) =>
                      setFormData({ ...formData, amount: text })
                    }
                    placeholder="e.g., 500000"
                    keyboardType="decimal-pad"
                    placeholderTextColor="#9CA3AF"
                  />
                  {formData.amount && !isNaN(parseFloat(formData.amount)) && (
                    <Text style={styles.helperText}>
                      ≈ ${(parseFloat(formData.amount) / (exchangeRate || 1300)).toFixed(2)} USD
                    </Text>
                  )}
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Category</Text>
                  <View style={styles.categoryGrid}>
                    {CATEGORIES.map((category) => (
                      <Pressable
                        key={category}
                        style={[
                          styles.categoryOption,
                          formData.category === category && styles.categoryOptionActive,
                          {
                            backgroundColor:
                              formData.category === category
                                ? getCategoryColor(category).bg
                                : '#F9FAFB',
                          },
                        ]}
                        onPress={() => setFormData({ ...formData, category })}
                      >
                        <Text
                          style={[
                            styles.categoryOptionText,
                            formData.category === category && {
                              color: getCategoryColor(category).text,
                            },
                          ]}
                        >
                          {category}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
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
                      {editingExpense ? 'Update' : 'Add'}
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
  subtitle: {
    fontSize: 14,
    color: '#EF4444',
    marginTop: 2,
    fontWeight: '600' as const,
  },
  addButton: {
    backgroundColor: '#EF4444',
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#EF4444',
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
  expenseCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderLeftWidth: 4,
    borderLeftColor: '#EF4444',
  },
  expenseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  expenseInfo: {
    flex: 1,
  },
  categoryBadgeContainer: {
    marginBottom: 8,
  },
  categoryBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '700' as const,
    textTransform: 'uppercase',
  },
  description: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: '#111827',
    marginBottom: 6,
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateText: {
    fontSize: 13,
    color: '#9CA3AF',
    fontWeight: '500' as const,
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
  amountSection: {
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  amountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  amountKRW: {
    fontSize: 20,
    fontWeight: '700' as const,
    color: '#EF4444',
  },
  amountUSD: {
    fontSize: 13,
    color: '#9CA3AF',
    fontWeight: '500' as const,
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
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryOption: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  categoryOptionActive: {
    borderWidth: 2,
  },
  categoryOptionText: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: '#6B7280',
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
    backgroundColor: '#EF4444',
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: '#FFFFFF',
  },
});

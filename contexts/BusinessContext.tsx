import createContextHook from '@nkzw/create-context-hook';
import { useEffect, useState } from 'react';
import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  onSnapshot, 
  query, 
  orderBy 
} from 'firebase/firestore';
import { db } from '@/lib/firebase';

import { BusinessStats, Product, Sale, SaleItem, Expense } from '@/types/business';

const COLLECTIONS = {
  PRODUCTS: 'products',
  SALES: 'sales',
  SETTINGS: 'settings',
  EXPENSES: 'expenses',
};

export const [BusinessContext, useBusiness] = createContextHook(() => {
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [cashInHand, setCashInHand] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribeProducts = onSnapshot(
      query(collection(db, COLLECTIONS.PRODUCTS)),
      (snapshot) => {
        const productsData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as Product));
        setProducts(productsData);
        console.log('[Firebase] Products loaded:', productsData.length);
      },
      (error) => {
        console.error('[Firebase] Error loading products:', error);
      }
    );

    const unsubscribeSales = onSnapshot(
      query(collection(db, COLLECTIONS.SALES), orderBy('date', 'desc')),
      (snapshot) => {
        const salesData = snapshot.docs.map(doc => {
          const data = doc.data();
          const items = Array.isArray(data.items) ? data.items : [];
          const totalProfit = items.reduce((sum: number, item: SaleItem) => sum + (item.profit || 0), 0);
          return {
            id: doc.id,
            ...data,
            items,
            totalProfit: data.totalProfit !== undefined ? data.totalProfit : totalProfit,
          } as Sale;
        });
        setSales(salesData);
        console.log('[Firebase] Sales loaded:', salesData.length);
      },
      (error) => {
        console.error('[Firebase] Error loading sales:', error);
      }
    );

    const unsubscribeExpenses = onSnapshot(
      query(collection(db, COLLECTIONS.EXPENSES), orderBy('date', 'desc')),
      (snapshot) => {
        const expensesData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as Expense));
        setExpenses(expensesData);
        console.log('[Firebase] Expenses loaded:', expensesData.length);
      },
      (error) => {
        console.error('[Firebase] Error loading expenses:', error);
      }
    );

    const unsubscribeSettings = onSnapshot(
      doc(db, COLLECTIONS.SETTINGS, 'cash'),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          setCashInHand(typeof data.amount === 'number' ? data.amount : 0);
          console.log('[Firebase] Cash loaded:', data.amount);
        } else {
          setCashInHand(0);
        }
        setIsLoading(false);
      },
      (error) => {
        console.error('[Firebase] Error loading cash:', error);
        setIsLoading(false);
      }
    );

    return () => {
      unsubscribeProducts();
      unsubscribeSales();
      unsubscribeExpenses();
      unsubscribeSettings();
    };
  }, []);

  const saveCash = async (newCash: number) => {
    try {
      await setDoc(doc(db, COLLECTIONS.SETTINGS, 'cash'), {
        amount: newCash,
        updatedAt: new Date().toISOString(),
      });
      console.log('[Firebase] Cash saved:', newCash);
    } catch (error) {
      console.error('[Firebase] Error saving cash:', error);
    }
  };

  const addProduct = async (product: Omit<Product, 'id' | 'totalPrice'>) => {
    const newProduct: Product = {
      ...product,
      id: Date.now().toString(),
      totalPrice: product.quantity * product.unitPrice,
    };
    
    try {
      await setDoc(doc(db, COLLECTIONS.PRODUCTS, newProduct.id), newProduct);
      await saveCash(cashInHand - newProduct.totalPrice);
      console.log('[Firebase] Product added:', newProduct.id);
    } catch (error) {
      console.error('[Firebase] Error adding product:', error);
    }
  };

  const updateProduct = async (id: string, updates: Partial<Product>) => {
    const product = products.find(p => p.id === id);
    if (!product) return;

    const updated = { ...product, ...updates };
    updated.totalPrice = updated.quantity * updated.unitPrice;

    try {
      await setDoc(doc(db, COLLECTIONS.PRODUCTS, id), updated);
      console.log('[Firebase] Product updated:', id);
    } catch (error) {
      console.error('[Firebase] Error updating product:', error);
    }
  };

  const deleteProduct = async (id: string) => {
    try {
      await deleteDoc(doc(db, COLLECTIONS.PRODUCTS, id));
      console.log('[Firebase] Product deleted:', id);
    } catch (error) {
      console.error('[Firebase] Error deleting product:', error);
    }
  };

  const addSale = async (items: SaleItem[]) => {
    const totalPrice = items.reduce((sum, item) => sum + item.totalPrice, 0);
    const totalProfit = items.reduce((sum, item) => sum + item.profit, 0);

    const newSale: Sale = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      items,
      totalPrice,
      totalProfit,
    };

    try {
      await setDoc(doc(db, COLLECTIONS.SALES, newSale.id), newSale);

      for (const item of items) {
        const product = products.find(
          (p) => p.itemName === item.productName && p.brandName === item.brandName
        );

        if (product) {
          const updatedProduct = {
            ...product,
            quantity: product.quantity - item.soldQuantity,
          };
          updatedProduct.totalPrice = updatedProduct.quantity * updatedProduct.unitPrice;
          await setDoc(doc(db, COLLECTIONS.PRODUCTS, product.id), updatedProduct);
        }
      }

      await saveCash(cashInHand + totalPrice);
      console.log('[Firebase] Sale added:', newSale.id);
    } catch (error) {
      console.error('[Firebase] Error adding sale:', error);
    }
  };

  const updateSale = async (id: string, items: SaleItem[]) => {
    const oldSale = sales.find(s => s.id === id);
    if (!oldSale) return;

    try {
      for (const item of oldSale.items) {
        const product = products.find(
          (p) => p.itemName === item.productName && p.brandName === item.brandName
        );

        if (product) {
          const updatedProduct = {
            ...product,
            quantity: product.quantity + item.soldQuantity,
          };
          updatedProduct.totalPrice = updatedProduct.quantity * updatedProduct.unitPrice;
          await setDoc(doc(db, COLLECTIONS.PRODUCTS, product.id), updatedProduct);
        }
      }

      await saveCash(cashInHand - oldSale.totalPrice);

      const totalPrice = items.reduce((sum, item) => sum + item.totalPrice, 0);
      const totalProfit = items.reduce((sum, item) => sum + item.profit, 0);

      const updatedSale: Sale = {
        ...oldSale,
        items,
        totalPrice,
        totalProfit,
      };

      await setDoc(doc(db, COLLECTIONS.SALES, id), updatedSale);

      for (const item of items) {
        const product = products.find(
          (p) => p.itemName === item.productName && p.brandName === item.brandName
        );

        if (product) {
          const updatedProduct = {
            ...product,
            quantity: product.quantity - item.soldQuantity,
          };
          updatedProduct.totalPrice = updatedProduct.quantity * updatedProduct.unitPrice;
          await setDoc(doc(db, COLLECTIONS.PRODUCTS, product.id), updatedProduct);
        }
      }

      await saveCash(cashInHand - oldSale.totalPrice + updatedSale.totalPrice);
      console.log('[Firebase] Sale updated:', id);
    } catch (error) {
      console.error('[Firebase] Error updating sale:', error);
    }
  };

  const deleteSale = async (id: string) => {
    const sale = sales.find(s => s.id === id);
    if (!sale) return;

    try {
      for (const item of sale.items) {
        const product = products.find(
          (p) => p.itemName === item.productName && p.brandName === item.brandName
        );

        if (product) {
          const updatedProduct = {
            ...product,
            quantity: product.quantity + item.soldQuantity,
          };
          updatedProduct.totalPrice = updatedProduct.quantity * updatedProduct.unitPrice;
          await setDoc(doc(db, COLLECTIONS.PRODUCTS, product.id), updatedProduct);
        }
      }

      await deleteDoc(doc(db, COLLECTIONS.SALES, id));
      await saveCash(cashInHand - sale.totalPrice);
      console.log('[Firebase] Sale deleted:', id);
    } catch (error) {
      console.error('[Firebase] Error deleting sale:', error);
    }
  };

  const addExpense = async (expense: Omit<Expense, 'id'>) => {
    const newExpense: Expense = {
      ...expense,
      id: Date.now().toString(),
    };

    try {
      await setDoc(doc(db, COLLECTIONS.EXPENSES, newExpense.id), newExpense);
      await saveCash(cashInHand - expense.amount);
      console.log('[Firebase] Expense added:', newExpense.id);
    } catch (error) {
      console.error('[Firebase] Error adding expense:', error);
    }
  };

  const updateExpense = async (id: string, updates: Partial<Expense>) => {
    const expense = expenses.find(e => e.id === id);
    if (!expense) return;

    const updated = { ...expense, ...updates };

    try {
      await saveCash(cashInHand + expense.amount - updated.amount);
      await setDoc(doc(db, COLLECTIONS.EXPENSES, id), updated);
      console.log('[Firebase] Expense updated:', id);
    } catch (error) {
      console.error('[Firebase] Error updating expense:', error);
    }
  };

  const deleteExpense = async (id: string) => {
    const expense = expenses.find(e => e.id === id);
    if (!expense) return;

    try {
      await deleteDoc(doc(db, COLLECTIONS.EXPENSES, id));
      await saveCash(cashInHand + expense.amount);
      console.log('[Firebase] Expense deleted:', id);
    } catch (error) {
      console.error('[Firebase] Error deleting expense:', error);
    }
  };

  const getStats = (): BusinessStats => {
    const totalStockValue = products.reduce(
      (sum, p) => sum + p.totalPrice,
      0
    );

    const totalQuantity = products.reduce(
      (sum, p) => sum + p.quantity,
      0
    );

    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();

    console.log('[Stats] Current month:', currentMonth, 'Current year:', currentYear);
    console.log('[Stats] Total sales:', sales.length);
    
    const monthlyProfit = sales
      .filter((s) => {
        const saleDate = new Date(s.date);
        const isCurrentMonth = saleDate.getMonth() === currentMonth;
        const isCurrentYear = saleDate.getFullYear() === currentYear;
        console.log('[Stats] Sale date:', s.date, '| Month:', saleDate.getMonth(), 'Year:', saleDate.getFullYear(), '| Match:', isCurrentMonth && isCurrentYear, '| Profit:', s.totalProfit);
        return isCurrentMonth && isCurrentYear;
      })
      .reduce((sum, s) => sum + (s.totalProfit || 0), 0);
    
    console.log('[Stats] Monthly profit calculated:', monthlyProfit);

    const uniqueBrands = new Set(products.map((p) => p.brandName));

    return {
      cashInHand,
      totalStockValue,
      monthlyProfit,
      totalProducts: products.length,
      totalBrands: uniqueBrands.size,
      totalQuantity,
    };
  };

  const updateCash = async (newCash: number) => {
    await saveCash(newCash);
  };

  return {
    products,
    sales,
    expenses,
    cashInHand,
    isLoading,
    addProduct,
    updateProduct,
    deleteProduct,
    addSale,
    updateSale,
    deleteSale,
    addExpense,
    updateExpense,
    deleteExpense,
    updateCash,
    getStats,
  };
});

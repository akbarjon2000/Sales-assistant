import AsyncStorage from '@react-native-async-storage/async-storage';
import createContextHook from '@nkzw/create-context-hook';
import { useEffect, useState } from 'react';

import { BusinessStats, Product, Sale, SaleItem } from '@/types/business';

const STORAGE_KEYS = {
  PRODUCTS: '@business_products',
  SALES: '@business_sales',
  CASH: '@business_cash',
};

export const [BusinessContext, useBusiness] = createContextHook(() => {
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [cashInHand, setCashInHand] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [productsData, salesData, cashData] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.PRODUCTS),
        AsyncStorage.getItem(STORAGE_KEYS.SALES),
        AsyncStorage.getItem(STORAGE_KEYS.CASH),
      ]);

      if (productsData) {
        const parsed = JSON.parse(productsData);
        setProducts(Array.isArray(parsed) ? parsed : []);
      }
      if (salesData) {
        const parsed = JSON.parse(salesData);
        setSales(Array.isArray(parsed) ? parsed.map(sale => {
          const items = Array.isArray(sale.items) ? sale.items : [];
          const totalProfit = items.reduce((sum: number, item: SaleItem) => sum + (item.profit || 0), 0);
          console.log('[Load] Sale:', sale.id, '| Items:', items.length, '| Total Profit:', totalProfit);
          return {
            ...sale,
            items,
            totalProfit: sale.totalProfit !== undefined ? sale.totalProfit : totalProfit,
          };
        }) : []);
      }
      if (cashData) setCashInHand(JSON.parse(cashData));
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const saveProducts = async (newProducts: Product[]) => {
    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.PRODUCTS,
        JSON.stringify(newProducts)
      );
      setProducts(newProducts);
    } catch (error) {
      console.error('Error saving products:', error);
    }
  };

  const saveSales = async (newSales: Sale[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.SALES, JSON.stringify(newSales));
      setSales(newSales);
    } catch (error) {
      console.error('Error saving sales:', error);
    }
  };

  const saveCash = async (newCash: number) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.CASH, JSON.stringify(newCash));
      setCashInHand(newCash);
    } catch (error) {
      console.error('Error saving cash:', error);
    }
  };

  const addProduct = async (product: Omit<Product, 'id' | 'totalPrice'>) => {
    const newProduct: Product = {
      ...product,
      id: Date.now().toString(),
      totalPrice: product.quantity * product.unitPrice,
    };
    await saveProducts([...products, newProduct]);
  };

  const updateProduct = async (id: string, updates: Partial<Product>) => {
    const updatedProducts = products.map((p) => {
      if (p.id === id) {
        const updated = { ...p, ...updates };
        updated.totalPrice = updated.quantity * updated.unitPrice;
        return updated;
      }
      return p;
    });
    await saveProducts(updatedProducts);
  };

  const deleteProduct = async (id: string) => {
    await saveProducts(products.filter((p) => p.id !== id));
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

    const updatedProducts = [...products];
    for (const item of items) {
      const productIndex = updatedProducts.findIndex(
        (p) => p.itemName === item.productName && p.brandName === item.brandName
      );

      if (productIndex !== -1) {
        updatedProducts[productIndex] = {
          ...updatedProducts[productIndex],
          quantity: updatedProducts[productIndex].quantity - item.soldQuantity,
        };
        updatedProducts[productIndex].totalPrice =
          updatedProducts[productIndex].quantity *
          updatedProducts[productIndex].unitPrice;
      }
    }

    await saveProducts(updatedProducts);
    await saveSales([...sales, newSale]);
    await saveCash(cashInHand + newSale.totalPrice);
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

  const updateSale = async (id: string, items: SaleItem[]) => {
    const oldSale = sales.find(s => s.id === id);
    if (!oldSale) return;

    let updatedProducts = [...products];
    for (const item of oldSale.items) {
      const productIndex = updatedProducts.findIndex(
        (p) => p.itemName === item.productName && p.brandName === item.brandName
      );

      if (productIndex !== -1) {
        updatedProducts[productIndex] = {
          ...updatedProducts[productIndex],
          quantity: updatedProducts[productIndex].quantity + item.soldQuantity,
        };
        updatedProducts[productIndex].totalPrice =
          updatedProducts[productIndex].quantity *
          updatedProducts[productIndex].unitPrice;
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
    const updatedSales = sales.map((s) => (s.id === id ? updatedSale : s));
    await saveSales(updatedSales);

    for (const item of items) {
      const newProductIndex = updatedProducts.findIndex(
        (p) => p.itemName === item.productName && p.brandName === item.brandName
      );

      if (newProductIndex !== -1) {
        updatedProducts[newProductIndex] = {
          ...updatedProducts[newProductIndex],
          quantity: updatedProducts[newProductIndex].quantity - item.soldQuantity,
        };
        updatedProducts[newProductIndex].totalPrice =
          updatedProducts[newProductIndex].quantity *
          updatedProducts[newProductIndex].unitPrice;
      }
    }

    await saveProducts(updatedProducts);
    await saveCash(cashInHand - oldSale.totalPrice + updatedSale.totalPrice);
  };

  const deleteSale = async (id: string) => {
    const sale = sales.find(s => s.id === id);
    if (!sale) return;

    const updatedProducts = [...products];
    for (const item of sale.items) {
      const productIndex = updatedProducts.findIndex(
        (p) => p.itemName === item.productName && p.brandName === item.brandName
      );

      if (productIndex !== -1) {
        updatedProducts[productIndex] = {
          ...updatedProducts[productIndex],
          quantity: updatedProducts[productIndex].quantity + item.soldQuantity,
        };
        updatedProducts[productIndex].totalPrice =
          updatedProducts[productIndex].quantity *
          updatedProducts[productIndex].unitPrice;
      }
    }

    await saveProducts(updatedProducts);
    await saveSales(sales.filter((s) => s.id !== id));
    await saveCash(cashInHand - sale.totalPrice);
  };

  return {
    products,
    sales,
    cashInHand,
    isLoading,
    addProduct,
    updateProduct,
    deleteProduct,
    addSale,
    updateSale,
    deleteSale,
    updateCash,
    getStats,
  };
});

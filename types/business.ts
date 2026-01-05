export interface Product {
  id: string;
  brandName: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface SaleItem {
  brandName: string;
  productName: string;
  soldQuantity: number;
  unitPrice: number;
  totalPrice: number;
  profit: number;
}

export interface Sale {
  id: string;
  date: string;
  items: SaleItem[];
  totalPrice: number;
  totalProfit: number;
}

export interface Expense {
  id: string;
  date: string;
  description: string;
  amount: number;
  category: string;
}

export interface BusinessStats {
  cashInHand: number;
  totalStockValue: number;
  monthlyProfit: number;
  totalProducts: number;
  totalBrands: number;
  totalQuantity: number;
}

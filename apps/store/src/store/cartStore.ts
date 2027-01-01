import { create } from "zustand";
import type { Product } from "../types/product.types";

export interface CartEntry {
  product: Product;
  quantity: number;
}

interface CartState {
  items: CartEntry[];
  add: (product: Product) => void;
  remove: (productId: string) => void;
  decrease: (productId: string) => void;
  clear: () => void;
  total: number;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  total: 0,
  add: (product) => {
    const items = [...get().items];
    const existing = items.find((item) => item.product.id === product.id);
    if (existing) existing.quantity += 1;
    else items.push({ product, quantity: 1 });
    set({ items, total: items.reduce((sum, item) => sum + item.product.price * item.quantity, 0) });
  },
  remove: (productId) => {
    const items = get().items.filter((item) => item.product.id !== productId);
    set({ items, total: items.reduce((sum, item) => sum + item.product.price * item.quantity, 0) });
  },
  decrease: (productId) => {
    const items = get().items
      .map((item) => item.product.id === productId ? { ...item, quantity: item.quantity - 1 } : item)
      .filter((item) => item.quantity > 0);
    set({ items, total: items.reduce((sum, item) => sum + item.product.price * item.quantity, 0) });
  },
  clear: () => set({ items: [], total: 0 })
}));

import { create } from "zustand";

interface UiState {
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  toast: string | null;
  showToast: (message: string) => void;
  clearToast: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  cartOpen: false,
  setCartOpen: (cartOpen) => set({ cartOpen }),
  toast: null,
  showToast: (toast) => set({ toast }),
  clearToast: () => set({ toast: null })
}));

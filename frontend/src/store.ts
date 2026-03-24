import { create } from 'zustand';
import * as api from './api';

export interface InventoryItem {
  id: string;
  name: string;
  sku: string;
  category: string;
  quantity: number;
  threshold: number;
  price: number;
  supplier: string;
  is_low_stock: boolean;
  // New Fields
  date_purchased?: string;
  quantity_purchased?: number;
  purchase_amount?: number;
  supplier_name?: string;
  supplier_contact?: string;
  supplier_address?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  logs?: any[]; // For detail view
}

export interface Settings {
  dateFormat: 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
  theme: 'light' | 'dark' | 'custom';
  customColor?: string;
  currency: string;
  notificationsEnabled: boolean;
}

interface AppState {
  items: InventoryItem[];
  categories: string[];
  selectedItem: InventoryItem | null;
  settings: Settings;
  loading: boolean;
  error: string | null;
  loadItems: (search?: string, status?: string) => Promise<void>;
  loadItem: (id: string) => Promise<void>;
  loadCategories: () => Promise<void>;
  addItem: (item: any) => Promise<void>;
  updateItem: (id: string, metadata: any) => Promise<void>;
  adjustStock: (id: string, change_amount: number, update_type: string, reason?: string, price_per_unit?: number, total_amount?: number) => Promise<void>;
  updateSettings: (settings: Partial<Settings>) => void;
  resetSettings: () => void;
  changePassword: (current: string, next: string) => Promise<void>;
  isAuthorized: boolean;
  setAuthorized: (val: boolean) => void;
}

const DEFAULT_SETTINGS: Settings = {
  dateFormat: 'YYYY-MM-DD',
  theme: 'light',
  currency: '$',
  notificationsEnabled: true
};

const getSavedSettings = (): Settings => {
  const saved = localStorage.getItem('inventory_settings');
  return saved ? JSON.parse(saved) : DEFAULT_SETTINGS;
};

export const useStore = create<AppState>((set, get) => ({
  items: [],
  categories: [],
  selectedItem: null,
  settings: getSavedSettings(),
  loading: false,
  error: null,
  loadItems: async (search = '', status = '') => {
    set({ loading: true, error: null });
    try {
      const data = await api.fetchInventory(search, status);
      set({ items: data, loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Failed to fetch inventory', loading: false });
    }
  },
  loadItem: async (id: string) => {
    set({ loading: true, error: null });
    try {
      const data = await api.getItemById(id);
      set({ selectedItem: data, loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Failed to fetch item', loading: false });
    }
  },
  loadCategories: async () => {
    try {
      const data = await api.fetchCategories();
      set({ categories: data });
    } catch (error: any) {
      console.error('Failed to load categories', error);
    }
  },
  addItem: async (item) => {
    try {
      await api.createItem(item);
      await get().loadItems();
    } catch (error: any) {
      const msg = error.message;
      set({ error: msg });
      throw new Error(msg);
    }
  },
  updateItem: async (id, metadata) => {
    try {
      await api.updateItem(id, metadata);
      await get().loadItems();
      if (get().selectedItem?.id === id) await get().loadItem(id);
    } catch (error: any) {
      const msg = error.message;
      set({ error: msg });
      throw new Error(msg);
    }
  },
  adjustStock: async (id, change_amount, update_type, reason, price_per_unit, total_amount) => {
    try {
      await api.updateStock(id, { 
        change_amount, update_type, reason, price_per_unit, total_amount 
      });
      await get().loadItems();
      if (get().selectedItem?.id === id) await get().loadItem(id);
    } catch (error: any) {
      const msg = error.message;
      set({ error: msg });
      throw new Error(msg);
    }
  },
  updateSettings: (newSettings) => {
    const updated = { ...get().settings, ...newSettings };
    set({ settings: updated });
    localStorage.setItem('inventory_settings', JSON.stringify(updated));
  },
  resetSettings: () => {
    set({ settings: DEFAULT_SETTINGS });
    localStorage.setItem('inventory_settings', JSON.stringify(DEFAULT_SETTINGS));
  },
  changePassword: async (current, next) => {
    try {
      const result = await api.changePassword(current, next);
      if (!result.success) throw new Error('Failed to update password');
    } catch (error: any) {
      const msg = error.message;
      set({ error: msg });
      throw new Error(msg);
    }
  },
  isAuthorized: false,
  setAuthorized: (val) => set({ isAuthorized: val })
}));

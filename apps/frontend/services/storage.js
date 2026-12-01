import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'lnf_v04_auth_token';
const USER_KEY = 'lnf_v04_user_snapshot';
const CACHE_KEY = 'lnf_v04_read_cache';
const QUEUE_KEY = 'lnf_v04_write_queue';

export const TokenStorage = {
  get: () => SecureStore.getItemAsync(TOKEN_KEY),
  set: (token) => SecureStore.setItemAsync(TOKEN_KEY, token),
  clear: () => SecureStore.deleteItemAsync(TOKEN_KEY),
};

export const UserSnapshotStorage = {
  async get() {
    const raw = await AsyncStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },
  set: (user) => AsyncStorage.setItem(USER_KEY, JSON.stringify(user)),
  clear: () => AsyncStorage.removeItem(USER_KEY),
};

export const ReadCacheStorage = {
  async getAll() {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  },
  async get(key) {
    const all = await this.getAll();
    return all[key] || null;
  },
  async set(key, data) {
    const all = await this.getAll();
    all[key] = { data, saved_at: new Date().toISOString() };
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(all));
  },
  clear: () => AsyncStorage.removeItem(CACHE_KEY),
};

export const WriteQueueStorage = {
  async getAll() {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
  saveAll: (items) => AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(items)),
  clear: () => AsyncStorage.removeItem(QUEUE_KEY),
};

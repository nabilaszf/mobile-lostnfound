import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import * as Crypto from 'expo-crypto';
import { WriteQueueStorage, TokenStorage } from './storage';
import { syncPending } from './syncService';

const NetworkSyncContext = createContext(null);

export function NetworkSyncProvider({ children }) {
  const [isOnline, setIsOnline] = useState(true);
  const [queue, setQueue] = useState([]);
  const [syncing, setSyncing] = useState(false);
  const syncingRef = useRef(false);

  const reloadQueue = useCallback(async () => {
    const items = await WriteQueueStorage.getAll();
    setQueue(items);
    return items;
  }, []);

  const syncNow = useCallback(async () => {
    if (syncingRef.current) return { synced: 0, failed: 0 };
    const token = await TokenStorage.get();
    if (!token) return { synced: 0, failed: 0 };

    syncingRef.current = true;
    setSyncing(true);
    try {
      const result = await syncPending(token);
      await reloadQueue();
      return result;
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [reloadQueue]);

  useEffect(() => {
    reloadQueue();

    const netUnsub = NetInfo.addEventListener((state) => {
      const online = state.isConnected !== false && state.isInternetReachable !== false;
      setIsOnline(online);
      if (online) {
        syncNow();
      }
    });

    const appUnsub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncNow();
      }
    });

    return () => {
      netUnsub();
      appUnsub.remove();
    };
  }, [reloadQueue, syncNow]);

  const enqueueWrite = useCallback(
    async ({ method, path, payload, summary }) => {
      const current = await WriteQueueStorage.getAll();
      const entry = {
        client_ref: Crypto.randomUUID(),
        method,
        path,
        payload,
        summary: summary || `${method} ${path}`,
        status: 'pending',
        lastError: null,
        created_at: new Date().toISOString(),
      };
      const updated = [...current, entry];
      await WriteQueueStorage.saveAll(updated);
      setQueue(updated);
      return entry;
    },
    []
  );

  const retryQueueItem = useCallback(
    async (clientRef) => {
      const current = await WriteQueueStorage.getAll();
      const updated = current.map((item) =>
        item.client_ref === clientRef
          ? { ...item, status: 'pending', forceRetry: true, lastError: null }
          : item
      );
      await WriteQueueStorage.saveAll(updated);
      setQueue(updated);
      return syncNow();
    },
    [syncNow]
  );

  const discardQueueItem = useCallback(async (clientRef) => {
    const current = await WriteQueueStorage.getAll();
    const updated = current.filter((item) => item.client_ref !== clientRef);
    await WriteQueueStorage.saveAll(updated);
    setQueue(updated);
  }, []);

  const clearQueue = useCallback(async () => {
    await WriteQueueStorage.clear();
    setQueue([]);
  }, []);

  return (
    <NetworkSyncContext.Provider
      value={{
        isOnline,
        queue,
        syncing,
        syncNow,
        reloadQueue,
        enqueueWrite,
        retryQueueItem,
        discardQueueItem,
        clearQueue,
      }}
    >
      {children}
    </NetworkSyncContext.Provider>
  );
}

export function useNetworkSync() {
  const ctx = useContext(NetworkSyncContext);
  if (!ctx) {
    throw new Error('useNetworkSync must be used within NetworkSyncProvider');
  }
  return ctx;
}

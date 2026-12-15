// How components read the store. They never import `idb`.
import { createContext, useContext, useSyncExternalStore } from 'react';
import type { GardenStore, MemoryStoreName } from './store';

export const StoreContext = createContext<GardenStore | null>(null);

export function useGardenStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useGardenStore must be used inside StoreContext');
  return store;
}

export function useRecords<S extends MemoryStoreName>(storeName: S) {
  const store = useGardenStore();
  return useSyncExternalStore(store.subscribe, () => store.getSnapshot(storeName));
}

export function useStoreStatus() {
  const store = useGardenStore();
  return useSyncExternalStore(store.subscribe, store.getStatus);
}

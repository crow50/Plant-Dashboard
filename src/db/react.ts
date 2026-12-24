// How components read the store. They never import `idb`.
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { LogEntry } from './records';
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

/** A Plant's Log Entries, newest first, read again after every change. */
export function usePlantLog(plantId: string) {
  const store = useGardenStore();
  const [entries, setEntries] = useState<LogEntry[]>([]);
  useEffect(() => {
    let live = true;
    const load = () =>
      void store.logEntriesFor(plantId).then(found => {
        if (live) setEntries([...found].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)));
      });
    load();
    const unsubscribe = store.subscribe(load);
    return () => {
      live = false;
      unsubscribe();
    };
  }, [store, plantId]);
  return entries;
}

/** The last year of Log Entries, read again after every change: what feeding suggestions look at. */
export function useRecentLog(today: string, days = 400) {
  const store = useGardenStore();
  const [entries, setEntries] = useState<LogEntry[]>([]);
  useEffect(() => {
    let live = true;
    const since = new Date(`${today}T12:00:00`);
    since.setDate(since.getDate() - days);
    const from = `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, '0')}-${String(since.getDate()).padStart(2, '0')}`;
    const load = () => void store.recentLog(from).then(found => live && setEntries(found));
    load();
    const unsubscribe = store.subscribe(load);
    return () => {
      live = false;
      unsubscribe();
    };
  }, [store, today, days]);
  return entries;
}

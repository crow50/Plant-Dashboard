import { useSyncExternalStore } from 'react';

/** A value that lives outside React, fed by browser events. */
export function signal<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };
  const get = () => value;
  return {
    set(next: T) {
      value = next;
      listeners.forEach(listener => listener());
    },
    get,
    useValue: () => useSyncExternalStore(subscribe, get),
  };
}

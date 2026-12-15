import { useEffect, useState } from 'react';
import App, { StorageUnavailable, UpdateRequired } from './App';
import { StoreContext } from './db/react';
import { UpdateRequiredError, type GardenStore } from './db/store';

export default function Root({ opening }: { opening: Promise<GardenStore> }) {
  const [result, setResult] = useState<{ store: GardenStore } | { error: unknown }>();

  useEffect(() => {
    opening.then(
      store => setResult({ store }),
      error => {
        console.error(error);
        setResult({ error });
      },
    );
  }, [opening]);

  if (!result) return null;
  if ('error' in result) {
    return result.error instanceof UpdateRequiredError ? (
      <UpdateRequired />
    ) : (
      <StorageUnavailable />
    );
  }
  return (
    <StoreContext.Provider value={result.store}>
      <App />
    </StoreContext.Provider>
  );
}

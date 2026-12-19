import { useEffect, useState } from 'react';
import App, { StorageUnavailable, UpdateRequired } from './App';
import { StoreContext } from './db/react';
import { UpdateRequiredError, type GardenStore } from './db/store';
import { reportError } from './telemetry/errorReporting';

export default function Root({ opening }: { opening: Promise<GardenStore> }) {
  const [result, setResult] = useState<{ store: GardenStore } | { error: unknown }>();

  useEffect(() => {
    opening.then(
      store => setResult({ store }),
      error => {
        console.error(error);
        // An update prompt is not a fault; a store that will not open is.
        if (!(error instanceof UpdateRequiredError)) reportError(error);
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

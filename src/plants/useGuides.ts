import { useMemo } from 'react';
import { useRecords } from '../db/react';
import { lookupWith, searchGuides } from './guides';

/** Built-in and Custom Plant Guides together, for the screens (issue #158). */
export function useGuides() {
  const custom = useRecords('customPlantGuide');
  return useMemo(
    () => ({
      custom,
      guideOf: lookupWith(custom),
      search: (query: string) => searchGuides(query, custom),
    }),
    [custom],
  );
}

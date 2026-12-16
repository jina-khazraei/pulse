import { useEffect, useState } from 'react';
import { getWeights } from './api';
import type { Profile } from './types';

/** Latest logged weight (falls back to the starting weight), for calorie estimates. */
export function useBodyWeight(profile: Profile | null) {
  const [latest, setLatest] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    getWeights(1)
      .then((w) => {
        const kg = w.at(-1)?.weight_kg;
        if (!cancelled && kg) setLatest(kg);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return latest ?? profile?.start_weight_kg ?? 70;
}

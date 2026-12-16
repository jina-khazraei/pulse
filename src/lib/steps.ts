import { Pedometer } from 'expo-sensors';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { getStepTotals, saveStepTotals } from './api';
import { addDays, fromDateKey, toDateKey } from './dates';
import { healthConnectAccess, healthConnectSteps, type HealthConnectAccess } from './healthConnect';

// iPhone: the motion chip counts steps all day, even when Pulse is closed.
// iOS keeps the last 7 days, which we read with getStepCountAsync.
// Android: steps come from Health Connect (see healthConnect.ts).
// Either way, daily totals are saved to Supabase so older days aren't lost.

const android = Platform.OS === 'android';

export type StepAccess = 'checking' | HealthConnectAccess;

/** Check (and on first use, ask for) access to steps. `ask` asks again after a "no". */
export async function requestStepAccess(ask = false): Promise<StepAccess> {
  if (android) return healthConnectAccess(ask);
  try {
    if (!(await Pedometer.isAvailableAsync())) return 'unavailable';
    const current = await Pedometer.getPermissionsAsync();
    if (current.granted) return 'granted';
    if (!current.canAskAgain) return 'denied';
    const asked = await Pedometer.requestPermissionsAsync();
    return asked.granted ? 'granted' : 'denied';
  } catch {
    return 'unavailable';
  }
}

function dayRange(key: string) {
  const start = fromDateKey(key);
  const end = fromDateKey(addDays(key, 1));
  return { start, end };
}

/** Steps on a given day, or null if the phone no longer has that day (older than 7 days). */
export async function stepsOnDay(key: string): Promise<number | null> {
  if (android) return healthConnectSteps(key);
  const today = toDateKey();
  if (key > today || key < addDays(today, -6)) return null;
  const { start, end } = dayRange(key);
  const now = new Date();
  const res = await Pedometer.getStepCountAsync(start, end > now ? now : end);
  return res.steps;
}

/** Read the last 7 days from the phone and save them to the database. */
export async function syncRecentSteps(): Promise<Record<string, number>> {
  const today = toDateKey();
  const out: Record<string, number> = {};
  for (let i = 6; i >= 0; i--) {
    const key = addDays(today, -i);
    try {
      const steps = await stepsOnDay(key);
      if (steps !== null) out[key] = steps;
    } catch {
      // skip days the phone can't answer for
    }
  }
  await saveStepTotals(Object.entries(out).map(([day, steps]) => ({ day, steps }))).catch(() => {});
  return out;
}

/**
 * Today's step count, kept live while the app is open.
 * Returns null for steps until the first reading arrives.
 */
export function useStepsForDay(dateKey: string) {
  const [access, setAccess] = useState<StepAccess>('checking');
  // Keyed by date so switching days never shows the previous day's count
  const [reading, setReading] = useState<{ key: string; steps: number | null } | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  // Set by askAgain: the next check asks for access even after an earlier "no"
  const askRef = useRef(false);

  // Re-read when the app returns to the foreground (you may have walked meanwhile)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setRefreshKey((k) => k + 1);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let watcher: { remove: () => void } | null = null;

    (async () => {
      const ask = askRef.current;
      askRef.current = false;
      const a = await requestStepAccess(ask);
      if (cancelled) return;
      setAccess(a);
      if (a !== 'granted') return;

      const base = await stepsOnDay(dateKey).catch(() => null);
      if (cancelled) return;
      setReading({ key: dateKey, steps: base });

      // Live updates only make sense for today (Android re-reads when you come back to Pulse)
      if (!android && dateKey === toDateKey() && base !== null) {
        watcher = Pedometer.watchStepCount((r) => setReading({ key: dateKey, steps: base + r.steps }));
      }
      if (dateKey === toDateKey()) syncRecentSteps().catch(() => {});
    })();

    return () => {
      cancelled = true;
      watcher?.remove();
    };
  }, [dateKey, refreshKey]);

  /** Ask for step access again (after the user said no, or installed Health Connect). */
  const askAgain = () => {
    askRef.current = true;
    setRefreshKey((k) => k + 1);
  };

  return { access, steps: reading?.key === dateKey ? reading.steps : null, askAgain };
}

/**
 * Steps for any day: live from the phone for the last 7 days, otherwise the
 * total Pulse saved earlier.
 */
export function useDaySteps(dateKey: string) {
  const { access, steps: phoneSteps, askAgain } = useStepsForDay(dateKey);
  const [saved, setSaved] = useState<{ key: string; steps: number | null } | null>(null);

  useEffect(() => {
    if (access !== 'granted' || phoneSteps !== null) return;
    let cancelled = false;
    getStepTotals(dateKey, dateKey)
      .then((t) => {
        if (!cancelled) setSaved({ key: dateKey, steps: t[dateKey] ?? null });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [access, phoneSteps, dateKey]);

  return { access, steps: phoneSteps ?? (saved?.key === dateKey ? saved.steps : null), askAgain };
}

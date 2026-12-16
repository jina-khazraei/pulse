import { Linking, Platform } from 'react-native';
import { addDays, fromDateKey, toDateKey } from './dates';

// Android phones don't keep a step history apps can read the way iPhones do.
// Health Connect (built into Android 14+, an app on older phones) collects
// steps from the phone, Samsung Health, Google Fit or a watch, and Pulse reads
// the daily totals from there. Health Connect removes double counts between
// sources itself.

type HC = typeof import('react-native-health-connect');

let hc: HC | null | undefined;

/** Load the native module only on Android, and only if this build includes it (not Expo Go). */
function load(): HC | null {
  if (hc !== undefined) return hc;
  if (Platform.OS !== 'android') return (hc = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    hc = require('react-native-health-connect') as HC;
  } catch {
    hc = null;
  }
  return hc;
}

export type HealthConnectAccess = 'granted' | 'denied' | 'unavailable' | 'needsHealthConnect' | 'needsUpdate';

const ASKED_KEY = 'pulse.healthConnectAsked.v1';
/** Health Connect keeps 30 days before access was first given, and everything after. */
export const HC_HISTORY_DAYS = 30;

const hasStepsPermission = (perms: { recordType?: string; accessType?: string }[]) =>
  perms.some((p) => p.recordType === 'Steps' && p.accessType === 'read');

/**
 * Check Health Connect and step permission. Asks for permission automatically
 * only the first time; after that the Steps card has a button for it.
 */
export async function healthConnectAccess(askIfNeeded: boolean): Promise<HealthConnectAccess> {
  const lib = load();
  if (!lib) return 'unavailable';
  try {
    const status = await lib.getSdkStatus();
    if (status === lib.SdkAvailabilityStatus.SDK_UNAVAILABLE) return 'needsHealthConnect';
    if (status === lib.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'needsUpdate';
    if (!(await lib.initialize())) return 'unavailable';
    if (hasStepsPermission(await lib.getGrantedPermissions())) return 'granted';

    let asked = false;
    try {
      asked = localStorage.getItem(ASKED_KEY) === '1';
    } catch {
      // treat as not asked
    }
    if (!askIfNeeded && asked) return 'denied';
    try {
      localStorage.setItem(ASKED_KEY, '1');
    } catch {
      // ignore
    }
    const granted = await lib.requestPermission([{ accessType: 'read', recordType: 'Steps' }]);
    return hasStepsPermission(granted) ? 'granted' : 'denied';
  } catch {
    return 'unavailable';
  }
}

/** Steps on a day from Health Connect, or null for days it can't answer for. */
export async function healthConnectSteps(key: string): Promise<number | null> {
  const lib = load();
  const today = toDateKey();
  if (!lib || key > today || key < addDays(today, -(HC_HISTORY_DAYS - 1))) return null;
  const start = fromDateKey(key);
  const end = fromDateKey(addDays(key, 1));
  const now = new Date();
  const res = await lib.aggregateRecord({
    recordType: 'Steps',
    timeRangeFilter: {
      operator: 'between',
      startTime: start.toISOString(),
      endTime: (end > now ? now : end).toISOString(),
    },
  });
  return Math.round(res.COUNT_TOTAL ?? 0);
}

/** Open Health Connect (to give permission or check which apps share steps). */
export function openHealthConnect() {
  const lib = load();
  try {
    lib?.openHealthConnectSettings();
  } catch {
    Linking.openSettings();
  }
}

/** Health Connect on the Play Store, for Android 13 and older. */
export function installHealthConnect() {
  Linking.openURL('market://details?id=com.google.android.apps.healthdata').catch(() =>
    Linking.openURL('https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata'),
  );
}

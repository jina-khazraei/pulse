import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getCycleDays, getDiary } from './api';
import { cycleStats, findPeriods, predict } from './cycle';
import { addDays, fromDateKey, toDateKey } from './dates';
import { t, tn } from '@/i18n';
import { mealLabel } from '@/i18n/labels';
import type { Meal } from './types';

// All reminders are local notifications scheduled on the phone, so they work
// in Expo Go and without the laptop or a server. iOS allows 64 pending local
// notifications per app; this schedules well under that.

export type ReminderSettings = {
  meals: { enabled: boolean; breakfast: number; lunch: number; dinner: number }; // minutes after midnight
  water: { enabled: boolean; start: number; end: number; everyHours: number };
  period: { enabled: boolean; daysBefore: number };
  fertile: { enabled: boolean };
  weighIn: { enabled: boolean; time: number }; // Mondays
};

export const DEFAULT_REMINDERS: ReminderSettings = {
  meals: { enabled: true, breakfast: 9 * 60, lunch: 13 * 60 + 30, dinner: 19 * 60 + 30 },
  water: { enabled: true, start: 10 * 60, end: 20 * 60, everyHours: 2 },
  period: { enabled: true, daysBefore: 2 },
  fertile: { enabled: false },
  weighIn: { enabled: false, time: 8 * 60 },
};

const KEY = 'pulse.reminders.v1';
const CYCLE_KEY = 'pulse.cycleDefaults.v1';
const MEAL_DAYS_AHEAD = 10;

// Show reminders even while the app is open
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export function loadReminderSettings(): ReminderSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_REMINDERS;
    const saved = JSON.parse(raw) as Partial<ReminderSettings>;
    return {
      meals: { ...DEFAULT_REMINDERS.meals, ...saved.meals },
      water: { ...DEFAULT_REMINDERS.water, ...saved.water },
      period: { ...DEFAULT_REMINDERS.period, ...saved.period },
      fertile: { ...DEFAULT_REMINDERS.fertile, ...saved.fertile },
      weighIn: { ...DEFAULT_REMINDERS.weighIn, ...saved.weighIn },
    };
  } catch {
    return DEFAULT_REMINDERS;
  }
}

export function saveReminderSettings(s: ReminderSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // storage unavailable; settings apply for this session only
  }
}

export type PermissionState = 'granted' | 'undetermined' | 'denied';

// Android groups notifications into channels (users can mute each one in
// Settings). The permission prompt on Android 13+ only appears once a channel exists.
const CHANNEL = 'reminders';

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: t('rem.channel'),
    // eslint-disable-next-line import/namespace -- exported by expo-notifications; the lint rule can't follow it
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 150, 200],
  });
}

export async function getNotificationPermission(): Promise<PermissionState> {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

export async function requestNotificationPermission(): Promise<PermissionState> {
  await ensureChannel();
  const p = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}


function at(dateKey: string, minutes: number) {
  const d = fromDateKey(dateKey);
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d;
}

type Content = { title: string; body: string; url: string };

function content(c: Content): Notifications.NotificationContentInput {
  return { title: c.title, body: c.body, data: { url: c.url }, sound: true };
}

async function scheduleOn(date: Date, c: Content) {
  if (date.getTime() <= Date.now() + 30_000) return; // skip times already passed
  await Notifications.scheduleNotificationAsync({
    content: content(c),
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
  });
}

let running: Promise<void> | null = null;
let again = false;

/**
 * Rebuild every scheduled reminder from current settings and data.
 * Called when the diary or cycle changes and when settings change.
 * Safe to call often: overlapping calls are merged.
 */
export function refreshReminders(cycleDefaults?: { cycle: number; period: number }): Promise<void> {
  if (cycleDefaults) {
    try {
      localStorage.setItem(CYCLE_KEY, JSON.stringify(cycleDefaults));
    } catch {
      // ignore
    }
  }
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      try {
        await rebuild();
      } catch (e) {
        console.warn('Could not schedule reminders', e);
      }
    } while (again);
    running = null;
  })();
  return running;
}

async function rebuild() {
  if ((await getNotificationPermission()) !== 'granted') return;
  const s = loadReminderSettings();
  await ensureChannel(); // also renames the channel after a language change
  await Notifications.cancelAllScheduledNotificationsAsync();
  const today = toDateKey();

  // Meals: one-off reminders for the next days, skipping meals already logged today
  if (s.meals.enabled) {
    const loggedToday = new Set((await getDiary(today).catch(() => [])).map((e) => e.meal));
    const meals = ['breakfast', 'lunch', 'dinner'] as const satisfies readonly Meal[];
    for (let i = 0; i < MEAL_DAYS_AHEAD; i++) {
      const day = addDays(today, i);
      for (const meal of meals) {
        if (i === 0 && loggedToday.has(meal)) continue;
        await scheduleOn(at(day, s.meals[meal]), {
          title: t('rem.mealTitle', { meal: mealLabel(meal) }),
          body: t('rem.mealBody', { meal: mealLabel(meal).toLowerCase() }),
          url: `/add-food?meal=${meal}&date=${day}`,
        });
      }
    }
  }

  // Water: repeating daily reminders between start and end
  if (s.water.enabled) {
    const step = Math.max(1, s.water.everyHours) * 60;
    for (let m = s.water.start; m <= s.water.end; m += step) {
      await Notifications.scheduleNotificationAsync({
        content: content({ title: t('rem.waterTitle'), body: t('rem.waterBody'), url: '/' }),
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: Math.floor(m / 60),
          minute: m % 60,
          channelId: CHANNEL,
        },
      });
    }
  }

  // Weekly weigh-in on Mondays (weekday 2; 1 is Sunday)
  if (s.weighIn.enabled) {
    await Notifications.scheduleNotificationAsync({
      content: content({ title: t('rem.weighTitle'), body: t('rem.weighBody'), url: '/progress' }),
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: 2,
        hour: Math.floor(s.weighIn.time / 60),
        minute: s.weighIn.time % 60,
        channelId: CHANNEL,
      },
    });
  }

  // Cycle: based on the latest prediction
  if (s.period.enabled || s.fertile.enabled) {
    let defaults = { cycle: 28, period: 5 };
    try {
      defaults = JSON.parse(localStorage.getItem(CYCLE_KEY) ?? '') ?? defaults;
    } catch {
      // use defaults
    }
    const days = await getCycleDays(addDays(today, -400), today).catch(() => []);
    const periods = findPeriods(days);
    const stats = cycleStats(periods, today, defaults);
    const p = predict(periods, stats, today);

    if (p && !p.inPeriod && p.lateBy === 0) {
      if (s.period.enabled) {
        const n = s.period.daysBefore;
        await scheduleOn(at(addDays(p.nextStart, -n), 9 * 60), {
          title: t('rem.periodSoonTitle'),
          body: tn('rem.periodSoonBody_one', 'rem.periodSoonBody_other', n),
          url: '/cycle',
        });
        await scheduleOn(at(p.nextStart, 9 * 60), {
          title: t('rem.periodTodayTitle'),
          body: t('rem.periodTodayBody'),
          url: '/cycle',
        });
      }
      if (s.fertile.enabled) {
        await scheduleOn(at(p.fertileStart, 9 * 60), {
          title: t('rem.fertileTitle'),
          body: t('rem.fertileBody'),
          url: '/cycle',
        });
      }
    }
  }
}

/** Fires a sample reminder in 5 seconds so you can see how they look. */
export async function sendTestReminder() {
  await Notifications.scheduleNotificationAsync({
    content: content({ title: 'Pulse', body: t('rem.testBody'), url: '/' }),
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL },
  });
}

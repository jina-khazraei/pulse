import { formatDate, t } from '@/i18n';

/** Local calendar date as YYYY-MM-DD (not UTC, so late-night meals land on the right day). */
export function toDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, days: number): string {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

export function friendlyDate(key: string): string {
  const today = toDateKey();
  if (key === today) return t('common.today');
  if (key === addDays(today, -1)) return t('common.yesterday');
  if (key === addDays(today, 1)) return t('common.tomorrow');
  return formatDate(key, 'weekdayMonthDay');
}

export function shortDay(key: string): string {
  return formatDate(key, 'weekdayNarrow');
}

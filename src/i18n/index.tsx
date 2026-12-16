import 'expo-sqlite/localStorage/install'; // needed before reading the saved language
import { getLocales } from 'expo-localization';
import { toGregorian, toJalaali, jalaaliMonthLength } from 'jalaali-js';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { en, type Key } from './en';
import { fa } from './fa';

export type Lang = 'en' | 'fa';
export type { Key };

const DICTS: Record<Lang, Record<Key, string>> = { en, fa };
const STORAGE_KEY = 'pulse.language.v1';

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'fa') return saved;
  } catch {
    // storage unavailable
  }
  // First launch: follow the phone's language
  try {
    return getLocales()[0]?.languageCode === 'fa' ? 'fa' : 'en';
  } catch {
    return 'en';
  }
}

// The current language lives at module level so plain functions (reminders,
// formatters) can use it. The provider re-renders the app when it changes.
let current: Lang = initialLang();

export const getLang = () => current;
export const isRTL = () => current === 'fa';

// ---------- Translation ----------

type Vars = Record<string, string | number>;

export function t(key: Key, vars?: Vars): string {
  let s: string = DICTS[current][key] ?? en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      s = s.split(`{${k}}`).join(typeof v === 'number' ? num(v) : v);
    }
  }
  return s;
}

/** Singular/plural pick, e.g. tn('cy.daysLate_one', 'cy.daysLate_other', n). */
export function tn(one: Key, other: Key, n: number, vars?: Vars) {
  return t(n === 1 ? one : other, { n, ...vars });
}

// ---------- Numbers ----------

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** Format a number for the current language (Persian digits and separators in Persian). */
export function num(n: number, decimals = 0): string {
  const s = n.toLocaleString('en-US', { maximumFractionDigits: decimals, minimumFractionDigits: 0 });
  if (current !== 'fa') return s;
  return s.replace(/\d/g, (d) => FA_DIGITS[Number(d)]).replace(/,/g, '٬').replace(/\./g, '٫');
}

/** Digits only, no thousands separator (for years and day numbers). */
export function digits(n: number): string {
  const s = String(n);
  return current === 'fa' ? s.replace(/\d/g, (d) => FA_DIGITS[Number(d)]) : s;
}

/** A number pre-filled into a text field (no grouping, so it parses back cleanly). */
export function numInput(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '';
  const s = String(n);
  return current === 'fa' ? s.replace(/\d/g, (d) => FA_DIGITS[Number(d)]).replace(/\./g, '٫') : s;
}

/** Convert Persian/Arabic digits typed on a Persian keyboard to Latin ones. */
export function normalizeDigits(text: string): string {
  return text
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/٫/g, '.')
    .replace(/[٬،]/g, '');
}

// ---------- Dates ----------

const FA_WEEKDAYS = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
const FA_WEEKDAYS_NARROW = ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش'];
export const FA_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

function parseKey(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return { y, m, d, date: new Date(y, m - 1, d) };
}

const pad = (n: number) => String(n).padStart(2, '0');
export const keyFromParts = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

export type DateStyle = 'weekdayMonthDay' | 'monthDay' | 'full' | 'weekdayNarrow' | 'monthYear';

/** Format a YYYY-MM-DD date. Persian uses the Solar Hijri (shamsi) calendar. */
export function formatDate(key: string, style: DateStyle): string {
  const { y, m, d, date } = parseKey(key);
  if (current === 'fa') {
    const j = toJalaali(y, m, d);
    const wd = date.getDay();
    switch (style) {
      case 'weekdayMonthDay':
        return `${FA_WEEKDAYS[wd]} ${num(j.jd)} ${FA_MONTHS[j.jm - 1]}`;
      case 'monthDay':
        return `${num(j.jd)} ${FA_MONTHS[j.jm - 1]}`;
      case 'full':
        return `${FA_WEEKDAYS[wd]} ${digits(j.jd)} ${FA_MONTHS[j.jm - 1]} ${digits(j.jy)}`;
      case 'weekdayNarrow':
        return FA_WEEKDAYS_NARROW[wd];
      case 'monthYear':
        return `${FA_MONTHS[j.jm - 1]} ${digits(j.jy)}`;
    }
  }
  const opts: Record<DateStyle, Intl.DateTimeFormatOptions> = {
    weekdayMonthDay: { weekday: 'short', month: 'short', day: 'numeric' },
    monthDay: { month: 'short', day: 'numeric' },
    full: { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' },
    weekdayNarrow: { weekday: 'narrow' },
    monthYear: { month: 'long', year: 'numeric' },
  };
  return date.toLocaleDateString('en-US', opts[style]);
}

/** Time of day from minutes after midnight: "9:30 AM" or "۹:۳۰". */
export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (current === 'fa') return `${num(h)}:${num(m).padStart(2, '۰')}`;
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

/**
 * Calendar month helpers. In Persian the calendar shows Solar Hijri months
 * with Saturday-first weeks; in English, Gregorian months with Monday first.
 */
export function monthInfo(anyDayKey: string) {
  const { y, m, d } = parseKey(anyDayKey);
  if (current === 'fa') {
    const j = toJalaali(y, m, d);
    const g = toGregorian(j.jy, j.jm, 1);
    const prev = j.jm === 1 ? { jy: j.jy - 1, jm: 12 } : { jy: j.jy, jm: j.jm - 1 };
    const next = j.jm === 12 ? { jy: j.jy + 1, jm: 1 } : { jy: j.jy, jm: j.jm + 1 };
    const pg = toGregorian(prev.jy, prev.jm, 1);
    const ng = toGregorian(next.jy, next.jm, 1);
    const firstKey = keyFromParts(g.gy, g.gm, g.gd);
    return {
      firstKey,
      days: jalaaliMonthLength(j.jy, j.jm),
      offset: (new Date(g.gy, g.gm - 1, g.gd).getDay() + 1) % 7, // Saturday first
      weekdays: ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'],
      title: `${FA_MONTHS[j.jm - 1]} ${digits(j.jy)}`,
      prevKey: keyFromParts(pg.gy, pg.gm, pg.gd),
      nextKey: keyFromParts(ng.gy, ng.gm, ng.gd),
    };
  }
  const first = new Date(y, m - 1, 1);
  const prev = new Date(y, m - 2, 1);
  const next = new Date(y, m, 1);
  return {
    firstKey: keyFromParts(y, m, 1),
    days: new Date(y, m, 0).getDate(),
    offset: (first.getDay() + 6) % 7, // Monday first
    weekdays: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
    title: first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    prevKey: keyFromParts(prev.getFullYear(), prev.getMonth() + 1, 1),
    nextKey: keyFromParts(next.getFullYear(), next.getMonth() + 1, 1),
  };
}

/** Birth year shown and typed in the user's calendar (shamsi in Persian). */
export function displayBirthYear(gregorianYear: number) {
  return current === 'fa' ? gregorianYear - 621 : gregorianYear;
}
export function birthYearFromInput(year: number) {
  // Years typed as 13xx/14xx are shamsi; convert to Gregorian for storage
  return year > 1200 && year < 1600 ? year + 621 : year;
}

// ---------- Direction-aware icons ----------

export const backChevron = () => (isRTL() ? 'chevron.right' : 'chevron.left') as 'chevron.left' | 'chevron.right';
export const forwardChevron = () => (isRTL() ? 'chevron.left' : 'chevron.right') as 'chevron.left' | 'chevron.right';

// ---------- React ----------

type LangState = { lang: Lang; setLang: (l: Lang) => void };
const LangContext = createContext<LangState>({ lang: current, setLang: () => {} });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setState] = useState<Lang>(current);
  const setLang = useCallback((l: Lang) => {
    current = l;
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      // storage unavailable; applies for this session
    }
    setState(l);
  }, []);
  return <LangContext.Provider value={{ lang, setLang }}>{children}</LangContext.Provider>;
}

export const useLanguage = () => useContext(LangContext);

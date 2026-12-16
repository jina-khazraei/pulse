import { addDays, fromDateKey } from './dates';
import type { CycleDay } from './types';

// Cycle predictions use the common calendar method: average cycle length
// from the last few logged cycles, ovulation about 14 days before the next
// period, and a fertile window from 5 days before ovulation to 1 day after.
// They are estimates and must not be used as contraception.

export const SYMPTOMS = [
  'Cramps',
  'Headache',
  'Bloating',
  'Back pain',
  'Tender breasts',
  'Acne',
  'Fatigue',
  'Cravings',
  'Nausea',
  'Trouble sleeping',
];

export const MOODS = ['Happy', 'Calm', 'Energetic', 'Sensitive', 'Irritable', 'Sad', 'Anxious'];

export type Period = { start: string; end: string; length: number };

/** Whole days from a to b (positive when b is later). */
export function daysBetween(a: string, b: string): number {
  return Math.round((fromDateKey(b).getTime() - fromDateKey(a).getTime()) / 86_400_000);
}

/**
 * Group logged bleeding days into periods. Spotting alone doesn't start a
 * period, and a single unlogged day inside a period doesn't split it.
 */
export function findPeriods(days: CycleDay[]): Period[] {
  const flowDays = days
    .filter((d) => d.flow && d.flow !== 'spotting')
    .map((d) => d.day)
    .sort();
  const periods: Period[] = [];
  for (const day of flowDays) {
    const last = periods.at(-1);
    if (last && daysBetween(last.end, day) <= 2) {
      last.end = day;
      last.length = daysBetween(last.start, day) + 1;
    } else {
      periods.push({ start: day, end: day, length: 1 });
    }
  }
  return periods;
}

export type CycleStats = {
  avgCycle: number;
  avgPeriod: number;
  cycleLengths: number[];
  usingDefaults: boolean;
};

export function cycleStats(
  periods: Period[],
  today: string,
  defaults: { cycle: number; period: number },
): CycleStats {
  const lengths: number[] = [];
  for (let i = 1; i < periods.length; i++) {
    const d = daysBetween(periods[i - 1].start, periods[i].start);
    if (d >= 15 && d <= 60) lengths.push(d); // ignore gaps from missed logging
  }
  // Only finished periods count toward average period length
  const finished = periods.filter((p) => daysBetween(p.end, today) >= 2);
  const recentCycles = lengths.slice(-6);
  const recentPeriods = finished.slice(-6).map((p) => p.length);
  return {
    avgCycle: recentCycles.length ? Math.round(mean(recentCycles)) : defaults.cycle,
    avgPeriod: recentPeriods.length ? Math.round(mean(recentPeriods)) : defaults.period,
    cycleLengths: lengths,
    usingDefaults: recentCycles.length === 0,
  };
}

export type Phase = 'period' | 'follicular' | 'fertile' | 'ovulation' | 'luteal' | 'late';

export type Prediction = {
  lastStart: string;
  cycleDay: number;
  inPeriod: boolean;
  periodDay: number | null;
  nextStart: string; // projected start of the next period
  daysUntilNext: number;
  lateBy: number; // 0 when not late
  ovulation: string;
  fertileStart: string;
  fertileEnd: string;
  phase: Phase;
};

export function predict(periods: Period[], stats: CycleStats, today: string): Prediction | null {
  const last = periods.at(-1);
  if (!last || last.start > today) return null;

  const cycleDay = daysBetween(last.start, today) + 1;
  const inPeriod = today <= last.end;
  const expected = addDays(last.start, stats.avgCycle);
  const lateBy = Math.max(0, daysBetween(expected, today));
  const nextStart = lateBy > 0 ? today : expected;
  const ovulation = addDays(expected, -14);
  const fertileStart = addDays(ovulation, -5);
  const fertileEnd = addDays(ovulation, 1);

  let phase: Phase;
  if (inPeriod) phase = 'period';
  else if (lateBy > 0) phase = 'late';
  else if (today === ovulation) phase = 'ovulation';
  else if (today >= fertileStart && today <= fertileEnd) phase = 'fertile';
  else if (today < fertileStart) phase = 'follicular';
  else phase = 'luteal';

  return {
    lastStart: last.start,
    cycleDay,
    inPeriod,
    periodDay: inPeriod ? cycleDay : null,
    nextStart,
    daysUntilNext: Math.max(0, daysBetween(today, nextStart)),
    lateBy,
    ovulation,
    fertileStart,
    fertileEnd,
    phase,
  };
}

export const PHASE_LABEL: Record<Phase, string> = {
  period: 'Period',
  follicular: 'Follicular phase',
  fertile: 'Fertile window',
  ovulation: 'Estimated ovulation',
  luteal: 'Luteal phase',
  late: 'Period late',
};

export type DayMark = 'period' | 'spotting' | 'predicted' | 'fertile' | 'ovulation';

/**
 * What to show on each calendar day: logged period days, plus predicted
 * periods and fertile windows for the next few cycles.
 */
export function calendarMarks(
  days: CycleDay[],
  periods: Period[],
  stats: CycleStats,
  prediction: Prediction | null,
  cyclesAhead = 4,
): Record<string, DayMark> {
  const marks: Record<string, DayMark> = {};

  if (prediction) {
    // The current cycle's fertile window, then future cycles
    const lastEnd = periods.at(-1)?.end ?? prediction.lastStart;
    const markFertile = (ovu: string) => {
      for (let d = addDays(ovu, -5); d <= addDays(ovu, 1); d = addDays(d, 1)) {
        if (d > lastEnd) marks[d] = d === ovu ? 'ovulation' : 'fertile';
      }
    };
    if (prediction.lateBy === 0) markFertile(prediction.ovulation);
    for (let k = 0; k < cyclesAhead; k++) {
      const start = addDays(prediction.nextStart, k * stats.avgCycle);
      for (let i = 0; i < stats.avgPeriod; i++) marks[addDays(start, i)] = 'predicted';
      if (k > 0) markFertile(addDays(start, -14));
    }
  }

  // Logged data always wins over predictions
  for (const p of periods) {
    for (let d = p.start; d <= p.end; d = addDays(d, 1)) marks[d] = 'period';
  }
  for (const d of days) {
    if (d.flow === 'spotting' && marks[d.day] !== 'period') marks[d.day] = 'spotting';
  }
  return marks;
}

function mean(xs: number[]) {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

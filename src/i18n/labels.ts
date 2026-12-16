import type { Phase } from '@/lib/cycle';
import { EXERCISES } from '@/lib/nutrition';
import type { ActivityLevel, Meal } from '@/lib/types';
import { num, t, type Key } from './index';

// Data is stored in English (stable values in the database); these turn it
// into the user's language for display.

export const mealLabel = (m: Meal) => t(`meal.${m}` as Key);

export const activityLabel = (a: ActivityLevel) => t(`activity.${a}` as Key);
export const activityHint = (a: ActivityLevel) => t(`activity.${a}.hint` as Key);

export function weeklyGoalLabel(kg: number) {
  if (kg === 0) return t('goal.maintain');
  return t(kg < 0 ? 'goal.lose' : 'goal.gain', { kg: num(Math.abs(kg), 2) });
}

/** Preset exercises are saved by English name; custom ones show as typed. */
export function exerciseLabel(name: string) {
  const preset = EXERCISES.find((x) => x.name === name);
  return preset ? t(preset.key as Key) : name;
}

export const symptomLabel = (s: string) => t(`symptom.${s}` as Key);
export const moodLabel = (m: string) => t(`mood.${m}` as Key);
export const phaseLabel = (p: Phase) => t(`phase.${p}` as Key);

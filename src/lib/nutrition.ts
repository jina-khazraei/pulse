import type { ActivityLevel, FoodItem, Sex } from './types';

export const ACTIVITY: Record<ActivityLevel, { label: string; hint: string; factor: number }> = {
  sedentary: { label: 'Not very active', hint: 'Desk job, little exercise', factor: 1.2 },
  light: { label: 'Lightly active', hint: 'On your feet some of the day, or 1–3 workouts a week', factor: 1.375 },
  moderate: { label: 'Active', hint: 'Physical job, or 3–5 workouts a week', factor: 1.55 },
  very: { label: 'Very active', hint: 'Hard training most days', factor: 1.725 },
};

/** Weekly goals offered. Capped at 0.75 kg/week loss to keep targets sustainable. */
export const WEEKLY_GOALS: { kg: number; label: string }[] = [
  { kg: -0.75, label: 'Lose 0.75 kg / week' },
  { kg: -0.5, label: 'Lose 0.5 kg / week' },
  { kg: -0.25, label: 'Lose 0.25 kg / week' },
  { kg: 0, label: 'Maintain weight' },
  { kg: 0.25, label: 'Gain 0.25 kg / week' },
  { kg: 0.5, label: 'Gain 0.5 kg / week' },
];

const KCAL_PER_KG = 7700;

/** Minimum daily target the app will suggest, a common safety floor. */
export function calorieFloor(sex: Sex) {
  return sex === 'female' ? 1200 : 1500;
}

/** Mifflin–St Jeor basal metabolic rate. */
export function bmr(sex: Sex, weightKg: number, heightCm: number, age: number) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

export type GoalInput = {
  sex: Sex;
  birthYear: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  weeklyGoalKg: number;
};

export type Goals = {
  calories: number;
  maintenance: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  flooredToMinimum: boolean;
};

export function calculateGoals(input: GoalInput): Goals {
  const age = new Date().getFullYear() - input.birthYear;
  const maintenance = bmr(input.sex, input.weightKg, input.heightCm, age) * ACTIVITY[input.activity].factor;
  const dailyAdjust = (input.weeklyGoalKg * KCAL_PER_KG) / 7;
  const raw = maintenance + dailyAdjust;
  const floor = calorieFloor(input.sex);
  const calories = roundTo(Math.max(raw, floor), 10);
  return {
    calories,
    maintenance: roundTo(maintenance, 10),
    ...macroSplit(calories),
    flooredToMinimum: raw < floor,
  };
}

/** Default split: 25% protein, 45% carbs, 30% fat. */
export function macroSplit(calories: number, pct = { protein: 0.25, carbs: 0.45, fat: 0.3 }) {
  return {
    proteinG: Math.round((calories * pct.protein) / 4),
    carbsG: Math.round((calories * pct.carbs) / 4),
    fatG: Math.round((calories * pct.fat) / 9),
  };
}

/** Nutrition for a given number of grams of a food. */
export function forGrams(food: FoodItem, grams: number) {
  const f = grams / 100;
  return {
    kcal: Math.round(food.kcal100 * f),
    protein_g: round1(food.protein100 * f),
    carbs_g: round1(food.carbs100 * f),
    fat_g: round1(food.fat100 * f),
  };
}

/**
 * Rough calories burned: (MET − 1) × body weight (kg) × hours.
 * `countedBySteps` marks activities the iPhone already counts as steps.
 */
export const EXERCISES: { name: string; key: string; met: number; countedBySteps?: boolean }[] = [
  { name: 'Walking (moderate pace)', key: 'ex.walkModerate', met: 3.5, countedBySteps: true },
  { name: 'Walking (brisk)', key: 'ex.walkBrisk', met: 4.3, countedBySteps: true },
  { name: 'Running', key: 'ex.running', met: 9.8, countedBySteps: true },
  { name: 'Cycling', key: 'ex.cycling', met: 7.5 },
  { name: 'Swimming', key: 'ex.swimming', met: 7 },
  { name: 'Strength training', key: 'ex.strength', met: 5 },
  { name: 'Yoga / pilates', key: 'ex.yoga', met: 3 },
  { name: 'Dancing', key: 'ex.dancing', met: 5.5 },
  { name: 'HIIT', key: 'ex.hiit', met: 8 },
];

/**
 * Net calories (MET − 1): the resting part is already in your calorie goal,
 * so counting it again here would double count.
 */
export function exerciseKcal(met: number, weightKg: number, minutes: number) {
  return Math.round(Math.max(0, met - 1) * weightKg * (minutes / 60));
}

export function round1(n: number) {
  return Math.round(n * 10) / 10;
}

function roundTo(n: number, step: number) {
  return Math.round(n / step) * step;
}

export function sumNutrition<T extends { kcal: number; protein_g: number; carbs_g: number; fat_g: number }>(
  rows: T[],
) {
  return rows.reduce(
    (acc, r) => ({
      kcal: acc.kcal + Number(r.kcal),
      protein_g: acc.protein_g + Number(r.protein_g),
      carbs_g: acc.carbs_g + Number(r.carbs_g),
      fat_g: acc.fat_g + Number(r.fat_g),
    }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
}

// ---------- Steps → calories, without double counting ----------
//
// 1. Your calorie goal already includes the everyday movement your activity
//    level assumes. So only steps beyond what that level expects are added.
// 2. Steps are converted to *net* calories (above what your body burns at
//    rest), because resting calories are already in your goal.
// 3. Walks and runs you log as exercise are also counted by the phone, so the
//    day gets whichever is larger, never both.

/** Daily steps each activity level already assumes. */
export const STEP_BASELINE: Record<ActivityLevel, number> = {
  sedentary: 4000,
  light: 7500,
  moderate: 10000,
  very: 12500,
};

/** Walking distance from stride length (about 41.5% of height). */
export function stepsToKm(steps: number, heightCm: number) {
  return (steps * heightCm * 0.415) / 100000;
}

/** Net walking cost is about 0.5 kcal per kg of body weight per km. */
export function netStepKcal(steps: number, weightKg: number, heightCm: number) {
  return Math.round(stepsToKm(steps, heightCm) * weightKg * 0.5);
}

export function isCountedBySteps(exerciseName: string) {
  return EXERCISES.some((x) => x.countedBySteps && x.name === exerciseName);
}

export type DayBurn = {
  /** Workouts the phone can't see (gym, cycling, swimming, other) */
  otherExercise: number;
  /** Walks and runs logged by hand */
  loggedWalks: number;
  /** Calories from steps above the baseline */
  stepCalories: number;
  /** Extra from steps beyond any logged walks (what the Steps line shows) */
  stepsExtra: number;
  /** Everything added to the day's budget */
  total: number;
  baseline: number;
};

export function dayBurn(
  exercise: { name: string; kcal_burned: number; counted_by_steps?: boolean }[],
  steps: number | null,
  profile: { activity_level: ActivityLevel; height_cm: number },
  weightKg: number,
): DayBurn {
  let otherExercise = 0;
  let loggedWalks = 0;
  for (const e of exercise) {
    // Walks from Workouts videos are flagged; presets are recognised by name
    if (e.counted_by_steps || isCountedBySteps(e.name)) loggedWalks += e.kcal_burned;
    else otherExercise += e.kcal_burned;
  }
  const baseline = STEP_BASELINE[profile.activity_level];
  const stepCalories = steps ? netStepKcal(Math.max(0, steps - baseline), weightKg, profile.height_cm) : 0;
  const walking = Math.max(stepCalories, loggedWalks);
  return {
    otherExercise,
    loggedWalks,
    stepCalories,
    stepsExtra: walking - loggedWalks,
    total: otherExercise + walking,
    baseline,
  };
}

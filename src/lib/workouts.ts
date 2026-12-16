import type { IconName } from '@/components/icons';
import { t, type Key } from '@/i18n';
import { exerciseKcal } from './nutrition';
import type { Profile, WorkoutCategory, WorkoutMove, WorkoutPlatform } from './types';

// ---------- Categories ----------

export type CategoryInfo = {
  id: WorkoutCategory;
  icon: IconName;
  tone: 'pink' | 'mint';
  /** Search words for "More like this" (YouTube and TikTok) */
  query: string;
  /** Instagram hashtag page for "More like this" */
  hashtag: string;
};

export const WORKOUT_CATEGORIES: CategoryInfo[] = [
  { id: 'posture', icon: 'figure.stand', tone: 'mint', query: 'posture correction exercises', hashtag: 'postureexercises' },
  { id: 'legs_glutes', icon: 'figure.step.training', tone: 'pink', query: 'slim legs and glutes workout', hashtag: 'legworkout' },
  { id: 'arms', icon: 'figure.arms.open', tone: 'pink', query: 'slim arms workout', hashtag: 'armworkout' },
  { id: 'waist_core', icon: 'figure.core.training', tone: 'mint', query: 'slim waist core workout', hashtag: 'absworkout' },
  { id: 'cardio', icon: 'figure.run', tone: 'mint', query: 'cardio workout at home', hashtag: 'cardioworkout' },
  { id: 'full_body', icon: 'figure.mixed.cardio', tone: 'pink', query: 'full body workout at home', hashtag: 'fullbodyworkout' },
  { id: 'stretching', icon: 'figure.flexibility', tone: 'pink', query: 'stretching routine', hashtag: 'stretchingroutine' },
  { id: 'gym', icon: 'dumbbell.fill', tone: 'mint', query: 'gym workout routine', hashtag: 'gymworkout' },
];

export const categoryInfo = (id: string) => WORKOUT_CATEGORIES.find((c) => c.id === id) ?? WORKOUT_CATEGORIES[5];
export const isCategory = (id: unknown): id is WorkoutCategory => WORKOUT_CATEGORIES.some((c) => c.id === id);
export const categoryLabel = (id: WorkoutCategory) => t(`wk.cat.${id}` as Key);

/** Search words, tuned to who's searching ("for women" finds far better matches for women). */
export function moreQuery(cat: CategoryInfo, sex: Profile['sex'] | undefined) {
  return sex === 'female' ? `${cat.query} for women` : cat.query;
}

export const searchLinks = (cat: CategoryInfo, sex: Profile['sex'] | undefined) => {
  const q = encodeURIComponent(moreQuery(cat, sex));
  return {
    tiktok: `https://www.tiktok.com/search?q=${q}`,
    instagramApp: `instagram://tag?name=${cat.hashtag}`,
    instagramWeb: `https://www.instagram.com/explore/tags/${cat.hashtag}/`,
    youtube: `https://www.youtube.com/results?search_query=${q}+%23shorts`,
  };
};

// ---------- Platforms ----------

export const platformLabel = (p: WorkoutPlatform) => t(`wk.platform.${p}` as Key);

/** Badge colours in each app's own colour, so the source is recognisable at a glance. */
export const PLATFORM_COLOR: Record<WorkoutPlatform, string> = {
  tiktok: '#111111',
  youtube: '#D9252A',
  instagram: '#C13584',
  other: '#8E7480',
};

// ---------- Time and calories ----------

/** Rest between sets, only used for the "about N min" estimate. */
const REST_SECONDS = 30;

/** Seconds of actual exercise (no rest) for all sets of a move. */
export function moveActiveSeconds(m: Pick<WorkoutMove, 'sets' | 'kind' | 'reps' | 'seconds' | 'sec_per_rep' | 'per_side'>) {
  const perSet = m.kind === 'time' ? m.seconds : m.reps * m.sec_per_rep;
  return Math.max(0, m.sets * perSet * (m.per_side ? 2 : 1));
}

/**
 * Net calories for doing a move once (all sets), from its MET value and your
 * weight, the same way logged exercise is counted. Rest between sets burns
 * about what you'd burn anyway, so it isn't added.
 */
export function moveKcal(m: WorkoutMove | Omit<WorkoutMove, 'id'>, weightKg: number) {
  const seconds = moveActiveSeconds(m);
  if (seconds <= 0) return 0;
  return Math.max(1, exerciseKcal(m.met, weightKg, seconds / 60));
}

/** Whole minutes for the diary (at least 1). */
export const moveMinutes = (m: WorkoutMove) => Math.max(1, Math.round(moveActiveSeconds(m) / 60));

/** "About N min" for a whole video, including short rests between sets. */
export function videoMinutes(moves: Pick<WorkoutMove, 'sets' | 'kind' | 'reps' | 'seconds' | 'sec_per_rep' | 'per_side'>[]) {
  const s = moves.reduce((sum, m) => sum + moveActiveSeconds(m) + Math.max(0, m.sets - 1) * REST_SECONDS, 0);
  return Math.max(1, Math.round(s / 60));
}

export function formatSeconds(s: number) {
  if (s < 60) return t('wk.sec', { n: s });
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return rest ? t('wk.minSec', { m, s: rest }) : t('unit.minN', { n: m });
}

/** "3 × 15", "3 × 30 s", "12 min", with "each side" when it applies. */
export function moveAmount(m: Pick<WorkoutMove, 'sets' | 'kind' | 'reps' | 'seconds' | 'per_side'>) {
  let s: string;
  if (m.kind === 'time') {
    s = m.sets === 1 ? formatSeconds(m.seconds) : t('wk.setsTime', { sets: m.sets, time: formatSeconds(m.seconds) });
  } else {
    s = m.sets === 1 ? t('wk.reps', { n: m.reps }) : t('wk.setsReps', { sets: m.sets, reps: m.reps });
  }
  return m.per_side ? t('wk.eachSide', { amount: s }) : s;
}

/** "+24 kcal" (in Persian the sign sits where Persian readers expect it) */
export const kcalText = (n: number) => t('ex.plusKcal', { n });

// ---------- Moves ----------

export const newMoveId = () => Math.random().toString(36).slice(2, 10);

/** Default MET for a move typed in by hand, by category. */
export const CATEGORY_MET: Record<WorkoutCategory, number> = {
  posture: 2.5,
  legs_glutes: 4,
  arms: 3.5,
  waist_core: 3.8,
  cardio: 7,
  full_body: 4.5,
  stretching: 2.3,
  gym: 4.5,
};

/** Make moves from the database safe to use, whatever shape they were saved in. */
export function normalizeMoves(raw: unknown): WorkoutMove[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r) => r && typeof r === 'object' && String((r as WorkoutMove).name ?? '').trim())
    .map((r) => {
      const m = r as Partial<WorkoutMove>;
      const kind = m.kind === 'time' ? 'time' : 'reps';
      return {
        id: String(m.id || newMoveId()),
        name: String(m.name).trim(),
        sets: Math.max(1, Math.round(Number(m.sets) || 1)),
        kind,
        reps: kind === 'reps' ? Math.max(1, Math.round(Number(m.reps) || 12)) : 0,
        seconds: kind === 'time' ? Math.max(1, Math.round(Number(m.seconds) || 30)) : 0,
        per_side: m.per_side === true,
        met: Number(m.met) > 1 ? Number(m.met) : 4,
        sec_per_rep: Number(m.sec_per_rep) > 0 ? Number(m.sec_per_rep) : 3,
        counted_by_steps: m.counted_by_steps === true,
        guessed: m.guessed === true,
      } satisfies WorkoutMove;
    });
}

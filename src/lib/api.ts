import { decode } from 'base64-arraybuffer';
import { supabase } from './supabase';
import type {
  AiItem,
  CycleDay,
  FoodSource,
  MealItem,
  SavedMeal,
  DiaryEntry,
  ExerciseLog,
  FoodItem,
  NewDiaryEntry,
  NewWorkoutVideo,
  Profile,
  WeightLog,
  WorkoutCategory,
  WorkoutMove,
  WorkoutVideo,
} from './types';
import { moveKcal, moveMinutes, normalizeMoves } from './workouts';

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

const toNum = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

// ---------- Profile ----------

export async function getProfile(userId: string): Promise<Profile | null> {
  const data = check(await supabase.from('profiles').select('*').eq('id', userId).maybeSingle());
  if (!data) return null;
  return {
    ...data,
    height_cm: toNum(data.height_cm),
    start_weight_kg: toNum(data.start_weight_kg),
    goal_weight_kg: data.goal_weight_kg === null ? null : toNum(data.goal_weight_kg),
    weekly_goal_kg: toNum(data.weekly_goal_kg),
    steps_goal: data.steps_goal ?? 10000,
    cycle_length_default: data.cycle_length_default ?? 28,
    period_length_default: data.period_length_default ?? 5,
    avatar_path: data.avatar_path ?? null,
  } as Profile;
}

export async function saveProfile(profile: Profile) {
  check(await supabase.from('profiles').upsert(profile));
}

// ---------- Diary ----------

function normalizeEntry(row: Record<string, unknown>): DiaryEntry {
  return {
    ...(row as DiaryEntry),
    grams: row.grams === null ? null : toNum(row.grams),
    kcal: toNum(row.kcal),
    protein_g: toNum(row.protein_g),
    carbs_g: toNum(row.carbs_g),
    fat_g: toNum(row.fat_g),
  };
}

export async function getDiary(date: string): Promise<DiaryEntry[]> {
  const data = check(
    await supabase.from('diary_entries').select('*').eq('entry_date', date).order('created_at'),
  );
  return (data ?? []).map(normalizeEntry);
}

export async function addDiaryEntries(entries: NewDiaryEntry[]) {
  check(await supabase.from('diary_entries').insert(entries));
}

export async function deleteDiaryEntry(id: string) {
  check(await supabase.from('diary_entries').delete().eq('id', id));
}

/** Daily calorie totals between two dates (inclusive). */
export async function getCalorieTotals(from: string, to: string): Promise<Record<string, number>> {
  const data = check(
    await supabase
      .from('diary_entries')
      .select('entry_date, kcal')
      .gte('entry_date', from)
      .lte('entry_date', to),
  );
  const totals: Record<string, number> = {};
  for (const row of data ?? []) {
    totals[row.entry_date] = (totals[row.entry_date] ?? 0) + toNum(row.kcal);
  }
  return totals;
}

/** Recently logged foods, de-duplicated, for one-tap re-logging. */
export async function getRecentFoods(limit = 30): Promise<FoodItem[]> {
  const data = check(
    await supabase
      .from('diary_entries')
      .select('food_name, brand, grams, kcal, protein_g, carbs_g, fat_g, food_id')
      .order('created_at', { ascending: false })
      .limit(150),
  );
  const seen = new Set<string>();
  const foods: FoodItem[] = [];
  for (const raw of data ?? []) {
    const r = normalizeEntry(raw);
    // Quick-add entries have no weight, so they can't be rescaled; skip them
    if (!r.grams || r.grams <= 0) continue;
    const key = `${r.food_name}|${r.brand ?? ''}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const g = r.grams;
    const f = 100 / g;
    foods.push({
      id: r.food_id ?? undefined,
      name: r.food_name,
      brand: r.brand,
      kcal100: r.kcal * f,
      protein100: r.protein_g * f,
      carbs100: r.carbs_g * f,
      fat100: r.fat_g * f,
      servingG: g,
      servingLabel: null,
      source: 'recent',
    });
    if (foods.length >= limit) break;
  }
  return foods;
}

// ---------- Saved / custom foods ----------

function rowToFood(row: Record<string, unknown>): FoodItem {
  return {
    id: row.id as string,
    name: row.name as string,
    brand: (row.brand as string) ?? null,
    barcode: (row.barcode as string) ?? null,
    kcal100: toNum(row.kcal_per_100g),
    protein100: toNum(row.protein_per_100g),
    carbs100: toNum(row.carbs_per_100g),
    fat100: toNum(row.fat_per_100g),
    servingG: row.serving_g === null ? null : toNum(row.serving_g),
    servingLabel: (row.serving_label as string) ?? null,
    source: (['openfoodfacts', 'ai', 'recipe', 'label'].includes(row.source as string)
      ? row.source
      : 'custom') as FoodSource,
    ingredients: (row.ingredients as AiItem[] | null) ?? null,
    servings: row.servings === null || row.servings === undefined ? null : toNum(row.servings),
  };
}

export async function getMyFoods(): Promise<FoodItem[]> {
  const data = check(
    await supabase.from('foods').select('*').order('created_at', { ascending: false }).limit(200),
  );
  return (data ?? []).map(rowToFood);
}

export async function findMyFoodByBarcode(barcode: string): Promise<FoodItem | null> {
  const data = check(
    await supabase.from('foods').select('*').eq('barcode', barcode).limit(1).maybeSingle(),
  );
  return data ? rowToFood(data) : null;
}

export async function saveFood(food: FoodItem, source: FoodSource = 'custom') {
  const data = check(
    await supabase
      .from('foods')
      .insert({
        name: food.name,
        brand: food.brand ?? null,
        barcode: food.barcode ?? null,
        kcal_per_100g: food.kcal100,
        protein_per_100g: food.protein100,
        carbs_per_100g: food.carbs100,
        fat_per_100g: food.fat100,
        serving_g: food.servingG ?? null,
        serving_label: food.servingLabel ?? null,
        source,
        ingredients: food.ingredients ?? null,
        servings: food.servings ?? null,
      })
      .select('*')
      .single(),
  );
  return rowToFood(data);
}

export async function deleteFood(id: string) {
  check(await supabase.from('foods').delete().eq('id', id));
}

// ---------- Water ----------

export async function getWater(date: string): Promise<number> {
  const data = check(await supabase.from('water_logs').select('ml').eq('entry_date', date));
  return (data ?? []).reduce((sum, r) => sum + toNum(r.ml), 0);
}

export async function addWater(date: string, ml: number) {
  check(await supabase.from('water_logs').insert({ entry_date: date, ml }));
}

/** Undo the most recent water entry for a day. */
export async function removeLastWater(date: string) {
  const last = check(
    await supabase
      .from('water_logs')
      .select('id')
      .eq('entry_date', date)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
  if (last) check(await supabase.from('water_logs').delete().eq('id', last.id));
}

// ---------- Weight ----------

export async function getWeights(limit = 90): Promise<WeightLog[]> {
  const data = check(
    await supabase
      .from('weight_logs')
      .select('id, entry_date, weight_kg')
      .order('entry_date', { ascending: false })
      .limit(limit),
  );
  return (data ?? []).map((r) => ({ ...r, weight_kg: toNum(r.weight_kg) })).reverse();
}

export async function logWeight(date: string, kg: number) {
  check(
    await supabase
      .from('weight_logs')
      .upsert({ entry_date: date, weight_kg: kg }, { onConflict: 'user_id,entry_date' }),
  );
}

export async function deleteWeight(id: string) {
  check(await supabase.from('weight_logs').delete().eq('id', id));
}

// ---------- Exercise ----------

export async function getExercise(date: string): Promise<ExerciseLog[]> {
  const data = check(
    await supabase.from('exercise_logs').select('*').eq('entry_date', date).order('created_at'),
  );
  return data ?? [];
}

export async function addExercise(entry: Omit<ExerciseLog, 'id'>) {
  check(await supabase.from('exercise_logs').insert(entry));
}

export async function deleteExercise(id: string) {
  check(await supabase.from('exercise_logs').delete().eq('id', id));
}

// ---------- Steps ----------

/** Save daily step totals (one row per day; later syncs overwrite). */
export async function saveStepTotals(days: { day: string; steps: number }[]) {
  if (!days.length) return;
  check(await supabase.from('step_logs').upsert(days, { onConflict: 'user_id,day' }));
}

export async function getStepTotals(from: string, to: string): Promise<Record<string, number>> {
  const data = check(
    await supabase.from('step_logs').select('day, steps').gte('day', from).lte('day', to),
  );
  const out: Record<string, number> = {};
  for (const r of data ?? []) out[r.day] = toNum(r.steps);
  return out;
}

// ---------- Cycle ----------

export async function getCycleDays(from: string, to: string): Promise<CycleDay[]> {
  const data = check(
    await supabase
      .from('cycle_days')
      .select('id, day, flow, symptoms, moods, notes')
      .gte('day', from)
      .lte('day', to)
      .order('day'),
  );
  return (data ?? []).map((r) => ({
    ...r,
    symptoms: r.symptoms ?? [],
    moods: r.moods ?? [],
  })) as CycleDay[];
}

export async function getCycleDay(day: string): Promise<CycleDay | null> {
  const data = check(
    await supabase.from('cycle_days').select('id, day, flow, symptoms, moods, notes').eq('day', day).maybeSingle(),
  );
  return data ? ({ ...data, symptoms: data.symptoms ?? [], moods: data.moods ?? [] } as CycleDay) : null;
}

/** Save a day's log. A day with nothing logged is removed. */
export async function saveCycleDay(entry: CycleDay) {
  const empty = !entry.flow && !entry.symptoms.length && !entry.moods.length && !entry.notes?.trim();
  if (empty) {
    check(await supabase.from('cycle_days').delete().eq('day', entry.day));
    return;
  }
  check(
    await supabase.from('cycle_days').upsert(
      {
        day: entry.day,
        flow: entry.flow,
        symptoms: entry.symptoms,
        moods: entry.moods,
        notes: entry.notes?.trim() || null,
      },
      { onConflict: 'user_id,day' },
    ),
  );
}

export async function updateCycleDefaults(userId: string, cycleLength: number, periodLength: number) {
  check(
    await supabase
      .from('profiles')
      .update({ cycle_length_default: cycleLength, period_length_default: periodLength })
      .eq('id', userId),
  );
}

// ---------- Saved meals ----------

export async function getSavedMeals(): Promise<SavedMeal[]> {
  const data = check(
    await supabase.from('saved_meals').select('id, name, items, created_at').order('created_at', { ascending: false }),
  );
  return (data ?? []).map((r) => ({ ...r, items: (r.items ?? []) as MealItem[] }));
}

export async function saveMeal(name: string, items: MealItem[]) {
  const clean = items.map((i) => ({
    food_name: i.food_name,
    brand: i.brand ?? null,
    grams: i.grams ?? null,
    kcal: Math.round(Number(i.kcal)),
    protein_g: Number(i.protein_g),
    carbs_g: Number(i.carbs_g),
    fat_g: Number(i.fat_g),
  }));
  check(await supabase.from('saved_meals').insert({ name: name.trim(), items: clean }));
}

export async function deleteSavedMeal(id: string) {
  check(await supabase.from('saved_meals').delete().eq('id', id));
}

// ---------- Profile photo ----------

const AVATARS = 'avatars';

/** Upload a square JPEG (base64) as the user's profile photo. */
export async function uploadAvatar(userId: string, base64: string): Promise<string> {
  // A new file name each time, so phones never show a cached old photo
  const path = `${userId}/avatar-${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from(AVATARS)
    .upload(path, decode(base64), { contentType: 'image/jpeg', upsert: true });
  if (error) throw new Error(error.message);
  const previous = await getProfile(userId).then((p) => p?.avatar_path ?? null).catch(() => null);
  check(await supabase.from('profiles').update({ avatar_path: path }).eq('id', userId));
  if (previous && previous !== path) await supabase.storage.from(AVATARS).remove([previous]).catch(() => {});
  return path;
}

export async function removeAvatar(userId: string, path: string | null) {
  check(await supabase.from('profiles').update({ avatar_path: null }).eq('id', userId));
  if (path) await supabase.storage.from(AVATARS).remove([path]).catch(() => {});
}

/** A temporary link to show the photo (the bucket is private). */
export async function avatarUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(AVATARS).createSignedUrl(path, 60 * 60 * 24 * 7);
  return error ? null : data.signedUrl;
}

// ---------- Workouts ----------

const COVERS = 'workout-covers';

function rowToVideo(row: Record<string, unknown>): WorkoutVideo {
  return { ...(row as WorkoutVideo), moves: normalizeMoves(row.moves) };
}

export async function getWorkoutVideos(): Promise<WorkoutVideo[]> {
  const data = check(
    await supabase.from('workout_videos').select('*').order('created_at', { ascending: false }).limit(500),
  );
  return (data ?? []).map(rowToVideo);
}

export async function getWorkoutVideo(id: string): Promise<WorkoutVideo | null> {
  const data = check(await supabase.from('workout_videos').select('*').eq('id', id).maybeSingle());
  return data ? rowToVideo(data) : null;
}

/** An already-saved copy of the same video, if there is one. */
export async function findWorkoutVideo(platform: string, externalId: string): Promise<WorkoutVideo | null> {
  const data = check(
    await supabase
      .from('workout_videos')
      .select('*')
      .eq('platform', platform)
      .eq('external_id', externalId)
      .limit(1)
      .maybeSingle(),
  );
  return data ? rowToVideo(data) : null;
}

export class DuplicateVideoError extends Error {}

export async function addWorkoutVideo(video: NewWorkoutVideo): Promise<WorkoutVideo> {
  const res = await supabase.from('workout_videos').insert(video).select('*').single();
  if (res.error?.code === '23505') throw new DuplicateVideoError(res.error.message);
  return rowToVideo(check(res));
}

export async function updateWorkoutVideo(
  id: string,
  patch: { title: string; category: WorkoutCategory; moves: WorkoutMove[] },
) {
  check(await supabase.from('workout_videos').update(patch).eq('id', id));
}

/** Delete a video and its cover. Calories already logged from it stay in the diary. */
export async function deleteWorkoutVideo(video: WorkoutVideo) {
  check(await supabase.from('workout_videos').delete().eq('id', video.id));
  if (video.cover_path) await supabase.storage.from(COVERS).remove([video.cover_path]).catch(() => {});
}

/** Keep a copy of the cover (TikTok's own links stop working after a while). */
export async function uploadWorkoutCover(userId: string, base64: string, mime: string): Promise<string> {
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(COVERS).upload(path, decode(base64), { contentType: mime });
  if (error) throw new Error(error.message);
  return path;
}

export async function removeWorkoutCover(path: string) {
  await supabase.storage.from(COVERS).remove([path]).catch(() => {});
}

// Covers are private, so they're shown through signed links. Links are kept
// (in storage) until a day before they expire, so the phone can reuse the
// images it already downloaded instead of fetching them again.
const LINK_DAYS = 7;
const LINK_CACHE_KEY = 'pulse.coverLinks.v1';
let linkCache: Record<string, { url: string; exp: number }> | null = null;

function loadLinkCache() {
  if (linkCache) return linkCache;
  try {
    linkCache = JSON.parse(localStorage.getItem(LINK_CACHE_KEY) ?? '{}') ?? {};
  } catch {
    linkCache = {};
  }
  return linkCache!;
}

export async function coverUrls(paths: string[]): Promise<Record<string, string>> {
  const cache = loadLinkCache();
  const now = Date.now();
  const out: Record<string, string> = {};
  const missing: string[] = [];
  for (const p of new Set(paths)) {
    const c = cache[p];
    if (c && c.exp - now > 24 * 3600 * 1000) out[p] = c.url;
    else missing.push(p);
  }
  if (missing.length) {
    const { data } = await supabase.storage.from(COVERS).createSignedUrls(missing, LINK_DAYS * 24 * 3600);
    for (const d of data ?? []) {
      if (!d.path || !d.signedUrl) continue;
      out[d.path] = d.signedUrl;
      cache[d.path] = { url: d.signedUrl, exp: now + LINK_DAYS * 24 * 3600 * 1000 };
    }
    // Forget links that have expired
    for (const [k, v] of Object.entries(cache)) if (v.exp < now) delete cache[k];
    try {
      localStorage.setItem(LINK_CACHE_KEY, JSON.stringify(cache));
    } catch {
      // storage unavailable; links still work for this session
    }
  }
  return out;
}

export type WorkoutLog = {
  id: string;
  workout_video_id: string | null;
  workout_move_id: string;
  kcal_burned: number;
};

/** Moves ticked on a day (each is an exercise log in the diary). */
export async function getWorkoutLogs(date: string): Promise<WorkoutLog[]> {
  const data = check(
    await supabase
      .from('exercise_logs')
      .select('id, workout_video_id, workout_move_id, kcal_burned')
      .eq('entry_date', date)
      .not('workout_move_id', 'is', null),
  );
  return (data ?? []) as WorkoutLog[];
}

/** Tick moves: each becomes an exercise log, so it shows in the diary and counts toward the day. */
export async function logWorkoutMoves(date: string, video: WorkoutVideo, moves: WorkoutMove[], weightKg: number) {
  if (!moves.length) return;
  const rows = moves.map((m) => ({
    entry_date: date,
    name: m.name,
    minutes: moveMinutes(m),
    kcal_burned: moveKcal(m, weightKg),
    workout_video_id: video.id,
    workout_move_id: m.id,
    counted_by_steps: m.counted_by_steps,
  }));
  check(
    await supabase.from('exercise_logs').upsert(rows, {
      onConflict: 'user_id,entry_date,workout_video_id,workout_move_id',
      ignoreDuplicates: true,
    }),
  );
}

export async function unlogWorkoutMove(date: string, videoId: string, moveId: string) {
  check(
    await supabase
      .from('exercise_logs')
      .delete()
      .eq('entry_date', date)
      .eq('workout_video_id', videoId)
      .eq('workout_move_id', moveId),
  );
}

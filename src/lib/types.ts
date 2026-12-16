export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snacks';
export const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snacks'];
export const MEAL_LABELS: Record<Meal, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snacks: 'Snacks',
};

export type Sex = 'female' | 'male';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very';

export type Profile = {
  id: string;
  display_name: string | null;
  sex: Sex;
  birth_year: number;
  height_cm: number;
  start_weight_kg: number;
  goal_weight_kg: number | null;
  activity_level: ActivityLevel;
  weekly_goal_kg: number;
  calorie_goal: number;
  protein_goal_g: number;
  carbs_goal_g: number;
  fat_goal_g: number;
  water_goal_ml: number;
  steps_goal: number;
  cycle_length_default: number;
  period_length_default: number;
  /** Path of the profile photo in the private "avatars" storage bucket */
  avatar_path: string | null;
};

/** A food with nutrition per 100 g — the common shape used across sources. */
export type FoodItem = {
  id?: string; // set when it's a saved food in our database
  name: string;
  brand?: string | null;
  barcode?: string | null;
  kcal100: number;
  protein100: number;
  carbs100: number;
  fat100: number;
  servingG?: number | null;
  servingLabel?: string | null;
  source: FoodSource | 'recent';
  /** Recipes only: the ingredient list and how many servings it makes */
  ingredients?: AiItem[] | null;
  servings?: number | null;
};

export type FoodSource = 'custom' | 'openfoodfacts' | 'ai' | 'recipe' | 'label';

export type DiaryEntry = {
  id: string;
  entry_date: string;
  meal: Meal;
  food_name: string;
  brand: string | null;
  grams: number | null;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  food_id: string | null;
  source: string;
  created_at: string;
};

export type NewDiaryEntry = Omit<DiaryEntry, 'id' | 'created_at' | 'food_id' | 'brand'> & {
  food_id?: string | null;
  brand?: string | null;
};

export type ExerciseLog = {
  id: string;
  entry_date: string;
  name: string;
  minutes: number;
  kcal_burned: number;
  /** Set when the log came from ticking a move in Workouts */
  workout_video_id?: string | null;
  workout_move_id?: string | null;
  /** Walking/running the phone may also count as steps */
  counted_by_steps?: boolean;
};

export type WeightLog = { id: string; entry_date: string; weight_kg: number };

/** One item the AI found in a photo or description. */
export type AiItem = {
  name: string;
  grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  confidence: 'low' | 'medium' | 'high';
};

export type AiResult = { meal_title: string; items: AiItem[]; notes: string };

export type Flow = 'spotting' | 'light' | 'medium' | 'heavy';

export type CycleDay = {
  id?: string;
  day: string; // YYYY-MM-DD
  flow: Flow | null;
  symptoms: string[];
  moods: string[];
  notes: string | null;
};

/** What the AI read from a nutrition facts table. */
export type LabelResult = {
  found: boolean;
  product_name: string;
  brand: string;
  basis: 'per100g' | 'perServing';
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  serving_g: number;
  serving_label: string;
  confidence: 'low' | 'medium' | 'high';
  notes: string;
};

/** One food inside a saved meal. */
export type MealItem = {
  food_name: string;
  brand?: string | null;
  grams: number | null;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
};

export type SavedMeal = { id: string; name: string; items: MealItem[]; created_at: string };

// ---------- Workouts ----------

export type WorkoutPlatform = 'tiktok' | 'youtube' | 'instagram' | 'other';

export type WorkoutCategory =
  | 'posture'
  | 'legs_glutes'
  | 'arms'
  | 'waist_core'
  | 'cardio'
  | 'full_body'
  | 'stretching'
  | 'gym';

/** One exercise in a saved video, with a checkbox each day. */
export type WorkoutMove = {
  id: string;
  name: string;
  sets: number;
  kind: 'reps' | 'time';
  reps: number;
  seconds: number;
  /** Done on each leg/arm/side, so it takes twice as long */
  per_side: boolean;
  met: number;
  sec_per_rep: number;
  counted_by_steps: boolean;
  /** The caption didn't give these numbers, so the AI suggested them */
  guessed: boolean;
};

export type WorkoutVideo = {
  id: string;
  platform: WorkoutPlatform;
  url: string;
  external_id: string | null;
  title: string;
  author: string | null;
  caption: string | null;
  category: WorkoutCategory;
  moves: WorkoutMove[];
  cover_path: string | null;
  notes: string | null;
  created_at: string;
};

export type NewWorkoutVideo = Omit<WorkoutVideo, 'id' | 'created_at'>;

export type CoverImage = { base64: string; mime: 'image/jpeg' | 'image/png' | 'image/webp' };

/** What the server read from a link, plus the AI's checklist. */
export type WorkoutImport = {
  platform: WorkoutPlatform;
  url: string;
  externalId: string | null;
  author: string | null;
  caption: string | null;
  cover: CoverImage | null;
  isWorkout: boolean;
  title: string;
  category: WorkoutCategory;
  moves: Omit<WorkoutMove, 'id'>[];
  notes: string;
};

/** A YouTube Short suggested under "More like this". */
export type MoreVideo = { videoId: string; title: string; channel: string; thumbnail: string };

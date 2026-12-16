import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { getLang, t } from '@/i18n';
import { supabase } from './supabase';
import type { AiResult, LabelResult, MoreVideo, WorkoutImport } from './types';

/**
 * Shrink a photo and return base64 JPEG. Meals need ~1024 px; nutrition
 * labels use more pixels so small print stays readable.
 */
export async function prepareImage(uri: string, width: number, height: number, max = 1024): Promise<string> {
  const MAX = max;
  const ctx = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX) {
    ctx.resize(width >= height ? { width: MAX } : { height: MAX });
  }
  const image = await ctx.renderAsync();
  const saved = await image.saveAsync({ base64: true, compress: max > 1024 ? 0.85 : 0.7, format: SaveFormat.JPEG });
  if (!saved.base64) throw new Error(t('photo.cantUse'));
  return saved.base64;
}

type Mode = 'meal' | 'recipe' | 'label';

/** An error from a server function, with a code the app can explain in the user's language. */
export class AiError extends Error {
  constructor(
    message: string,
    public code: string | null = null,
  ) {
    super(message);
  }
}

async function invoke<T>(fn: 'analyze-meal' | 'workout-video', body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fn, {
    // language makes the AI reply with names in Persian or English
    body: { ...body, language: getLang() },
  });
  if (error) {
    let message = t('ai.defaultError');
    let code: string | null = null;
    if (error instanceof FunctionsHttpError) {
      try {
        const res = await error.context.json();
        if (res?.error) message = res.error;
        if (typeof res?.code === 'string') code = res.code;
        // Daily AI limits: explain them in the user's language
        if (code === 'daily_limit') {
          message = typeof res?.limit === 'number' ? t('ai.limitUser', { n: res.limit }) : t('ai.limitUserPlain');
        } else if (code === 'busy_today') {
          message = t('ai.limitTotal');
        }
      } catch {
        // keep default message
      }
    }
    throw new AiError(message, code);
  }
  return data as T;
}

const callAi = <T,>(body: Record<string, unknown>) => invoke<T>('analyze-meal', { ...body, mediaType: 'image/jpeg' });

/** Estimate a meal from a photo and/or text, or a recipe's ingredients. */
export function analyzeMeal(
  input: { imageBase64?: string; description?: string },
  mode: Exclude<Mode, 'label'> = 'meal',
): Promise<AiResult> {
  return callAi<AiResult>({ ...input, mode });
}

/** Read a nutrition facts table from a photo of the package. */
export function readNutritionLabel(imageBase64: string): Promise<LabelResult> {
  return callAi<LabelResult>({ imageBase64, mode: 'label' });
}

/**
 * Read a workout video from its link: caption, cover and the AI's checklist.
 * Instagram (or a link that can't be read) needs a screenshot instead.
 */
export function importWorkoutVideo(input: { url: string; imageBase64?: string; note?: string }): Promise<WorkoutImport> {
  return invoke<WorkoutImport>('workout-video', { action: 'import', ...input });
}

export type MoreResult = {
  /** false until a YouTube key is added on the server */
  available: boolean;
  items: MoreVideo[];
  nextPageToken?: string | null;
  error?: string;
};

/** YouTube Shorts for "More like this". */
export function findMoreVideos(query: string, pageToken?: string | null): Promise<MoreResult> {
  return invoke<MoreResult>('workout-video', { action: 'more', query, pageToken: pageToken ?? undefined });
}

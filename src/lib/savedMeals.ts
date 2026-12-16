import * as Haptics from 'expo-haptics';
import { Alert } from 'react-native';
import { askText } from '@/components/Dialogs';
import { t } from '@/i18n';
import { saveMeal } from './api';
import type { MealItem } from './types';

/**
 * Ask for a name, then save these foods as a meal that can be logged again in
 * one tap from Add food → Meals.
 */
export async function promptSaveMeal(defaultName: string, items: MealItem[], onSaved?: () => void) {
  if (!items.length) return;
  const value = await askText({ title: t('meal.namePrompt'), message: t('meal.namePromptBody'), defaultValue: defaultName });
  if (value === null) return;
  const name = value.trim() || defaultName;
  try {
    await saveMeal(name, items);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert(t('meal.saved'), name);
    onSaved?.();
  } catch (e) {
    Alert.alert(t('common.couldNotSave'), e instanceof Error ? e.message : String(e));
  }
}

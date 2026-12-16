import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';

/** After logging, close the add-food flow and land back on the diary. */
export function backToDiary() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  router.dismissTo('/');
}

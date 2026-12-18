/**
 * Turns links that open the app into app routes before Expo Router sees them.
 *
 * When someone shares a video to Pulse from TikTok, YouTube or Instagram, the
 * share extension (iOS) or share intent (Android) opens `pulse://expo-sharing`.
 * The shared link itself waits in expo-sharing's store, so read it here and
 * open the Add workout screen with it, the same as pasting the link.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  if (!path.includes('expo-sharing')) return path;

  try {
    // Loaded only for shares, so an older app build without this native module
    // never loads it when it receives an over-the-air update.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Sharing = require('expo-sharing') as typeof import('expo-sharing');
    const shared = Sharing.getSharedPayloads().find(
      (p) => (p.shareType === 'url' || p.shareType === 'text') && p.value.trim(),
    );
    Sharing.clearSharedPayloads();
    if (shared) return `/add-workout?url=${encodeURIComponent(shared.value.trim())}`;
  } catch (e) {
    console.warn('Could not read the shared link', e);
  }
  return '/workouts';
}

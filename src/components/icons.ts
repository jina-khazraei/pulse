import type { AndroidSymbol } from 'expo-symbols';
import type { SFSymbol } from 'sf-symbols-typescript';

/**
 * Every icon Pulse uses: the iPhone (SF Symbols) name and its Android
 * (Material Symbols) match. Only names listed here can be used, so an icon
 * can never be missing on one platform.
 */
export const ICONS = {
  // Navigation and actions
  plus: 'add',
  'plus.circle.fill': 'add_circle',
  checkmark: 'check',
  'checkmark.seal.fill': 'verified',
  'checkmark.circle.fill': 'check_circle',
  checklist: 'checklist',
  xmark: 'close',
  'xmark.circle.fill': 'cancel',
  trash: 'delete',
  pencil: 'edit',
  'square.and.pencil': 'edit_square',
  link: 'link',
  'doc.on.clipboard': 'content_paste',
  magnifyingglass: 'search',
  'arrow.clockwise': 'refresh',
  'chevron.left': 'chevron_left',
  'chevron.right': 'chevron_right',
  gear: 'settings',
  'slider.horizontal.3': 'tune',
  sparkles: 'auto_awesome',
  'questionmark.circle': 'help',
  'exclamationmark.triangle.fill': 'warning',
  'wifi.exclamationmark': 'wifi_off',
  'play.fill': 'play_arrow',
  bell: 'notifications',
  clock: 'schedule',
  'bell.fill': 'notifications',
  'tray.and.arrow.down': 'move_to_inbox',
  'tray.full': 'inbox',
  'tray.full.fill': 'inbox',
  'square.stack.3d.up': 'stacks',
  'text.bubble.fill': 'chat_bubble',
  'person.crop.circle.fill': 'account_circle',

  // Camera and food
  'camera.fill': 'photo_camera',
  'camera.viewfinder': 'screenshot_region',
  'photo.on.rectangle': 'photo_library',
  'barcode.viewfinder': 'barcode_scanner',
  'doc.text.viewfinder': 'document_scanner',
  'frying.pan.fill': 'skillet',
  'book.closed.fill': 'menu_book',
  'bolt.fill': 'bolt',
  'drop.fill': 'water_drop',
  'flame.fill': 'local_fire_department',
  'chart.xyaxis.line': 'show_chart',

  // Activity and workouts
  'figure.walk': 'directions_walk',
  'figure.run': 'directions_run',
  'figure.stand': 'accessibility',
  'figure.step.training': 'stairs',
  'figure.arms.open': 'accessibility_new',
  'figure.core.training': 'sports_gymnastics',
  'figure.mixed.cardio': 'sports_martial_arts',
  'figure.flexibility': 'self_improvement',
  'figure.strengthtraining.traditional': 'exercise',
  'dumbbell.fill': 'fitness_center',
} as const satisfies Partial<Record<SFSymbol, AndroidSymbol>>;

export type IconName = keyof typeof ICONS;

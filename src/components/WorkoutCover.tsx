import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '@/i18n';
import { makeStyles, radius, useTheme } from '@/lib/theme';
import type { WorkoutCategory, WorkoutPlatform } from '@/lib/types';
import { categoryInfo, PLATFORM_COLOR, platformLabel } from '@/lib/workouts';
import { Icon } from './ui';

type Props = {
  uri: string | null;
  platform: WorkoutPlatform;
  category: WorkoutCategory;
  width: number;
  height: number;
  /** Opens the video in its app; leave out for a plain preview */
  onPress?: () => void;
};

/**
 * A video's cover with the app it came from. If the cover is missing or
 * won't load, it shows the category's icon instead, so the layout never breaks.
 */
export function WorkoutCover({ uri, platform, category, width, height, onPress }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const cat = categoryInfo(category);
  const showImage = !!uri && failedUri !== uri;
  const tint = cat.tone === 'mint' ? colors.mint : colors.accent;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'image'}
      accessibilityLabel={onPress ? t('wk.watchIn', { app: platformLabel(platform) }) : undefined}
      style={({ pressed }) => [
        styles.cover,
        { width, height, backgroundColor: cat.tone === 'mint' ? colors.mintSoft : colors.accentSoft },
        pressed && { opacity: 0.85 },
      ]}
    >
      {showImage ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailedUri(uri)} />
      ) : (
        <Icon name={cat.icon} size={Math.round(width * 0.38)} color={tint} />
      )}
      {platform !== 'other' ? (
        <View style={[styles.badge, { backgroundColor: PLATFORM_COLOR[platform] }]}>
          <Text style={styles.badgeText} numberOfLines={1}>
            {platformLabel(platform)}
          </Text>
        </View>
      ) : null}
      {onPress ? (
        <View style={styles.play}>
          <Icon name="play.fill" size={12} color="#FFFFFF" />
        </View>
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles(() => ({
  cover: {
    borderRadius: radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 6,
    start: 6,
    maxWidth: '85%',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '700' },
  play: {
    position: 'absolute',
    bottom: 6,
    end: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

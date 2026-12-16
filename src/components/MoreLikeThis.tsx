import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import { isRTL, t } from '@/i18n';
import { findMoreVideos } from '@/lib/ai';
import { toDateKey } from '@/lib/dates';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';
import type { MoreVideo, Profile } from '@/lib/types';
import { youtubeShortUrl } from '@/lib/videoLinks';
import { moreQuery, searchLinks, type CategoryInfo } from '@/lib/workouts';
import { Icon } from './ui';

// Results are kept for the day, so opening a category again doesn't use up
// the free YouTube search allowance.
const CACHE_KEY = 'pulse.moreLikeThis.v1';
type Cached = { day: string; items: MoreVideo[]; next: string | null };

function readCache(key: string): Cached | null {
  try {
    const all = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, Cached>;
    const c = all[key];
    return c && c.day === toDateKey() ? c : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, value: Cached) {
  try {
    const all = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, Cached>;
    for (const k of Object.keys(all)) if (all[k].day !== value.day) delete all[k];
    all[key] = value;
    localStorage.setItem(CACHE_KEY, JSON.stringify(all));
  } catch {
    // storage unavailable
  }
}

type State =
  | { status: 'loading' }
  | { status: 'ready'; items: MoreVideo[]; next: string | null }
  | { status: 'off' }
  | { status: 'error'; message: string };

async function openUrl(primary: string, fallback?: string) {
  try {
    await Linking.openURL(primary);
  } catch {
    if (fallback) {
      try {
        await Linking.openURL(fallback);
        return;
      } catch {
        // fall through
      }
    }
    Alert.alert(t('wk.cantOpen'));
  }
}

type Props = {
  category: CategoryInfo;
  sex: Profile['sex'] | undefined;
  /** YouTube ids already saved, so they aren't suggested again */
  savedIds: Set<string>;
  onAdd: (url: string) => void;
};

/**
 * "More like this": YouTube Shorts shown right here (once a YouTube key is set
 * up on the server), plus buttons that open TikTok and Instagram searches in
 * their own apps. Those two don't let other apps search their videos.
 */
export function MoreLikeThis({ category, sex, savedIds, onAdd }: Props) {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const query = moreQuery(category, sex);
  const cacheKey = `${category.id}|${query}`;
  const [state, setState] = useState<State>(() => {
    const c = readCache(cacheKey);
    return c ? { status: 'ready', items: c.items, next: c.next } : { status: 'loading' };
  });
  const scrollRef = useRef<ScrollViewInstance>(null);
  const links = searchLinks(category, sex);
  const rtl = isRTL();

  /** Fetch one page of suggestions and return what to show. */
  const request = useCallback(
    async (pageToken: string | null): Promise<State> => {
      try {
        const res = await findMoreVideos(query, pageToken);
        if (!res.available) return { status: 'off' };
        if (res.error && !res.items.length) {
          return { status: 'error', message: res.error === 'quota' ? t('wk.moreQuota') : t('wk.moreError') };
        }
        const next = res.nextPageToken ?? null;
        writeCache(cacheKey, { day: toDateKey(), items: res.items, next });
        return { status: 'ready', items: res.items, next };
      } catch {
        return { status: 'error', message: t('wk.moreError') };
      }
    },
    [query, cacheKey],
  );

  // The first load starts in the loading state already
  useEffect(() => {
    if (readCache(cacheKey)) return;
    let cancelled = false;
    request(null).then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, [cacheKey, request]);

  const fetchPage = (pageToken: string | null) => {
    setState({ status: 'loading' });
    request(pageToken).then(setState);
  };

  const items = state.status === 'ready' ? state.items.filter((v) => !savedIds.has(v.videoId)) : [];
  // Horizontal lists start from the right in Persian
  const ordered = rtl ? [...items].reverse() : items;

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.header}>
        <Text style={type.h2}>{t('wk.moreLikeThis')}</Text>
        {state.status === 'ready' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Text style={type.small}>{t('wk.fromYouTube')}</Text>
            {state.next ? (
              <Pressable
                hitSlop={10}
                onPress={() => fetchPage(state.next)}
                accessibilityRole="button"
                accessibilityLabel={t('wk.showOthers')}
              >
                <Icon name="arrow.clockwise" size={16} color={colors.accent} />
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>

      {state.status === 'loading' ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : state.status === 'off' ? (
        <Text style={type.small}>{t('wk.moreOff')}</Text>
      ) : state.status === 'error' ? (
        <Text style={type.small}>{state.message}</Text>
      ) : items.length ? (
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -space.lg }}
          contentContainerStyle={styles.row}
          onContentSizeChange={() => {
            if (rtl) scrollRef.current?.scrollToEnd({ animated: false });
          }}
        >
          {ordered.map((v) => (
            <View key={v.videoId} style={styles.tile}>
              <Pressable
                onPress={() => openUrl(youtubeShortUrl(v.videoId))}
                accessibilityRole="button"
                accessibilityLabel={t('wk.watchIn', { app: 'YouTube' })}
                style={({ pressed }) => [styles.thumb, pressed && { opacity: 0.85 }]}
              >
                <Image source={{ uri: v.thumbnail }} style={styles.thumbImage} resizeMode="cover" />
                <Pressable
                  onPress={() => onAdd(youtubeShortUrl(v.videoId))}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={t('wk.addThis')}
                  style={({ pressed }) => [styles.add, pressed && { opacity: 0.7 }]}
                >
                  <Icon name="plus" size={15} color={colors.onAccent} />
                </Pressable>
              </Pressable>
              <Text style={[type.small, { color: colors.text }]} numberOfLines={2}>
                {v.title}
              </Text>
              <Text style={[type.tiny, { color: colors.faint }]} numberOfLines={1}>
                {v.channel}
              </Text>
            </View>
          ))}
        </ScrollView>
      ) : (
        <Text style={type.small}>{t('wk.moreNone')}</Text>
      )}

      <View style={styles.buttons}>
        <SearchButton label={t('wk.searchTikTok')} onPress={() => openUrl(links.tiktok)} />
        <SearchButton label={t('wk.searchInstagram')} onPress={() => openUrl(links.instagramApp, links.instagramWeb)} />
        {state.status === 'off' || state.status === 'error' ? (
          <SearchButton label={t('wk.searchYouTube')} onPress={() => openUrl(links.youtube)} />
        ) : null}
      </View>
      <Text style={[type.tiny, { textAlign: 'center' }]}>{t('wk.searchHint')}</Text>
    </View>
  );
}

function SearchButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.search, pressed && { opacity: 0.7 }]}>
      <Icon name="magnifyingglass" size={13} color={colors.text} />
      <Text style={styles.searchText} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const TILE = 118;

const useStyles = makeStyles((colors) => ({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  loading: { height: 120, alignItems: 'center', justifyContent: 'center' },
  row: { paddingHorizontal: space.lg, gap: space.sm, direction: 'ltr' },
  tile: { width: TILE, gap: 4 },
  thumb: {
    width: TILE,
    height: 186,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.accentSoft,
  },
  thumbImage: { width: '100%', height: '100%' },
  add: {
    position: 'absolute',
    bottom: 6,
    end: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accentFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  search: {
    flexGrow: 1,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  searchText: { color: colors.text, fontWeight: '600', fontSize: 14 },
}));

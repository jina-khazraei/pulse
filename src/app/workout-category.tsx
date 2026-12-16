import * as Haptics from 'expo-haptics';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Linking, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { MoreLikeThis } from '@/components/MoreLikeThis';
import { Button, Card, Empty, Icon } from '@/components/ui';
import { videoKcalToday, WorkoutCard } from '@/components/WorkoutCard';
import { t } from '@/i18n';
import {
  coverUrls,
  getWorkoutLogs,
  getWorkoutVideos,
  logWorkoutMoves,
  unlogWorkoutMove,
  type WorkoutLog,
} from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { toDateKey } from '@/lib/dates';
import { makeStyles, space, useTheme } from '@/lib/theme';
import type { WorkoutMove, WorkoutVideo } from '@/lib/types';
import { useBodyWeight } from '@/lib/useBodyWeight';
import { useOnForeground } from '@/lib/useOnForeground';
import { categoryInfo, categoryLabel, isCategory, kcalText, platformLabel } from '@/lib/workouts';

/** One category: saved videos with today's checklists, then "More like this". */
export default function WorkoutCategoryScreen() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const { profile } = useAuth();
  const params = useLocalSearchParams<{ category?: string }>();
  const category = isCategory(params.category) ? params.category : 'full_body';
  const info = categoryInfo(category);
  const weightKg = useBodyWeight(profile);

  const [allVideos, setAllVideos] = useState<WorkoutVideo[] | null>(null);
  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [covers, setCovers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [refreshing, setRefreshing] = useState(false);
  const [day, setDay] = useState(toDateKey());

  const load = useCallback(async () => {
    const today = toDateKey();
    try {
      const [v, l] = await Promise.all([getWorkoutVideos(), getWorkoutLogs(today)]);
      setDay(today);
      setAllVideos(v);
      setLogs(l);
      const paths = v.filter((x) => x.category === category && x.cover_path).map((x) => x.cover_path!);
      if (paths.length) setCovers(await coverUrls(paths));
    } catch (e) {
      Alert.alert(t('wk.loadError'), e instanceof Error ? e.message : String(e));
    }
  }, [category]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  // A new day starts with empty checkboxes, even if Pulse stayed open overnight
  useOnForeground(load);

  const videos = useMemo(() => (allVideos ?? []).filter((v) => v.category === category), [allVideos, category]);
  // Every YouTube video already saved (in any category) is left out of suggestions
  const savedYouTube = useMemo(
    () => new Set((allVideos ?? []).filter((v) => v.platform === 'youtube' && v.external_id).map((v) => v.external_id!)),
    [allVideos],
  );
  const doneByVideo = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const l of logs) {
      if (!l.workout_video_id) continue;
      if (!map.has(l.workout_video_id)) map.set(l.workout_video_id, new Set());
      map.get(l.workout_video_id)!.add(l.workout_move_id);
    }
    return map;
  }, [logs]);

  const setMoveBusy = (key: string, on: boolean) =>
    setBusy((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  const toggle = async (video: WorkoutVideo, move: WorkoutMove) => {
    const wasDone = doneByVideo.get(video.id)?.has(move.id) ?? false;
    Haptics.selectionAsync();
    setMoveBusy(move.id, true);
    try {
      if (wasDone) await unlogWorkoutMove(day, video.id, move.id);
      else await logWorkoutMoves(day, video, [move], weightKg);
      setLogs(await getWorkoutLogs(day));
    } catch (e) {
      Alert.alert(t('common.couldNotSave'), e instanceof Error ? e.message : String(e));
    } finally {
      setMoveBusy(move.id, false);
    }
  };

  const doAll = async (video: WorkoutVideo) => {
    const done = doneByVideo.get(video.id) ?? new Set<string>();
    const todo = video.moves.filter((m) => !done.has(m.id));
    if (!todo.length) return;
    setMoveBusy(video.id, true);
    try {
      await logWorkoutMoves(day, video, todo, weightKg);
      setLogs(await getWorkoutLogs(day));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      Alert.alert(t('common.couldNotSave'), e instanceof Error ? e.message : String(e));
    } finally {
      setMoveBusy(video.id, false);
    }
  };

  const open = async (video: WorkoutVideo) => {
    try {
      await Linking.openURL(video.url);
    } catch {
      Alert.alert(t('wk.cantOpen'), platformLabel(video.platform));
    }
  };

  const addVideo = (url?: string) =>
    router.push({ pathname: '/add-workout', params: { category, from: 'category', ...(url ? { url } : {}) } });

  const kcalHere = videos.reduce((s, v) => s + videoKcalToday(logs, v.id), 0);

  return (
    <>
      <Stack.Screen
        options={{
          title: categoryLabel(category),
          headerRight: () => (
            <Pressable hitSlop={10} onPress={() => addVideo()} accessibilityRole="button" accessibilityLabel={t('wk.add')}>
              <Icon name="plus" size={20} color={colors.accent} />
            </Pressable>
          ),
        }}
      />
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        {kcalHere > 0 ? (
          <View style={styles.today}>
            <Icon name="flame.fill" size={15} color={colors.mint} />
            <Text style={[type.body, { color: colors.mint, fontWeight: '600', flex: 1 }]}>
              {t('wk.categoryToday', { kcal: kcalText(kcalHere) })}
            </Text>
          </View>
        ) : null}

        {allVideos === null ? null : videos.length ? (
          videos.map((v) => {
            const done = doneByVideo.get(v.id) ?? new Set<string>();
            const cardBusy = busy.has(v.id) ? new Set(v.moves.map((m) => m.id)) : busy;
            return (
              <WorkoutCard
                key={v.id}
                video={v}
                coverUri={v.cover_path ? (covers[v.cover_path] ?? null) : null}
                done={done}
                kcalToday={videoKcalToday(logs, v.id)}
                busy={cardBusy}
                onToggle={(m) => toggle(v, m)}
                onDoAll={() => doAll(v)}
                onEdit={() => router.push({ pathname: '/add-workout', params: { id: v.id } })}
                onOpen={() => open(v)}
              />
            );
          })
        ) : (
          <Card style={{ gap: space.md }}>
            <Empty icon={info.icon} title={t('wk.emptyCategory')} hint={t('wk.emptyCategoryHint')} />
            <Button title={t('wk.add')} icon="plus" onPress={() => addVideo()} />
          </Card>
        )}

        {videos.some((v) => v.moves.some((m) => m.guessed)) ? (
          <Text style={[type.small, { textAlign: 'center' }]}>{t('wk.guessHint')}</Text>
        ) : null}

        <MoreLikeThis category={info} sex={profile?.sex} savedIds={savedYouTube} onAdd={(url) => addVideo(url)} />
      </ScrollView>
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { padding: space.lg, gap: space.lg, paddingBottom: 60 },
  today: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.mintSoft,
    borderRadius: 14,
    paddingHorizontal: space.md,
    paddingVertical: 10,
  },
}));

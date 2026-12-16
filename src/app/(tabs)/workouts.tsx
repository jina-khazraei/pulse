import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CopiedLinkBanner } from '@/components/CopiedLinkBanner';
import { Card, Icon } from '@/components/ui';
import { num, t, tn } from '@/i18n';
import { getWorkoutLogs, getWorkoutVideos, type WorkoutLog } from '@/lib/api';
import { toDateKey } from '@/lib/dates';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';
import type { WorkoutCategory, WorkoutVideo } from '@/lib/types';
import { useOnForeground } from '@/lib/useOnForeground';
import { categoryLabel, kcalText, WORKOUT_CATEGORIES } from '@/lib/workouts';

/** Workouts tab: copied-link banner, today's total and the eight categories. */
export default function Workouts() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const [videos, setVideos] = useState<WorkoutVideo[] | null>(null);
  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [v, l] = await Promise.all([getWorkoutVideos(), getWorkoutLogs(toDateKey())]);
      setVideos(v);
      setLogs(l);
    } catch (e) {
      Alert.alert(t('wk.loadError'), e instanceof Error ? e.message : String(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useOnForeground(load);

  const stats = useMemo(() => {
    const byId = new Map((videos ?? []).map((v) => [v.id, v.category]));
    const count: Partial<Record<WorkoutCategory, number>> = {};
    const doneToday: Partial<Record<WorkoutCategory, number>> = {};
    for (const v of videos ?? []) count[v.category] = (count[v.category] ?? 0) + 1;
    for (const l of logs) {
      const c = l.workout_video_id ? byId.get(l.workout_video_id) : undefined;
      if (c) doneToday[c] = (doneToday[c] ?? 0) + 1;
    }
    return { count, doneToday, kcal: logs.reduce((s, l) => s + l.kcal_burned, 0) };
  }, [videos, logs]);

  const addFromText = (text: string) => router.push({ pathname: '/add-workout', params: { url: text } });

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.header}>
        <Text style={type.title}>{t('wk.title')}</Text>
        <Pressable
          onPress={() => router.push('/add-workout')}
          accessibilityRole="button"
          accessibilityLabel={t('wk.add')}
          style={({ pressed }) => [styles.addButton, pressed && { opacity: 0.7 }]}
        >
          <Icon name="plus" size={18} color={colors.onAccent} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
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
        <CopiedLinkBanner onPaste={addFromText} />

        <View style={styles.today}>
          <Icon name={logs.length ? 'flame.fill' : 'checklist'} size={16} color={colors.mint} />
          <Text style={[type.body, { color: colors.mint, fontWeight: '600', flex: 1 }]}>
            {logs.length
              ? tn('wk.todayDone_one', 'wk.todayDone_other', logs.length, { kcal: kcalText(stats.kcal) })
              : t('wk.todayNone')}
          </Text>
        </View>

        <View style={styles.grid}>
          {WORKOUT_CATEGORIES.map((c) => {
            const n = stats.count[c.id] ?? 0;
            const done = stats.doneToday[c.id] ?? 0;
            const mint = c.tone === 'mint';
            return (
              <Pressable
                key={c.id}
                onPress={() => router.push({ pathname: '/workout-category', params: { category: c.id } })}
                style={({ pressed }) => [styles.tile, pressed && { opacity: 0.75 }]}
              >
                <View style={[styles.tileIcon, { backgroundColor: mint ? colors.mintSoft : colors.accentSoft }]}>
                  <Icon name={c.icon} size={20} color={mint ? colors.mint : colors.accent} />
                </View>
                <Text style={type.h3} numberOfLines={2}>
                  {categoryLabel(c.id)}
                </Text>
                <Text style={type.small}>
                  {videos === null ? ' ' : n ? tn('wk.videos_one', 'wk.videos_other', n) : t('wk.noVideos')}
                </Text>
                {done ? (
                  <Text style={[type.small, { color: colors.mint, fontWeight: '600' }]}>
                    {t('wk.doneToday', { n: num(done) })}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        {videos && videos.length === 0 ? (
          <Card style={{ gap: space.md }}>
            <Text style={type.h3}>{t('wk.howTitle')}</Text>
            <Step n={1} text={t('wk.how1')} />
            <Step n={2} text={t('wk.how2')} />
            <Step n={3} text={t('wk.how3')} />
            <Text style={type.small}>{t('wk.howInstagram')}</Text>
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Step({ n, text }: { n: number; text: string }) {
  const { type } = useTheme();
  const styles = useStyles();
  return (
    <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
      <View style={styles.stepNum}>
        <Text style={styles.stepNumText}>{num(n)}</Text>
      </View>
      <Text style={[type.body, { flex: 1 }]}>{text}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    paddingBottom: space.sm,
  },
  addButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.accentFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: space.lg, paddingTop: space.xs, gap: space.md, paddingBottom: 40 },
  today: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.mintSoft,
    borderRadius: 14,
    paddingHorizontal: space.md,
    paddingVertical: 10,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md },
  tile: {
    width: '48.5%',
    minHeight: 128,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.md,
    gap: 4,
    // Same soft shadow on iPhone and Android
    boxShadow: `0 4px 12px ${colors.shadow}14`,
  },
  tileIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { color: colors.accent, fontWeight: '700', fontSize: 13 },
}));

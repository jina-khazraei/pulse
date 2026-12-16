import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t, tn } from '@/i18n';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';
import type { WorkoutMove, WorkoutVideo } from '@/lib/types';
import { kcalText, moveAmount, platformLabel, videoMinutes } from '@/lib/workouts';
import { Card, Icon } from './ui';
import { WorkoutCover } from './WorkoutCover';

type Props = {
  video: WorkoutVideo;
  coverUri: string | null;
  /** Move ids ticked today */
  done: Set<string>;
  kcalToday: number;
  /** A move is being saved (stops double taps) */
  busy: Set<string>;
  onToggle: (move: WorkoutMove) => void;
  onDoAll: () => void;
  onEdit: () => void;
  onOpen: () => void;
};

/** A saved video with today's checklist. Ticks reset every day. */
export function WorkoutCard({ video, coverUri, done, kcalToday, busy, onToggle, onDoAll, onEdit, onOpen }: Props) {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const allDone = video.moves.length > 0 && video.moves.every((m) => done.has(m.id));
  const meta = [
    platformLabel(video.platform),
    tn('wk.moves_one', 'wk.moves_other', video.moves.length),
    t('wk.aboutMin', { n: videoMinutes(video.moves) }),
  ].join(' · ');

  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <WorkoutCover
          uri={coverUri}
          platform={video.platform}
          category={video.category}
          width={84}
          height={128}
          onPress={onOpen}
        />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={type.h3} numberOfLines={2}>
            {video.title}
          </Text>
          <Text style={type.small} numberOfLines={1}>
            {meta}
          </Text>
          {video.author ? (
            <Text style={[type.small, { color: colors.faint }]} numberOfLines={1}>
              {video.author}
            </Text>
          ) : null}
          <Text style={[type.tiny, { marginTop: 2 }]}>{t('wk.tapCover', { app: platformLabel(video.platform) })}</Text>
          {kcalToday > 0 ? (
            <View style={styles.kcalPill}>
              <Text style={styles.kcalText}>{t('wk.kcalToday', { kcal: kcalText(kcalToday) })}</Text>
            </View>
          ) : null}
        </View>
      </View>

      <View>
        {video.moves.map((m) => {
          const checked = done.has(m.id);
          return (
            <Pressable
              key={m.id}
              onPress={() => onToggle(m)}
              disabled={busy.has(m.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked, busy: busy.has(m.id) }}
              accessibilityLabel={`${m.name}, ${moveAmount(m)}`}
              style={({ pressed }) => [styles.move, pressed && { opacity: 0.6 }]}
            >
              <View style={[styles.box, checked && styles.boxOn]}>
                {checked ? <Icon name="checkmark" size={13} color="#FFFFFF" /> : null}
              </View>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                <Text style={[type.body, checked && styles.doneText]} numberOfLines={2}>
                  {m.name}
                </Text>
                {m.guessed && !checked ? (
                  <View style={styles.guess}>
                    <Text style={styles.guessText}>{t('wk.guess')}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[type.small, type.number, !checked && { color: colors.text }]}>{moveAmount(m)}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.footer}>
        <Pressable
          onPress={onDoAll}
          disabled={allDone}
          style={({ pressed }) => [styles.doAll, allDone && styles.doAllDone, pressed && { opacity: 0.7 }]}
        >
          <Icon name={allDone ? 'checkmark.seal.fill' : 'checklist'} size={16} color={allDone ? colors.mint : colors.onAccent} />
          <Text style={[styles.doAllText, allDone && { color: colors.mint }]}>
            {allDone ? t('wk.allDone') : t('wk.didItAll')}
          </Text>
        </Pressable>
        <Pressable
          onPress={onEdit}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={t('wk.edit')}
          style={({ pressed }) => [styles.edit, pressed && { opacity: 0.6 }]}
        >
          <Icon name="pencil" size={16} color={colors.muted} />
        </Pressable>
      </View>
    </Card>
  );
}

/** Today's calories from a video's ticked moves. */
export function videoKcalToday(logs: { workout_video_id: string | null; kcal_burned: number }[], videoId: string) {
  return logs.filter((l) => l.workout_video_id === videoId).reduce((s, l) => s + l.kcal_burned, 0);
}

const useStyles = makeStyles((colors) => ({
  card: { padding: space.md, gap: space.sm },
  top: { flexDirection: 'row', gap: space.md },
  kcalPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.mintSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 4,
  },
  kcalText: { color: colors.mint, fontWeight: '700', fontSize: 12 },
  move: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  box: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.faint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.carbs, borderColor: colors.carbs },
  doneText: { color: colors.muted, textDecorationLine: 'line-through' },
  guess: { borderWidth: 1, borderColor: colors.warning, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  guessText: { color: colors.warning, fontSize: 10, fontWeight: '700' },
  footer: { flexDirection: 'row', gap: space.sm, paddingTop: space.xs },
  doAll: {
    flex: 1,
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: colors.accentFill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  doAllDone: { backgroundColor: colors.mintSoft },
  doAllText: { color: colors.onAccent, fontWeight: '700', fontSize: 15 },
  edit: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

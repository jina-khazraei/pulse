import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CalorieRing } from '@/components/CalorieRing';
import { MacroBar } from '@/components/MacroBar';
import { StepsCard } from '@/components/StepsCard';
import { Card, Icon } from '@/components/ui';
import { backChevron, formatDate, forwardChevron, num, t, type Key } from '@/i18n';
import { exerciseLabel, mealLabel } from '@/i18n/labels';
import {
  addWater,
  deleteDiaryEntry,
  deleteExercise,
  getDiary,
  getExercise,
  getWater,
  removeLastWater,
} from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { addDays, friendlyDate, toDateKey } from '@/lib/dates';
import { dayBurn, sumNutrition } from '@/lib/nutrition';
import { refreshReminders } from '@/lib/reminders';
import { promptSaveMeal } from '@/lib/savedMeals';
import { useDaySteps } from '@/lib/steps';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';
import { MEALS, type DiaryEntry, type ExerciseLog, type Meal } from '@/lib/types';

export default function Diary() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const { profile } = useAuth();
  const [date, setDate] = useState(toDateKey());
  const { access: stepAccess, steps, askAgain: askStepsAgain } = useDaySteps(date);
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [exercise, setExercise] = useState<ExerciseLog[]>([]);
  const [water, setWater] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [d, e, w] = await Promise.all([getDiary(date), getExercise(date), getWater(date)]);
      setEntries(d);
      setExercise(e);
      setWater(w);
      // Skip today's meal reminders for meals already logged
      refreshReminders();
    } catch (err) {
      Alert.alert(t('diary.loadError'), err instanceof Error ? err.message : String(err));
    }
  }, [date]);

  // Reload whenever the screen comes back into view (e.g. after adding food)
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!profile) return null;

  const totals = sumNutrition(entries);
  const burn = dayBurn(exercise, steps, profile, profile.start_weight_kg);
  const logged = burn.otherExercise + burn.loggedWalks;

  const confirmRemove = (title: string, detail: string, remove: () => Promise<void>) =>
    Alert.alert(title, detail, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.remove'),
        style: 'destructive',
        onPress: async () => {
          await remove();
          load();
        },
      },
    ]);

  const changeWater = async (ml: number) => {
    Haptics.selectionAsync();
    const before = water;
    setWater(Math.max(0, water + ml)); // optimistic
    try {
      if (ml > 0) await addWater(date, ml);
      else await removeLastWater(date);
      setWater(await getWater(date));
    } catch {
      setWater(before);
    }
  };

  const openAdd = (meal: Meal) => router.push({ pathname: '/add-food', params: { meal, date } });

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.dateBar}>
        <Pressable hitSlop={12} onPress={() => setDate(addDays(date, -1))}>
          <Icon name={backChevron()} color={colors.text} />
        </Pressable>
        <Pressable onPress={() => setDate(toDateKey())}>
          <Text style={type.h2}>{friendlyDate(date)}</Text>
        </Pressable>
        <Pressable hitSlop={12} onPress={() => setDate(addDays(date, 1))}>
          <Icon name={forwardChevron()} color={colors.text} />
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
        <Card style={{ gap: space.lg }}>
          <View style={styles.summary}>
            <CalorieRing goal={profile.calorie_goal} food={totals.kcal} exercise={burn.total} />
            <View style={{ flex: 1, gap: space.sm }}>
              <SummaryLine label={t('diary.goal')} value={profile.calorie_goal} />
              <SummaryLine label={t('diary.food')} value={totals.kcal ? -Math.round(totals.kcal) : 0} signed />
              <SummaryLine label={t('diary.exercise')} value={logged} color={colors.exercise} signed />
              <SummaryLine label={t('diary.steps')} value={burn.stepsExtra} color={colors.exercise} signed />
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: space.lg }}>
            <MacroBar label={t('macro.protein')} value={totals.protein_g} goal={profile.protein_goal_g} color={colors.protein} />
            <MacroBar label={t('macro.carbs')} value={totals.carbs_g} goal={profile.carbs_goal_g} color={colors.carbs} />
            <MacroBar label={t('macro.fat')} value={totals.fat_g} goal={profile.fat_goal_g} color={colors.fat} />
          </View>
        </Card>

        {MEALS.map((meal) => {
          const items = entries.filter((e) => e.meal === meal);
          const kcal = items.reduce((s, e) => s + e.kcal, 0);
          return (
            <Card key={meal} style={{ paddingVertical: space.md }}>
              <View style={styles.mealHeader}>
                <Text style={type.h3}>{mealLabel(meal)}</Text>
                <Text style={[type.body, { fontWeight: '700' }]}>{num(Math.round(kcal))}</Text>
              </View>
              {items.map((e) => (
                <Pressable
                  key={e.id}
                  onPress={() =>
                    confirmRemove(e.food_name, t('unit.kcalN', { n: Math.round(e.kcal) }), () => deleteDiaryEntry(e.id))
                  }
                  style={styles.entry}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={type.body} numberOfLines={1}>
                      {e.food_name}
                    </Text>
                    <Text style={type.small} numberOfLines={1}>
                      {[e.brand, e.grams ? t('unit.gramsN', { n: Math.round(e.grams) }) : null, sourceLabel(e.source)]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                  <Text style={[type.body, type.number]}>{num(Math.round(e.kcal))}</Text>
                </Pressable>
              ))}
              <View style={styles.footerRow}>
                <Pressable onPress={() => openAdd(meal)} style={[styles.addRow, { borderTopWidth: 0 }]}>
                  <Icon name="plus.circle.fill" color={colors.accent} size={20} />
                  <Text style={styles.addText}>{t('diary.addFood')}</Text>
                </Pressable>
                {items.length > 0 ? (
                  <Pressable
                    hitSlop={8}
                    onPress={() => promptSaveMeal(`${mealLabel(meal)} · ${formatDate(date, 'monthDay')}`, items)}
                    style={styles.saveMeal}
                  >
                    <Icon name="tray.and.arrow.down" color={colors.mint} size={16} />
                    <Text style={styles.saveMealText}>{t('diary.saveAsMeal')}</Text>
                  </Pressable>
                ) : null}
              </View>
            </Card>
          );
        })}

        <Card style={{ paddingVertical: space.md }}>
          <View style={styles.mealHeader}>
            <Text style={type.h3}>{t('diary.exercise')}</Text>
            <Text style={[type.body, { fontWeight: '700', color: colors.exercise }]}>
              {logged ? `+${num(logged)}` : num(0)}
            </Text>
          </View>
          {exercise.map((x) => (
            <Pressable
              key={x.id}
              onPress={() =>
                confirmRemove(
                  exerciseLabel(x.name),
                  `${t('unit.minN', { n: x.minutes })} · ${t('unit.kcalN', { n: x.kcal_burned })}`,
                  () => deleteExercise(x.id),
                )
              }
              style={styles.entry}
            >
              <View style={{ flex: 1 }}>
                <Text style={type.body}>{exerciseLabel(x.name)}</Text>
                <Text style={type.small}>
                  {x.workout_move_id ? t('wk.diaryLine', { n: x.minutes }) : t('unit.minN', { n: x.minutes })}
                </Text>
              </View>
              <Text style={[type.body, type.number]}>{num(x.kcal_burned)}</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => router.push({ pathname: '/add-exercise', params: { date } })} style={styles.addRow}>
            <Icon name="plus.circle.fill" color={colors.exercise} size={20} />
            <Text style={[styles.addText, { color: colors.exercise }]}>{t('diary.addExercise')}</Text>
          </Pressable>
        </Card>

        <StepsCard
          access={stepAccess}
          steps={steps}
          goal={profile.steps_goal || 10000}
          heightCm={profile.height_cm}
          burn={burn}
          onAskAgain={askStepsAgain}
        />

        <Card style={{ gap: space.md }}>
          <View style={styles.mealHeader}>
            <Text style={type.h3}>{t('diary.water')}</Text>
            <Text style={[type.body, type.number]}>
              {num(water)}
              <Text style={type.small}>{t('diary.ofMl', { n: profile.water_goal_ml })}</Text>
            </Text>
          </View>
          <View style={styles.waterTrack}>
            <View style={[styles.waterFill, { width: `${Math.min(water / profile.water_goal_ml, 1) * 100}%` }]} />
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <WaterButton label="−" narrow onPress={() => changeWater(-1)} disabled={water <= 0} />
            <WaterButton label={t('diary.addWater', { n: 250 })} onPress={() => changeWater(250)} />
            <WaterButton label={t('diary.addWater', { n: 500 })} onPress={() => changeWater(500)} />
          </View>
        </Card>

        <Text style={[type.small, { textAlign: 'center' }]}>{t('diary.tapToRemove')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function sourceLabel(source: string) {
  if (source === 'ai_photo' || source === 'ai_text' || source === 'quick_add') return t(`source.${source}` as Key);
  return null;
}

function SummaryLine({ label, value, color, signed }: { label: string; value: number; color?: string; signed?: boolean }) {
  const { type } = useTheme();
  // Signs stay on the left of the number in both languages
  const text = `${signed && value > 0 ? '+' : value < 0 ? '−' : ''}${num(Math.abs(value))}`;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={type.small}>{label}</Text>
      <Text style={[type.body, type.number, { fontWeight: '700', writingDirection: 'ltr' }, color ? { color } : null]}>
        {text}
      </Text>
    </View>
  );
}

function WaterButton({
  label,
  onPress,
  disabled,
  narrow,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  narrow?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.waterBtn, narrow && { flex: 0, width: 50 }, (pressed || disabled) && { opacity: 0.5 }]}
    >
      <Text style={{ color: colors.water, fontWeight: '700', fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
  },
  content: { padding: space.lg, paddingTop: space.xs, gap: space.md, paddingBottom: 40 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  mealHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: space.xs },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  saveMeal: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingTop: space.md },
  saveMealText: { color: colors.mint, fontWeight: '600', fontSize: 13 },
  addText: { color: colors.accent, fontWeight: '700', fontSize: 15 },
  waterTrack: { height: 10, borderRadius: 5, backgroundColor: colors.waterSoft, overflow: 'hidden' },
  waterFill: { height: '100%', backgroundColor: colors.water, borderRadius: 5 },
  waterBtn: {
    flex: 1,
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: colors.waterSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

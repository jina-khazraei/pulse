import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { CycleCalendar } from '@/components/CycleCalendar';
import { Button, Card } from '@/components/ui';
import { getCycleDays, saveCycleDay, updateCycleDefaults } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { refreshReminders } from '@/lib/reminders';
import { formatDate, isRTL, num, t, tn } from '@/i18n';
import { phaseLabel } from '@/i18n/labels';
import { calendarMarks, cycleStats, findPeriods, predict, type Prediction } from '@/lib/cycle';
import { addDays, toDateKey } from '@/lib/dates';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';
import type { CycleDay } from '@/lib/types';

export default function Cycle() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const { session, profile, refreshProfile } = useAuth();
  const [days, setDays] = useState<CycleDay[]>([]);
  const [month, setMonth] = useState(toDateKey());
  const [busy, setBusy] = useState(false);

  const cycleDefault = profile?.cycle_length_default ?? 28;
  const periodDefault = profile?.period_length_default ?? 5;
  const load = useCallback(async () => {
    const today = toDateKey();
    try {
      setDays(await getCycleDays(addDays(today, -400), today));
      // Keep "period coming" reminders in line with the latest log
      refreshReminders({ cycle: cycleDefault, period: periodDefault });
    } catch (e) {
      Alert.alert(t('cy.loadError'), e instanceof Error ? e.message : String(e));
    }
  }, [cycleDefault, periodDefault]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const today = toDateKey();
  const defaults = { cycle: profile?.cycle_length_default ?? 28, period: profile?.period_length_default ?? 5 };
  const periods = findPeriods(days);
  const stats = cycleStats(periods, today, defaults);
  const prediction = predict(periods, stats, today);
  const marks = calendarMarks(days, periods, stats, prediction);
  const loggedDays = new Set(days.filter((d) => d.symptoms.length || d.moods.length || d.notes).map((d) => d.day));

  if (!profile || !session) return null;

  const todayLog = days.find((d) => d.day === today);

  const startPeriodToday = async () => {
    setBusy(true);
    try {
      await saveCycleDay({
        day: today,
        flow: 'medium',
        symptoms: todayLog?.symptoms ?? [],
        moods: todayLog?.moods ?? [],
        notes: todayLog?.notes ?? null,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await load();
    } catch (e) {
      Alert.alert(t('common.couldNotSave'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const changeDefault = async (key: 'cycle' | 'period', delta: number) => {
    const cycle = Math.min(45, Math.max(20, defaults.cycle + (key === 'cycle' ? delta : 0)));
    const period = Math.min(10, Math.max(2, defaults.period + (key === 'period' ? delta : 0)));
    try {
      await updateCycleDefaults(session.user.id, cycle, period);
      await refreshProfile();
    } catch (e) {
      Alert.alert(t('common.couldNotSave'), e instanceof Error ? e.message : String(e));
    }
  };

  const openDay = (day: string) => router.push({ pathname: '/cycle-day', params: { day } });
  const lastPeriod = periods.at(-1);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={type.title}>{t('cy.title')}</Text>

        <Card style={{ alignItems: 'center', gap: space.lg }}>
          <CycleHero prediction={prediction} avgCycle={stats.avgCycle} />
          <View style={{ flexDirection: 'row', gap: space.sm, alignSelf: 'stretch' }}>
            {!prediction?.inPeriod ? (
              <Button title={t('cy.periodStarted')} icon="drop.fill" onPress={startPeriodToday} loading={busy} style={{ flex: 1 }} />
            ) : null}
            <Button
              title={prediction?.inPeriod ? t('cy.logToday') : t('cy.symptoms')}
              icon="square.and.pencil"
              variant={prediction?.inPeriod ? 'primary' : 'secondary'}
              onPress={() => openDay(today)}
              style={{ flex: 1 }}
            />
          </View>
        </Card>

        <Card>
          <CycleCalendar month={month} marks={marks} loggedDays={loggedDays} onChangeMonth={setMonth} onPressDay={openDay} />
          <Text style={[type.small, { textAlign: 'center', marginTop: space.md }]}>
            {t('cy.tapDay')}
          </Text>
        </Card>

        <Card style={{ gap: space.md }}>
          <Text style={type.h3}>{t('cy.yourCycle')}</Text>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <Stat label={t('cy.avgCycle')} value={t('cy.daysN', { n: stats.avgCycle })} />
            <Stat label={t('cy.avgPeriod')} value={t('cy.daysN', { n: stats.avgPeriod })} />
          </View>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <Stat
              label={t('cy.lastPeriod')}
              value={lastPeriod ? formatDate(lastPeriod.start, 'monthDay') : '—'}
            />
            <Stat label={t('cy.periodsLogged')} value={num(periods.length)} />
          </View>
          {stats.cycleLengths.length ? (
            <Text style={type.small}>
              {t('cy.recent', { list: stats.cycleLengths.slice(-6).map((n) => num(n)).join(isRTL() ? '، ' : ', ') })}
            </Text>
          ) : null}
          {stats.usingDefaults ? (
            <View style={{ gap: space.sm }}>
              <Text style={type.small}>
                {t('cy.defaultsNote')}
              </Text>
              <Stepper label={t('cy.typicalCycle')} value={defaults.cycle} onChange={(d) => changeDefault('cycle', d)} />
              <Stepper label={t('cy.typicalPeriod')} value={defaults.period} onChange={(d) => changeDefault('period', d)} />
            </View>
          ) : null}
        </Card>

        <Text style={[type.small, { textAlign: 'center', paddingHorizontal: space.lg }]}>
          {t('cy.disclaimer')}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function CycleHero({ prediction, avgCycle }: { prediction: Prediction | null; avgCycle: number }) {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const size = 170;
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;

  let big = '';
  let small = '';
  let sub = '';
  let pct = 0;
  let ringColor = colors.period;

  if (!prediction) {
    big = t('cy.start');
    small = t('cy.startSmall');
    sub = t('cy.startSub');
  } else if (prediction.inPeriod) {
    big = t('cy.dayN', { n: prediction.periodDay ?? 1 });
    small = t('cy.ofPeriod');
    sub = t('cy.cycleDay', { n: prediction.cycleDay });
    pct = prediction.cycleDay / avgCycle;
  } else if (prediction.lateBy > 0) {
    big = num(prediction.lateBy);
    small = tn('cy.daysLate_one', 'cy.daysLate_other', prediction.lateBy);
    sub = t('cy.cycleDay', { n: prediction.cycleDay });
    pct = 1;
    ringColor = colors.warning;
  } else {
    big = num(prediction.daysUntilNext);
    small = tn('cy.untilPeriod_one', 'cy.untilPeriod_other', prediction.daysUntilNext);
    sub = `${t('cy.cycleDay', { n: prediction.cycleDay })} · ${phaseLabel(prediction.phase)}`;
    pct = prediction.cycleDay / avgCycle;
    if (prediction.phase === 'fertile' || prediction.phase === 'ovulation') ringColor = colors.carbs;
  }

  return (
    <View style={{ alignItems: 'center', gap: space.sm }}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.accentSoft} strokeWidth={stroke} fill="none" />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={ringColor}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={c * (1 - Math.min(pct, 1))}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', padding: 24 }]}>
          <Text style={styles.big}>{big}</Text>
          <Text style={[type.small, { textAlign: 'center' }]}>{small}</Text>
        </View>
      </View>
      <Text style={[type.body, { color: colors.muted, textAlign: 'center' }]}>{sub}</Text>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const { type } = useTheme();
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={type.tiny}>{label.toUpperCase()}</Text>
      <Text style={type.h3}>{value}</Text>
    </View>
  );
}

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (delta: number) => void }) {
  const { type } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.stepper}>
      <Text style={type.body}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Pressable style={styles.stepBtn} onPress={() => onChange(-1)} hitSlop={6}>
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Text style={[type.h3, type.number, { minWidth: 64, textAlign: 'center' }]}>{t('cy.daysN', { n: value })}</Text>
        <Pressable style={styles.stepBtn} onPress={() => onChange(1)} hitSlop={6}>
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: space.lg, gap: space.md, paddingBottom: 40 },
  big: { fontSize: 34, fontWeight: '800', color: colors.text },
  stepper: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 20, fontWeight: '700', color: colors.accent },
}));

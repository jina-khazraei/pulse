import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WeekBars, WeightChart } from '@/components/Charts';
import { Button, Card, Field, parseNum } from '@/components/ui';
import { deleteWeight, getCalorieTotals, getStepTotals, getWeights, logWeight } from '@/lib/api';
import { syncRecentSteps } from '@/lib/steps';
import { useAuth } from '@/lib/auth';
import { addDays, toDateKey } from '@/lib/dates';
import { makeStyles, space, useTheme } from '@/lib/theme';
import type { WeightLog } from '@/lib/types';
import { formatDate, num, numInput, t } from '@/i18n';

export default function Progress() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const { profile } = useAuth();
  const [weights, setWeights] = useState<WeightLog[]>([]);
  const [totals, setTotals] = useState<Record<string, number>>({});
  const [stepTotals, setStepTotals] = useState<Record<string, number>>({});
  const [input, setInput] = useState('');
  const [saving, setSaving] = useState(false);

  const today = toDateKey();
  const days = lastSevenDays(today);

  const load = useCallback(async () => {
    const end = toDateKey();
    try {
      const [w, t] = await Promise.all([getWeights(), getCalorieTotals(addDays(end, -6), end)]);
      setWeights(w);
      setTotals(t);
      // Steps: fresh from the phone, falling back to saved totals
      const fromPhone = await syncRecentSteps().catch(() => ({}) as Record<string, number>);
      const saved = await getStepTotals(addDays(end, -6), end).catch(() => ({}) as Record<string, number>);
      setStepTotals({ ...saved, ...fromPhone });
    } catch (e) {
      Alert.alert(t('pr.loadError'), e instanceof Error ? e.message : String(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!profile) return null;

  const latest = weights.at(-1)?.weight_kg ?? profile.start_weight_kg;
  const change = Math.round((latest - profile.start_weight_kg) * 10) / 10;
  const toGoal = profile.goal_weight_kg ? Math.round((latest - profile.goal_weight_kg) * 10) / 10 : null;

  const loggedDays = days.filter((d) => (totals[d] ?? 0) > 0);
  const avg = loggedDays.length ? Math.round(loggedDays.reduce((s, d) => s + totals[d], 0) / loggedDays.length) : 0;

  const stepDays = days.filter((d) => (stepTotals[d] ?? 0) > 0);
  const avgSteps = stepDays.length ? Math.round(stepDays.reduce((s, d) => s + stepTotals[d], 0) / stepDays.length) : 0;

  const save = async () => {
    const kg = parseNum(input);
    if (!(kg >= 30 && kg <= 300)) {
      Alert.alert(t('pr.checkNumber'), t('pr.checkNumberBody'));
      return;
    }
    setSaving(true);
    try {
      await logWeight(today, kg);
      setInput('');
      await load();
    } catch (e) {
      Alert.alert(t('common.couldNotSave'), e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (w: WeightLog) =>
    Alert.alert(t('unit.kgN', { n: num(w.weight_kg, 1) }), formatDate(w.entry_date, 'full'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          await deleteWeight(w.id);
          load();
        },
      },
    ]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={type.title}>{t('pr.title')}</Text>

          <Card style={{ gap: space.lg }}>
            <View style={styles.stats}>
              <Stat label={t('pr.current')} value={t('unit.kgN', { n: num(latest, 1) })} />
              <Stat label={t('pr.change')} value={t('unit.kgN', { n: `${change > 0 ? '+' : change < 0 ? '−' : ''}${num(Math.abs(change), 1)}` })} />
              {toGoal !== null ? <Stat label={t('pr.toGoal')} value={t('unit.kgN', { n: num(Math.abs(toGoal), 1) })} /> : null}
            </View>
            <WeightChart data={weights} goal={profile.goal_weight_kg} />
            <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <Field label={t('pr.todayWeight')} value={input} onChangeText={setInput} keyboardType="decimal-pad" suffix={t('unit.kg')} placeholder={numInput(latest)} />
              </View>
              <Button title={t('pr.log')} onPress={save} loading={saving} style={{ paddingHorizontal: space.xl }} />
            </View>
          </Card>

          <Card style={{ gap: space.md }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text style={type.h3}>{t('pr.calories7')}</Text>
              <Text style={type.small}>{t('pr.avgKcal', { n: avg })}</Text>
            </View>
            <WeekBars days={days} totals={totals} goal={profile.calorie_goal} />
            <Text style={type.small}>{t('pr.caloriesGoalNote', { n: profile.calorie_goal })}</Text>
          </Card>

          <Card style={{ gap: space.md }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text style={type.h3}>{t('pr.steps7')}</Text>
              <Text style={type.small}>{t('pr.avgSteps', { n: avgSteps })}</Text>
            </View>
            <WeekBars days={days} totals={stepTotals} goal={profile.steps_goal} color={colors.carbs} overIsBad={false} />
            <Text style={type.small}>{t('pr.stepsGoalNote', { n: profile.steps_goal })}</Text>
          </Card>

          {weights.length > 0 && (
            <Card style={{ gap: 0 }}>
              <Text style={[type.h3, { marginBottom: space.sm }]}>{t('pr.weightLog')}</Text>
              {[...weights].reverse().slice(0, 10).map((w) => (
                <Pressable key={w.id} onPress={() => confirmDelete(w)} style={styles.logRow}>
                  <Text style={type.body}>
                    {formatDate(w.entry_date, 'weekdayMonthDay')}
                  </Text>
                  <Text style={[type.body, type.number, { fontWeight: '700' }]}>{t('unit.kgN', { n: num(w.weight_kg, 1) })}</Text>
                </Pressable>
              ))}
            </Card>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function lastSevenDays(end: string) {
  return Array.from({ length: 7 }, (_, i) => addDays(end, i - 6));
}

function Stat({ label, value }: { label: string; value: string }) {
  const { type } = useTheme();
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={type.tiny}>{label.toUpperCase()}</Text>
      <Text style={[type.h2, type.number]}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: space.lg, gap: space.md, paddingBottom: 40 },
  stats: { flexDirection: 'row', gap: space.md },
  logRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
}));

import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { logWeight, saveProfile } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { toDateKey } from '@/lib/dates';
import { birthYearFromInput, displayBirthYear, num, numInput, t } from '@/i18n';
import { activityHint, activityLabel, weeklyGoalLabel } from '@/i18n/labels';
import { ACTIVITY, STEP_BASELINE, WEEKLY_GOALS, calculateGoals, macroSplit } from '@/lib/nutrition';
import { makeStyles, space, useTheme } from '@/lib/theme';
import type { ActivityLevel, Profile, Sex } from '@/lib/types';
import { Button, Card, Chip, Field, parseNum } from './ui';

type Props = {
  initial?: Profile | null;
  /** Latest logged weight, used to pre-fill when editing */
  latestWeight?: number | null;
  onSaved: () => void;
  submitLabel: string;
};

export function ProfileForm({ initial, latestWeight, onSaved, submitLabel }: Props) {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const { session, refreshProfile } = useAuth();
  const [name, setName] = useState(initial?.display_name ?? '');
  const [sex, setSex] = useState<Sex>(initial?.sex ?? 'female');
  const [birthYear, setBirthYear] = useState(initial ? numInput(displayBirthYear(initial.birth_year)) : '');
  const [height, setHeight] = useState(initial ? numInput(initial.height_cm) : '');
  const startingWeight = latestWeight ?? initial?.start_weight_kg;
  const [weight, setWeight] = useState(startingWeight ? numInput(startingWeight) : '');
  const [goalWeight, setGoalWeight] = useState(initial?.goal_weight_kg ? numInput(initial.goal_weight_kg) : '');
  const [activity, setActivity] = useState<ActivityLevel>(initial?.activity_level ?? 'light');
  const [weekly, setWeekly] = useState(initial?.weekly_goal_kg ?? -0.25);
  const [customKcal, setCustomKcal] = useState('');
  const [water, setWater] = useState(numInput(initial?.water_goal_ml ?? 2000));
  const [stepsGoal, setStepsGoal] = useState(numInput(initial?.steps_goal ?? 10000));
  const [saving, setSaving] = useState(false);

  const nums = {
    birthYear: birthYearFromInput(parseNum(birthYear)),
    height: parseNum(height),
    weight: parseNum(weight),
  };
  const year = new Date().getFullYear();
  const valid =
    nums.birthYear > 1900 &&
    nums.birthYear <= year - 13 &&
    nums.height >= 100 &&
    nums.height <= 250 &&
    nums.weight >= 30 &&
    nums.weight <= 300;

  const goals = useMemo(
    () =>
      valid
        ? calculateGoals({
            sex,
            birthYear: nums.birthYear,
            heightCm: nums.height,
            weightKg: nums.weight,
            activity,
            weeklyGoalKg: weekly,
          })
        : null,
    [valid, sex, nums.birthYear, nums.height, nums.weight, activity, weekly],
  );

  const custom = parseNum(customKcal);
  const finalKcal = Number.isFinite(custom) && custom >= 800 ? Math.round(custom) : goals?.calories ?? 0;
  const macros = macroSplit(finalKcal);

  const save = async () => {
    if (!session || !goals) return;
    const gw = parseNum(goalWeight);
    const waterMl = parseNum(water);
    const steps = parseNum(stepsGoal);
    setSaving(true);
    try {
      await saveProfile({
        id: session.user.id,
        display_name: name.trim() || null,
        sex,
        birth_year: nums.birthYear,
        height_cm: nums.height,
        start_weight_kg: nums.weight,
        goal_weight_kg: Number.isFinite(gw) && gw > 0 ? gw : null,
        activity_level: activity,
        weekly_goal_kg: weekly,
        calorie_goal: finalKcal,
        protein_goal_g: macros.proteinG,
        carbs_goal_g: macros.carbsG,
        fat_goal_g: macros.fatG,
        water_goal_ml: Number.isFinite(waterMl) && waterMl > 0 ? Math.round(waterMl) : 2000,
        steps_goal: Number.isFinite(steps) && steps > 0 ? Math.round(steps) : 10000,
        cycle_length_default: initial?.cycle_length_default ?? 28,
        period_length_default: initial?.period_length_default ?? 5,
        avatar_path: initial?.avatar_path ?? null,
      });
      // Record the weight on the progress chart when it's new or changed
      if (nums.weight !== startingWeight) await logWeight(toDateKey(), nums.weight);
      await refreshProfile();
      onSaved();
    } catch (e) {
      Alert.alert(t('common.couldNotSave'), e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={100}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Field label={t('pf.name')} value={name} onChangeText={setName} placeholder={t('pf.namePlaceholder')} />

        <View style={{ gap: 6 }}>
          <Text style={type.tiny}>{t('pf.sex').toUpperCase()}</Text>
          <View style={styles.row}>
            <Chip label={t('pf.female')} selected={sex === 'female'} onPress={() => setSex('female')} />
            <Chip label={t('pf.male')} selected={sex === 'male'} onPress={() => setSex('male')} />
          </View>
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label={t('pf.birthYear')} value={birthYear} onChangeText={setBirthYear} keyboardType="number-pad" placeholder={t('pf.birthPlaceholder')} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label={t('pf.height')} value={height} onChangeText={setHeight} keyboardType="decimal-pad" suffix={t('unit.cm')} placeholder={num(165)} />
          </View>
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label={t('pf.weight')} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" suffix={t('unit.kg')} placeholder={num(62)} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label={t('pf.goalWeight')} value={goalWeight} onChangeText={setGoalWeight} keyboardType="decimal-pad" suffix={t('unit.kg')} placeholder={t('common.optional')} />
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={type.tiny}>{t('pf.activity').toUpperCase()}</Text>
          <View style={styles.wrap}>
            {(Object.keys(ACTIVITY) as ActivityLevel[]).map((a) => (
              <Chip key={a} label={activityLabel(a)} selected={activity === a} onPress={() => setActivity(a)} />
            ))}
          </View>
          <Text style={type.small}>{activityHint(activity)}</Text>
          <Text style={[type.small, { color: colors.mint }]}>
            {activity === 'sedentary'
              ? t('pf.stepsTipSedentary', { n: STEP_BASELINE.sedentary })
              : t('pf.stepsTipOther', { n: STEP_BASELINE[activity], base: num(STEP_BASELINE.sedentary) })}
          </Text>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={type.tiny}>{t('pf.weeklyGoal').toUpperCase()}</Text>
          <View style={styles.wrap}>
            {WEEKLY_GOALS.map((g) => (
              <Chip key={g.kg} label={weeklyGoalLabel(g.kg)} selected={weekly === g.kg} onPress={() => setWeekly(g.kg)} />
            ))}
          </View>
        </View>

        {goals ? (
          <Card style={{ gap: space.md }}>
            <Text style={type.tiny}>{t('pf.dailyTarget').toUpperCase()}</Text>
            <Text style={styles.kcal}>
              {num(finalKcal)} <Text style={[type.body, { color: colors.muted }]}>{t('unit.kcal')}</Text>
            </Text>
            <Text style={type.small}>
              {t('pf.maintenance', { kcal: goals.maintenance })}
              {goals.flooredToMinimum ? t('pf.floored') : ''}
            </Text>
            <View style={styles.row}>
              <Macro label={t('macro.protein')} g={macros.proteinG} color={colors.protein} />
              <Macro label={t('macro.carbs')} g={macros.carbsG} color={colors.carbs} />
              <Macro label={t('macro.fat')} g={macros.fatG} color={colors.fat} />
            </View>
            <Field
              label={t('pf.customKcal')}
              value={customKcal}
              onChangeText={setCustomKcal}
              keyboardType="number-pad"
              suffix={t('unit.kcal')}
              placeholder={numInput(goals.calories)}
            />
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Field label={t('pf.waterGoal')} value={water} onChangeText={setWater} keyboardType="number-pad" suffix={t('unit.ml')} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label={t('pf.stepsGoal')} value={stepsGoal} onChangeText={setStepsGoal} keyboardType="number-pad" />
              </View>
            </View>
          </Card>
        ) : (
          <Text style={[type.small, { textAlign: 'center' }]}>{t('pf.fillIn')}</Text>
        )}

        <Button title={submitLabel} onPress={save} loading={saving} disabled={!goals} />
        <Text style={[type.small, { textAlign: 'center' }]}>
          {t('pf.disclaimer')}
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Macro({ label, g, color }: { label: string; g: number; color: string }) {
  const { type } = useTheme();
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: color, width: 24 }} />
      <Text style={[type.h3, { fontVariant: ['tabular-nums'] }]}>{t('unit.gramsN', { n: g })}</Text>
      <Text style={type.small}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { padding: space.lg, gap: space.lg, paddingBottom: 60 },
  row: { flexDirection: 'row', gap: space.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  kcal: { fontSize: 36, fontWeight: '800', color: colors.text },
}));

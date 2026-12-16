import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { Button, Chip, Field, parseNum } from '@/components/ui';
import { addExercise, getWeights } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { toDateKey } from '@/lib/dates';
import { EXERCISES, exerciseKcal } from '@/lib/nutrition';
import { makeStyles, space, useTheme } from '@/lib/theme';
import { num, numInput, t, type Key } from '@/i18n';

export default function AddExercise() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const { date } = useLocalSearchParams<{ date?: string }>();
  const { profile } = useAuth();
  const [weightKg, setWeightKg] = useState(profile?.start_weight_kg ?? 70);
  const [choice, setChoice] = useState(0);
  const [customName, setCustomName] = useState('');
  const [minutes, setMinutes] = useState(numInput(30));
  const [kcalOverride, setKcalOverride] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getWeights(1)
      .then((w) => {
        const latest = w.at(-1)?.weight_kg;
        if (latest) setWeightKg(latest);
      })
      .catch(() => {});
  }, []);

  const isCustom = choice === EXERCISES.length;
  const mins = parseNum(minutes);
  const estimate = !isCustom && mins > 0 ? exerciseKcal(EXERCISES[choice].met, weightKg, mins) : 0;
  const override = parseNum(kcalOverride);
  const kcal = Number.isFinite(override) && override >= 0 && kcalOverride.trim() ? Math.round(override) : estimate;

  const save = async () => {
    const name = isCustom ? customName.trim() : EXERCISES[choice].name;
    if (!name || !(mins > 0)) {
      Alert.alert(t('common.missingDetails'), t('ex.missingBody'));
      return;
    }
    if (isCustom && !kcalOverride.trim()) {
      Alert.alert(t('ex.caloriesNeeded'), t('ex.caloriesNeededBody'));
      return;
    }
    setBusy(true);
    try {
      await addExercise({ entry_date: date ?? toDateKey(), name, minutes: Math.round(mins), kcal_burned: kcal });
      router.back();
    } catch (e) {
      Alert.alert(t('common.couldNotSave'), e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={100}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.wrap}>
          {EXERCISES.map((x, i) => (
            <Chip key={x.name} label={t(x.key as Key)} selected={choice === i} onPress={() => setChoice(i)} />
          ))}
          <Chip label={t('ex.other')} selected={isCustom} onPress={() => setChoice(EXERCISES.length)} />
        </View>
        {!isCustom && EXERCISES[choice].countedBySteps ? (
          <View style={{ backgroundColor: colors.mintSoft, borderRadius: 14, padding: space.md }}>
            <Text style={[type.small, { color: colors.mint }]}>
              {t('ex.stepsNote')}
            </Text>
          </View>
        ) : null}
        {isCustom ? <Field label={t('ex.activity')} value={customName} onChangeText={setCustomName} placeholder={t('ex.activityPlaceholder')} /> : null}
        <Field label={t('ex.duration')} value={minutes} onChangeText={setMinutes} keyboardType="number-pad" suffix={t('unit.min')} />
        <Field
          label={isCustom ? t('ex.caloriesBurned') : t('ex.caloriesOverride')}
          value={kcalOverride}
          onChangeText={setKcalOverride}
          keyboardType="number-pad"
          suffix={t('unit.kcal')}
          placeholder={estimate ? numInput(estimate) : ''}
        />
        {!isCustom ? (
          <Text style={type.small}>
            {t('ex.estimateNote', { kg: num(weightKg, 1) })}
          </Text>
        ) : null}
        <Text style={[type.h2, { color: colors.exercise }]}>{t('ex.plusKcal', { n: kcal })}</Text>
        <Button title={t('ex.add')} onPress={save} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles(() => ({
  container: { padding: space.lg, gap: space.lg, paddingBottom: 60 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
}));

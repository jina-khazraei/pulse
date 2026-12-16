import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { MealPicker } from '@/components/MealPicker';
import { Button, Field, parseNum } from '@/components/ui';
import { addDiaryEntries } from '@/lib/api';
import { toDateKey } from '@/lib/dates';
import { backToDiary } from '@/lib/finish';
import { makeStyles, space, useTheme } from '@/lib/theme';
import type { Meal } from '@/lib/types';
import { t } from '@/i18n';

/** Log calories directly when you already know the number (e.g. from a menu). */
export default function QuickAdd() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const params = useLocalSearchParams<{ meal?: Meal; date?: string }>();
  const [meal, setMeal] = useState<Meal>(params.meal ?? 'snacks');
  const [label, setLabel] = useState('');
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [busy, setBusy] = useState(false);

  const n = (s: string) => {
    const v = parseNum(s);
    return Number.isFinite(v) && v > 0 ? v : 0;
  };

  const add = async () => {
    const k = parseNum(kcal);
    if (!Number.isFinite(k) || k <= 0) {
      Alert.alert(t('qa.enterTitle'), t('qa.enterBody'));
      return;
    }
    setBusy(true);
    try {
      await addDiaryEntries([
        {
          entry_date: params.date ?? toDateKey(),
          meal,
          food_name: label.trim() || t('qa.default'),
          grams: null,
          kcal: Math.round(k),
          protein_g: n(protein),
          carbs_g: n(carbs),
          fat_g: n(fat),
          source: 'quick_add',
        },
      ]);
      backToDiary();
    } catch (e) {
      Alert.alert(t('common.couldNotAdd'), e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={100}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={[type.body, { color: colors.muted }]}>{t('qa.intro')}</Text>
        <Field label={t('qa.calories')} value={kcal} onChangeText={setKcal} keyboardType="number-pad" suffix={t('unit.kcal')} autoFocus />
        <Field label={t('qa.label')} value={label} onChangeText={setLabel} placeholder={t('qa.labelPlaceholder')} />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label={t('macro.protein')} value={protein} onChangeText={setProtein} keyboardType="decimal-pad" suffix={t('unit.g')} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label={t('macro.carbs')} value={carbs} onChangeText={setCarbs} keyboardType="decimal-pad" suffix={t('unit.g')} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label={t('macro.fat')} value={fat} onChangeText={setFat} keyboardType="decimal-pad" suffix={t('unit.g')} />
          </View>
        </View>
        <View style={{ gap: 6 }}>
          <Text style={type.tiny}>{t('fd.meal').toUpperCase()}</Text>
          <MealPicker value={meal} onChange={setMeal} />
        </View>
        <Button title={t('common.addToDiary')} icon="plus" onPress={add} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles(() => ({
  container: { padding: space.lg, gap: space.lg, paddingBottom: 60 },
  row: { flexDirection: 'row', gap: space.md },
}));

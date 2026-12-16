import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { MealPicker } from '@/components/MealPicker';
import { Button, Card, Chip, Field, parseNum } from '@/components/ui';
import { num, numInput, t } from '@/i18n';
import { addDiaryEntries, saveFood } from '@/lib/api';
import { toDateKey } from '@/lib/dates';
import { backToDiary } from '@/lib/finish';
import { forGrams } from '@/lib/nutrition';
import { makeStyles, space, useTheme } from '@/lib/theme';
import type { FoodItem, Meal } from '@/lib/types';

const SOURCE_TO_ENTRY = {
  openfoodfacts: 'openfoodfacts',
  custom: 'custom',
  recent: 'recent',
  ai: 'ai_text',
  recipe: 'recipe',
  label: 'label',
} as const;

export default function FoodDetail() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const params = useLocalSearchParams<{ food: string; meal?: Meal; date?: string }>();
  const food = useMemo<FoodItem | null>(() => {
    try {
      return JSON.parse(params.food) as FoodItem;
    } catch {
      return null;
    }
  }, [params.food]);

  const defaultGrams = food?.servingG && food.servingG > 0 ? food.servingG : 100;
  const [gramsText, setGramsText] = useState(numInput(Math.round(defaultGrams)));
  const [meal, setMeal] = useState<Meal>(params.meal ?? 'snacks');
  const [saveToMine, setSaveToMine] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!food) return <Text style={{ padding: 20 }}>{t('fd.notFound')}</Text>;

  const grams = parseNum(gramsText);
  const valid = Number.isFinite(grams) && grams > 0;
  const n = forGrams(food, valid ? grams : 0);
  const canSave = food.source === 'openfoodfacts' && !food.id;

  const presets: { label: string; g: number }[] = [];
  if (food.servingG && food.servingG > 0) {
    if (food.source === 'recent') {
      presets.push({ label: t('fd.sameAsLast'), g: food.servingG });
    } else {
      presets.push({ label: food.servingLabel ? t('fd.servingWith', { label: food.servingLabel }) : t('fd.serving'), g: food.servingG });
      presets.push({ label: t('fd.twoServings'), g: food.servingG * 2 });
    }
  }
  for (const g of [50, 100, 150, 200]) if (!presets.some((p) => p.g === g)) presets.push({ label: t('unit.gramsN', { n: g }), g });

  const add = async () => {
    if (!valid) return;
    setBusy(true);
    try {
      let foodId = food.id ?? null;
      if (canSave && saveToMine) foodId = (await saveFood(food, 'openfoodfacts')).id ?? null;
      await addDiaryEntries([
        {
          entry_date: params.date ?? toDateKey(),
          meal,
          food_name: food.name,
          brand: food.brand ?? null,
          grams,
          ...n,
          food_id: foodId,
          source: SOURCE_TO_ENTRY[food.source],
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
        <View style={{ gap: 4 }}>
          <Text style={type.h2}>{food.name}</Text>
          {food.brand ? <Text style={type.small}>{food.brand}</Text> : null}
        </View>

        <Card style={{ gap: space.md }}>
          <Text style={styles.kcal}>
            {num(n.kcal)} <Text style={[type.body, { color: colors.muted }]}>{t('unit.kcal')}</Text>
          </Text>
          <View style={{ flexDirection: 'row' }}>
            <Macro label={t('macro.protein')} g={n.protein_g} color={colors.protein} />
            <Macro label={t('macro.carbs')} g={n.carbs_g} color={colors.carbs} />
            <Macro label={t('macro.fat')} g={n.fat_g} color={colors.fat} />
          </View>
          <Text style={type.small}>
            {t('fd.per100', {
              kcal: Math.round(food.kcal100),
              p: num(round(food.protein100), 1),
              c: num(round(food.carbs100), 1),
              f: num(round(food.fat100), 1),
            })}
          </Text>
        </Card>

        <Field label={t('fd.amount')} value={gramsText} onChangeText={setGramsText} keyboardType="decimal-pad" suffix={t('unit.g')} />
        <View style={styles.wrap}>
          {presets.map((p) => (
            <Chip
              key={p.label}
              label={p.label}
              selected={Math.round(grams) === Math.round(p.g)}
              onPress={() => setGramsText(numInput(Math.round(p.g)))}
            />
          ))}
        </View>

        <View style={{ gap: 6 }}>
          <Text style={type.tiny}>{t('fd.meal').toUpperCase()}</Text>
          <MealPicker value={meal} onChange={setMeal} />
        </View>

        {canSave ? (
          <Chip
            tone="mint"
            label={saveToMine ? t('fd.saved') : t('fd.saveToMine')}
            selected={saveToMine}
            onPress={() => setSaveToMine(!saveToMine)}
          />
        ) : null}

        <Button title={t('common.addToDiary')} icon="plus" onPress={add} loading={busy} disabled={!valid} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const round = (x: number) => Math.round(x * 10) / 10;

function Macro({ label, g, color }: { label: string; g: number; color: string }) {
  const { type } = useTheme();
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <View style={{ height: 4, width: 24, borderRadius: 2, backgroundColor: color }} />
      <Text style={[type.h3, type.number]}>{t('unit.gramsN', { n: num(round(g), 1) })}</Text>
      <Text style={type.small}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { padding: space.lg, gap: space.lg, paddingBottom: 60 },
  kcal: { fontSize: 36, fontWeight: '800', color: colors.text },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
}));

import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { addDiaryEntries } from '@/lib/api';
import { backToDiary } from '@/lib/finish';
import { promptSaveMeal } from '@/lib/savedMeals';
import { sumNutrition } from '@/lib/nutrition';
import { space, useTheme } from '@/lib/theme';
import type { AiItem, AiResult, Meal } from '@/lib/types';
import { AiReview, ConfidenceLegend } from './AiReview';
import { MealPicker } from './MealPicker';
import { Button, Card } from './ui';
import { num, t, tn } from '@/i18n';

type Props = {
  result: AiResult;
  initialMeal: Meal;
  date: string;
  source: 'ai_photo' | 'ai_text';
};

/** Review an AI estimate, adjust portions, then log every item to the diary. */
export function EstimateResult({ result, initialMeal, date, source }: Props) {
  const { colors, type } = useTheme();
  const [items, setItems] = useState<AiItem[]>(result.items);
  const [meal, setMeal] = useState<Meal>(initialMeal);
  const [busy, setBusy] = useState(false);
  const total = sumNutrition(items);

  const add = async () => {
    setBusy(true);
    try {
      await addDiaryEntries(
        items.map((it) => ({
          entry_date: date,
          meal,
          food_name: it.name,
          grams: it.grams || null,
          kcal: Math.round(it.kcal),
          protein_g: it.protein_g,
          carbs_g: it.carbs_g,
          fat_g: it.fat_g,
          source,
        })),
      );
      backToDiary();
    } catch (e) {
      Alert.alert(t('common.couldNotAdd'), e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  if (!result.items.length) {
    return (
      <Card style={{ gap: space.sm }}>
        <Text style={type.h3}>{t('est.noFood')}</Text>
        <Text style={type.body}>{result.notes || t('est.noFoodHint')}</Text>
      </Card>
    );
  }

  return (
    <View style={{ gap: space.lg }}>
      <Card style={{ gap: space.sm }}>
        <Text style={type.tiny}>{t('est.label').toUpperCase()}</Text>
        <Text style={type.h2}>{result.meal_title}</Text>
        <Text style={{ fontSize: 32, fontWeight: '800', color: colors.text }}>
          {num(Math.round(total.kcal))} <Text style={[type.body, { color: colors.muted }]}>{t('unit.kcal')}</Text>
        </Text>
        <Text style={type.small}>
          {t('est.macros', { p: Math.round(total.protein_g), c: Math.round(total.carbs_g), f: Math.round(total.fat_g) })}
        </Text>
        {result.notes ? <Text style={[type.small, { marginTop: space.xs }]}>{result.notes}</Text> : null}
      </Card>

      <View style={{ gap: space.sm }}>
        <Text style={type.h3}>{t('est.check')}</Text>
        <Text style={type.small}>{t('est.checkHint')}</Text>
        <ConfidenceLegend />
      </View>
      <AiReview items={items} onChange={setItems} />

      <View style={{ gap: 6 }}>
        <Text style={type.tiny}>{t('fd.meal').toUpperCase()}</Text>
        <MealPicker value={meal} onChange={setMeal} />
      </View>

      <Button
        title={tn('est.add_one', 'est.add_other', items.length)}
        icon="plus"
        onPress={add}
        loading={busy}
        disabled={!items.length}
      />
      <Button
        title={t('est.saveAsMeal')}
        icon="tray.and.arrow.down"
        variant="secondary"
        disabled={!items.length}
        onPress={() =>
          promptSaveMeal(
            result.meal_title,
            items.map((it) => ({
              food_name: it.name,
              grams: it.grams || null,
              kcal: it.kcal,
              protein_g: it.protein_g,
              carbs_g: it.carbs_g,
              fat_g: it.fat_g,
            })),
          )
        }
      />
      <Text style={[type.small, { textAlign: 'center' }]}>
        {t('est.disclaimer')}
      </Text>
    </View>
  );
}

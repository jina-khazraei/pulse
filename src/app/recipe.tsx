import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { AiReview, ConfidenceLegend } from '@/components/AiReview';
import { Button, Card, Field, parseNum } from '@/components/ui';
import { num, numInput, t } from '@/i18n';
import { analyzeMeal } from '@/lib/ai';
import { saveFood } from '@/lib/api';
import { sumNutrition } from '@/lib/nutrition';
import { makeStyles, space, useTheme } from '@/lib/theme';
import type { AiItem } from '@/lib/types';

/**
 * Build a recipe from its ingredient list. The AI works out each ingredient's
 * nutrition; the recipe is saved as a food so you can log portions of it.
 */
export default function Recipe() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const params = useLocalSearchParams<{ meal?: string; date?: string }>();
  const [name, setName] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [items, setItems] = useState<AiItem[] | null>(null);
  const [itemsKey, setItemsKey] = useState(0);
  const [notes, setNotes] = useState('');
  const [servings, setServings] = useState(numInput(4));
  const [cooked, setCooked] = useState('');
  const [calculating, setCalculating] = useState(false);
  const [saving, setSaving] = useState(false);

  const calculate = async () => {
    if (!name.trim() || ingredients.trim().length < 3) {
      Alert.alert(t('common.missingDetails'), t('rc.missing'));
      return;
    }
    setCalculating(true);
    try {
      const r = await analyzeMeal({ description: `${name.trim()}\n${ingredients.trim()}` }, 'recipe');
      setItems(r.items);
      setNotes(r.notes);
      setItemsKey((k) => k + 1);
    } catch (e) {
      Alert.alert(t('ai.failed'), e instanceof Error ? e.message : String(e));
    } finally {
      setCalculating(false);
    }
  };

  const total = sumNutrition(items ?? []);
  const rawWeight = (items ?? []).reduce((s, i) => s + (i.grams || 0), 0);
  const cookedG = parseNum(cooked);
  const weight = cookedG > 0 ? cookedG : rawWeight;
  const n = Math.max(1, Math.round(parseNum(servings) || 1));
  const perServing = {
    kcal: total.kcal / n,
    protein: total.protein_g / n,
    carbs: total.carbs_g / n,
    fat: total.fat_g / n,
    grams: weight / n,
  };

  const save = async () => {
    if (!items?.length || weight <= 0) return;
    setSaving(true);
    const per100 = (x: number) => Math.round((x / weight) * 100 * 10) / 10;
    try {
      const food = await saveFood(
        {
          name: name.trim(),
          kcal100: Math.round((total.kcal / weight) * 100),
          protein100: per100(total.protein_g),
          carbs100: per100(total.carbs_g),
          fat100: per100(total.fat_g),
          servingG: Math.round(perServing.grams),
          servingLabel: t('fd.serving'),
          source: 'recipe',
          ingredients: items,
          servings: n,
        },
        'recipe',
      );
      router.replace({ pathname: '/food-detail', params: { food: JSON.stringify(food), meal: params.meal, date: params.date } });
    } catch (e) {
      Alert.alert(t('common.couldNotSave'), e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={100}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Field label={t('rc.name')} value={name} onChangeText={setName} placeholder={t('rc.namePlaceholder')} />
        <Field
          label={t('rc.ingredients')}
          value={ingredients}
          onChangeText={setIngredients}
          placeholder={t('rc.ingredientsPlaceholder')}
          multiline
          style={{ minHeight: 140, paddingTop: 14, paddingBottom: 14, fontSize: 16, color: colors.text, flex: 1 }}
        />
        <Button
          title={items ? t('rc.recalculate') : t('rc.calculate')}
          icon="sparkles"
          variant={items ? 'secondary' : 'primary'}
          onPress={calculate}
          loading={calculating}
        />

        {calculating ? (
          <View style={{ alignItems: 'center', gap: space.sm }}>
            <ActivityIndicator color={colors.accent} />
            <Text style={type.small}>{t('rc.calculating')}</Text>
          </View>
        ) : null}

        {items && !calculating ? (
          <>
            <View style={{ gap: space.sm }}>
              <Text style={type.h3}>{t('rc.checkIngredients')}</Text>
              {notes ? <Text style={type.small}>{notes}</Text> : null}
              <ConfidenceLegend />
            </View>
            <AiReview key={itemsKey} items={items} onChange={setItems} />

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Field label={t('rc.servings')} value={servings} onChangeText={setServings} keyboardType="number-pad" />
              </View>
              <View style={{ flex: 1 }}>
                <Field
                  label={t('rc.cookedWeight')}
                  value={cooked}
                  onChangeText={setCooked}
                  keyboardType="decimal-pad"
                  suffix={t('unit.g')}
                  placeholder={rawWeight ? numInput(Math.round(rawWeight)) : ''}
                />
              </View>
            </View>
            <Text style={type.small}>{t('rc.cookedHint')}</Text>

            <Card style={{ gap: space.md }}>
              <View style={styles.row}>
                <Summary
                  label={t('rc.perServing')}
                  kcal={perServing.kcal}
                  sub={weight > 0 ? t('unit.gramsN', { n: Math.round(perServing.grams) }) : ''}
                />
                <Summary label={t('rc.total')} kcal={total.kcal} sub={weight > 0 ? t('unit.gramsN', { n: Math.round(weight) }) : ''} />
              </View>
              <Text style={type.small}>
                {t('est.macros', {
                  p: Math.round(perServing.protein),
                  c: Math.round(perServing.carbs),
                  f: Math.round(perServing.fat),
                })}
              </Text>
            </Card>

            <Button
              title={t('rc.save')}
              icon="checkmark"
              onPress={save}
              loading={saving}
              disabled={!items.length || weight <= 0}
            />
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Summary({ label, kcal, sub }: { label: string; kcal: number; sub: string }) {
  const { colors, type } = useTheme();
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={type.tiny}>{label.toUpperCase()}</Text>
      <Text style={{ fontSize: 26, fontWeight: '800', color: colors.text }}>
        {num(Math.round(kcal))} <Text style={[type.small]}>{t('unit.kcal')}</Text>
      </Text>
      {sub ? <Text style={type.small}>{sub}</Text> : null}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  container: { padding: space.lg, gap: space.lg, paddingBottom: 60 },
  row: { flexDirection: 'row', gap: space.md },
}));

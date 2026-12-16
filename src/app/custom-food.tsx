import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { Button, Chip, Field, Icon, parseNum } from '@/components/ui';
import { saveFood } from '@/lib/api';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';
import type { FoodItem, LabelResult } from '@/lib/types';
import { numInput, t } from '@/i18n';

/** Pre-fill from a nutrition label the AI read, if one was passed in. */
function parseLabel(raw?: string): LabelResult | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as LabelResult;
  } catch {
    return null;
  }
}

const fill = (n: number | undefined) => (n && n > 0 ? numInput(Math.round(n * 10) / 10) : '');

export default function CustomFood() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const params = useLocalSearchParams<{ barcode?: string; meal?: string; date?: string; label?: string }>();
  const [label] = useState(() => parseLabel(params.label));
  const [name, setName] = useState(label?.product_name ?? '');
  const [brand, setBrand] = useState(label?.brand ?? '');
  const [per, setPer] = useState<'100g' | 'serving'>(label?.basis === 'per100g' ? '100g' : 'serving');
  const [servingG, setServingG] = useState(fill(label?.serving_g));
  const [servingLabel, setServingLabel] = useState(label?.serving_label ?? '');
  const [kcal, setKcal] = useState(fill(label?.kcal));
  const [protein, setProtein] = useState(fill(label?.protein_g));
  const [carbs, setCarbs] = useState(fill(label?.carbs_g));
  const [fat, setFat] = useState(fill(label?.fat_g));
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const sg = parseNum(servingG);
    const k = parseNum(kcal);
    if (!name.trim() || !Number.isFinite(k) || k < 0) {
      Alert.alert(t('common.missingDetails'), t('cf.missingBody'));
      return;
    }
    if (per === 'serving' && !(sg > 0)) {
      Alert.alert(t('cf.servingNeeded'), t('cf.servingNeededBody'));
      return;
    }
    // Store everything per 100 g
    const f = per === 'serving' ? 100 / sg : 1;
    const val = (s: string) => {
      const n = parseNum(s);
      return Number.isFinite(n) && n > 0 ? Math.round(n * f * 10) / 10 : 0;
    };
    const food: FoodItem = {
      name: name.trim(),
      brand: brand.trim() || null,
      barcode: params.barcode ?? null,
      kcal100: Math.round(k * f),
      protein100: val(protein),
      carbs100: val(carbs),
      fat100: val(fat),
      servingG: sg > 0 ? sg : null,
      servingLabel: servingLabel.trim() || null,
      source: label ? 'label' : 'custom',
    };
    setBusy(true);
    try {
      const saved = await saveFood(food, label ? 'label' : 'custom');
      router.replace({
        pathname: '/food-detail',
        params: { food: JSON.stringify(saved), meal: params.meal, date: params.date },
      });
    } catch (e) {
      Alert.alert(t('common.couldNotSave'), e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };


  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={100}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {label ? (
          <View style={styles.banner}>
            <Icon name="doc.text.viewfinder" color={colors.mint} size={18} />
            <Text style={[type.small, { color: colors.mint, flex: 1 }]}>
              {t('cf.fromLabel')}
              {label.confidence === 'low' ? ` ${t('cf.lowConfidence')}` : ''}
              {label.notes ? `\n${label.notes}` : ''}
            </Text>
          </View>
        ) : null}
        {params.barcode ? <Text style={type.small}>{t('cf.barcode', { code: params.barcode })}</Text> : null}
        <Field label={t('cf.name')} value={name} onChangeText={setName} placeholder={t('cf.namePlaceholder')} />
        <Field label={t('cf.brand')} value={brand} onChangeText={setBrand} />

        <View style={{ gap: 6 }}>
          <Text style={type.tiny}>{t('cf.nutritionIs').toUpperCase()}</Text>
          <View style={styles.row}>
            <Chip label={t('cf.perServing')} selected={per === 'serving'} onPress={() => setPer('serving')} />
            <Chip label={t('cf.per100')} selected={per === '100g'} onPress={() => setPer('100g')} />
          </View>
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label={t('cf.servingSize')} value={servingG} onChangeText={setServingG} keyboardType="decimal-pad" suffix={t('unit.g')} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label={t('cf.servingName')} value={servingLabel} onChangeText={setServingLabel} placeholder={t('cf.servingNamePlaceholder')} />
          </View>
        </View>

        <Field
          label={per === 'serving' ? t('cf.caloriesPerServing') : t('cf.caloriesPer100')}
          value={kcal}
          onChangeText={setKcal}
          keyboardType="decimal-pad"
          suffix={t('unit.kcal')}
        />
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

        <Button title={t('cf.save')} onPress={save} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { padding: space.lg, gap: space.lg, paddingBottom: 60 },
  row: { flexDirection: 'row', gap: space.md },
  banner: {
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'flex-start',
    backgroundColor: colors.mintSoft,
    borderRadius: radius.md,
    padding: space.md,
  },
}));

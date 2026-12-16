import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import type { IconName } from '@/components/icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Chip, Empty, Icon } from '@/components/ui';
import { isRTL, num, t } from '@/i18n';
import { mealLabel } from '@/i18n/labels';
import { addDiaryEntries, deleteSavedMeal, getMyFoods, getRecentFoods, getSavedMeals } from '@/lib/api';
import { toDateKey } from '@/lib/dates';
import { backToDiary } from '@/lib/finish';
import { sumNutrition } from '@/lib/nutrition';
import { searchFoods } from '@/lib/openFoodFacts';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';
import type { FoodItem, Meal, SavedMeal } from '@/lib/types';

type Tab = 'recent' | 'mine' | 'meals';

export default function AddFood() {
  const { colors } = useTheme();
  const styles = useStyles();
  const params = useLocalSearchParams<{ meal?: Meal; date?: string }>();
  const meal = params.meal ?? 'snacks';
  const date = params.date ?? toDateKey();

  const [tab, setTab] = useState<Tab>('recent');
  const [recent, setRecent] = useState<FoodItem[]>([]);
  const [mine, setMine] = useState<FoodItem[]>([]);
  const [meals, setMeals] = useState<SavedMeal[]>([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FoodItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const searchId = useRef(0);

  const loadMeals = useCallback(() => {
    getSavedMeals().then(setMeals).catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      getRecentFoods().then(setRecent).catch(() => {});
      getMyFoods().then(setMine).catch(() => {});
      loadMeals();
    }, [loadMeals]),
  );

  // Debounced search: Open Food Facts allows ~10 searches a minute
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return; // results are hidden while the query is short
    const id = ++searchId.current;
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const found = await searchFoods(q);
        if (id === searchId.current) setResults(found);
      } catch (e) {
        if (id === searchId.current) setSearchError(e instanceof Error ? e.message : t('add.searchFailed'));
      } finally {
        if (id === searchId.current) setSearching(false);
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [query]);

  const open = (food: FoodItem) =>
    router.push({ pathname: '/food-detail', params: { food: JSON.stringify(food), meal, date } });

  const go = (
    pathname: '/scan-barcode' | '/scan-photo' | '/scan-label' | '/describe-meal' | '/quick-add' | '/recipe' | '/custom-food',
  ) => router.push({ pathname, params: { meal, date } });

  const logSavedMeal = (m: SavedMeal) => {
    const total = sumNutrition(m.items);
    Alert.alert(m.name, t('meal.logBody', { n: m.items.length, kcal: Math.round(total.kcal), meal: mealLabel(meal) }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('meal.delete'),
        style: 'destructive',
        onPress: async () => {
          await deleteSavedMeal(m.id).catch(() => {});
          loadMeals();
        },
      },
      {
        text: t('meal.add'),
        isPreferred: true,
        onPress: async () => {
          try {
            await addDiaryEntries(
              m.items.map((i) => ({
                entry_date: date,
                meal,
                food_name: i.food_name,
                brand: i.brand ?? null,
                grams: i.grams,
                kcal: i.kcal,
                protein_g: i.protein_g,
                carbs_g: i.carbs_g,
                fat_g: i.fat_g,
                source: 'saved_meal',
              })),
            );
            backToDiary();
          } catch (e) {
            Alert.alert(t('common.couldNotAdd'), e instanceof Error ? e.message : String(e));
          }
        },
      },
    ]);
  };

  const q = query.trim().toLowerCase();
  const isSearching = q.length >= 2;
  const myMatches = isSearching
    ? [...mine, ...recent].filter(
        (f, i, arr) =>
          f.name.toLowerCase().includes(q) &&
          arr.findIndex((g) => g.name.toLowerCase() === f.name.toLowerCase()) === i,
      )
    : [];

  const list: FoodItem[] = isSearching ? [...myMatches, ...results] : tab === 'recent' ? recent : mine;
  const showMeals = !isSearching && tab === 'meals';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.searchBox}>
        <Icon name="magnifyingglass" size={17} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('add.search')}
          placeholderTextColor={colors.faint}
          style={[styles.searchInput, { textAlign: isRTL() ? 'right' : 'left' }]}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        {searching ? <ActivityIndicator size="small" color={colors.muted} /> : null}
      </View>

      {!isSearching && (
        <>
          <View style={styles.actions}>
            <Action icon="camera.fill" label={t('add.photo')} onPress={() => go('/scan-photo')} />
            <Action icon="barcode.viewfinder" label={t('add.barcode')} onPress={() => go('/scan-barcode')} />
            <Action icon="doc.text.viewfinder" label={t('add.label')} onPress={() => go('/scan-label')} />
          </View>
          <View style={styles.actions}>
            <Action icon="text.bubble.fill" label={t('add.describe')} onPress={() => go('/describe-meal')} />
            <Action icon="bolt.fill" label={t('add.quick')} onPress={() => go('/quick-add')} />
            <Action icon="frying.pan.fill" label={t('add.recipe')} onPress={() => go('/recipe')} />
          </View>
          <View style={styles.tabs}>
            <Chip label={t('add.recent')} selected={tab === 'recent'} onPress={() => setTab('recent')} />
            <Chip label={t('add.mine')} selected={tab === 'mine'} onPress={() => setTab('mine')} />
            <Chip label={t('add.meals')} selected={tab === 'meals'} onPress={() => setTab('meals')} />
          </View>
        </>
      )}

      {showMeals ? (
        <FlatList
          data={meals}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 40 }}
          renderItem={({ item }) => <SavedMealRow meal={item} onPress={() => logSavedMeal(item)} />}
          ListEmptyComponent={<Empty icon="tray.full" title={t('add.noMeals')} hint={t('add.noMealsHint')} />}
        />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(f, i) => `${f.id ?? f.barcode ?? f.name}-${i}`}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 40 }}
          renderItem={({ item }) => <FoodRow food={item} onPress={() => open(item)} />}
          ListHeaderComponent={
            !isSearching && tab === 'mine' ? (
              <View>
                <CreateRow label={t('add.create')} onPress={() => go('/custom-food')} />
                <CreateRow label={t('add.createRecipe')} onPress={() => go('/recipe')} />
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            isSearching ? (
              searching ? undefined : searchError ? (
                <Empty icon="wifi.exclamationmark" title={t('add.searchFailed')} hint={searchError} />
              ) : (
                <Empty icon="questionmark.circle" title={t('add.noMatches')} hint={t('add.noMatchesHint')} />
              )
            ) : tab === 'recent' ? (
              <Empty icon="clock" title={t('add.noRecent')} hint={t('add.noRecentHint')} />
            ) : (
              <Empty icon="square.stack.3d.up" title={t('add.noMine')} hint={t('add.noMineHint')} />
            )
          }
        />
      )}
    </View>
  );
}

function Action({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}>
      <View style={styles.actionIcon}>
        <Icon name={icon} color={colors.accent} size={22} />
      </View>
      <Text style={styles.actionLabel} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function CreateRow({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable style={styles.createRow} onPress={onPress}>
      <Icon name="plus.circle.fill" color={colors.accent} size={20} />
      <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

function FoodRow({ food, onPress }: { food: FoodItem; onPress: () => void }) {
  const { type } = useTheme();
  const styles = useStyles();
  const serving = food.servingG ?? 100;
  const kcal = Math.round((food.kcal100 * serving) / 100);
  const servingText = food.servingLabel || t('unit.gramsN', { n: Math.round(serving) });
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.foodRow, pressed && { opacity: 0.6 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={type.body} numberOfLines={1}>
          {food.name}
        </Text>
        <Text style={type.small} numberOfLines={1}>
          {[food.source === 'recipe' ? t('add.recipeBadge') : null, food.brand, servingText].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <Text style={[type.body, { fontWeight: '700' }, type.number]}>{num(kcal)}</Text>
      <Text style={type.small}>{t('unit.kcal')}</Text>
    </Pressable>
  );
}

function SavedMealRow({ meal, onPress }: { meal: SavedMeal; onPress: () => void }) {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const total = sumNutrition(meal.items);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.foodRow, pressed && { opacity: 0.6 }]}>
      <View style={styles.mealIcon}>
        <Icon name="tray.full.fill" color={colors.mint} size={16} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={type.body} numberOfLines={1}>
          {meal.name}
        </Text>
        <Text style={type.small} numberOfLines={1}>
          {meal.items.map((i) => i.food_name).join(isRTL() ? '، ' : ', ')}
        </Text>
      </View>
      <Text style={[type.body, { fontWeight: '700' }, type.number]}>{num(Math.round(total.kcal))}</Text>
      <Text style={type.small}>{t('unit.kcal')}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    margin: space.lg,
    marginBottom: space.md,
    paddingHorizontal: space.lg,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  searchInput: { flex: 1, fontSize: 16, color: colors.text, height: '100%', backgroundColor: 'transparent', paddingVertical: 0 },
  actions: { flexDirection: 'row', paddingHorizontal: space.lg, gap: space.sm, marginBottom: space.md },
  action: { flex: 1, alignItems: 'center', gap: 6 },
  actionIcon: {
    width: '100%',
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: { fontSize: 12, fontWeight: '600', color: colors.text },
  tabs: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg, marginBottom: space.sm, marginTop: space.xs },
  foodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  mealIcon: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: colors.mintSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginEnd: 4,
  },
  createRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md },
}));

import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Icon } from '@/components/ui';
import { deleteFood, getMyFoods } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { makeStyles, space, useTheme } from '@/lib/theme';
import type { FoodItem } from '@/lib/types';
import { AppearancePicker } from '@/components/AppearancePicker';
import { Avatar } from '@/components/Avatar';
import { LanguagePicker } from '@/components/LanguagePicker';
import { forwardChevron, num, t } from '@/i18n';
import { activityLabel, weeklyGoalLabel } from '@/i18n/labels';

export default function Me() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const { session, profile } = useAuth();
  const [foods, setFoods] = useState<FoodItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      getMyFoods().then(setFoods).catch(() => {});
    }, []),
  );

  if (!profile) return null;

  const weekly = weeklyGoalLabel(profile.weekly_goal_kg);

  const removeFood = (f: FoodItem) =>
    Alert.alert(f.name, t('me.deleteFoodBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          if (f.id) await deleteFood(f.id);
          setFoods((all) => all.filter((x) => x.id !== f.id));
        },
      },
    ]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Avatar />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={type.title} numberOfLines={1}>
              {profile.display_name ? t('me.hi', { name: profile.display_name }) : t('me.title')}
            </Text>
            <Text style={type.small} numberOfLines={1}>
              {session?.user.email}
            </Text>
          </View>
        </View>

        <Card style={{ gap: space.md }}>
          <Text style={type.h3}>{t('me.dailyGoals')}</Text>
          <Row label={t('me.calories')} value={t('unit.kcalN', { n: profile.calorie_goal })} />
          <Row label={t('macro.protein')} value={t('unit.gramsN', { n: profile.protein_goal_g })} />
          <Row label={t('macro.carbs')} value={t('unit.gramsN', { n: profile.carbs_goal_g })} />
          <Row label={t('macro.fat')} value={t('unit.gramsN', { n: profile.fat_goal_g })} />
          <Row label={t('me.water')} value={t('unit.mlN', { n: profile.water_goal_ml })} />
          <Row label={t('me.steps')} value={num(profile.steps_goal)} />
          <Row label={t('me.plan')} value={weekly} />
          <Row label={t('me.activity')} value={activityLabel(profile.activity_level)} />
          <Button title={t('me.editGoals')} variant="secondary" icon="slider.horizontal.3" onPress={() => router.push('/edit-goals')} />
        </Card>

        <Card style={{ gap: space.md }}>
          <Text style={type.h3}>{t('appearance.label')}</Text>
          <AppearancePicker />
        </Card>

        <Card style={{ gap: space.md }}>
          <Text style={type.h3}>{t('lang.label')}</Text>
          {/* The app re-lays out after a language change; come back to this tab */}
          <LanguagePicker onChanged={() => setTimeout(() => router.navigate('/me'), 50)} />
        </Card>

        <Pressable onPress={() => router.push('/notifications')}>
          <Card style={styles.linkCard}>
            <Icon name="bell.fill" color={colors.accent} size={20} />
            <View style={{ flex: 1 }}>
              <Text style={type.h3}>{t('me.notifications')}</Text>
              <Text style={type.small}>{t('me.notificationsHint')}</Text>
            </View>
            <Icon name={forwardChevron()} color={colors.faint} size={16} />
          </Card>
        </Pressable>

        <Card style={{ gap: 0 }}>
          <Text style={[type.h3, { marginBottom: space.sm }]}>{t('me.myFoods')}</Text>
          {foods.length === 0 ? (
            <Text style={type.small}>{t('me.myFoodsEmpty')}</Text>
          ) : (
            foods.map((f) => (
              <Pressable key={f.id} onPress={() => removeFood(f)} style={styles.foodRow}>
                <View style={{ flex: 1 }}>
                  <Text style={type.body} numberOfLines={1}>
                    {f.name}
                  </Text>
                  <Text style={type.small}>{t('me.per100', { n: Math.round(f.kcal100) })}</Text>
                </View>
                <Icon name="trash" size={16} color={colors.faint} />
              </Pressable>
            ))
          )}
        </Card>

        <Button title={t('me.signOut')} variant="danger" onPress={() => supabase.auth.signOut()} />
        <Text style={[type.small, { textAlign: 'center' }]}>
          {t('me.credits')}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const { colors, type } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={[type.body, { color: colors.muted }]}>{label}</Text>
      <Text style={[type.body, { fontWeight: '600' }]}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: space.lg, gap: space.md, paddingBottom: 40 },
  linkCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginBottom: space.xs },
  foodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 11,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
}));

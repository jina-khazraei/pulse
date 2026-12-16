import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Button, Card, Chip } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import {
  getNotificationPermission,
  loadReminderSettings,
  refreshReminders,
  requestNotificationPermission,
  saveReminderSettings,
  sendTestReminder,
  type PermissionState,
  type ReminderSettings,
} from '@/lib/reminders';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';
import { formatTime, t } from '@/i18n';
import { mealLabel } from '@/i18n/labels';

export default function NotificationsScreen() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const { profile } = useAuth();
  const [settings, setSettings] = useState<ReminderSettings>(loadReminderSettings);
  const [permission, setPermission] = useState<PermissionState | null>(null);

  useFocusEffect(
    useCallback(() => {
      getNotificationPermission().then(setPermission).catch(() => setPermission('undetermined'));
    }, []),
  );

  const cycleDefaults = profile
    ? { cycle: profile.cycle_length_default, period: profile.period_length_default }
    : undefined;

  const update = (next: ReminderSettings) => {
    setSettings(next);
    saveReminderSettings(next);
    refreshReminders(cycleDefaults);
  };

  const enable = async () => {
    const p = await requestNotificationPermission();
    setPermission(p);
    if (p === 'granted') refreshReminders(cycleDefaults);
  };

  const s = settings;
  const clampTime = (m: number) => Math.min(23 * 60 + 30, Math.max(5 * 60, m));

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {permission !== 'granted' && permission !== null ? (
        <Card style={{ gap: space.md, backgroundColor: colors.accentSoft }}>
          <Text style={type.h3}>{t('nt.offTitle')}</Text>
          <Text style={type.body}>{t('nt.offBody')}</Text>
          {permission === 'denied' ? (
            <Button title={t('common.openSettings')} icon="gear" onPress={() => Linking.openSettings()} />
          ) : (
            <Button title={t('nt.turnOn')} icon="bell.fill" onPress={enable} />
          )}
        </Card>
      ) : null}

      <Section
        title={t('nt.meals')}
        hint={t('nt.mealsHint')}
        value={s.meals.enabled}
        onToggle={(v) => update({ ...s, meals: { ...s.meals, enabled: v } })}
      >
        {(['breakfast', 'lunch', 'dinner'] as const).map((meal) => (
          <TimeRow
            key={meal}
            label={mealLabel(meal)}
            minutes={s.meals[meal]}
            onChange={(m) => update({ ...s, meals: { ...s.meals, [meal]: clampTime(m) } })}
          />
        ))}
      </Section>

      <Section
        title={t('nt.water')}
        value={s.water.enabled}
        onToggle={(v) => update({ ...s, water: { ...s.water, enabled: v } })}
      >
        <TimeRow label={t('nt.from')} minutes={s.water.start} onChange={(m) => update({ ...s, water: { ...s.water, start: clampTime(Math.min(m, s.water.end)) } })} />
        <TimeRow label={t('nt.until')} minutes={s.water.end} onChange={(m) => update({ ...s, water: { ...s.water, end: clampTime(Math.max(m, s.water.start)) } })} />
        <View style={styles.chips}>
          {[1, 2, 3].map((h) => (
            <Chip
              key={h}
              label={h === 1 ? t('nt.everyHour') : t('nt.everyHours', { n: h })}
              selected={s.water.everyHours === h}
              onPress={() => update({ ...s, water: { ...s.water, everyHours: h } })}
            />
          ))}
        </View>
      </Section>

      <Section
        title={t('nt.period')}
        hint={t('nt.periodHint')}
        value={s.period.enabled}
        onToggle={(v) => update({ ...s, period: { ...s.period, enabled: v } })}
      >
        <View style={styles.chips}>
          {[1, 2, 3].map((d) => (
            <Chip
              key={d}
              label={d === 1 ? t('nt.dayBefore') : t('nt.daysBefore', { n: d })}
              selected={s.period.daysBefore === d}
              onPress={() => update({ ...s, period: { ...s.period, daysBefore: d } })}
            />
          ))}
        </View>
      </Section>

      <Section
        title={t('nt.fertile')}
        hint={t('nt.fertileHint')}
        value={s.fertile.enabled}
        onToggle={(v) => update({ ...s, fertile: { enabled: v } })}
      />

      <Section
        title={t('nt.weighIn')}
        hint={t('nt.weighInHint')}
        value={s.weighIn.enabled}
        onToggle={(v) => update({ ...s, weighIn: { ...s.weighIn, enabled: v } })}
      >
        <TimeRow label={t('nt.time')} minutes={s.weighIn.time} onChange={(m) => update({ ...s, weighIn: { ...s.weighIn, time: clampTime(m) } })} />
      </Section>

      {permission === 'granted' ? (
        <Button title={t('nt.test')} variant="secondary" icon="bell" onPress={sendTestReminder} />
      ) : null}
      <Text style={[type.small, { textAlign: 'center' }]}>
        {t('nt.footer')}
      </Text>
    </ScrollView>
  );
}

function Section({
  title,
  hint,
  value,
  onToggle,
  children,
}: {
  title: string;
  hint?: string;
  value: boolean;
  onToggle: (v: boolean) => void;
  children?: ReactNode;
}) {
  const { colors, type } = useTheme();
  const styles = useStyles();
  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.sectionHeader}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={type.h3}>{title}</Text>
          {hint ? <Text style={type.small}>{hint}</Text> : null}
        </View>
        <Switch
          value={value}
          onValueChange={onToggle}
          trackColor={{ true: colors.ring, false: colors.line }}
          thumbColor="#FFFFFF"
          ios_backgroundColor={colors.line}
        />
      </View>
      {value && children ? <View style={{ gap: space.sm }}>{children}</View> : null}
    </Card>
  );
}

function TimeRow({ label, minutes, onChange }: { label: string; minutes: number; onChange: (m: number) => void }) {
  const { type } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.timeRow}>
      <Text style={type.body}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Pressable style={styles.stepBtn} onPress={() => onChange(minutes - 30)} hitSlop={6} accessibilityLabel={`${label}: ${t('nt.earlier')}`}>
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Text style={[type.h3, type.number, { minWidth: 76, textAlign: 'center' }]}>{formatTime(minutes)}</Text>
        <Pressable style={styles.stepBtn} onPress={() => onChange(minutes + 30)} hitSlop={6} accessibilityLabel={`${label}: ${t('nt.later')}`}>
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { padding: space.lg, gap: space.md, paddingBottom: 60 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 20, fontWeight: '700', color: colors.accent },
}));

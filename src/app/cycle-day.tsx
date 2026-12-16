import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { Button, Chip, Field } from '@/components/ui';
import { getCycleDay, saveCycleDay } from '@/lib/api';
import { MOODS, SYMPTOMS } from '@/lib/cycle';
import { friendlyDate, toDateKey } from '@/lib/dates';
import { makeStyles, space, useTheme } from '@/lib/theme';
import type { Flow } from '@/lib/types';
import { t, type Key } from '@/i18n';
import { moodLabel, symptomLabel } from '@/i18n/labels';

const FLOWS: { value: Flow | null; key: Key }[] = [
  { value: null, key: 'flow.none' },
  { value: 'spotting', key: 'flow.spotting' },
  { value: 'light', key: 'flow.light' },
  { value: 'medium', key: 'flow.medium' },
  { value: 'heavy', key: 'flow.heavy' },
];

export default function CycleDayScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const params = useLocalSearchParams<{ day?: string }>();
  const day = params.day ?? toDateKey();
  const navigation = useNavigation();
  const [loaded, setLoaded] = useState(false);
  const [flow, setFlow] = useState<Flow | null>(null);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [moods, setMoods] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: friendlyDate(day) });
  }, [navigation, day]);

  useEffect(() => {
    getCycleDay(day)
      .then((d) => {
        if (d) {
          setFlow(d.flow);
          setSymptoms(d.symptoms);
          setMoods(d.moods);
          setNotes(d.notes ?? '');
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [day]);

  const toggle = (list: string[], set: (v: string[]) => void, item: string) =>
    set(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  const save = async () => {
    setBusy(true);
    try {
      await saveCycleDay({ day, flow, symptoms, moods, notes });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (e) {
      Alert.alert(t('common.couldNotSave'), e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  if (!loaded) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={100}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Section title={t('cd.flow')}>
          {FLOWS.map((f) => (
            <Chip key={f.key} label={t(f.key)} selected={flow === f.value} onPress={() => setFlow(f.value)} />
          ))}
        </Section>

        <Section title={t('cd.symptoms')}>
          {SYMPTOMS.map((s) => (
            <Chip key={s} label={symptomLabel(s)} selected={symptoms.includes(s)} onPress={() => toggle(symptoms, setSymptoms, s)} />
          ))}
        </Section>

        <Section title={t('cd.mood')}>
          {MOODS.map((m) => (
            <Chip key={m} tone="mint" label={moodLabel(m)} selected={moods.includes(m)} onPress={() => toggle(moods, setMoods, m)} />
          ))}
        </Section>

        <Field label={t('cd.notes')} value={notes} onChangeText={setNotes} placeholder={t('cd.notesPlaceholder')} multiline />

        <Button title={t('common.save')} onPress={save} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { type } = useTheme();
  const styles = useStyles();
  return (
    <View style={{ gap: space.sm }}>
      <Text style={type.tiny}>{title.toUpperCase()}</Text>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  container: { padding: space.lg, gap: space.xl, paddingBottom: 60 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
}));

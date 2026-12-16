import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { EstimateResult } from '@/components/EstimateResult';
import { Button, Field } from '@/components/ui';
import { analyzeMeal } from '@/lib/ai';
import { toDateKey } from '@/lib/dates';
import { makeStyles, space, useTheme } from '@/lib/theme';
import type { AiResult, Meal } from '@/lib/types';
import { t } from '@/i18n';

export default function DescribeMeal() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const params = useLocalSearchParams<{ meal?: Meal; date?: string }>();
  const [text, setText] = useState('');
  const [result, setResult] = useState<AiResult | null>(null);
  const [resultKey, setResultKey] = useState(0);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      setResult(await analyzeMeal({ description: text }));
      setResultKey((k) => k + 1);
    } catch (e) {
      Alert.alert(t('ai.failed'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={100}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={[type.body, { color: colors.muted }]}>
          {t('desc.intro')}
        </Text>
        <Field
          label={t('desc.label')}
          value={text}
          onChangeText={setText}
          placeholder={t('desc.placeholder')}
          multiline
          style={{ minHeight: 100, paddingTop: 14, fontSize: 16, color: colors.text, flex: 1 }}
        />
        <Button title={t('desc.estimate')} icon="sparkles" onPress={run} loading={busy} disabled={text.trim().length < 3} />

        {busy ? (
          <View style={{ alignItems: 'center', paddingVertical: space.lg }}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : null}

        {result && !busy ? (
          <EstimateResult
            key={resultKey}
            result={result}
            initialMeal={params.meal ?? 'snacks'}
            date={params.date ?? toDateKey()}
            source="ai_text"
          />
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles(() => ({
  container: { padding: space.lg, gap: space.lg, paddingBottom: 60 },
}));

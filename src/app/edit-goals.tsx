import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { ProfileForm } from '@/components/ProfileForm';
import { t } from '@/i18n';
import { getWeights } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';

export default function EditGoals() {
  const { colors } = useTheme();
  const { profile } = useAuth();
  const [latest, setLatest] = useState<number | null | undefined>(undefined);

  useEffect(() => {
    getWeights(1)
      .then((w) => setLatest(w.at(-1)?.weight_kg ?? null))
      .catch(() => setLatest(null));
  }, []);

  if (latest === undefined) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <ProfileForm initial={profile} latestWeight={latest} submitLabel={t('pf.saveChanges')} onSaved={() => router.back()} />
  );
}

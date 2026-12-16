import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Text, View } from 'react-native';
import { DialogHost } from '@/components/Dialogs';
import { LanguageProvider, t, useLanguage } from '@/i18n';
import { AuthProvider, useAuth } from '@/lib/auth';
import { isConfigured } from '@/lib/supabase';
import { makeStyles, space, ThemeProvider, useTheme } from '@/lib/theme';

export default function RootLayout() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <ThemedStatusBar />
          <DirectionRoot />
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

function ThemedStatusBar() {
  const { dark } = useTheme();
  return <StatusBar style={dark ? 'light' : 'dark'} />;
}

/**
 * Lays the whole app out left-to-right or right-to-left. Keyed by language so
 * every screen re-renders with the new strings when the language changes.
 */
function DirectionRoot() {
  const { colors } = useTheme();
  const { lang } = useLanguage();
  return (
    <View key={lang} style={{ flex: 1, direction: lang === 'fa' ? 'rtl' : 'ltr', backgroundColor: colors.bg }}>
      <RootNavigator />
      <DialogHost />
    </View>
  );
}

function RootNavigator() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const { session, profile, loading } = useAuth();

  if (!isConfigured) {
    return (
      <View style={styles.center}>
        <Text style={type.h2}>{t('setup.title')}</Text>
        <Text style={[type.body, { textAlign: 'center', color: colors.muted }]}>{t('setup.body')}</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const signedIn = !!session;
  const ready = signedIn && !!profile;

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: colors.bg },
        headerBackButtonDisplayMode: 'minimal',
        // Centred titles read naturally in both English and Persian (Android aligns left by default)
        headerTitleAlign: 'center',
      }}
    >
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={signedIn && !profile}>
        <Stack.Screen name="onboarding" options={{ title: t('nav.yourGoals'), headerBackVisible: false }} />
      </Stack.Protected>

      <Stack.Protected guard={ready}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="add-food" options={{ title: t('nav.addFood'), presentation: 'modal' }} />
        <Stack.Screen name="food-detail" options={{ title: t('nav.addToDiary') }} />
        <Stack.Screen
          name="scan-barcode"
          options={{ title: t('nav.scanBarcode'), headerTransparent: true, headerTintColor: '#fff' }}
        />
        <Stack.Screen name="scan-photo" options={{ title: t('nav.photoEstimate') }} />
        <Stack.Screen name="scan-label" options={{ title: t('nav.scanLabel') }} />
        <Stack.Screen name="recipe" options={{ title: t('nav.recipe') }} />
        <Stack.Screen name="describe-meal" options={{ title: t('nav.describeMeal') }} />
        <Stack.Screen name="custom-food" options={{ title: t('nav.createFood') }} />
        <Stack.Screen name="quick-add" options={{ title: t('nav.quickAdd') }} />
        <Stack.Screen name="add-exercise" options={{ title: t('nav.addExercise'), presentation: 'modal' }} />
        <Stack.Screen name="edit-goals" options={{ title: t('nav.editGoals') }} />
        <Stack.Screen name="cycle-day" options={{ title: t('nav.logDay'), presentation: 'modal' }} />
        <Stack.Screen name="notifications" options={{ title: t('nav.notifications') }} />
        <Stack.Screen name="workout-category" options={{ title: t('wk.title') }} />
        <Stack.Screen name="add-workout" options={{ title: t('nav.addWorkout'), presentation: 'modal' }} />
      </Stack.Protected>
    </Stack>
  );
}

const useStyles = makeStyles((colors) => ({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    padding: space.xl,
    backgroundColor: colors.bg,
  },
}));

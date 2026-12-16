import { useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LanguagePicker } from '@/components/LanguagePicker';
import { Button, Field } from '@/components/ui';
import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';
import { makeStyles, space, useTheme } from '@/lib/theme';

export default function SignIn() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.includes('@') || password.length < 6) {
      Alert.alert(t('signin.checkTitle'), t('signin.checkBody'));
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signIn') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) throw error;
        if (!data.session) {
          Alert.alert(t('signin.confirmTitle'), t('signin.confirmBody'));
          setMode('signIn');
        }
      }
    } catch (e) {
      Alert.alert(t('signin.error'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={{ marginBottom: space.xl }}>
            <LanguagePicker />
          </View>
          <Image source={require('../../assets/icon.png')} style={styles.logo} accessibilityLabel="Pulse logo" />
          <Text style={type.title}>Pulse</Text>
          <Text style={[type.body, { color: colors.muted, marginBottom: space.xl, textAlign: 'center' }]}>
            {t('signin.tagline')}
          </Text>

          <View style={{ gap: space.lg, alignSelf: 'stretch' }}>
            <Field
              label={t('signin.email')}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder="you@example.com"
              style={styles.ltr}
            />
            <Field
              label={t('signin.password')}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
              placeholder={t('signin.passwordPlaceholder')}
              style={styles.ltr}
            />
            <Button title={mode === 'signIn' ? t('signin.signIn') : t('signin.createAccount')} onPress={submit} loading={busy} />
            <Button
              variant="ghost"
              title={mode === 'signIn' ? t('signin.toSignUp') : t('signin.toSignIn')}
              onPress={() => setMode(mode === 'signIn' ? 'signUp' : 'signIn')}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(() => ({
  // Email and password are always typed left-to-right
  ltr: { textAlign: 'left', writingDirection: 'ltr' },
  container: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: space.xl, gap: space.sm },
  logo: { width: 76, height: 76, borderRadius: 18, marginBottom: space.sm },
}));

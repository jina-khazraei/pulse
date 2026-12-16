import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { EstimateResult } from '@/components/EstimateResult';
import { Button, Card, Field } from '@/components/ui';
import { analyzeMeal, prepareImage } from '@/lib/ai';
import { toDateKey } from '@/lib/dates';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';
import type { AiResult, Meal } from '@/lib/types';
import { t } from '@/i18n';

export default function ScanPhoto() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const params = useLocalSearchParams<{ meal?: Meal; date?: string }>();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [base64, setBase64] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [result, setResult] = useState<AiResult | null>(null);
  const [resultKey, setResultKey] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);

  const pick = async (fromCamera: boolean) => {
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
    let res: ImagePicker.ImagePickerResult;
    if (fromCamera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(t('bc.cameraNeeded'), t('photo.cameraBody'));
        return;
      }
      res = await ImagePicker.launchCameraAsync(options);
    } else {
      res = await ImagePicker.launchImageLibraryAsync(options);
    }
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    setPhotoUri(asset.uri);
    setResult(null);
    try {
      const b64 = await prepareImage(asset.uri, asset.width, asset.height);
      setBase64(b64);
      await estimate(b64, note);
    } catch (e) {
      Alert.alert(t('photo.cantUse'), e instanceof Error ? e.message : String(e));
    }
  };

  const estimate = async (b64: string, text: string) => {
    setAnalyzing(true);
    try {
      const r = await analyzeMeal({ imageBase64: b64, description: text.trim() || undefined });
      setResult(r);
      setResultKey((k) => k + 1); // reset the review list for a fresh estimate
    } catch (e) {
      Alert.alert(t('ai.failed'), e instanceof Error ? e.message : String(e));
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={100}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={styles.photo} />
        ) : (
          <Card style={{ gap: space.md }}>
            <Text style={type.h3}>{t('photo.tipsTitle')}</Text>
            <Text style={type.body}>{t('photo.tip1')}</Text>
            <Text style={type.body}>{t('photo.tip2')}</Text>
            <Text style={type.body}>{t('photo.tip3')}</Text>
          </Card>
        )}

        <View style={styles.row}>
          <Button title={t('photo.take')} icon="camera.fill" onPress={() => pick(true)} style={{ flex: 1 }} disabled={analyzing} />
          <Button
            title={t('photo.library')}
            icon="photo.on.rectangle"
            variant="secondary"
            onPress={() => pick(false)}
            style={{ flex: 1 }}
            disabled={analyzing}
          />
        </View>

        <Field
          label={t('photo.details')}
          value={note}
          onChangeText={setNote}
          placeholder={t('photo.detailsPlaceholder')}
          multiline
        />
        {base64 && !analyzing ? (
          <Button title={t('photo.reestimate')} variant="secondary" icon="arrow.clockwise" onPress={() => estimate(base64, note)} />
        ) : null}

        {analyzing ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.accent} />
            <Text style={type.small}>{t('photo.analyzing')}</Text>
          </View>
        ) : null}

        {result && !analyzing ? (
          <EstimateResult
            key={resultKey}
            result={result}
            initialMeal={params.meal ?? 'snacks'}
            date={params.date ?? toDateKey()}
            source="ai_photo"
          />
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { padding: space.lg, gap: space.lg, paddingBottom: 60 },
  row: { flexDirection: 'row', gap: space.md },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg, backgroundColor: colors.line },
  loading: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
}));

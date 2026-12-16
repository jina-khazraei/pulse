import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, Text, View } from 'react-native';
import { Button, Card, Icon } from '@/components/ui';
import { t } from '@/i18n';
import { prepareImage, readNutritionLabel } from '@/lib/ai';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';

/**
 * Photograph a nutrition facts table; the AI reads it and the values open in
 * the Create food form for a quick check before saving.
 */
export default function ScanLabel() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const params = useLocalSearchParams<{ meal?: string; date?: string; barcode?: string }>();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [notFound, setNotFound] = useState<string | null>(null);

  const createByHand = () =>
    router.replace({ pathname: '/custom-food', params: { meal: params.meal, date: params.date, barcode: params.barcode } });

  const pick = async (fromCamera: boolean) => {
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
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
    setNotFound(null);
    setReading(true);
    try {
      const b64 = await prepareImage(asset.uri, asset.width, asset.height, 1568);
      const label = await readNutritionLabel(b64);
      if (!label.found || !label.kcal) {
        setNotFound(label.notes || t('label.notFoundHint'));
        return;
      }
      router.replace({
        pathname: '/custom-food',
        params: { label: JSON.stringify(label), meal: params.meal, date: params.date, barcode: params.barcode },
      });
    } catch (e) {
      Alert.alert(t('label.failed'), e instanceof Error ? e.message : String(e));
    } finally {
      setReading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={styles.photo} resizeMode="cover" />
      ) : (
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Icon name="doc.text.viewfinder" color={colors.accent} size={22} />
            <Text style={[type.h3, { flex: 1 }]}>{t('label.intro')}</Text>
          </View>
          <Text style={type.body}>{t('label.tip1')}</Text>
          <Text style={type.body}>{t('label.tip2')}</Text>
          <Text style={type.body}>{t('label.tip3')}</Text>
        </Card>
      )}

      <View style={styles.row}>
        <Button title={t('photo.take')} icon="camera.fill" onPress={() => pick(true)} style={{ flex: 1 }} disabled={reading} />
        <Button
          title={t('photo.library')}
          icon="photo.on.rectangle"
          variant="secondary"
          onPress={() => pick(false)}
          style={{ flex: 1 }}
          disabled={reading}
        />
      </View>

      {reading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.accent} />
          <Text style={type.small}>{t('label.reading')}</Text>
        </View>
      ) : null}

      {notFound ? (
        <Card style={{ gap: space.sm }}>
          <Text style={type.h3}>{t('label.notFound')}</Text>
          <Text style={type.body}>{notFound}</Text>
        </Card>
      ) : null}

      <Button title={t('label.createManually')} variant="ghost" icon="square.and.pencil" onPress={createByHand} />
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { padding: space.lg, gap: space.lg, paddingBottom: 60 },
  row: { flexDirection: 'row', gap: space.md },
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.lg, backgroundColor: colors.line },
  loading: { alignItems: 'center', gap: space.sm, paddingVertical: space.lg },
}));

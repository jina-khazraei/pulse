import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui';
import { findMyFoodByBarcode } from '@/lib/api';
import { lookupBarcode } from '@/lib/openFoodFacts';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';
import { t } from '@/i18n';

export default function ScanBarcode() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const { meal, date } = useLocalSearchParams<{ meal: string; date: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [looking, setLooking] = useState(false);
  const locked = useRef(false);
  const focused = useIsFocused();

  if (!permission) return <View style={styles.black} />;

  if (!permission.granted) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Text style={type.h2}>{t('bc.cameraNeeded')}</Text>
        <Text style={[type.body, { textAlign: 'center', color: colors.muted }]}>
          {t('bc.cameraBody')}
        </Text>
        <Button title={t('bc.allow')} onPress={requestPermission} />
      </View>
    );
  }

  const onScanned = async ({ data }: BarcodeScanningResult) => {
    if (locked.current) return;
    locked.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLooking(true);
    try {
      const food = (await findMyFoodByBarcode(data)) ?? (await lookupBarcode(data));
      if (food) {
        router.replace({ pathname: '/food-detail', params: { food: JSON.stringify(food), meal, date } });
        return;
      }
      Alert.alert(
        t('bc.notFound'),
        t('bc.notFoundBody', { code: data }),
        [
          {
            text: t('bc.scanLabel'),
            onPress: () => router.replace({ pathname: '/scan-label', params: { barcode: data, meal, date } }),
          },
          {
            text: t('bc.createFood'),
            onPress: () => router.replace({ pathname: '/custom-food', params: { barcode: data, meal, date } }),
          },
          { text: t('bc.scanAgain'), style: 'cancel', onPress: () => (locked.current = false) },
        ],
        // Android: tapping outside the alert closes it, so start scanning again
        { cancelable: true, onDismiss: () => (locked.current = false) },
      );
    } catch (e) {
      Alert.alert(
        t('bc.lookupFailed'),
        e instanceof Error ? e.message : String(e),
        [{ text: t('common.tryAgain'), onPress: () => (locked.current = false) }],
        { cancelable: true, onDismiss: () => (locked.current = false) },
      );
    } finally {
      setLooking(false);
    }
  };

  return (
    <View style={styles.black}>
      {focused && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
          onBarcodeScanned={onScanned}
        />
      )}
      <View style={styles.overlay} pointerEvents="none">
        <View style={styles.frame} />
        <View style={styles.hint}>
          {looking ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.hintText}>{t('bc.hint')}</Text>
          )}
        </View>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  black: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: space.xl },
  frame: { width: '78%', height: 170, borderRadius: radius.lg, borderWidth: 3, borderColor: colors.accentFill },
  hint: { backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: space.sm },
  hintText: { color: '#fff', fontWeight: '600' },
}));

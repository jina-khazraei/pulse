import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, Text, View } from 'react-native';
import { chooseAction } from './Dialogs';
import { t } from '@/i18n';
import { prepareImage } from '@/lib/ai';
import { avatarUrl, removeAvatar, uploadAvatar } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { makeStyles, useTheme } from '@/lib/theme';
import { Icon } from './ui';

const SIZE = 84;

/** Profile photo in the Me tab. Tap to take, choose or remove a photo. */
export function Avatar() {
  const { session, profile, refreshProfile } = useAuth();
  const { colors, type } = useTheme();
  const styles = useStyles();
  const [loaded, setLoaded] = useState<{ path: string; url: string | null } | null>(null);
  const [busy, setBusy] = useState(false);

  const path = profile?.avatar_path ?? null;

  // Photos are private, so fetch a temporary link whenever the photo changes
  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    avatarUrl(path).then((url) => {
      if (!cancelled) setLoaded({ path, url });
    });
    return () => {
      cancelled = true;
    };
  }, [path]);

  const url = path && loaded?.path === path ? loaded.url : null;
  if (!session || !profile) return null;
  const userId = session.user.id;
  const initial = (profile.display_name || session.user.email || '?').trim().charAt(0).toUpperCase();

  const pick = async (fromCamera: boolean) => {
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 };
    let res: ImagePicker.ImagePickerResult;
    if (fromCamera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(t('bc.cameraNeeded'), t('photo.cameraBody'));
        return;
      }
      res = await ImagePicker.launchCameraAsync({ ...options, cameraType: ImagePicker.CameraType.front });
    } else {
      res = await ImagePicker.launchImageLibraryAsync(options);
    }
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    setBusy(true);
    try {
      const b64 = await prepareImage(asset.uri, asset.width, asset.height, 512);
      await uploadAvatar(userId, b64);
      await refreshProfile();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      Alert.alert(t('avatar.failed'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await removeAvatar(userId, path);
      await refreshProfile();
    } catch (e) {
      Alert.alert(t('common.couldNotSave'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const openMenu = async () => {
    const i = await chooseAction({
      title: t('avatar.title'),
      options: [
        { label: t('avatar.take') },
        { label: t('avatar.choose') },
        ...(path ? [{ label: t('avatar.remove'), destructive: true }] : []),
      ],
    });
    if (i === 0) pick(true);
    else if (i === 1) pick(false);
    else if (path && i === 2) remove();
  };

  return (
    <Pressable
      onPress={openMenu}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={t('avatar.title')}
      style={styles.wrap}
    >
      <View style={styles.circle}>
        {url ? (
          <Image source={{ uri: url }} style={styles.image} />
        ) : (
          <Text style={[type.title, { color: colors.onAccent }]}>{initial}</Text>
        )}
        {busy ? (
          <View style={styles.overlay}>
            <ActivityIndicator color="#FFFFFF" />
          </View>
        ) : null}
      </View>
      <View style={styles.badge}>
        <Icon name="camera.fill" size={13} color={colors.onAccent} />
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { width: SIZE, height: SIZE },
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: colors.accentFill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: colors.card,
  },
  image: { width: '100%', height: '100%' },
  overlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    bottom: 0,
    end: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accentFill,
    borderWidth: 2,
    borderColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

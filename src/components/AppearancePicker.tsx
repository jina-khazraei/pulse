import * as Haptics from 'expo-haptics';
import { Pressable, Text, View } from 'react-native';
import { t, type Key } from '@/i18n';
import { makeStyles, useTheme, type AppearancePref } from '@/lib/theme';

const OPTIONS: { value: AppearancePref; key: Key }[] = [
  { value: 'system', key: 'appearance.system' },
  { value: 'light', key: 'appearance.light' },
  { value: 'dark', key: 'appearance.dark' },
];

/** Automatic / Light / Dark. Automatic follows the iPhone's setting. */
export function AppearancePicker() {
  const { appearance, setAppearance, colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={t('appearance.label')}>
      {OPTIONS.map((o) => {
        const selected = appearance === o.value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => {
              if (selected) return;
              Haptics.selectionAsync();
              setAppearance(o.value);
            }}
            style={[styles.option, selected && styles.selected]}
          >
            <Text style={[styles.text, selected && { color: colors.onAccent }]}>{t(o.key)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 3,
  },
  option: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 999 },
  selected: { backgroundColor: colors.accentFill },
  text: { fontSize: 15, fontWeight: '600', color: colors.text },
}));

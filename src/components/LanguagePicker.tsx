import * as Haptics from 'expo-haptics';
import { Pressable, Text, View } from 'react-native';
import { t, useLanguage, type Lang } from '@/i18n';
import { refreshReminders } from '@/lib/reminders';
import { makeStyles, radius, useTheme } from '@/lib/theme';

const OPTIONS: { lang: Lang; key: 'lang.en' | 'lang.fa' }[] = [
  { lang: 'en', key: 'lang.en' },
  { lang: 'fa', key: 'lang.fa' },
];

/** English / فارسی switch. Changing it re-lays out the whole app instantly. */
export function LanguagePicker({ onChanged }: { onChanged?: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { lang, setLang } = useLanguage();
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={t('lang.label')}>
      {OPTIONS.map((o) => {
        const selected = o.lang === lang;
        return (
          <Pressable
            key={o.lang}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => {
              if (selected) return;
              Haptics.selectionAsync();
              setLang(o.lang);
              refreshReminders(); // reschedule reminders in the new language
              onChanged?.();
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
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 3,
    alignSelf: 'center',
  },
  option: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: radius.pill },
  selected: { backgroundColor: colors.accentFill },
  text: { fontSize: 15, fontWeight: '600', color: colors.text },
}));

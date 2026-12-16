import { SymbolView } from 'expo-symbols';
import { ICONS, type IconName } from './icons';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View, type ColorValue, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { isRTL, normalizeDigits } from '@/i18n';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';

/** An icon that looks native on both iPhone (SF Symbols) and Android (Material Symbols). */
export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: ColorValue }) {
  const { colors } = useTheme();
  return <SymbolView name={{ ios: name, android: ICONS[name] }} size={size} tintColor={color ?? colors.text} />;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <View style={[styles.card, style]}>{children}</View>;
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style }: ButtonProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const fg =
    variant === 'primary' ? colors.onAccent : variant === 'danger' ? colors.danger : variant === 'ghost' ? colors.accent : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && { backgroundColor: colors.accentFill },
        variant === 'secondary' && { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
        variant === 'danger' && { backgroundColor: colors.dangerSoft },
        variant === 'ghost' && { backgroundColor: 'transparent' },
        (pressed || disabled) && { opacity: 0.6 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={17} color={fg} /> : null}
          <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Field({ label, suffix, ...props }: TextInputProps & { label: string; suffix?: string }) {
  const { colors, type, dark } = useTheme();
  const styles = useStyles();
  return (
    <View style={{ gap: 6 }}>
      <Text style={type.tiny}>{label.toUpperCase()}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          placeholderTextColor={colors.faint}
          keyboardAppearance={dark ? 'dark' : 'light'}
          {...props}
          style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }, props.style]}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  tone = 'pink',
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  tone?: 'pink' | 'mint';
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const on =
    tone === 'mint'
      ? { bg: colors.mintFill, border: colors.mintFill, text: colors.mint }
      : { bg: colors.accentFill, border: colors.accentBorder, text: colors.onAccent };
  return (
    <Pressable onPress={onPress} style={[styles.chip, selected && { backgroundColor: on.bg, borderColor: on.border }]}>
      <Text style={[styles.chipText, selected && { color: on.text }]}>{label}</Text>
    </Pressable>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const { type } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.sectionTitle}>
      <Text style={type.h3}>{children}</Text>
      {right}
    </View>
  );
}

export function Empty({ icon, title, hint }: { icon: IconName; title: string; hint?: string }) {
  const { colors, type } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.empty}>
      <Icon name={icon} size={30} color={colors.faint} />
      <Text style={[type.h3, { color: colors.muted }]}>{title}</Text>
      {hint ? <Text style={[type.small, { textAlign: 'center' }]}>{hint}</Text> : null}
    </View>
  );
}

/** Parse a decimal typed with either "." or "," as separator. */
export function parseNum(text: string): number {
  // Accepts Persian digits and either "." or "," as the decimal separator
  const n = Number(normalizeDigits(text).replace(',', '.').trim());
  return Number.isFinite(n) ? n : NaN;
}

const useStyles = makeStyles((colors) => ({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.lg,
    // Same soft shadow on iPhone and Android
    boxShadow: `0 4px 12px ${colors.shadow}14`,
  },
  button: {
    height: 50,
    borderRadius: radius.pill,
    paddingHorizontal: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  buttonText: { fontSize: 16, fontWeight: '700' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.input,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: space.lg,
  },
  // Transparent background also removes Android's default underline
  input: { flex: 1, height: 50, fontSize: 16, color: colors.text, backgroundColor: 'transparent', paddingVertical: 0 },
  suffix: { fontSize: 15, color: colors.muted, marginLeft: space.sm },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  sectionTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.sm,
  },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl, paddingHorizontal: space.xl },
}));

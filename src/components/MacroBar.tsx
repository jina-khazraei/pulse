import { Text, View } from 'react-native';
import { num, t } from '@/i18n';
import { makeStyles, useTheme } from '@/lib/theme';

type Props = { label: string; value: number; goal: number; color: string };

export function MacroBar({ label, value, goal, color }: Props) {
  const { type } = useTheme();
  const styles = useStyles();
  const pct = goal > 0 ? Math.min(value / goal, 1) : 0;
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Text style={type.tiny}>{label.toUpperCase()}</Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.value}>
        {num(Math.round(value))}
        <Text style={type.small}>{t('macro.goalSuffix', { goal })}</Text>
      </Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  track: { height: 7, borderRadius: 4, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  value: { fontSize: 14, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
}));

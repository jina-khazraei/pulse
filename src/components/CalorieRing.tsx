import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { num, t } from '@/i18n';
import { makeStyles, useTheme } from '@/lib/theme';

type Props = { goal: number; food: number; exercise: number; size?: number };

/** Ring showing how much of today's budget (goal + exercise) has been eaten. */
export function CalorieRing({ goal, food, exercise, size = 150 }: Props) {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const budget = Math.max(goal + exercise, 1);
  const remaining = Math.round(budget - food);
  const over = remaining < 0;
  const stroke = 13;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.min(food / budget, 1);

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.accentSoft} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={over ? colors.danger : colors.ring}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - pct)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.center}>
        <Text style={[styles.big, over && { color: colors.danger }]}>{num(Math.abs(remaining))}</Text>
        <Text style={type.small}>{over ? t('diary.over') : t('diary.remaining')}</Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  big: { fontSize: 30, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
}));

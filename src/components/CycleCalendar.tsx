import { Pressable, Text, View } from 'react-native';
import { backChevron, forwardChevron, monthInfo, num, t } from '@/i18n';
import type { DayMark } from '@/lib/cycle';
import { addDays, toDateKey } from '@/lib/dates';
import { makeStyles, radius, space, useTheme } from '@/lib/theme';
import { Icon } from './ui';

type Props = {
  month: string; // any date in the month, YYYY-MM-DD
  marks: Record<string, DayMark>;
  loggedDays: Set<string>; // days with symptoms, moods or notes
  onChangeMonth: (month: string) => void;
  onPressDay: (day: string) => void;
};

/**
 * Month grid. In English: Gregorian months, Monday first. In Persian: Solar
 * Hijri (shamsi) months, Saturday first, laid out right to left.
 */
export function CycleCalendar({ month, marks, loggedDays, onChangeMonth, onPressDay }: Props) {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const info = monthInfo(month);
  const today = toDateKey();

  const cells: ({ key: string; label: number } | null)[] = [
    ...Array.from({ length: info.offset }, () => null),
    ...Array.from({ length: info.days }, (_, i) => ({ key: addDays(info.firstKey, i), label: i + 1 })),
  ];
  while (cells.length % 7) cells.push(null);

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.header}>
        <Pressable hitSlop={12} onPress={() => onChangeMonth(info.prevKey)}>
          <Icon name={backChevron()} color={colors.text} size={18} />
        </Pressable>
        <Text style={type.h3}>{info.title}</Text>
        <Pressable hitSlop={12} onPress={() => onChangeMonth(info.nextKey)}>
          <Icon name={forwardChevron()} color={colors.text} size={18} />
        </Pressable>
      </View>

      <View style={styles.row}>
        {info.weekdays.map((w, i) => (
          <Text key={i} style={[styles.cell, type.tiny, { textAlign: 'center' }]}>
            {w}
          </Text>
        ))}
      </View>

      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={styles.row}>
          {cells.slice(r * 7, r * 7 + 7).map((cell, i) =>
            cell ? (
              <DayCell
                key={cell.key}
                label={cell.label}
                mark={marks[cell.key]}
                logged={loggedDays.has(cell.key)}
                isToday={cell.key === today}
                isFuture={cell.key > today}
                onPress={() => onPressDay(cell.key)}
              />
            ) : (
              <View key={`e${r}-${i}`} style={styles.cell} />
            ),
          )}
        </View>
      ))}

      <View style={styles.legend}>
        <Legend swatch={{ backgroundColor: colors.period }} label={t('cal.period')} />
        <Legend swatch={{ borderWidth: 1.5, borderColor: colors.period, borderStyle: 'dashed' }} label={t('cal.predicted')} />
        <Legend swatch={{ backgroundColor: colors.mintSoft }} label={t('cal.fertile')} />
        <Legend
          swatch={{ backgroundColor: colors.mintFill, borderWidth: 1.5, borderColor: colors.mint }}
          label={t('cal.ovulation')}
        />
      </View>
    </View>
  );
}

function DayCell({
  label,
  mark,
  logged,
  isToday,
  isFuture,
  onPress,
}: {
  label: number;
  mark?: DayMark;
  logged: boolean;
  isToday: boolean;
  isFuture: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const circle = [
    styles.circle,
    mark === 'period' && { backgroundColor: colors.period },
    mark === 'predicted' && { borderWidth: 1.5, borderColor: colors.period, borderStyle: 'dashed' as const },
    mark === 'fertile' && { backgroundColor: colors.mintSoft },
    mark === 'ovulation' && { backgroundColor: colors.mintFill, borderWidth: 1.5, borderColor: colors.mint },
    isToday && !mark && { borderWidth: 1.5, borderColor: colors.text },
  ];
  const textColor =
    mark === 'period'
      ? colors.periodText
      : mark === 'predicted'
        ? colors.accent
        : mark === 'fertile' || mark === 'ovulation'
          ? colors.mint
          : isFuture
            ? colors.faint
            : colors.text;

  return (
    <Pressable style={styles.cell} onPress={onPress} disabled={isFuture}>
      <View style={circle}>
        <Text style={[styles.dayText, { color: textColor }, isToday && { fontWeight: '800' }]}>{num(label)}</Text>
      </View>
      <View style={styles.dots}>
        {mark === 'spotting' ? <View style={[styles.dot, { backgroundColor: colors.period }]} /> : null}
        {logged ? <View style={[styles.dot, { backgroundColor: colors.fat }]} /> : null}
      </View>
    </Pressable>
  );
}

function Legend({ swatch, label }: { swatch: object; label: string }) {
  const { type } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <View style={[{ width: 12, height: 12, borderRadius: 6 }, swatch]} />
      <Text style={type.small}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.xs },
  row: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', minHeight: 44 },
  circle: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  dots: { flexDirection: 'row', gap: 3, height: 6, marginTop: 1 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, justifyContent: 'center' },
}));

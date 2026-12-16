import { useState } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { fromDateKey, shortDay } from '@/lib/dates';
import { useTheme } from '@/lib/theme';
import type { WeightLog } from '@/lib/types';
import { formatDate, num, t } from '@/i18n';

function useWidth() {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  return { width, onLayout };
}

/** Line chart of logged weights with an optional dashed goal line. */
export function WeightChart({ data, goal }: { data: WeightLog[]; goal?: number | null }) {
  const { colors } = useTheme();
  const { width, onLayout } = useWidth();
  const height = 180;
  const pad = { l: 34, r: 10, t: 12, b: 24 };

  if (data.length < 2) {
    return (
      <View onLayout={onLayout} style={{ height: 80, justifyContent: 'center' }}>
        <Text style={{ color: colors.muted, textAlign: 'center' }}>{t('chart.needTwo')}</Text>
      </View>
    );
  }

  const values = data.map((d) => d.weight_kg);
  if (goal) values.push(goal);
  const min = Math.floor(Math.min(...values) - 1);
  const max = Math.ceil(Math.max(...values) + 1);
  const times = data.map((d) => fromDateKey(d.entry_date).getTime());
  const t0 = times[0];
  const t1 = Math.max(times[times.length - 1], t0 + 1);

  const innerW = Math.max(width - pad.l - pad.r, 1);
  const innerH = height - pad.t - pad.b;
  const x = (t: number) => pad.l + ((t - t0) / (t1 - t0)) * innerW;
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * innerH;

  const path = data.map((d, i) => `${i ? 'L' : 'M'}${x(times[i]).toFixed(1)},${y(d.weight_kg).toFixed(1)}`).join(' ');
  const ticks = [min, (min + max) / 2, max];
  const first = formatDate(data[0].entry_date, 'monthDay');
  const last = formatDate(data[data.length - 1].entry_date, 'monthDay');

  return (
    <View onLayout={onLayout}>
      {width > 0 && (
        <Svg width={width} height={height}>
          {ticks.map((v) => (
            <Line key={v} x1={pad.l} x2={width - pad.r} y1={y(v)} y2={y(v)} stroke={colors.line} strokeWidth={1} />
          ))}
          {ticks.map((v) => (
            <SvgText key={`l${v}`} x={pad.l - 6} y={y(v) + 4} fontSize={10} fill={colors.muted} textAnchor="end">
              {num(v)}
            </SvgText>
          ))}
          {goal ? (
            <Line
              x1={pad.l}
              x2={width - pad.r}
              y1={y(goal)}
              y2={y(goal)}
              stroke={colors.success}
              strokeDasharray="5 5"
              strokeWidth={1.5}
            />
          ) : null}
          <Path d={path} stroke={colors.accent} strokeWidth={2.5} fill="none" strokeLinejoin="round" />
          {data.map((d, i) => (
            <Circle key={d.id} cx={x(times[i])} cy={y(d.weight_kg)} r={3.5} fill={colors.card} stroke={colors.accent} strokeWidth={2} />
          ))}
          <SvgText x={pad.l} y={height - 6} fontSize={10} fill={colors.muted}>
            {first}
          </SvgText>
          <SvgText x={width - pad.r} y={height - 6} fontSize={10} fill={colors.muted} textAnchor="end">
            {last}
          </SvgText>
        </Svg>
      )}
    </View>
  );
}

/** Bar chart of calories eaten per day with the daily goal as a reference line. */
export function WeekBars({
  days,
  totals,
  goal,
  color,
  overIsBad = true,
}: {
  days: string[];
  totals: Record<string, number>;
  goal: number;
  color?: string;
  /** Calories over goal are flagged; steps over goal are not */
  overIsBad?: boolean;
}) {
  const { colors } = useTheme();
  const { width, onLayout } = useWidth();
  const height = 160;
  const pad = { t: 10, b: 22 };
  const innerH = height - pad.t - pad.b;
  const max = Math.max(goal * 1.25, ...days.map((d) => totals[d] ?? 0), 1);
  const slot = width / Math.max(days.length, 1);
  const barW = Math.min(slot * 0.55, 30);
  const y = (v: number) => pad.t + (1 - v / max) * innerH;

  return (
    <View onLayout={onLayout}>
      {width > 0 && (
        <Svg width={width} height={height}>
          {days.map((d, i) => {
            const v = totals[d] ?? 0;
            const top = y(v);
            const over = overIsBad && v > goal;
            return (
              <Rect
                key={d}
                x={i * slot + (slot - barW) / 2}
                y={top}
                width={barW}
                height={Math.max(height - pad.b - top, v > 0 ? 2 : 0)}
                rx={6}
                fill={over ? colors.danger : (color ?? colors.ring)}
                opacity={v ? 1 : 0.2}
              />
            );
          })}
          <Line x1={0} x2={width} y1={y(goal)} y2={y(goal)} stroke={colors.text} strokeDasharray="4 4" strokeWidth={1} opacity={0.5} />
          {days.map((d, i) => (
            <SvgText key={`t${d}`} x={i * slot + slot / 2} y={height - 6} fontSize={11} fill={colors.muted} textAnchor="middle">
              {shortDay(d)}
            </SvgText>
          ))}
        </Svg>
      )}
    </View>
  );
}

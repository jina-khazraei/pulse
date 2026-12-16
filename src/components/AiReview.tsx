import { useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { type Palette, makeStyles, radius, space, useTheme } from '@/lib/theme';
import type { AiItem } from '@/lib/types';
import { Icon, parseNum } from './ui';
import { numInput, t } from '@/i18n';

const confidenceColor = (colors: Palette, c: string) =>
  c === 'low' ? colors.danger : c === 'high' ? colors.success : colors.warning;

/**
 * Editable list of foods the AI found. Changing the grams rescales calories
 * and macros proportionally, so the user only has to fix the portion size.
 */
export function AiReview({
  items,
  onChange,
}: {
  items: AiItem[];
  onChange: (items: AiItem[]) => void;
}) {
  return (
    <View style={{ gap: space.sm }}>
      {items.map((item, i) => (
        <AiRow
          key={`${item.name}-${i}`}
          item={item}
          onChange={(next) => onChange(items.map((it, j) => (j === i ? next : it)))}
          onRemove={() => onChange(items.filter((_, j) => j !== i))}
        />
      ))}
    </View>
  );
}

function AiRow({ item, onChange, onRemove }: { item: AiItem; onChange: (i: AiItem) => void; onRemove: () => void }) {
  const { colors, type } = useTheme();
  const styles = useStyles();
  const [gramsText, setGramsText] = useState(numInput(Math.round(item.grams)));
  // Always scale from the AI's original estimate, so typing doesn't compound rounding errors
  const base = useRef(item).current;

  const applyGrams = (text: string) => {
    setGramsText(text);
    const g = parseNum(text);
    if (!Number.isFinite(g) || g <= 0 || base.grams <= 0) return;
    const f = g / base.grams;
    onChange({
      ...item,
      grams: g,
      kcal: Math.round(base.kcal * f),
      protein_g: Math.round(base.protein_g * f * 10) / 10,
      carbs_g: Math.round(base.carbs_g * f * 10) / 10,
      fat_g: Math.round(base.fat_g * f * 10) / 10,
    });
  };

  return (
    <View style={styles.row}>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={[styles.dot, { backgroundColor: confidenceColor(colors, item.confidence) }]} />
          <Text style={[type.body, { fontWeight: '600', flexShrink: 1 }]}>{item.name}</Text>
        </View>
        <Text style={type.small}>
          {t('ai.rowMacros', {
            kcal: Math.round(item.kcal),
            p: Math.round(item.protein_g),
            c: Math.round(item.carbs_g),
            f: Math.round(item.fat_g),
          })}
        </Text>
      </View>
      <View style={styles.grams}>
        <TextInput
          value={gramsText}
          onChangeText={applyGrams}
          keyboardType="decimal-pad"
          style={styles.gramsInput}
          selectTextOnFocus
        />
        <Text style={type.small}>{t('unit.g')}</Text>
      </View>
      <Pressable onPress={onRemove} hitSlop={10}>
        <Icon name="xmark.circle.fill" size={22} color={colors.faint} />
      </Pressable>
    </View>
  );
}

export function ConfidenceLegend() {
  const { colors, type } = useTheme();
  const styles = useStyles();
  return (
    <View style={{ flexDirection: 'row', gap: space.lg }}>
      {(['high', 'medium', 'low'] as const).map((c) => (
        <View key={c} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View style={[styles.dot, { backgroundColor: confidenceColor(colors, c) }]} />
          <Text style={type.small}>{t(`ai.conf.${c}`)}</Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: space.md,
    borderWidth: 1,
    borderColor: colors.line,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  grams: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.bg,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
  },
  gramsInput: { width: 48, height: 38, fontSize: 16, fontWeight: '700', textAlign: 'center', color: colors.text, backgroundColor: 'transparent', paddingVertical: 0 },
}));

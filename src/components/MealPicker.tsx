import { View } from 'react-native';
import { mealLabel } from '@/i18n/labels';
import { MEALS, type Meal } from '@/lib/types';
import { Chip } from './ui';

export function MealPicker({ value, onChange }: { value: Meal; onChange: (m: Meal) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {MEALS.map((m) => (
        <Chip key={m} label={mealLabel(m)} selected={value === m} onPress={() => onChange(m)} />
      ))}
    </View>
  );
}

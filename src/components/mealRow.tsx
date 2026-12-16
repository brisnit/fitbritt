import { Image } from 'expo-image';
import { Heart } from 'lucide-react-native';
import { View } from 'react-native';
import type { Meal } from '../domain/types';
import { photoUri } from '../services/photos';
import { useApp } from '../state/app';
import { radius, space, useTheme } from '../theme';
import { Plate } from './plate';
import { Press, Txt } from './ui';

export const mealTime = (m: Meal) => (m.eatOut ? 'Order it' : m.minutes <= 1 ? 'Ready now' : `${m.minutes} min`);
export const MealArt = ({ meal, size }: { meal: Meal; size: number }) => (meal.photo
  ? <Image source={photoUri(meal.photo)} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" accessibilityLabel={`Photo of ${meal.name}`} />
  : <Plate portions={meal.portions} size={size} />);

export function MealRow({ meal, note, onPress, last, large }: { meal: Meal; note?: string; onPress: () => void; last?: boolean; large?: boolean }) {
  const { c } = useTheme();
  const { s } = useApp();
  const fav = s.favorites.some((f) => f.mealId === meal.id);
  return (
    <Press onPress={onPress} label={`${meal.name}, ${mealTime(meal)}${note ? `. ${note}` : ''}${fav ? '. Favorite' : ''}`}
      style={large ? { flexDirection: 'row', alignItems: 'center', gap: space.l, backgroundColor: c.surface, borderRadius: radius.l, padding: space.l } : { flexDirection: 'row', alignItems: 'center', gap: space.l, paddingVertical: space.m, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line }}>
      <MealArt meal={meal} size={large ? 92 : 60} />
      <View style={{ flex: 1 }}>
        <Txt v={large ? 'title' : 'strong'}>{meal.name}</Txt>
        <Txt v="small" color="muted">{[mealTime(meal), note].filter(Boolean).join('. ')}</Txt>
      </View>
      {fav && <Heart size={18} color={c.accentText} fill={c.accentText} />}
    </Press>
  );
}

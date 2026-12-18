import { Image } from 'expo-image';
import { View } from 'react-native';
import { radius, useTheme } from '../theme';
import { Txt } from './ui';

/** A profile picture, or the first letter of the name on lime. */
export function Avatar({ name, uri, size = 72 }: { name: string; uri: string | null; size?: number }) {
  const { c } = useTheme();
  const letter = name.trim().charAt(0).toUpperCase() || '·';
  return (
    <View accessibilityRole="image" accessibilityLabel={uri ? `Profile photo of ${name}` : `${name}, no photo`}
      style={{ width: size, height: size, borderRadius: radius.full, overflow: 'hidden', backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
      {uri ? <Image source={uri} style={{ width: size, height: size }} contentFit="cover" />
        : <Txt v={size > 56 ? 'title' : 'heading'} color="onAccent">{letter}</Txt>}
    </View>
  );
}
